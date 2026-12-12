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
    .addItem('Tes Koneksi AI (Gemini / ChatGPT / Claude)', 'tesKoneksiGemini')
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
      var providers = resolveAiProviders();
      var providerLabels = providers.map(function(p) {
        return p.type === 'openai' ? 'ChatGPT' : p.type === 'claude' ? 'Claude' : 'Gemini AI';
      });
      return jsonOut({
        ok: true,
        service: 'FinansialQuu Spreadsheet Bridge',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        hasGeminiKey: providers.length > 0,
        aiProviders: providerLabels,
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

    if (action === 'test_gemini' || action === 'test_ai') {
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

    if (action === 'gemini_parse' || action === 'ai_parse') {
      return jsonOut(handleAppsScriptGeminiParse(body));
    }

    if (action === 'gemini_scan_receipt' || action === 'ai_scan_receipt') {
      return jsonOut(handleAppsScriptGeminiReceiptScan(body));
    }

    if (action === 'test_gemini' || action === 'gemini_test' || action === 'test_ai') {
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

function classifyAiKeyType(rawKey) {
  var key = String(rawKey || '').trim();
  if (!key) return '';
  if (key.indexOf('sk-ant-') === 0) return 'claude';
  if (key.indexOf('sk-') === 0) return 'openai';
  return 'gemini';
}

function resolveAiProviders() {
  var props = PropertiesService.getScriptProperties();
  var list = [];
  var seen = {};

  function pushKey(forcedType, rawKey) {
    var key = String(rawKey || '').trim();
    if (!key) return;
    var type = forcedType || classifyAiKeyType(key);
    if (!type) return;
    var sig = type + ':' + key;
    if (seen[sig]) return;
    seen[sig] = true;
    list.push({ type: type, apiKey: key });
  }

  pushKey('', props.getProperty('AI_API_KEY'));
  pushKey('', props.getProperty('GEMINI_API_KEY'));
  pushKey('openai', props.getProperty('OPENAI_API_KEY'));
  pushKey('claude', props.getProperty('ANTHROPIC_API_KEY'));
  pushKey('claude', props.getProperty('CLAUDE_API_KEY'));

  return list;
}

function buildModelPayload(basePayload, model) {
  var cloned = JSON.parse(JSON.stringify(basePayload || {}));
  if (cloned.generationConfig && model.indexOf('gemini-4-') === 0) {
    delete cloned.generationConfig.temperature;
  }
  return cloned;
}

function callGeminiProvider(apiKey, req, preferredModels) {
  var isAqKey = apiKey.indexOf('AQ.') === 0;
  var defaultModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  var models = (Array.isArray(preferredModels) && preferredModels.length > 0) ? preferredModels : defaultModels;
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

  var userParts = [{ text: req.userText }];
  if (req.imageBase64) {
    userParts.push({
      inlineData: {
        mimeType: req.mimeType || 'image/jpeg',
        data: req.imageBase64
      }
    });
  }

  var genConfig = {
    responseMimeType: 'application/json',
    temperature: typeof req.temperature === 'number' ? req.temperature : 0.1
  };
  if (req.responseSchema) {
    genConfig.responseSchema = req.responseSchema;
  }

  var basePayload = {
    systemInstruction: { parts: [{ text: req.systemText }] },
    contents: [{ role: 'user', parts: userParts }],
    generationConfig: genConfig
  };

  var endpointErrors = [];

  for (var e = 0; e < endpoints.length; e++) {
    var ep = endpoints[e];
    var epLastErr = '';
    var sawTransient503 = false;
    for (var i = 0; i < models.length; i++) {
      var model = String(models[i] || '').trim();
      if (!model) continue;
      var url = ep.buildUrl(model);
      var modelPayload = buildModelPayload(basePayload, model);

      var res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: {
          'x-goog-api-key': apiKey
        },
        payload: JSON.stringify(modelPayload),
        muteHttpExceptions: true
      });
      var code = res.getResponseCode();
      var rawResText = res.getContentText() || '{}';

      if (code >= 200 && code < 300) {
        var parsedBody = JSON.parse(rawResText);
        var candText = parsedBody.candidates && parsedBody.candidates[0] && parsedBody.candidates[0].content && parsedBody.candidates[0].content.parts && parsedBody.candidates[0].content.parts[0] ? parsedBody.candidates[0].content.parts[0].text : '{}';
        return { ok: true, keyMode: 'Gemini AI · ' + ep.label, data: extractJsonFromGeminiText(candText) };
      }

      var errDetail = '';
      try {
        var errObj = JSON.parse(rawResText);
        if (errObj && errObj.error && errObj.error.message) {
          errDetail = ' - ' + errObj.error.message;
        }
      } catch (errParse) {}

      epLastErr = 'Gemini AI [' + ep.label + '] (' + code + ')' + errDetail;
      if (code === 503 || code === 500 || code === 502 || code === 504 || code === 429) {
        sawTransient503 = true;
      }

      var isKeyRejected = code === 401 || code === 403 || (code === 400 && /API key not valid|API_KEY_INVALID/i.test(errDetail));
      if (isKeyRejected) {
        break;
      }

      var isRetryableAcrossModels =
        code === 503 ||
        code === 500 ||
        code === 502 ||
        code === 504 ||
        code === 429 ||
        code === 404 ||
        code === 400;

      if (!isRetryableAcrossModels) {
        return { ok: false, keyMode: ep.label, error: 'Gagal memanggil ' + epLastErr };
      }
    }

    if (sawTransient503) {
      Utilities.sleep(900);
      var retryModel = 'gemini-4-hydrogen';
      var retryRes = UrlFetchApp.fetch(ep.buildUrl(retryModel), {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-goog-api-key': apiKey },
        payload: JSON.stringify(buildModelPayload(basePayload, retryModel)),
        muteHttpExceptions: true
      });
      var retryCode = retryRes.getResponseCode();
      var retryText = retryRes.getContentText() || '{}';
      if (retryCode >= 200 && retryCode < 300) {
        var parsedRetry = JSON.parse(retryText);
        var candRetry = parsedRetry.candidates && parsedRetry.candidates[0] && parsedRetry.candidates[0].content && parsedRetry.candidates[0].content.parts && parsedRetry.candidates[0].content.parts[0] ? parsedRetry.candidates[0].content.parts[0].text : '{}';
        return { ok: true, keyMode: 'Gemini AI · ' + ep.label, data: extractJsonFromGeminiText(candRetry) };
      }
    }

    if (epLastErr) {
      endpointErrors.push(epLastErr);
    }
  }
  return { ok: false, error: endpointErrors.join(' | ') || 'Gemini AI tidak merespons.' };
}

function callOpenAiProvider(apiKey, req) {
  var models = ['gpt-4o-mini', 'gpt-4o'];
  var userContent = req.imageBase64
    ? [
        { type: 'text', text: req.userText },
        {
          type: 'image_url',
          image_url: {
            url: 'data:' + (req.mimeType || 'image/jpeg') + ';base64,' + req.imageBase64,
            detail: 'high'
          }
        }
      ]
    : req.userText;

  var lastErr = '';
  for (var i = 0; i < models.length; i++) {
    var model = models[i];
    var res = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'Bearer ' + apiKey
      },
      payload: JSON.stringify({
        model: model,
        temperature: typeof req.temperature === 'number' ? req.temperature : 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: req.systemText },
          { role: 'user', content: userContent }
        ]
      }),
      muteHttpExceptions: true
    });

    var code = res.getResponseCode();
    var rawText = res.getContentText() || '{}';
    if (code >= 200 && code < 300) {
      var parsed = JSON.parse(rawText);
      var msgText = parsed.choices && parsed.choices[0] && parsed.choices[0].message ? parsed.choices[0].message.content : '{}';
      return { ok: true, keyMode: 'ChatGPT · OpenAI', data: extractJsonFromGeminiText(msgText) };
    }

    var errDetail = '';
    try {
      var errObj = JSON.parse(rawText);
      if (errObj && errObj.error && errObj.error.message) {
        errDetail = ' - ' + errObj.error.message;
      }
    } catch (e) {}
    lastErr = 'ChatGPT OpenAI (' + code + ')' + errDetail;

    if (code === 401 || code === 403) {
      break;
    }
  }
  return { ok: false, error: lastErr || 'ChatGPT OpenAI tidak merespons.' };
}

