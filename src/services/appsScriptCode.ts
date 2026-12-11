export const FINANSIALKU_APPS_SCRIPT = `// ============================================================================
// FinansialQuu - Google Apps Script Bridge (Spreadsheet Pribadi)
// ============================================================================
// Cara Pasang (1-2 Menit):
// 1. Buat Google Spreadsheet baru di Google Drive Anda.
// 2. Buka menu Ekstensi -> Apps Script.
// 3. Hapus semua kode bawaan, tempel seluruh kode ini, lalu Simpan (Ctrl+S).
// 4. Ubah SECRET_PIN di bawah agar sama dengan PIN di aplikasi HP Anda.
// 5. Klik Terapkan (Deploy) -> Deployment Baru (New deployment)
//    - Jenis: Aplikasi Web (Web app)
//    - Jalankan sebagai (Execute as): Saya (Me)
//    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
// 6. Salin URL Web App yang muncul dan tempel ke menu Google Sheets.
// ============================================================================

var SECRET_PIN = 'FIN2026';
var TIMEZONE = 'Asia/Jakarta';
var CURRENCY_FMT = '"Rp "#,##0';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('FinansialQuu')
    .addItem('Siapkan Semua Tab Otomatis', 'ensureAllSheets')
    .addItem('Tes Koneksi Gemini AI', 'tesKoneksiGemini')
    .addToUi();
}

function ensureAllSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var specs = [
    {
      name: 'Transaksi',
      headers: ['ID', 'Tanggal', 'Waktu', 'Tipe', 'Judul', 'Metode', 'ID_Kategori', 'Kategori', 'ID_Dompet', 'Dompet', 'ID_Tujuan', 'Dompet_Tujuan', 'Nominal', 'Catatan', 'Diperbarui'],
      currencyCols: [13]
    },
    {
      name: 'Dompet',
      headers: ['ID', 'Nama_Dompet', 'Tipe', 'Saldo_Awal', 'Sembunyikan_Saldo_Utama', 'Warna', 'Catatan'],
      currencyCols: [4]
    },
    {
      name: 'Target_Tabungan',
      headers: ['ID', 'Nama_Target', 'Target_Nominal', 'Terkumpul', 'Tenggat', 'ID_Dompet', 'Warna', 'Catatan'],
      currencyCols: [3, 4]
    },
    {
      name: 'Anggaran',
      headers: ['ID', 'ID_Kategori', 'Kategori', 'Batas_Bulanan'],
      currencyCols: [4]
    },
    {
      name: 'Rutin',
      headers: ['ID', 'Judul', 'Tipe', 'Nominal', 'ID_Kategori', 'ID_Dompet', 'Frekuensi', 'Tanggal_Jatuh_Tempo', 'Periode_Terakhir', 'Catatan'],
      currencyCols: [4]
    },
    {
      name: 'Utang_Piutang',
      headers: ['ID', 'Jenis', 'Nama_Pihak', 'Total_Nominal', 'Sudah_Dibayar', 'Jatuh_Tempo', 'ID_Dompet', 'Catatan'],
      currencyCols: [4, 5]
    },
    {
      name: 'Kategori',
      headers: ['ID', 'Nama_Kategori', 'Tipe', 'Ikon', 'Warna'],
      currencyCols: []
    }
  ];

  specs.forEach(function(spec) {
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) {
      sheet = ss.insertSheet(spec.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]);
      var headerRange = sheet.getRange(1, 1, 1, spec.headers.length);
      headerRange.setBackground('#2563EB');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    spec.currencyCols.forEach(function(colIdx) {
      sheet.getRange(2, colIdx, Math.max(sheet.getMaxRows() - 1, 1), 1).setNumberFormat(CURRENCY_FMT);
    });
  });

  // Hapus Sheet1 bawaan jika kosong dan tab FinansialQuu sudah ada
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    ss.deleteSheet(sheet1);
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifyPin(pin) {
  if (!SECRET_PIN) return true;
  return String(pin || '') === String(SECRET_PIN);
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    if (!verifyPin(params.pin)) {
      return jsonOut({ ok: false, error: 'PIN Keamanan Script tidak cocok.' });
    }

    ensureAllSheets();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = params.action || 'ping';

    if (action === 'ping') {
      var hasKey = Boolean(String(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '').trim());
      return jsonOut({
        ok: true,
        service: 'FinansialQuu Spreadsheet Bridge',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        hasGeminiKey: hasKey,
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'pull_all') {
      return jsonOut({
        ok: true,
        spreadsheetUrl: ss.getUrl(),
        data: readSnapshot(ss),
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'test_gemini') {
      return jsonOut(tesKoneksiGemini());
    }

    return jsonOut({ ok: false, error: 'Aksi GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    if (!verifyPin(body.pin)) {
      return jsonOut({ ok: false, error: 'PIN Keamanan Script tidak cocok.' });
    }

    ensureAllSheets();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = body.action || 'sync_snapshot';

    if (action === 'sync_snapshot') {
      writeSnapshot(ss, body.data || {});
      return jsonOut({
        ok: true,
        message: 'Seluruh data berhasil disinkronkan ke Google Spreadsheet.',
        spreadsheetUrl: ss.getUrl(),
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'gemini_parse') {
      return jsonOut(handleAppsScriptGeminiParse(body));
    }

    if (action === 'gemini_scan_receipt') {
      return jsonOut(handleAppsScriptGeminiReceiptScan(body));
    }

    if (action === 'test_gemini' || action === 'gemini_test') {
      return jsonOut(tesKoneksiGemini());
    }

    return jsonOut({ ok: false, error: 'Aksi POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function extractJsonFromGeminiText(rawText) {
  var cleaned = String(rawText || '{}').trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    var firstBrace = cleaned.indexOf('{');
    var lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw e;
  }
}

function callGeminiBridge(payload) {
  var apiKey = String(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '').trim();
  if (!apiKey) {
    return { ok: false, noKey: true, error: 'GEMINI_API_KEY belum diisi pada Properti Skrip Apps Script.' };
  }

  var isAqKey = apiKey.indexOf('AQ.') === 0;
  var models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'];
  var endpoints = [
    {
      label: 'Google AI Studio',
      buildUrl: function(model) {
        return 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
      }
    }
  ];

  if (isAqKey) {
    endpoints.push({
      label: 'Vertex AI Express',
      buildUrl: function(model) {
        return 'https://aiplatform.googleapis.com/v1/publishers/google/models/' + model + ':generateContent';
      }
    });
  }

  var endpointErrors = [];

  for (var e = 0; e < endpoints.length; e++) {
    var ep = endpoints[e];
    var epLastErr = '';
    for (var i = 0; i < models.length; i++) {
      var model = models[i];
      var url = ep.buildUrl(model);

      var res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: {
          'x-goog-api-key': apiKey
        },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      var code = res.getResponseCode();
      var rawResText = res.getContentText() || '{}';

      if (code >= 200 && code < 300) {
        var parsedBody = JSON.parse(rawResText);
        var candText = parsedBody.candidates && parsedBody.candidates[0] && parsedBody.candidates[0].content && parsedBody.candidates[0].content.parts && parsedBody.candidates[0].content.parts[0] ? parsedBody.candidates[0].content.parts[0].text : '{}';
        return { ok: true, modelUsed: model, keyMode: ep.label, data: extractJsonFromGeminiText(candText) };
      }

      var errDetail = '';
      try {
        var errObj = JSON.parse(rawResText);
        if (errObj && errObj.error && errObj.error.message) {
          errDetail = ' - ' + errObj.error.message;
        }
      } catch (errParse) {}

      epLastErr = model + ' [' + ep.label + '] (' + code + ')' + errDetail;
      if (code !== 429 && code !== 404 && code !== 400 && code !== 401 && code !== 403) {
        return { ok: false, keyMode: ep.label, error: 'Gagal memanggil ' + epLastErr };
      }
      if (code === 401 || code === 403 || (code === 400 && /API key not valid|API_KEY_INVALID/i.test(errDetail))) {
        break;
      }
    }
    if (epLastErr) {
      endpointErrors.push(epLastErr);
    }
  }
  return { ok: false, error: 'Gagal memanggil Gemini AI: ' + (endpointErrors.join(' | ') || 'Tidak ada respons') };
}

function tesKoneksiGemini() {
  var result = callGeminiBridge({
    systemInstruction: {
      parts: [{ text: 'Balas hanya dengan JSON {"status":"ok","pesan":"Koneksi Gemini berhasil"}' }]
    },
    contents: [{
      role: 'user',
      parts: [{ text: 'Tes koneksi API key.' }]
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0
    }
  });
  Logger.log(JSON.stringify(result));
  return result;
}

function handleAppsScriptGeminiParse(body) {
  var text = String(body.text || '').trim();
  if (!text) {
    return { ok: false, error: 'Teks perintah kosong.' };
  }

  var promptLines = [
    'Perintah user: ' + JSON.stringify(text),
    body.forcedType ? ('Tipe dipaksa user: ' + body.forcedType) : '',
    'Daftar dompet tersedia: ' + JSON.stringify(body.wallets || []),
    'Daftar kategori tersedia: ' + JSON.stringify(body.categories || [])
  ].filter(Boolean).join('\\n');

  return callGeminiBridge({
    systemInstruction: {
      parts: [{
        text: 'Kamu asisten pencatat keuangan berbahasa Indonesia untuk FinansialQuu. Ekstrak perintah catat transaksi singkat ke JSON murni tanpa markdown dengan field: kind ("transaction"|"initial_balance"), type ("expense"|"income"|"transfer"), amount (integer), title (string), note (string), paymentMethod (string), matchedWalletId (string), suggestedWalletName (string), suggestedWalletType ("cash"|"bank"|"ewallet"|"savings"), toWalletId (string), suggestedToWalletName (string), suggestedToWalletType ("cash"|"bank"|"ewallet"|"savings"), matchedCategoryId (string), suggestedCategoryName (string), suggestedCategoryIcon (string). Aturan: Jika memindahkan dana/saldo antar dompet (misal "pindah/memindahkan dana dari seabank ke tunai", "tarik tunai seabank", "setor tunai bca"), pakai type="transfer" dengan matchedWalletId/suggestedWalletName (asal) dan toWalletId/suggestedToWalletName (tujuan). "saldo <dompet> <nominal>" atau "saldo awal <dompet> <nominal>" pakai kind="initial_balance". gopay, seabank, blu, dana, shopeepay, ovo, linkaja, jago = "ewallet"; bri, bni, btn, livin, mandiri, bca, bsi = "bank".'
      }]
    },
    contents: [{
      role: 'user',
      parts: [{ text: promptLines }]
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1
    }
  });
}

function handleAppsScriptGeminiReceiptScan(body) {
  var base64 = String(body.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64) {
    return { ok: false, error: 'Foto struk kosong.' };
  }
  var mimeType = String(body.mimeType || 'image/jpeg');
  var expenseCats = (body.categories || []).filter(function(c) { return c.type === 'expense'; });

  return callGeminiBridge({
    systemInstruction: {
      parts: [{
        text: 'Kamu pembaca struk belanja berbahasa Indonesia untuk FinansialQuu. Analisa foto struk ke JSON murni terstruktur. Aturan PENTING: (1) amount HARUS Grand Total belanja sebenarnya yang dibayar (rupiah bulat positif, BUKAN uang tunai/bayar, kembalian, subtotal, nomor struk, NPWP, atau barcode). (2) items berisi daftar barang belanjaan yang terlihat jelas pada struk: name (nama barang rapi, gabungkan bila struk memecah nama dan baris qty x harga), qty (jumlah bulat minimal 1), price (total harga akhir baris item tersebut dalam rupiah bulat positif). (3) Jangan mengarang atau menebak barang yang tidak ada di struk.'
      }]
    },
    contents: [{
      role: 'user',
      parts: [
        { text: 'Analisa foto struk belanja ini. Kategori pengeluaran tersedia: ' + JSON.stringify(expenseCats) },
        { inlineData: { mimeType: mimeType, data: base64 } }
      ]
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          merchant: { type: 'STRING' },
          date: { type: 'STRING' },
          time: { type: 'STRING' },
          amount: { type: 'INTEGER' },
          paymentMethod: { type: 'STRING' },
          suggestedCategoryId: { type: 'STRING' },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                qty: { type: 'INTEGER' },
                price: { type: 'INTEGER' }
              },
              required: ['name', 'qty', 'price']
            }
          }
        },
        required: ['amount', 'items']
      }
    }
  });
}

function handleAppsScriptGeminiReceiptScan(body) {
  var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    return { ok: false, noKey: true, error: 'GEMINI_API_KEY belum diisi pada Properti Skrip Apps Script.' };
  }

  var base64 = String(body.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64) {
    return { ok: false, error: 'Foto struk kosong.' };
  }
  var mimeType = String(body.mimeType || 'image/jpeg');
  var expenseCats = (body.categories || []).filter(function(c) { return c.type === 'expense'; });

  var payload = {
    system_instruction: {
      parts: [{
        text: 'Kamu pembaca struk belanja berbahasa Indonesia untuk FinansialQuu. Analisa foto struk ke JSON murni terstruktur. Aturan PENTING: (1) amount HARUS Grand Total belanja sebenarnya yang dibayar (rupiah bulat positif, BUKAN uang tunai/bayar, kembalian, subtotal, nomor struk, NPWP, atau barcode). (2) items berisi daftar barang belanjaan yang terlihat jelas pada struk: name (nama barang rapi, gabungkan bila struk memecah nama dan baris qty x harga), qty (jumlah bulat minimal 1), price (total harga akhir baris item tersebut dalam rupiah bulat positif). (3) Jangan mengarang atau menebak barang yang tidak ada di struk.'
      }]
    },
    contents: [{
      parts: [
        { text: 'Analisa foto struk belanja ini. Kategori pengeluaran tersedia: ' + JSON.stringify(expenseCats) },
        { inline_data: { mime_type: mimeType, data: base64 } }
      ]
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          merchant: { type: 'STRING' },
          date: { type: 'STRING' },
          time: { type: 'STRING' },
          amount: { type: 'INTEGER' },
          paymentMethod: { type: 'STRING' },
          suggestedCategoryId: { type: 'STRING' },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                qty: { type: 'INTEGER' },
                price: { type: 'INTEGER' }
              },
              required: ['name', 'qty', 'price']
            }
          }
        },
        required: ['amount', 'items']
      }
    }
  };

  var models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  for (var i = 0; i < models.length; i++) {
    var model = models[i];
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      var parsedBody = JSON.parse(res.getContentText() || '{}');
      var candText = parsedBody.candidates && parsedBody.candidates[0] && parsedBody.candidates[0].content && parsedBody.candidates[0].content.parts && parsedBody.candidates[0].content.parts[0] ? parsedBody.candidates[0].content.parts[0].text : '{}';
      return { ok: true, modelUsed: model, data: extractJsonFromGeminiText(candText) };
    }
    if ((code !== 429 && code !== 404 && code !== 400) || i === models.length - 1) {
      return { ok: false, error: 'Gagal memanggil Gemini Vision ' + model + ' (' + code + ').' };
    }
  }
  return { ok: false, error: 'Gagal memproses foto struk.' };
}

function replaceSheetRows(sheet, headers, rows) {
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground('#1B8A4B');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setFontWeight('bold');
  sheet.setFrozenRows(1);

  if (rows && rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function writeSnapshot(ss, data) {
  var wallets = data.wallets || [];
  var categories = data.categories || [];
  var transactions = data.transactions || [];
  var goals = data.goals || [];
  var budgets = data.budgets || [];
  var recurring = data.recurring || [];
  var debts = data.debts || [];

  var catMap = {};
  categories.forEach(function(c) { catMap[c.id] = c.name; });
  var walMap = {};
  wallets.forEach(function(w) { walMap[w.id] = w.name; });

  replaceSheetRows(
    ss.getSheetByName('Transaksi'),
    ['ID', 'Tanggal', 'Waktu', 'Tipe', 'Judul', 'Metode', 'ID_Kategori', 'Kategori', 'ID_Dompet', 'Dompet', 'ID_Tujuan', 'Dompet_Tujuan', 'Nominal', 'Catatan', 'Diperbarui', 'Rincian_Barang'],
    transactions.map(function(tx) {
      var itemsJson = '';
      try { itemsJson = tx.items && tx.items.length ? JSON.stringify(tx.items) : ''; } catch (e) {}
      return [
        tx.id, tx.date, tx.time, tx.type,
        tx.title || '', tx.paymentMethod || '',
        tx.categoryId, catMap[tx.categoryId] || (tx.type === 'transfer' ? 'Transfer' : tx.categoryId),
        tx.walletId, walMap[tx.walletId] || tx.walletId,
        tx.toWalletId || '', tx.toWalletId ? (walMap[tx.toWalletId] || tx.toWalletId) : '',
        Number(tx.amount || 0), tx.note || '', tx.updatedAt || '', itemsJson
      ];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Dompet'),
    ['ID', 'Nama_Dompet', 'Tipe', 'Saldo_Awal', 'Sembunyikan_Saldo_Utama', 'Warna', 'Catatan'],
    wallets.map(function(w) {
      return [w.id, w.name, w.type, Number(w.initialBalance || 0), Boolean(w.excludeFromSpendable), w.color || '#16A34A', w.note || ''];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Target_Tabungan'),
    ['ID', 'Nama_Target', 'Target_Nominal', 'Terkumpul', 'Tenggat', 'ID_Dompet', 'Warna', 'Catatan'],
    goals.map(function(g) {
      return [g.id, g.name, Number(g.targetAmount || 0), Number(g.currentAmount || 0), g.deadline || '', g.walletId || '', g.color || '#16A34A', g.note || ''];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Anggaran'),
    ['ID', 'ID_Kategori', 'Kategori', 'Batas_Bulanan'],
    budgets.map(function(b) {
      return [b.id, b.categoryId, catMap[b.categoryId] || b.categoryId, Number(b.limitAmount || 0)];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Rutin'),
    ['ID', 'Judul', 'Tipe', 'Nominal', 'ID_Kategori', 'ID_Dompet', 'Frekuensi', 'Tanggal_Jatuh_Tempo', 'Periode_Terakhir', 'Catatan'],
    recurring.map(function(r) {
      return [r.id, r.title, r.type, Number(r.amount || 0), r.categoryId, r.walletId, r.frequency, Number(r.dueDay || 1), r.lastLoggedPeriod || '', r.note || ''];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Utang_Piutang'),
    ['ID', 'Jenis', 'Nama_Pihak', 'Total_Nominal', 'Sudah_Dibayar', 'Jatuh_Tempo', 'ID_Dompet', 'Catatan'],
    debts.map(function(d) {
      return [d.id, d.kind, d.personName, Number(d.totalAmount || 0), Number(d.paidAmount || 0), d.dueDate || '', d.walletId || '', d.note || ''];
    })
  );

  replaceSheetRows(
    ss.getSheetByName('Kategori'),
    ['ID', 'Nama_Kategori', 'Tipe', 'Ikon', 'Warna'],
    categories.map(function(c) {
      return [c.id, c.name, c.type, c.icon, c.color];
    })
  );
}

function sheetToObjects(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[0]) continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    rows.push(obj);
  }
  return rows;
}

function readSnapshot(ss) {
  return {
    transactions: sheetToObjects(ss.getSheetByName('Transaksi')).map(function(r) {
      var parsedItems = undefined;
      if (r.Rincian_Barang) {
        try {
          var arr = JSON.parse(String(r.Rincian_Barang));
          if (Array.isArray(arr) && arr.length > 0) parsedItems = arr;
        } catch (e) {}
      }
      return {
        id: String(r.ID),
        date: String(r.Tanggal).slice(0, 10),
        time: String(r.Waktu || '00:00').slice(0, 5),
        type: String(r.Tipe || 'expense'),
        title: r.Judul ? String(r.Judul) : undefined,
        paymentMethod: r.Metode ? String(r.Metode) : undefined,
        categoryId: String(r.ID_Kategori || ''),
        walletId: String(r.ID_Dompet || ''),
        toWalletId: r.ID_Tujuan ? String(r.ID_Tujuan) : undefined,
        amount: Number(r.Nominal || 0),
        note: String(r.Catatan || ''),
        items: parsedItems,
        syncStatus: 'synced',
        updatedAt: String(r.Diperbarui || new Date().toISOString())
      };
    }),
    wallets: sheetToObjects(ss.getSheetByName('Dompet')).map(function(r) {
      return {
        id: String(r.ID),
        name: String(r.Nama_Dompet),
        type: String(r.Tipe || 'cash'),
        initialBalance: Number(r.Saldo_Awal || 0),
        excludeFromSpendable: Boolean(r.Sembunyikan_Saldo_Utama),
        color: String(r.Warna || '#16A34A'),
        note: String(r.Catatan || '')
      };
    }),
    goals: sheetToObjects(ss.getSheetByName('Target_Tabungan')).map(function(r) {
      return {
        id: String(r.ID),
        name: String(r.Nama_Target),
        targetAmount: Number(r.Target_Nominal || 0),
        currentAmount: Number(r.Terkumpul || 0),
        deadline: String(r.Tenggat || '').slice(0, 10),
        walletId: String(r.ID_Dompet || ''),
        color: String(r.Warna || '#16A34A'),
        note: String(r.Catatan || ''),
        deposits: []
      };
    }),
    budgets: sheetToObjects(ss.getSheetByName('Anggaran')).map(function(r) {
      return {
        id: String(r.ID),
        categoryId: String(r.ID_Kategori),
        limitAmount: Number(r.Batas_Bulanan || 0)
      };
    }),
    recurring: sheetToObjects(ss.getSheetByName('Rutin')).map(function(r) {
      return {
        id: String(r.ID),
        title: String(r.Judul),
        type: String(r.Tipe || 'expense'),
        amount: Number(r.Nominal || 0),
        categoryId: String(r.ID_Kategori),
        walletId: String(r.ID_Dompet),
        frequency: String(r.Frekuensi || 'monthly'),
        dueDay: Number(r.Tanggal_Jatuh_Tempo || 1),
        lastLoggedPeriod: String(r.Periode_Terakhir || ''),
        note: String(r.Catatan || '')
      };
    }),
    debts: sheetToObjects(ss.getSheetByName('Utang_Piutang')).map(function(r) {
      return {
        id: String(r.ID),
        kind: String(r.Jenis || 'debt'),
        personName: String(r.Nama_Pihak),
        totalAmount: Number(r.Total_Nominal || 0),
        paidAmount: Number(r.Sudah_Dibayar || 0),
        dueDate: String(r.Jatuh_Tempo || '').slice(0, 10),
        walletId: String(r.ID_Dompet || ''),
        note: String(r.Catatan || ''),
        payments: []
      };
    }),
    categories: sheetToObjects(ss.getSheetByName('Kategori')).map(function(r) {
      return {
        id: String(r.ID),
        name: String(r.Nama_Kategori),
        type: String(r.Tipe || 'expense'),
        icon: String(r.Ikon || 'coins'),
        color: String(r.Warna || '#16A34A')
      };
    })
  };
}
`;
