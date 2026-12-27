import JSZip from 'jszip';
import { CategoryIconName, FinanceState } from '../types/finance';
import { computeWalletBalance } from '../utils/format';

type CellValue = string | number | boolean | null | undefined;

interface SheetSpec {
  name: string;
  headers: string[];
  rows: CellValue[][];
  currencyCols?: number[]; // 1-indexed
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function colIndexToLetter(col1Based: number): string {
  let n = col1Based;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(spec: SheetSpec): string {
  const currencySet = new Set(spec.currencyCols || []);
  const colWidths = spec.headers.map((h) => Math.max(12, Math.min(36, h.length + 4)));

  spec.rows.forEach((row) => {
    row.forEach((cell, idx) => {
      if (idx < colWidths.length && cell !== null && cell !== undefined) {
        const len = String(cell).length + 3;
        if (len > colWidths[idx]) {
          colWidths[idx] = Math.min(42, len);
        }
      }
    });
  });

  const colsXml = `<cols>${colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join('')}</cols>`;

  const renderCell = (colIdx1: number, rowIdx1: number, raw: CellValue, isHeader: boolean): string => {
    const ref = `${colIndexToLetter(colIdx1)}${rowIdx1}`;
    if (isHeader) {
      return `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(String(raw ?? ''))}</t></is></c>`;
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const styleId = currencySet.has(colIdx1) ? 2 : 0;
      return `<c r="${ref}"${styleId ? ` s="${styleId}"` : ''}><v>${raw}</v></c>`;
    }
    if (typeof raw === 'boolean') {
      return `<c r="${ref}" t="inlineStr"><is><t>${raw ? 'Ya' : 'Tidak'}</t></is></c>`;
    }
    const str = String(raw ?? '');
    if (!str) return '';
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(str)}</t></is></c>`;
  };

  const rowsXml: string[] = [];
  rowsXml.push(
    `<row r="1" ht="22" customHeight="1">${spec.headers
      .map((h, i) => renderCell(i + 1, 1, h, true))
      .join('')}</row>`
  );

  spec.rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 2;
    const cells = row
      .map((val, cIdx) => renderCell(cIdx + 1, rowNum, val, false))
      .filter(Boolean)
      .join('');
    rowsXml.push(`<row r="${rowNum}">${cells}</row>`);
  });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  ${colsXml}
  <sheetData>${rowsXml.join('')}</sheetData>
</worksheet>`;
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
  </numFmts>
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF18181B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`;
}

export async function buildFinanceXlsxBlob(state: FinanceState): Promise<Blob> {
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const walMap = new Map(state.wallets.map((w) => [w.id, w.name]));

  const sheets: SheetSpec[] = [
    {
      name: 'Transaksi',
      headers: [
        'ID',
        'Tanggal',
        'Waktu',
        'Tipe',
        'Judul',
        'Metode',
        'Kategori',
        'Dompet',
        'Dompet_Tujuan',
        'Nominal',
        'Catatan',
        'Rincian_Barang',
      ],
      currencyCols: [10],
      rows: state.transactions.map((tx) => [
        tx.id,
        tx.date,
        tx.time,
        tx.type === 'income' ? 'Pemasukan' : tx.type === 'transfer' ? 'Transfer' : 'Pengeluaran',
        tx.title || '',
        tx.paymentMethod || '',
        catMap.get(tx.categoryId) || (tx.type === 'transfer' ? 'Pindah Saldo' : tx.categoryId),
        walMap.get(tx.walletId) || tx.walletId,
        tx.toWalletId ? walMap.get(tx.toWalletId) || tx.toWalletId : '',
        Number(tx.amount || 0),
        tx.note || '',
        tx.items && tx.items.length
          ? tx.items.map((it) => `${it.name} (${it.qty}x @ Rp${it.price})`).join('; ')
          : '',
      ]),
    },
    {
      name: 'Dompet',
      headers: [
        'ID',
        'Nama_Dompet',
        'Tipe',
        'Saldo_Awal',
        'Saldo_Saat_Ini',
        'Sembunyikan_Saldo_Utama',
        'Catatan',
      ],
      currencyCols: [4, 5],
      rows: state.wallets.map((w) => [
        w.id,
        w.name,
        w.type,
        Number(w.initialBalance || 0),
        computeWalletBalance(w, state.transactions),
        w.excludeFromSpendable,
        w.note || '',
      ]),
    },
    {
      name: 'Target_Tabungan',
      headers: [
        'ID',
        'Nama_Target',
        'Target_Nominal',
        'Terkumpul',
        'Tenggat',
        'Dompet',
        'Catatan',
      ],
      currencyCols: [3, 4],
      rows: state.goals.map((g) => [
        g.id,
        g.name,
        Number(g.targetAmount || 0),
        Number(g.currentAmount || 0),
        g.deadline || '',
        g.walletId ? walMap.get(g.walletId) || g.walletId : '',
        g.note || '',
      ]),
    },
    {
      name: 'Anggaran',
      headers: ['ID', 'Kategori', 'Batas_Bulanan'],
      currencyCols: [3],
      rows: state.budgets.map((b) => [
        b.id,
        catMap.get(b.categoryId) || b.categoryId,
        Number(b.limitAmount || 0),
      ]),
    },
    {
      name: 'Rutin',
      headers: [
        'ID',
        'Judul',
        'Tipe',
        'Nominal',
        'Kategori',
        'Dompet',
        'Frekuensi',
        'Tanggal_Jatuh_Tempo',
        'Periode_Terakhir',
        'Catatan',
      ],
      currencyCols: [4],
      rows: state.recurring.map((r) => [
        r.id,
        r.title,
        r.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        Number(r.amount || 0),
        catMap.get(r.categoryId) || r.categoryId,
        walMap.get(r.walletId) || r.walletId,
        r.frequency,
        Number(r.dueDay || 1),
        r.lastLoggedPeriod || '',
        r.note || '',
      ]),
    },
    {
      name: 'Utang_Piutang',
      headers: [
        'ID',
        'Jenis',
        'Nama_Pihak',
        'Total_Nominal',
        'Sudah_Dibayar',
        'Sisa',
        'Jatuh_Tempo',
        'Dompet',
        'Catatan',
      ],
      currencyCols: [4, 5, 6],
      rows: state.debts.map((d) => [
        d.id,
        d.kind === 'receivable' ? 'Piutang' : 'Utang',
        d.personName,
        Number(d.totalAmount || 0),
        Number(d.paidAmount || 0),
        Math.max(0, Number(d.totalAmount || 0) - Number(d.paidAmount || 0)),
        d.dueDate || '',
        d.walletId ? walMap.get(d.walletId) || d.walletId : '',
        d.note || '',
      ]),
    },
    {
      name: 'Kategori',
      headers: ['ID', 'Nama_Kategori', 'Tipe', 'Ikon', 'Warna'],
      rows: state.categories.map((c) => [
        c.id,
        c.name,
        c.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        c.icon,
        c.color,
      ]),
    },
  ];

  const zip = new JSZip();

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.styles+xml"/>
  ${sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('xl/workbook.xml', workbookXml);
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  zip.file('xl/styles.xml', buildStylesXml());

  sheets.forEach((spec, idx) => {
    zip.file(`xl/worksheets/sheet${idx + 1}.xml`, buildWorksheetXml(spec));
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file Excel.'));
    reader.readAsDataURL(blob);
  });
}

interface NativeSaveBridge {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      ApkInstaller?: {
        saveBase64File?: (opts: {
          base64: string;
          fileName: string;
          mimeType: string;
          openAfterSave?: boolean;
        }) => Promise<{ saved?: boolean; message?: string }>;
      };
    };
  };
}

export async function exportFinanceToExcel(
  state: FinanceState
): Promise<{ fileName: string; message: string }> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeUser = (state.preferences.username || state.preferences.userName || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const fileName = `FinansialQuu-${safeUser || 'data'}-${dateStamp}.xlsx`;
  const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = await buildFinanceXlsxBlob(state);

  const bridge = (typeof window !== 'undefined' ? window : {}) as NativeSaveBridge;
  const nativeSave = bridge?.Capacitor?.Plugins?.ApkInstaller?.saveBase64File;
  if (bridge?.Capacitor?.isNativePlatform?.() && nativeSave) {
    try {
      const base64 = await blobToBase64(blob);
      const res = await nativeSave({
        base64,
        fileName,
        mimeType,
        openAfterSave: true,
      });
      if (res?.saved) {
        return {
          fileName,
          message: res.message || `File Excel (${fileName}) tersimpan di folder Download HP.`,
        };
      }
    } catch {
      // Fall back to standard share / download below
    }
  }

  // Try Web Share API with file on mobile browsers if supported, else standard anchor download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);

  return {
    fileName,
    message: `File Excel 7 tab (${fileName}) berhasil diunduh.`,
  };
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function downloadAppsScriptCodeFile(
  code: string,
  fileName = 'code.js'
): Promise<{ fileName: string; message: string }> {
  const bridge = (typeof window !== 'undefined' ? window : {}) as NativeSaveBridge;
  const nativeSave = bridge?.Capacitor?.Plugins?.ApkInstaller?.saveBase64File;

  if (bridge?.Capacitor?.isNativePlatform?.() && nativeSave) {
    try {
      const base64 = utf8ToBase64(code);
      const res = await nativeSave({
        base64,
        fileName,
        mimeType: 'application/javascript',
        openAfterSave: false,
      });
      if (res?.saved) {
        return {
          fileName,
          message: `File ${fileName} tersimpan di folder Download HP. Kirim ke laptop lalu salin isinya ke Kode.gs.`,
        };
      }
    } catch {
      // Fall back to browser blob download below
    }
  }

  const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);

  return {
    fileName,
    message: `File ${fileName} berhasil diunduh. Buka file lalu salin isinya ke Kode.gs di Apps Script.`,
  };
}

function xmlColLettersToIndex(cellRef: string): number {
  const letters = (cellRef || '').replace(/\d+/g, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function parseWorksheetRows(
  xmlText: string,
  sharedStrings: string[]
): string[][] {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const rowNodes = Array.from(doc.getElementsByTagName('row'));
  const rows: string[][] = [];

  for (const rowNode of rowNodes) {
    const rowArr: string[] = [];
    const cellNodes = Array.from(rowNode.getElementsByTagName('c'));
    for (const c of cellNodes) {
      const ref = c.getAttribute('r') || '';
      const colIdx = ref ? xmlColLettersToIndex(ref) : rowArr.length;
      const cellType = c.getAttribute('t') || '';
      let value = '';

      if (cellType === 'inlineStr') {
        const tNodes = Array.from(c.getElementsByTagName('t'));
        value = tNodes.map((n) => n.textContent || '').join('');
      } else if (cellType === 's') {
        const vNode = c.getElementsByTagName('v')[0];
        const idx = parseInt(vNode?.textContent || '', 10);
        value = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
      } else if (cellType === 'str' || cellType === 'b') {
        const vNode = c.getElementsByTagName('v')[0];
        value = vNode?.textContent || '';
      } else {
        const vNode = c.getElementsByTagName('v')[0];
        value = vNode?.textContent || '';
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = value.trim();
    }
    if (rowArr.some((cell) => cell !== '')) {
      rows.push(rowArr);
    }
  }
  return rows;
}

function rowsToRecords(rows: string[][]): Array<Record<string, string>> {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = (r[idx] || '').trim();
    });
    return rec;
  });
}

function parseExcelNumber(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/rp/gi, '').replace(/\s+/g, '').replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseBoolIndo(raw: string): boolean {
  const s = (raw || '').trim().toLowerCase();
  return s === 'ya' || s === 'true' || s === '1';
}

export async function importFinanceFromExcel(
  file: File,
  fallbackState: FinanceState
): Promise<FinanceState> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('text');
    const ssDoc = new DOMParser().parseFromString(ssXml, 'application/xml');
    const siNodes = Array.from(ssDoc.getElementsByTagName('si'));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName('t'));
      sharedStrings.push(tNodes.map((n) => n.textContent || '').join(''));
    }
  }

  const wbFile = zip.file('xl/workbook.xml');
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (!wbFile || !relsFile) {
    throw new Error('Struktur file Excel (.xlsx) tidak valid.');
  }

  const wbDoc = new DOMParser().parseFromString(await wbFile.async('text'), 'application/xml');
  const relsDoc = new DOMParser().parseFromString(await relsFile.async('text'), 'application/xml');

  const relMap = new Map<string, string>();
  for (const rel of Array.from(relsDoc.getElementsByTagName('Relationship'))) {
    const id = rel.getAttribute('Id') || '';
    const target = rel.getAttribute('Target') || '';
    if (id && target) {
      const normalized = target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target}`;
      relMap.set(id, normalized);
    }
  }

