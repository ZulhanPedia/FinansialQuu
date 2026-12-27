export const FINANSIALKU_APPS_SCRIPT = `// ============================================================================
// FinansialQuu - Google Apps Script Bridge (Spreadsheet Pribadi)
// ============================================================================
// Cara Pasang (1-2 Menit):
// 1. Buat Google Spreadsheet baru di Google Drive Anda.
// 2. Buka menu Ekstensi -> Apps Script.
// 3. Hapus semua kode bawaan, tempel seluruh kode ini, lalu Simpan (Ctrl+S).
// 4. Pada mode Spreadsheet Pribadi, ubah SECRET_PIN agar sama dengan PIN di HP.
//    (Untuk Spreadsheet Induk / Master, SERVER_MODE otomatis bernilai 'master').
// 5. Klik Terapkan (Deploy) -> Deployment Baru (New deployment)
//    - Jenis: Aplikasi Web (Web app)
//    - Jalankan sebagai (Execute as): Saya (Me)
//    - Yang memiliki akses (Who has access): Siapa saja (Anyone)
// 6. Salin URL Web App (/exec) yang muncul dan tempel ke menu Google Sheets.
// ============================================================================

var SERVER_MODE = 'personal';
var SECRET_PIN = 'FIN2026';
var MASTER_FOLDER_NAME = 'FinansialQuu_Users';
var TIMEZONE = 'Asia/Jakarta';
var CURRENCY_FMT = '"Rp "#,##0';

function onOpen() {
  var ui = SpreadsheetApp.getUi().createMenu('FinansialQuu');
  if (SERVER_MODE === 'master') {
    ui.addItem('Siapkan Tab Daftar User (Master)', 'ensureMasterSetup');
  } else {
    ui.addItem('Siapkan Semua Tab & Dashboard', 'ensureAllSheets');
    ui.addItem('Perbarui Dashboard Utama', 'refreshDashboardNow');
  }
  ui.addItem('Tes Koneksi AI (Gemini / ChatGPT / Claude)', 'tesKoneksiGemini').addToUi();
}

function refreshDashboardNow() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheets(ss);
  var snapshot = readSnapshot(ss);
  buildDashboardSheet(ss, snapshot);
}

function ensureMasterSetup() {
  ensureMasterUsersSheet(SpreadsheetApp.getActiveSpreadsheet());
}

function applySheetProtection(sheet, desc, warningOnly) {
  try {
    var existing = sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    if (existing && existing.length > 0) return;
    var protection = sheet.protect().setDescription(desc || 'Terkunci - FinansialQuu');
    protection.setWarningOnly(Boolean(warningOnly));
    if (!warningOnly) {
      try {
        var me = Session.getEffectiveUser();
        var myEmail = me ? String(me.getEmail() || '').toLowerCase() : '';
        if (myEmail) {
          protection.addEditor(me);
        }
        var editors = protection.getEditors();
        for (var i = 0; i < editors.length; i++) {
          var edEmail = String(editors[i].getEmail() || '').toLowerCase();
          if (myEmail && edEmail !== myEmail) {
            protection.removeEditor(editors[i]);
          }
        }
      } catch (edErr) {}
      if (protection.canDomainEdit()) {
        protection.setDomainEdit(false);
      }
    }
  } catch (err) {}
}

function computeServerKeyHash(clientAuthHash) {
  var raw = String(clientAuthHash || '').trim();
  if (!raw) return '';
  var pepper = '';
  try {
    var props = PropertiesService.getScriptProperties();
    pepper = String(props.getProperty('AUTH_PEPPER') || '').trim();
    if (!pepper) {
      pepper = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      props.setProperty('AUTH_PEPPER', pepper);
    }
  } catch (propErr) {
    return raw;
  }

  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    'fq_srv_pepper::' + pepper + '::' + raw,
    Utilities.Charset.UTF_8
  );
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var b = (digest[i] + 256) % 256;
    hex += ('0' + b.toString(16)).slice(-2);
  }
  return 'srv_' + hex;
}

function grantOwnerOnlyUserViewer(targetSs, userEmail) {
  var email = String(userEmail || '').trim().toLowerCase();
  try {
    var file = DriveApp.getFileById(targetSs.getId());
    file.setShareableByEditors(false);
  } catch (shareErr) {}

  if (!email || email.indexOf('@') === -1) return;
  try {
    var viewers = targetSs.getViewers();
    for (var i = 0; i < viewers.length; i++) {
      if (String(viewers[i].getEmail() || '').trim().toLowerCase() === email) {
        return;
      }
    }
    targetSs.addViewer(email);
  } catch (viewerErr) {}
}

function ensureMasterUsersSheet(masterSs) {
  var ss = masterSs || SpreadsheetApp.getActiveSpreadsheet();
  var headers = [
    'Username',
    'Nama_Lengkap',
    'Email',
    'Kunci_Hash',
    'ID_Spreadsheet',
    'Link_Spreadsheet',
    'Tanggal_Daftar',
    'Terakhir_Aktif',
    'Status'
  ];
  var sheet = ss.getSheetByName('Daftar_User');
  if (!sheet) {
    sheet = ss.insertSheet('Daftar_User');
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#2563EB');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.getRange(2, 4, Math.max(sheet.getMaxRows() - 1, 1), 1).setNumberFormat('@');
  }
  applySheetProtection(sheet, 'Daftar User Terlindungi - FinansialQuu', true);
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    ss.deleteSheet(sheet1);
  }
  return sheet;
}

function ensureAllSheets(targetSs) {
  var ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  var specs = [
    {
      name: 'Transaksi',
      headers: ['ID', 'Tanggal', 'Waktu', 'Tipe', 'Judul', 'Metode', 'ID_Kategori', 'Kategori', 'ID_Dompet', 'Dompet', 'ID_Tujuan', 'Dompet_Tujuan', 'Nominal', 'Catatan', 'Diperbarui', 'Rincian_Barang'],
      currencyCols: [13],
      headerColor: '#1E3A5F'
    },
    {
      name: 'Dompet',
      headers: ['ID', 'Nama_Dompet', 'Tipe', 'Saldo_Awal', 'Sembunyikan_Saldo_Utama', 'Warna', 'Catatan'],
      currencyCols: [4],
      headerColor: '#0D9488'
    },
    {
      name: 'Target_Tabungan',
      headers: ['ID', 'Nama_Target', 'Target_Nominal', 'Terkumpul', 'Tenggat', 'ID_Dompet', 'Warna', 'Catatan'],
      currencyCols: [3, 4],
      headerColor: '#1B8A4B'
    },
    {
      name: 'Anggaran',
      headers: ['ID', 'ID_Kategori', 'Kategori', 'Batas_Bulanan'],
      currencyCols: [4],
      headerColor: '#1E3A5F'
    },
    {
      name: 'Rutin',
      headers: ['ID', 'Judul', 'Tipe', 'Nominal', 'ID_Kategori', 'ID_Dompet', 'Frekuensi', 'Tanggal_Jatuh_Tempo', 'Periode_Terakhir', 'Catatan'],
      currencyCols: [4],
      headerColor: '#1E3A5F'
    },
    {
      name: 'Utang_Piutang',
      headers: ['ID', 'Jenis', 'Nama_Pihak', 'Total_Nominal', 'Sudah_Dibayar', 'Jatuh_Tempo', 'ID_Dompet', 'Catatan'],
      currencyCols: [4, 5],
      headerColor: '#DC2626'
    },
    {
      name: 'Kategori',
      headers: ['ID', 'Nama_Kategori', 'Tipe', 'Ikon', 'Warna'],
      currencyCols: [],
      headerColor: '#334155'
    }
  ];

  // Siapkan tab Dashboard Utama di posisi pertama (tanpa grafik)
  var dashSheet = ss.getSheetByName('Dashboard Utama');
  if (!dashSheet) {
    dashSheet = ss.insertSheet('Dashboard Utama', 0);
    buildDashboardSheet(ss, { wallets: [], categories: [], transactions: [] });
  } else {
    try {
      ss.setActiveSheet(dashSheet);
      ss.moveActiveSheet(1);
    } catch (mvErr) {}
    applySheetProtection(dashSheet, 'Laporan Terkunci - FinansialQuu', false);
  }

  specs.forEach(function(spec) {
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) {
      sheet = ss.insertSheet(spec.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers]);
      var headerRange = sheet.getRange(1, 1, 1, spec.headers.length);
      headerRange.setBackground(spec.headerColor || '#1E3A5F');
      headerRange.setFontColor('#FFFFFF');
      headerRange.setFontWeight('bold');
      headerRange.setVerticalAlignment('middle');
      sheet.setRowHeight(1, 28);
      sheet.setFrozenRows(1);
    }
    spec.currencyCols.forEach(function(colIdx) {
      sheet.getRange(2, colIdx, Math.max(sheet.getMaxRows() - 1, 1), 1).setNumberFormat(CURRENCY_FMT);
    });
    applySheetProtection(sheet, 'Tab Data Terkunci - FinansialQuu', false);
  });

  // Hapus Sheet1 bawaan jika kosong dan tab FinansialQuu sudah ada
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    ss.deleteSheet(sheet1);
  }
}

function getOrCreateMasterFolder() {
  var folders = DriveApp.getFoldersByName(MASTER_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(MASTER_FOLDER_NAME);
}

function normalizeUserIdentity(userInfo) {
  var info = userInfo || {};
  var rawUsername = String(info.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  var email = String(info.email || '').trim().toLowerCase();
  var identifier = String(info.identifier || '').trim().toLowerCase();
  var name = String(info.name || '').trim();
  var authHash = String(info.authHash || '').trim();

  if (!rawUsername && email && email.indexOf('@') > 0) {
    rawUsername = email.split('@')[0].replace(/[^a-z0-9._-]/g, '');
  }
  if (!rawUsername && identifier && identifier.indexOf('@') === -1) {
    rawUsername = identifier.replace(/[^a-z0-9._-]/g, '');
  }
  if (!email && identifier && identifier.indexOf('@') > 0) {
    email = identifier;
  }
  if (!rawUsername && name) {
    rawUsername = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }

  return {
    username: rawUsername,
    email: email,
    identifier: identifier || rawUsername || email,
    name: name || rawUsername || 'Pengguna FinansialQuu',
    authHash: authHash
  };
}

function getOrCreateUserRoom(masterSs, userInfo, allowCreate, strictRegister) {
  var idInfo = normalizeUserIdentity(userInfo);
  if (!idInfo.authHash) {
    return {
      ok: false,
      authError: true,
      error: 'Kunci login terproteksi belum tersedia. Silakan masuk ulang di aplikasi.'
    };
  }
  if (!idInfo.username && !idInfo.email && !idInfo.identifier) {
    return {
      ok: false,
      authError: true,
      error: 'Username atau Email akun wajib diisi untuk membuka ruangan Spreadsheet.'
    };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var usersSheet = ensureMasterUsersSheet(masterSs);
    var values = usersSheet.getDataRange().getValues();
    var nowStr = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    var expectedServerHash = computeServerKeyHash(idInfo.authHash);

    var matchedRowIdx = -1;
    for (var i = 1; i < values.length; i++) {
      var rUser = String(values[i][0] || '').trim().toLowerCase();
      var rEmail = String(values[i][2] || '').trim().toLowerCase();
      if (!rUser && !rEmail) continue;

      var matchesByUsername = idInfo.username && rUser && rUser === idInfo.username;
      var matchesByEmail = idInfo.email && rEmail && rEmail === idInfo.email;
      var matchesByIdentifier =
        idInfo.identifier &&
        ((rUser && rUser === idInfo.identifier) || (rEmail && rEmail === idInfo.identifier));

      if (matchesByUsername || matchesByEmail || matchesByIdentifier) {
        matchedRowIdx = i;
        break;
      }
    }

    if (matchedRowIdx !== -1) {
      var row = values[matchedRowIdx];
      var rowNum = matchedRowIdx + 1;
      var storedHash = String(row[3] || '').trim();
      var storedName = String(row[1] || '').trim() || idInfo.name;
      var storedUsername = String(row[0] || '').trim() || idInfo.username;
      var storedEmail = String(row[2] || '').trim() || idInfo.email;
      var storedSsId = String(row[4] || '').trim();

      var hashValid = false;
      var needsHashUpgrade = false;
      if (!storedHash) {
        hashValid = true;
        needsHashUpgrade = true;
      } else if (storedHash === expectedServerHash) {
        hashValid = true;
      } else if (storedHash.indexOf('srv_') !== 0 && storedHash === idInfo.authHash) {
        hashValid = true;
        needsHashUpgrade = true;
      }

      if (!hashValid) {
        return {
          ok: false,
          authError: true,
          error: strictRegister
            ? 'Username atau Email sudah terdaftar. Silakan masuk memakai kata sandi akun tersebut.'
            : 'Kata sandi tidak cocok dengan akun yang tersimpan di Spreadsheet Induk.'
        };
      }

      if (strictRegister) {
        return {
          ok: false,
          authError: true,
          error: 'Username atau Email sudah terdaftar di Spreadsheet Induk. Silakan pilih tab Masuk.'
        };
      }

      var targetSs = null;
      if (storedSsId) {
        try {
          targetSs = SpreadsheetApp.openById(storedSsId);
        } catch (openErr) {
          targetSs = null;
        }
      }

      if (!targetSs) {
        if (!allowCreate) {
          return {
            ok: false,
            notFound: true,
            error: 'Ruangan Spreadsheet milik akun ini belum ditemukan.'
          };
        }
        var recreatedTitle = 'FinansialQuu - ' + storedName + ' (@' + storedUsername + ')';
        targetSs = SpreadsheetApp.create(recreatedTitle);
        try {
          var folder = getOrCreateMasterFolder();
          var file = DriveApp.getFileById(targetSs.getId());
          folder.addFile(file);
          DriveApp.getRootFolder().removeFile(file);
        } catch (moveErr) {}
        ensureAllSheets(targetSs);
        usersSheet.getRange(rowNum, 5).setValue(targetSs.getId());
        usersSheet.getRange(rowNum, 6).setValue(targetSs.getUrl());
      } else {
        ensureAllSheets(targetSs);
      }

      grantOwnerOnlyUserViewer(targetSs, storedEmail || idInfo.email);

      if (needsHashUpgrade) {
        usersSheet.getRange(rowNum, 4).setNumberFormat('@').setValue(expectedServerHash);
      }
      if (idInfo.name && idInfo.name !== 'Pengguna FinansialQuu' && !String(row[1] || '').trim()) {
        usersSheet.getRange(rowNum, 2).setValue(idInfo.name);
        storedName = idInfo.name;
      }
      if (idInfo.email && !String(row[2] || '').trim()) {
        usersSheet.getRange(rowNum, 3).setValue(idInfo.email);
        storedEmail = idInfo.email;
      }
      usersSheet.getRange(rowNum, 8).setValue(nowStr);

      return {
        ok: true,
        created: false,
        targetSs: targetSs,
        spreadsheetId: targetSs.getId(),
        spreadsheetUrl: targetSs.getUrl(),
        spreadsheetName: targetSs.getName(),
        user: {
          username: storedUsername,
          name: storedName,
          email: storedEmail
        }
      };
    }

    if (!allowCreate) {
      return {
        ok: false,
        notFound: true,
        error: 'Akun belum terdaftar di Spreadsheet Induk. Silakan Daftar Baru terlebih dahulu.'
      };
    }

    var finalUsername = idInfo.username || ('user_' + new Date().getTime());
    var roomName = 'FinansialQuu - ' + idInfo.name + ' (@' + finalUsername + ')';
    var newSs = SpreadsheetApp.create(roomName);
    try {
      var targetFolder = getOrCreateMasterFolder();
      var newFile = DriveApp.getFileById(newSs.getId());
      targetFolder.addFile(newFile);
      DriveApp.getRootFolder().removeFile(newFile);
    } catch (driveErr) {}

    ensureAllSheets(newSs);
    grantOwnerOnlyUserViewer(newSs, idInfo.email);

    var nextRow = usersSheet.getLastRow() + 1;
    usersSheet.getRange(nextRow, 1, 1, 9).setValues([[
      finalUsername,
      idInfo.name,
      idInfo.email,
      expectedServerHash,
      newSs.getId(),
      newSs.getUrl(),
      nowStr,
      nowStr,
      'Aktif'
    ]]);
    usersSheet.getRange(nextRow, 4).setNumberFormat('@');

    return {
      ok: true,
      created: true,
      targetSs: newSs,
      spreadsheetId: newSs.getId(),
      spreadsheetUrl: newSs.getUrl(),
      spreadsheetName: newSs.getName(),
      user: {
        username: finalUsername,
        name: idInfo.name,
        email: idInfo.email
      }
    };
  } finally {
    lock.releaseLock();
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

function buildProviderLabels() {
  var providers = resolveAiProviders();
  var labels = providers.map(function(p) {
    return p.type === 'openai' ? 'ChatGPT' : p.type === 'claude' ? 'Claude' : 'Gemini AI';
  });
  return {
    hasGeminiKey: providers.length > 0,
    aiProviders: labels
  };
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    if (!verifyPin(params.pin)) {
      return jsonOut({ ok: false, error: 'PIN Keamanan Script tidak cocok.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = params.action || 'ping';

    if (SERVER_MODE === 'master') {
      ensureMasterUsersSheet(ss);
    } else {
      ensureAllSheets(ss);
    }

    if (action === 'ping') {
      var aiMeta = buildProviderLabels();
      return jsonOut({
        ok: true,
        mode: SERVER_MODE,
        service: SERVER_MODE === 'master'
          ? 'FinansialQuu Master Spreadsheet Bridge'
          : 'FinansialQuu Spreadsheet Bridge',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        hasGeminiKey: aiMeta.hasGeminiKey,
        aiProviders: aiMeta.aiProviders,
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'pull_all') {
      if (SERVER_MODE === 'master') {
        return jsonOut({
          ok: false,
          error: 'Mode Spreadsheet Induk wajib mengambil data lewat POST agar identitas akun tetap terlindungi.'
        });
      }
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

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = body.action || 'sync_snapshot';

    if (SERVER_MODE === 'master') {
      ensureMasterUsersSheet(ss);
    } else {
      ensureAllSheets(ss);
    }

    if (action === 'ping') {
      var aiInfo = buildProviderLabels();
      if (SERVER_MODE === 'master' && body.user && body.user.authHash) {
        var checkedRoom = getOrCreateUserRoom(ss, body.user, false, false);
        if (checkedRoom.ok) {
          return jsonOut({
            ok: true,
            mode: 'master',
            spreadsheetName: checkedRoom.spreadsheetName,
            spreadsheetUrl: checkedRoom.spreadsheetUrl,
            user: checkedRoom.user,
            hasGeminiKey: aiInfo.hasGeminiKey,
            aiProviders: aiInfo.aiProviders,
            timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
          });
        }
        if (checkedRoom.authError) {
          return jsonOut(checkedRoom);
        }
      }
      return jsonOut({
        ok: true,
        mode: SERVER_MODE,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        hasGeminiKey: aiInfo.hasGeminiKey,
        aiProviders: aiInfo.aiProviders,
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'register_user') {
      if (SERVER_MODE !== 'master') {
        return jsonOut({
          ok: true,
          mode: 'personal',
          spreadsheetName: ss.getName(),
          spreadsheetUrl: ss.getUrl()
        });
      }
      var regRoom = getOrCreateUserRoom(ss, body.user, true, true);
      if (!regRoom.ok) {
        return jsonOut(regRoom);
      }
      return jsonOut({
        ok: true,
        mode: 'master',
        created: regRoom.created,
        spreadsheetName: regRoom.spreadsheetName,
        spreadsheetUrl: regRoom.spreadsheetUrl,
        user: regRoom.user,
        message: 'Akun & ruangan 7 tab berhasil disiapkan di Google Drive.'
      });
    }

    if (action === 'login_user') {
      if (SERVER_MODE !== 'master') {
        return jsonOut({
          ok: false,
          error: 'Verifikasi akun jarak jauh hanya tersedia pada Spreadsheet Induk.'
        });
      }
      var loginRoom = getOrCreateUserRoom(ss, body.user, false, false);
      if (!loginRoom.ok) {
        return jsonOut(loginRoom);
      }
      return jsonOut({
        ok: true,
        mode: 'master',
        spreadsheetName: loginRoom.spreadsheetName,
        spreadsheetUrl: loginRoom.spreadsheetUrl,
        user: loginRoom.user
      });
    }

    if (action === 'sync_snapshot') {
      var targetWriteSs = ss;
      var writeUserMeta = null;
      if (SERVER_MODE === 'master') {
        var writeRoom = getOrCreateUserRoom(ss, body.user, true, false);
        if (!writeRoom.ok) {
          return jsonOut(writeRoom);
        }
        targetWriteSs = writeRoom.targetSs;
        writeUserMeta = writeRoom.user;
      }
      writeSnapshot(targetWriteSs, body.data || {});
      return jsonOut({
        ok: true,
        mode: SERVER_MODE,
        message: SERVER_MODE === 'master'
          ? 'Seluruh data tersimpan ke ruangan pribadi Anda di Google Spreadsheet.'
          : 'Seluruh data berhasil disinkronkan ke Google Spreadsheet.',
        spreadsheetName: targetWriteSs.getName(),
        spreadsheetUrl: targetWriteSs.getUrl(),
        user: writeUserMeta,
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'pull_all') {
      var targetReadSs = ss;
      if (SERVER_MODE === 'master') {
        var readRoom = getOrCreateUserRoom(ss, body.user, false, false);
        if (!readRoom.ok) {
          return jsonOut(readRoom);
        }
        targetReadSs = readRoom.targetSs;
      }
      return jsonOut({
        ok: true,
        mode: SERVER_MODE,
        spreadsheetName: targetReadSs.getName(),
        spreadsheetUrl: targetReadSs.getUrl(),
        data: readSnapshot(targetReadSs),
        timestamp: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'gemini_parse' || action === 'ai_parse') {
      return jsonOut(handleAppsScriptGeminiParse(body));
    }

    if (action === 'gemini_parse_notification' || action === 'ai_parse_notification') {
      return jsonOut(handleAppsScriptGeminiParseNotification(body));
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

function handleAppsScriptGeminiParseNotification(body) {
  var appName = String(body.appName || '').trim();
  var title = String(body.title || '').trim();
  var text = String(body.text || '').trim();
  var walletName = String(body.walletName || '').trim();
  var combined = [title, text].filter(Boolean).join(' - ').trim();
  if (!combined) {
    return { ok: false, error: 'Isi notifikasi kosong.' };
  }

  var otpRe = /\\b(?:otp|kode\\s+verifikasi|verification\\s+code|kode\\s+rahasia|kode\\s+keamanan|mpin|cvv|password|passcode|kata\\s+sandi|jangan\\s+berikan|jangan\\s+bagikan|do\\s+not\\s+share)\\b/i;
  if (otpRe.test(combined)) {
    return {
      ok: true,
      keyMode: 'local-security-filter',
      data: {
        isTransaction: false,
        classification: 'ignore',
        confidence: 'high',
        amount: 0,
        title: '',
        counterparty: '',
        categoryId: '',
        reason: 'Diblokir lokal: kata sensitif OTP/keamanan.'
      }
    };
  }

  var maskedTitle = title.replace(/\\b\\d{4,}(\\d{4})\\b/g, '****$1').slice(0, 200);
  var maskedText = text.replace(/\\b\\d{4,}(\\d{4})\\b/g, '****$1').slice(0, 600);
  var promptLines = [
    'Aplikasi sumber: ' + JSON.stringify(appName),
    walletName ? ('Dompet terpetakan: ' + JSON.stringify(walletName)) : '',
    'Judul notifikasi: ' + JSON.stringify(maskedTitle),
    'Isi notifikasi: ' + JSON.stringify(maskedText),
    'Daftar kategori tersedia: ' + JSON.stringify(body.categories || [])
  ].filter(Boolean).join('\\n');

  return callUnifiedAiBridge({
    systemText: 'Kamu classifier notifikasi m-banking & e-wallet Indonesia untuk FinansialQuu. Balas HANYA JSON murni tanpa markdown dengan field: isTransaction (boolean), classification ("income"|"expense"|"transfer"|"ignore"), confidence ("high"|"medium"|"low"), amount (integer rupiah bulat positif atau 0 jika ignore), title (string singkat rapi), counterparty (string pengirim/penerima/merchant), categoryId (string ID kategori yang cocok atau ""), reason (string alasan singkat maks 10 kata). Aturan WAJIB: isTransaction=true HANYA untuk transfer/pembayaran/topup/cashback/bonus/refund yang SUDAH BENAR-BENAR BERHASIL/MASUK/KELUAR. isTransaction=false (ignore) untuk promo, diskon, voucher, "cashback hingga", ajakan transaksi, OTP/PIN/keamanan, gagal/batal, atau info saldo tanpa mutasi. Ambil nominal transaksi, BUKAN sisa saldo/no referensi.',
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

function shortIndoDate(isoDate) {
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var s = String(isoDate || '').slice(0, 10);
  var parts = s.split('-');
  if (parts.length !== 3) return s || '-';
  var mIdx = parseInt(parts[1], 10) - 1;
  var day = parts[2];
  return day + ' ' + (months[mIdx] || parts[1]);
}

function buildProgressBarText(pct) {
  var clamped = Math.max(0, Math.min(100, Number(pct || 0)));
  var total = 14;
  var filled = Math.round((clamped / 100) * total);
  var bar = '';
  for (var i = 0; i < total; i++) {
    bar += (i < filled ? '█' : '░');
  }
  return bar;
}

function buildDashboardSheet(ss, data) {
  var dash = ss.getSheetByName('Dashboard Utama');
  if (!dash) {
    dash = ss.insertSheet('Dashboard Utama', 0);
  }

  // Hapus grafik lama jika ada (sesuai permintaan: laporan ringkas tanpa grafik)
  try {
    var existingCharts = dash.getCharts();
    for (var ch = 0; ch < existingCharts.length; ch++) {
      dash.removeChart(existingCharts[ch]);
    }
  } catch (chErr) {}

  dash.clear();
  dash.clearFormats();
  dash.setHiddenGridlines(true);

  var wallets = (data && data.wallets) ? data.wallets : [];
  var categories = (data && data.categories) ? data.categories : [];
  var transactions = (data && data.transactions) ? data.transactions : [];

  var catMap = {};
  categories.forEach(function(c) { catMap[c.id] = c.name; });
  var walMap = {};
  wallets.forEach(function(w) { walMap[w.id] = w.name; });

  var totalInitial = 0;
  wallets.forEach(function(w) { totalInitial += Number(w.initialBalance || 0); });

  var incomes = [];
  var expenses = [];
  var totalIncome = 0;
  var totalExpense = 0;

  transactions.forEach(function(tx) {
    var amt = Number(tx.amount || 0);
    if (tx.type === 'income') {
      totalIncome += amt;
      incomes.push(tx);
    } else if (tx.type === 'expense') {
      totalExpense += amt;
      expenses.push(tx);
    }
  });

  incomes.sort(function(a, b) {
    return String(b.date || '').localeCompare(String(a.date || '')) || String(b.time || '').localeCompare(String(a.time || ''));
  });
  expenses.sort(function(a, b) {
    return String(b.date || '').localeCompare(String(a.date || '')) || String(b.time || '').localeCompare(String(a.time || ''));
  });

  var netFlow = totalIncome - totalExpense;
  var endingBalance = totalInitial + netFlow;
  var expensePct = totalIncome > 0 ? Math.min(999, (totalExpense / totalIncome) * 100) : 0;
  var savingsPct = totalIncome > 0 ? Math.max(0, Math.min(100, (netFlow / totalIncome) * 100)) : 0;

  var allDates = transactions.map(function(t) { return String(t.date || '').slice(0, 10); }).filter(Boolean).sort();
  var monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var now = new Date();
  var periodeLabel = monthNames[now.getMonth()] + ' ' + now.getFullYear();
  if (allDates.length > 0) {
    var dFirst = allDates[0].split('-');
    var dLast = allDates[allDates.length - 1].split('-');
    if (dFirst.length === 3 && dLast.length === 3) {
      var m1 = monthNames[Math.max(0, parseInt(dFirst[1], 10) - 1)] || dFirst[1];
      var m2 = monthNames[Math.max(0, parseInt(dLast[1], 10) - 1)] || dLast[1];
      periodeLabel = (dFirst[0] === dLast[0] && m1 === m2)
        ? (m1 + ' ' + dFirst[0])
        : (m1 + ' ' + dFirst[0] + ' - ' + m2 + ' ' + dLast[0]);
    }
  }
  var updatedAt = Utilities.formatDate(now, TIMEZONE, 'dd/MM/yyyy HH:mm');

  // Pastikan cukup kolom (A..O = 15 kolom) & baris
  var dataRowCount = Math.max(incomes.length, expenses.length, 1);
  var minRows = Math.max(24, 13 + dataRowCount + 2);
  if (dash.getMaxColumns() < 15) {
    dash.insertColumnsAfter(dash.getMaxColumns(), 15 - dash.getMaxColumns());
  }
  if (dash.getMaxRows() < minRows) {
    dash.insertRowsAfter(dash.getMaxRows(), minRows - dash.getMaxRows());
  }

  // Lebar kolom presisi & ringkas (A margin | B..G Pemasukan | H jarak | I..N Pengeluaran | O margin)
  var widths = [
    18,  // A margin
    88,  // B Tanggal (in)
    190, // C Sumber / Keterangan (in)
    115, // D Kategori (in)
    96,  // E Metode (in)
    120, // F Jumlah (in)
    84,  // G Status (in)
    24,  // H spacer tengah
    88,  // I Tanggal (out)
    190, // J Keterangan (out)
    115, // K Kategori (out)
    96,  // L Metode (out)
    120, // M Jumlah (out)
    84,  // N Status (out)
    18   // O margin kanan
  ];
  for (var w = 0; w < widths.length; w++) {
    dash.setColumnWidth(w + 1, widths[w]);
  }

  // Latar lembut bersih seluruh kanvas laporan
  dash.getRange(1, 1, minRows, 15).setBackground('#F8FAFC').setFontFamily('Arial');
  dash.setRowHeight(1, 14);
  dash.setRowHeight(2, 34);
  dash.setRowHeight(3, 22);
  dash.setRowHeight(4, 14);
  dash.setRowHeight(5, 10);
  dash.setRowHeight(6, 22);
  dash.setRowHeight(7, 36);
  dash.setRowHeight(8, 22);
  dash.setRowHeight(9, 18);
  dash.setRowHeight(10, 26);
  dash.setRowHeight(11, 28);

  // Header Judul & Subjudul
  dash.getRange('B2:N2').merge()
    .setValue('LAPORAN KEUANGAN: PEMASUKAN & PENGELUARAN')
    .setFontSize(16)
    .setFontWeight('bold')
    .setFontColor('#0F172A')
    .setVerticalAlignment('middle');

  dash.getRange('B3:N3').merge()
    .setValue('Periode: ' + periodeLabel + '  |  Status: Berjalan  |  Diperbarui: ' + updatedAt)
    .setFontSize(10)
    .setFontColor('#64748B')
    .setVerticalAlignment('middle');

  // Helper kartu KPI bersih (tanpa grafik)
  function renderKpiCard(startCol, accentColor, softBg, labelText, valueVal, valueFormat, subText, subColor) {
    var cardRange = dash.getRange(5, startCol, 4, 3);
    cardRange.setBackground('#FFFFFF');
    cardRange.setBorder(true, true, true, true, false, false, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);
    cardRange.setBorder(null, true, null, null, false, false, accentColor, SpreadsheetApp.BorderStyle.SOLID_THICK);

    dash.getRange(6, startCol, 1, 3).merge()
      .setValue(labelText)
      .setFontSize(9)
      .setFontWeight('bold')
      .setFontColor(accentColor)
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left');

    var valCell = dash.getRange(7, startCol, 1, 3).merge()
      .setValue(valueVal)
      .setFontSize(17)
      .setFontWeight('bold')
      .setFontColor('#0F172A')
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left');
    if (valueFormat) valCell.setNumberFormat(valueFormat);

    dash.getRange(8, startCol, 1, 3).merge()
      .setValue(subText)
      .setFontSize(9)
      .setFontWeight('bold')
      .setFontColor(subColor || accentColor)
      .setBackground(softBg)
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left');
  }

  // 4 Kartu KPI sejajar di bagian atas (B..D | E..G | I..K | L..N)
  renderKpiCard(
    2, '#1B8A4B', '#ECFDF5',
    '  TOTAL PEMASUKAN',
    totalIncome, CURRENCY_FMT,
    '  ' + incomes.length + ' transaksi masuk tercatat',
    '#15803D'
  );
  renderKpiCard(
    5, '#DC2626', '#FEF2F2',
    '  TOTAL PENGELUARAN',
    totalExpense, CURRENCY_FMT,
    '  ' + expensePct.toFixed(1) + '% dari total pemasukan',
    '#B91C1C'
  );
  renderKpiCard(
    9, '#1E3A5F', '#EFF6FF',
    '  SALDO AKHIR (NET BALANCE)',
    endingBalance, CURRENCY_FMT,
    '  Selisih arus kas: ' + (netFlow >= 0 ? '+' : '-') + 'Rp ' + Math.abs(Math.round(netFlow)).toLocaleString('id-ID'),
    netFlow >= 0 ? '#166534' : '#B91C1C'
  );
  renderKpiCard(
    12, '#0D9488', '#F0FDFA',
    '  PERSENTASE TABUNGAN',
    savingsPct.toFixed(1) + '% Tersimpan', '',
    '  ' + buildProgressBarText(savingsPct),
    '#0F766E'
  );

  // Judul Bagian Tabel Kiri & Kanan
  dash.getRange('B10:G10').merge()
    .setValue('TABEL PEMASUKAN (INCOME)')
    .setFontSize(11)
    .setFontWeight('bold')
    .setFontColor('#1B8A4B')
    .setVerticalAlignment('middle');

  dash.getRange('I10:N10').merge()
    .setValue('TABEL PENGELUARAN (EXPENSES)')
    .setFontSize(11)
    .setFontWeight('bold')
    .setFontColor('#DC2626')
    .setVerticalAlignment('middle');

  // Header Tabel Pemasukan (Hijau) & Pengeluaran (Merah)
  var inHeaders = [['Tanggal', 'Sumber / Keterangan', 'Kategori', 'Metode', 'Jumlah (Rp)', 'Status']];
  dash.getRange(11, 2, 1, 6).setValues(inHeaders)
    .setBackground('#1B8A4B')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(9)
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('center');
  dash.getRange(11, 3).setHorizontalAlignment('left');

  var outHeaders = [['Tanggal', 'Keterangan', 'Kategori', 'Metode', 'Jumlah (Rp)', 'Status']];
  dash.getRange(11, 9, 1, 6).setValues(outHeaders)
    .setBackground('#DC2626')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(9)
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('center');
  dash.getRange(11, 10).setHorizontalAlignment('left');

  // Susun baris Pemasukan (batch cepat)
  var inRows = [];
  var inBgs = [];
  var inFontColors = [];
  for (var r = 0; r < dataRowCount; r++) {
    var zebraIn = (r % 2 === 1) ? '#F2FAF5' : '#FFFFFF';
    if (r < incomes.length) {
      var ti = incomes[r];
      var titleIn = ti.title || ti.note || 'Pemasukan';
      var catIn = catMap[ti.categoryId] || ti.categoryId || 'Lainnya';
      var metIn = ti.paymentMethod || walMap[ti.walletId] || '-';
      inRows.push([shortIndoDate(ti.date), titleIn, catIn, metIn, Number(ti.amount || 0), 'Selesai']);
      inBgs.push([zebraIn, zebraIn, '#EFF6FF', zebraIn, zebraIn, '#DCFCE7']);
      inFontColors.push(['#334155', '#0F172A', '#1E40AF', '#475569', '#0F172A', '#166534']);
    } else if (r === 0 && incomes.length === 0) {
      inRows.push(['-', 'Belum ada catatan pemasukan', '-', '-', 0, '-']);
      inBgs.push([zebraIn, zebraIn, zebraIn, zebraIn, zebraIn, zebraIn]);
      inFontColors.push(['#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8']);
    } else {
      inRows.push(['', '', '', '', '', '']);
      inBgs.push([zebraIn, zebraIn, zebraIn, zebraIn, zebraIn, zebraIn]);
      inFontColors.push(['#334155', '#334155', '#334155', '#334155', '#334155', '#334155']);
    }
  }

  var inDataRange = dash.getRange(12, 2, dataRowCount, 6);
  inDataRange.setValues(inRows)
    .setBackgrounds(inBgs)
    .setFontColors(inFontColors)
    .setFontSize(9)
    .setVerticalAlignment('middle');
  dash.getRange(12, 2, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 3, dataRowCount, 1).setHorizontalAlignment('left');
  dash.getRange(12, 4, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 5, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 6, dataRowCount, 1).setHorizontalAlignment('right').setNumberFormat(CURRENCY_FMT);
  dash.getRange(12, 7, dataRowCount, 1).setHorizontalAlignment('center').setFontWeight('bold');
  inDataRange.setBorder(true, true, true, true, false, true, '#D1FAE5', SpreadsheetApp.BorderStyle.SOLID);

  // Susun baris Pengeluaran (batch cepat)
  var outRows = [];
  var outBgs = [];
  var outFontColors = [];
  for (var r2 = 0; r2 < dataRowCount; r2++) {
    var zebraOut = (r2 % 2 === 1) ? '#FEF4F4' : '#FFFFFF';
    if (r2 < expenses.length) {
      var te = expenses[r2];
      var titleOut = te.title || te.note || 'Pengeluaran';
      var catOut = catMap[te.categoryId] || te.categoryId || 'Lainnya';
      var metOut = te.paymentMethod || walMap[te.walletId] || '-';
      outRows.push([shortIndoDate(te.date), titleOut, catOut, metOut, Number(te.amount || 0), 'Lunas']);
      outBgs.push([zebraOut, zebraOut, '#FFF1F2', zebraOut, zebraOut, '#FEE2E2']);
      outFontColors.push(['#334155', '#0F172A', '#9F1239', '#475569', '#0F172A', '#991B1B']);
    } else if (r2 === 0 && expenses.length === 0) {
      outRows.push(['-', 'Belum ada catatan pengeluaran', '-', '-', 0, '-']);
      outBgs.push([zebraOut, zebraOut, zebraOut, zebraOut, zebraOut, zebraOut]);
      outFontColors.push(['#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8', '#94A3B8']);
    } else {
      outRows.push(['', '', '', '', '', '']);
      outBgs.push([zebraOut, zebraOut, zebraOut, zebraOut, zebraOut, zebraOut]);
      outFontColors.push(['#334155', '#334155', '#334155', '#334155', '#334155', '#334155']);
    }
  }

  var outDataRange = dash.getRange(12, 9, dataRowCount, 6);
  outDataRange.setValues(outRows)
    .setBackgrounds(outBgs)
    .setFontColors(outFontColors)
    .setFontSize(9)
    .setVerticalAlignment('middle');
  dash.getRange(12, 9, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 10, dataRowCount, 1).setHorizontalAlignment('left');
  dash.getRange(12, 11, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 12, dataRowCount, 1).setHorizontalAlignment('center');
  dash.getRange(12, 13, dataRowCount, 1).setHorizontalAlignment('right').setNumberFormat(CURRENCY_FMT);
  dash.getRange(12, 14, dataRowCount, 1).setHorizontalAlignment('center').setFontWeight('bold');
  outDataRange.setBorder(true, true, true, true, false, true, '#FECACA', SpreadsheetApp.BorderStyle.SOLID);

  dash.setRowHeights(12, dataRowCount, 24);

  // Baris TOTAL bawah pada kedua tabel memakai formula langsung
  var totalRow = 12 + dataRowCount;
  dash.setRowHeight(totalRow, 28);

  dash.getRange(totalRow, 2, 1, 4).merge()
    .setValue('TOTAL PEMASUKAN')
    .setBackground('#DCFCE7')
    .setFontColor('#14532D')
    .setFontWeight('bold')
    .setFontSize(9)
    .setHorizontalAlignment('right')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 6)
    .setFormula('=SUM(F12:F' + (totalRow - 1) + ')')
    .setBackground('#DCFCE7')
    .setFontColor('#14532D')
    .setFontWeight('bold')
    .setFontSize(9)
    .setNumberFormat(CURRENCY_FMT)
    .setHorizontalAlignment('right')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 7)
    .setValue(incomes.length + ' item')
    .setBackground('#DCFCE7')
    .setFontColor('#166534')
    .setFontWeight('bold')
    .setFontSize(8)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 2, 1, 6).setBorder(true, true, true, true, false, false, '#1B8A4B', SpreadsheetApp.BorderStyle.SOLID);

  dash.getRange(totalRow, 9, 1, 4).merge()
    .setValue('TOTAL PENGELUARAN')
    .setBackground('#FEE2E2')
    .setFontColor('#7F1D1D')
    .setFontWeight('bold')
    .setFontSize(9)
    .setHorizontalAlignment('right')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 13)
    .setFormula('=SUM(M12:M' + (totalRow - 1) + ')')
    .setBackground('#FEE2E2')
    .setFontColor('#7F1D1D')
    .setFontWeight('bold')
    .setFontSize(9)
    .setNumberFormat(CURRENCY_FMT)
    .setHorizontalAlignment('right')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 14)
    .setValue(expenses.length + ' item')
    .setBackground('#FEE2E2')
    .setFontColor('#991B1B')
    .setFontWeight('bold')
    .setFontSize(8)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  dash.getRange(totalRow, 9, 1, 6).setBorder(true, true, true, true, false, false, '#DC2626', SpreadsheetApp.BorderStyle.SOLID);

  // Kunci tab laporan per user
  applySheetProtection(dash, 'Laporan Terkunci - FinansialQuu', false);
  try {
    ss.setActiveSheet(dash);
    ss.moveActiveSheet(1);
  } catch (mvErr) {}
}

function replaceSheetRows(sheet, headers, rows, headerColor, currencyCols) {
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground(headerColor || '#1E3A5F');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setFontWeight('bold');
  headerRange.setFontSize(9);
  headerRange.setVerticalAlignment('middle');
  sheet.setRowHeight(1, 28);
  sheet.setFrozenRows(1);

  if (rows && rows.length > 0) {
    var bodyRange = sheet.getRange(2, 1, rows.length, headers.length);
    bodyRange.setValues(rows);
    bodyRange.setFontSize(9);
    bodyRange.setVerticalAlignment('middle');
    var bgs = [];
    for (var i = 0; i < rows.length; i++) {
      var bg = (i % 2 === 1) ? '#F8FAFC' : '#FFFFFF';
      var rowBg = [];
      for (var j = 0; j < headers.length; j++) {
        rowBg.push(bg);
      }
      bgs.push(rowBg);
    }
    bodyRange.setBackgrounds(bgs);
    bodyRange.setBorder(true, true, true, true, false, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);
    if (currencyCols && currencyCols.length > 0) {
      currencyCols.forEach(function(colIdx) {
        sheet.getRange(2, colIdx, rows.length, 1).setNumberFormat(CURRENCY_FMT);
      });
    }
  }
  applySheetProtection(sheet, 'Tab Data Terkunci - FinansialQuu', false);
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
    }),
    '#1E3A5F',
    [13]
  );

  replaceSheetRows(
    ss.getSheetByName('Dompet'),
    ['ID', 'Nama_Dompet', 'Tipe', 'Saldo_Awal', 'Sembunyikan_Saldo_Utama', 'Warna', 'Catatan'],
    wallets.map(function(w) {
      return [w.id, w.name, w.type, Number(w.initialBalance || 0), Boolean(w.excludeFromSpendable), w.color || '#16A34A', w.note || ''];
    }),
    '#0D9488',
    [4]
  );

  replaceSheetRows(
    ss.getSheetByName('Target_Tabungan'),
    ['ID', 'Nama_Target', 'Target_Nominal', 'Terkumpul', 'Tenggat', 'ID_Dompet', 'Warna', 'Catatan'],
    goals.map(function(g) {
      return [g.id, g.name, Number(g.targetAmount || 0), Number(g.currentAmount || 0), g.deadline || '', g.walletId || '', g.color || '#16A34A', g.note || ''];
    }),
    '#1B8A4B',
    [3, 4]
  );

  replaceSheetRows(
    ss.getSheetByName('Anggaran'),
    ['ID', 'ID_Kategori', 'Kategori', 'Batas_Bulanan'],
    budgets.map(function(b) {
      return [b.id, b.categoryId, catMap[b.categoryId] || b.categoryId, Number(b.limitAmount || 0)];
    }),
    '#1E3A5F',
    [4]
  );

  replaceSheetRows(
    ss.getSheetByName('Rutin'),
    ['ID', 'Judul', 'Tipe', 'Nominal', 'ID_Kategori', 'ID_Dompet', 'Frekuensi', 'Tanggal_Jatuh_Tempo', 'Periode_Terakhir', 'Catatan'],
    recurring.map(function(r) {
      return [r.id, r.title, r.type, Number(r.amount || 0), r.categoryId, r.walletId, r.frequency, Number(r.dueDay || 1), r.lastLoggedPeriod || '', r.note || ''];
    }),
    '#1E3A5F',
    [4]
  );

  replaceSheetRows(
    ss.getSheetByName('Utang_Piutang'),
    ['ID', 'Jenis', 'Nama_Pihak', 'Total_Nominal', 'Sudah_Dibayar', 'Jatuh_Tempo', 'ID_Dompet', 'Catatan'],
    debts.map(function(d) {
      return [d.id, d.kind, d.personName, Number(d.totalAmount || 0), Number(d.paidAmount || 0), d.dueDate || '', d.walletId || '', d.note || ''];
    }),
    '#DC2626',
    [4, 5]
  );

  replaceSheetRows(
    ss.getSheetByName('Kategori'),
    ['ID', 'Nama_Kategori', 'Tipe', 'Ikon', 'Warna'],
    categories.map(function(c) {
      return [c.id, c.name, c.type, c.icon, c.color];
    }),
    '#334155',
    []
  );

  // Perbarui Dashboard Utama (ringkas, tanpa grafik, terkunci per user)
  buildDashboardSheet(ss, data);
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

export function getMasterAppsScriptCode(): string {
  return FINANSIALKU_APPS_SCRIPT.replace(
    '// FinansialQuu - Google Apps Script Bridge (Spreadsheet Pribadi)',
    '// FinansialQuu - Google Apps Script Bridge (SPREADSHEET INDUK / MASTER)'
  )
    .replace("var SERVER_MODE = 'personal';", "var SERVER_MODE = 'master';")
    .replace("var SECRET_PIN = 'FIN2026';", "var SECRET_PIN = '1313';");
}