function callClaudeProvider(apiKey, req) {
  var models = ['claude-haiku-4-5', 'claude-sonnet-4-5', 'claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest'];
  var userContent = req.imageBase64
    ? [
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: req.mimeType || 'image/jpeg',
            data: req.imageBase64
          }
        },
        { type: 'text', text: req.userText }
      ]
    : req.userText;

  var lastErr = '';
  for (var i = 0; i < models.length; i++) {
    var model = models[i];
    var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      payload: JSON.stringify({
        model: model,
        max_tokens: 1500,
        system: req.systemText + ' WAJIB balas HANYA dengan objek JSON valid tanpa markdown atau teks tambahan.',
        messages: [{ role: 'user', content: userContent }]
      }),
      muteHttpExceptions: true
    });

    var code = res.getResponseCode();
    var rawText = res.getContentText() || '{}';
    if (code >= 200 && code < 300) {
      var parsed = JSON.parse(rawText);
      var blocks = parsed.content || [];
      var msgText = '{}';
      for (var b = 0; b < blocks.length; b++) {
        if (blocks[b] && blocks[b].type === 'text' && blocks[b].text) {
          msgText = blocks[b].text;
          break;
        }
      }
      return { ok: true, keyMode: 'Claude · Anthropic', data: extractJsonFromGeminiText(msgText) };
    }

    var errDetail = '';
    try {
      var errObj = JSON.parse(rawText);
      if (errObj && errObj.error && errObj.error.message) {
        errDetail = ' - ' + errObj.error.message;
      }
    } catch (e) {}
    lastErr = 'Claude Anthropic (' + code + ')' + errDetail;

    if (code === 401 || code === 403) {
      break;
    }
  }
  return { ok: false, error: lastErr || 'Claude Anthropic tidak merespons.' };
}