  const sheetRecords = new Map<string, Array<Record<string, string>>>();
  for (const sheetEl of Array.from(wbDoc.getElementsByTagName('sheet'))) {
    const name = (sheetEl.getAttribute('name') || '').trim();
    const rId = sheetEl.getAttribute('r:id') || sheetEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
    const targetPath = relMap.get(rId);
    if (!name || !targetPath) continue;
    const f = zip.file(targetPath);
    if (!f) continue;
    const xml = await f.async('text');
    sheetRecords.set(name, rowsToRecords(parseWorksheetRows(xml, sharedStrings)));
  }

  if (!sheetRecords.has('Transaksi') && !sheetRecords.has('Dompet')) {
    throw new Error('File Excel ini tidak memiliki tab Transaksi atau Dompet FinansialQuu.');
  }

  const rawCategories = sheetRecords.get('Kategori') || [];
  const categories =
    rawCategories.length > 0
      ? rawCategories
          .filter((r) => r.ID || r.Nama_Kategori)
          .map((r, i) => ({
            id: r.ID || `cat_xl_${i + 1}`,
            name: r.Nama_Kategori || 'Lainnya',
            type: (r.Tipe || '').toLowerCase().includes('masuk') || (r.Tipe || '').toLowerCase() === 'income'
              ? ('income' as const)
              : ('expense' as const),
            icon: (r.Ikon || 'coins') as CategoryIconName,
            color: r.Warna || '#16A34A',
          }))
      : fallbackState.categories;

  const catByName = new Map<string, string>();
  const catById = new Set<string>();
  categories.forEach((c) => {
    catByName.set(c.name.toLowerCase(), c.id);
    catById.add(c.id);
  });
  const resolveCatId = (raw: string, txType: 'income' | 'expense' | 'transfer'): string => {
    if (!raw) return txType === 'transfer' ? 'transfer' : '';
    if (catById.has(raw)) return raw;
    return catByName.get(raw.toLowerCase()) || raw;
  };

  const rawWallets = sheetRecords.get('Dompet') || [];
  const wallets =
    rawWallets.length > 0
      ? rawWallets
          .filter((r) => r.ID || r.Nama_Dompet)
          .map((r, i) => {
            const t = (r.Tipe || 'cash').toLowerCase();
            const type: 'cash' | 'bank' | 'ewallet' | 'savings' =
              t === 'bank' || t === 'ewallet' || t === 'savings' ? t : 'cash';
            return {
              id: r.ID || `wal_xl_${i + 1}`,
              name: r.Nama_Dompet || `Dompet ${i + 1}`,
              type,
              initialBalance: Math.round(parseExcelNumber(r.Saldo_Awal || '0')),
              excludeFromSpendable: parseBoolIndo(r.Sembunyikan_Saldo_Utama || ''),
              color: r.Warna || '#16A34A',
              note: r.Catatan || '',
            };
          })
      : fallbackState.wallets;