function callUnifiedAiBridge(req, preferredGeminiModels) {
  var providers = resolveAiProviders();
  if (!providers || providers.length === 0) {
    return {
      ok: false,
      noKey: true,
      error: 'API Key AI belum diisi pada Properti Skrip Apps Script (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, atau AI_API_KEY).'
    };
  }

  var errors = [];
  for (var i = 0; i < providers.length; i++) {
    var p = providers[i];
    var res;
    if (p.type === 'openai') {
      res = callOpenAiProvider(p.apiKey, req);
    } else if (p.type === 'claude') {
      res = callClaudeProvider(p.apiKey, req);
    } else {
      res = callGeminiProvider(p.apiKey, req, preferredGeminiModels);
    }

    if (res && res.ok) {
      return res;
    }
    if (res && res.error) {
      errors.push(res.error);
    }
  }

  return {
    ok: false,
    error: 'Gagal memanggil AI: ' + (errors.join(' | ') || 'Tidak ada respons')
  };
}

function tesKoneksiGemini() {
  var result = callUnifiedAiBridge({
    systemText: 'Balas hanya dengan JSON {"status":"ok","pesan":"Koneksi AI berhasil"}',
    userText: 'Tes koneksi API key.',
    temperature: 0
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

  return callUnifiedAiBridge({
    systemText: 'Kamu asisten pencatat keuangan berbahasa Indonesia untuk FinansialQuu. Ekstrak perintah catat transaksi singkat ke JSON murni tanpa markdown dengan field: kind ("transaction"|"initial_balance"), type ("expense"|"income"|"transfer"), amount (integer), title (string), note (string), paymentMethod (string), matchedWalletId (string), suggestedWalletName (string), suggestedWalletType ("cash"|"bank"|"ewallet"|"savings"), toWalletId (string), suggestedToWalletName (string), suggestedToWalletType ("cash"|"bank"|"ewallet"|"savings"), matchedCategoryId (string), suggestedCategoryName (string), suggestedCategoryIcon (string). Aturan: Jika memindahkan dana/saldo antar dompet (misal "pindah/memindahkan dana dari seabank ke tunai", "tarik tunai seabank", "setor tunai bca"), pakai type="transfer" dengan matchedWalletId/suggestedWalletName (asal) dan toWalletId/suggestedToWalletName (tujuan). "saldo <dompet> <nominal>" atau "saldo awal <dompet> <nominal>" pakai kind="initial_balance". gopay, seabank, blu, dana, shopeepay, ovo, linkaja, jago = "ewallet"; bri, bni, btn, livin, mandiri, bca, bsi = "bank".',
    userText: promptLines,
    temperature: 0.1
  }, body.models);
}

function handleAppsScriptGeminiReceiptScan(body) {
  var base64 = String(body.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64) {
    return { ok: false, error: 'Foto struk kosong.' };
  }
  var mimeType = String(body.mimeType || 'image/jpeg');
  var expenseCats = (body.categories || []).filter(function(c) { return c.type === 'expense'; });

  return callUnifiedAiBridge({
    systemText: 'Kamu pembaca struk belanja berbahasa Indonesia untuk FinansialQuu. Analisa foto struk dan balas HANYA JSON murni dengan struktur persis: {"merchant": string, "date": "YYYY-MM-DD", "time": "HH:mm", "amount": integer, "paymentMethod": string, "suggestedCategoryId": string, "items": [{"name": string, "qty": integer, "price": integer}]}. Aturan PENTING: (1) amount HARUS Grand Total belanja sebenarnya yang dibayar (rupiah bulat positif, BUKAN uang tunai/bayar, kembalian, subtotal, nomor struk, NPWP, atau barcode). (2) items berisi daftar barang belanjaan yang terlihat jelas pada struk: name (nama barang rapi, gabungkan bila struk memecah nama dan baris qty x harga), qty (jumlah bulat minimal 1), price (total harga akhir baris item tersebut dalam rupiah bulat positif). (3) Jangan mengarang atau menebak barang yang tidak ada di struk.',
    userText: 'Analisa foto struk belanja ini. Kategori pengeluaran tersedia: ' + JSON.stringify(expenseCats),
    imageBase64: base64,
    mimeType: mimeType,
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
  }, body.models);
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