  const walByName = new Map<string, string>();
  const walById = new Set<string>();
  wallets.forEach((w) => {
    walByName.set(w.name.toLowerCase(), w.id);
    walById.add(w.id);
  });
  const resolveWalId = (raw: string): string => {
    if (!raw) return '';
    if (walById.has(raw)) return raw;
    return walByName.get(raw.toLowerCase()) || raw;
  };

  const rawTx = sheetRecords.get('Transaksi') || [];
  const transactions = rawTx
    .filter((r) => parseExcelNumber(r.Nominal || '0') > 0)
    .map((r, i) => {
      const tLower = (r.Tipe || '').toLowerCase();
      const type: 'income' | 'expense' | 'transfer' =
        tLower.includes('masuk') || tLower === 'income'
          ? 'income'
          : tLower.includes('transfer')
            ? 'transfer'
            : 'expense';
      const toWalRaw = r.Dompet_Tujuan || r.Tujuan || r.ID_Tujuan || '';
      const walRaw = r.Dompet || r.ID_Dompet || '';
      const catRaw = r.Kategori || r.ID_Kategori || '';
      return {
        id: r.ID || `tx_xl_${Date.now()}_${i}`,
        date: (r.Tanggal || new Date().toISOString().slice(0, 10)).slice(0, 10),
        time: (r.Waktu || '00:00').slice(0, 5),
        type,
        title: r.Judul || undefined,
        paymentMethod: r.Metode || undefined,
        categoryId: resolveCatId(catRaw, type),
        walletId: resolveWalId(walRaw) || wallets[0]?.id || '',
        toWalletId: toWalRaw ? resolveWalId(toWalRaw) : undefined,
        amount: Math.round(parseExcelNumber(r.Nominal || '0')),
        note: r.Catatan || '',
        syncStatus: 'pending' as const,
        updatedAt: new Date().toISOString(),
      };
    });

  const rawGoals = sheetRecords.get('Target_Tabungan') || [];
  const goals = rawGoals
    .filter((r) => r.ID || r.Nama_Target)
    .map((r, i) => ({
      id: r.ID || `goal_xl_${i + 1}`,
      name: r.Nama_Target || `Target ${i + 1}`,
      targetAmount: Math.round(parseExcelNumber(r.Target_Nominal || '0')),
      currentAmount: Math.round(parseExcelNumber(r.Terkumpul || '0')),
      deadline: (r.Tenggat || '').slice(0, 10),
      walletId: resolveWalId(r.Dompet || r.ID_Dompet || ''),
      color: '#16A34A',
      note: r.Catatan || '',
      deposits: [],
    }));

  const rawBudgets = sheetRecords.get('Anggaran') || [];
  const budgets = rawBudgets
    .filter((r) => r.ID || r.Kategori || r.ID_Kategori)
    .map((r, i) => ({
      id: r.ID || `bdg_xl_${i + 1}`,
      categoryId: resolveCatId(r.Kategori || r.ID_Kategori || '', 'expense'),
      limitAmount: Math.round(parseExcelNumber(r.Batas_Bulanan || '0')),
    }));

  const rawRecurring = sheetRecords.get('Rutin') || [];
  const recurring = rawRecurring
    .filter((r) => r.ID || r.Judul)
    .map((r, i) => {
      const tLower = (r.Tipe || '').toLowerCase();
      const type: 'income' | 'expense' =
        tLower.includes('masuk') || tLower === 'income' ? 'income' : 'expense';
      return {
        id: r.ID || `rec_xl_${i + 1}`,
        title: r.Judul || `Jadwal ${i + 1}`,
        type,
        amount: Math.round(parseExcelNumber(r.Nominal || '0')),
        categoryId: resolveCatId(r.Kategori || r.ID_Kategori || '', type),
        walletId: resolveWalId(r.Dompet || r.ID_Dompet || '') || wallets[0]?.id || '',
        frequency: 'monthly' as const,
        dueDay: Math.min(28, Math.max(1, Math.round(parseExcelNumber(r.Tanggal_Jatuh_Tempo || '1')))),
        lastLoggedPeriod: r.Periode_Terakhir || '',
        note: r.Catatan || '',
      };
    });

  const rawDebts = sheetRecords.get('Utang_Piutang') || [];
  const debts = rawDebts
    .filter((r) => r.ID || r.Nama_Pihak)
    .map((r, i) => ({
      id: r.ID || `debt_xl_${i + 1}`,
      kind: (r.Jenis || '').toLowerCase().includes('piutang') || (r.Jenis || '').toLowerCase() === 'receivable'
        ? ('receivable' as const)
        : ('debt' as const),
      personName: r.Nama_Pihak || `Pihak ${i + 1}`,
      totalAmount: Math.round(parseExcelNumber(r.Total_Nominal || '0')),
      paidAmount: Math.round(parseExcelNumber(r.Sudah_Dibayar || '0')),
      dueDate: (r.Jatuh_Tempo || '').slice(0, 10),
      walletId: resolveWalId(r.Dompet || r.ID_Dompet || ''),
      note: r.Catatan || '',
      payments: [],
    }));

  return {
    ...fallbackState,
    wallets,
    categories,
    transactions,
    goals,
    budgets,
    recurring,
    debts,
  };
}

