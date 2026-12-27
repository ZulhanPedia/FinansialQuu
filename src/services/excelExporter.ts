import JSZip from 'jszip';
import { CategoryIconName, FinanceState } from '../types/finance';
import { computeWalletBalance } from '../utils/format';

type CellValue = string | number | boolean | null | undefined;

interface SheetSpec {
  name: string;
  headers: string[];
  rows: CellValue[][];
  currencyCols?: number[]; // 1-indexed
  headerStyleId?: number;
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

  const headerStyle = spec.headerStyleId || 1;
  const renderCell = (colIdx1: number, rowIdx1: number, raw: CellValue, isHeader: boolean, isZebra: boolean): string => {
    const ref = `${colIndexToLetter(colIdx1)}${rowIdx1}`;
    if (isHeader) {
      return `<c r="${ref}" t="inlineStr" s="${headerStyle}"><is><t>${escapeXml(String(raw ?? ''))}</t></is></c>`;
    }
    const baseStyle = isZebra ? 34 : 0;
    const currStyle = isZebra ? 35 : 2;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const styleId = currencySet.has(colIdx1) ? currStyle : baseStyle;
      return `<c r="${ref}"${styleId ? ` s="${styleId}"` : ''}><v>${raw}</v></c>`;
    }
    if (typeof raw === 'boolean') {
      return `<c r="${ref}" t="inlineStr"${baseStyle ? ` s="${baseStyle}"` : ''}><is><t>${raw ? 'Ya' : 'Tidak'}</t></is></c>`;
    }
    const str = String(raw ?? '');
    if (!str) return baseStyle ? `<c r="${ref}" s="${baseStyle}"/>` : '';
    return `<c r="${ref}" t="inlineStr"${baseStyle ? ` s="${baseStyle}"` : ''}><is><t xml:space="preserve">${escapeXml(str)}</t></is></c>`;
  };

  const rowsXml: string[] = [];
  rowsXml.push(
    `<row r="1" ht="24" customHeight="1">${spec.headers
      .map((h, i) => renderCell(i + 1, 1, h, true, false))
      .join('')}</row>`
  );

  spec.rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 2;
    const isZebra = rIdx % 2 === 1;
    const cells = row
      .map((val, cIdx) => renderCell(cIdx + 1, rowNum, val, false, isZebra))
      .filter(Boolean)
      .join('');
    rowsXml.push(`<row r="${rowNum}" ht="19" customHeight="1">${cells}</row>`);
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

function shortIndoDate(isoDate: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const s = String(isoDate || '').slice(0, 10);
  const parts = s.split('-');
  if (parts.length !== 3) return s || '-';
  const mIdx = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${months[mIdx] || parts[1]}`;
}

function buildProgressBarText(pct: number): string {
  const clamped = Math.max(0, Math.min(100, Number(pct || 0)));
  const total = 14;
  const filled = Math.round((clamped / 100) * total);
  return '█'.repeat(filled) + '░'.repeat(total - filled);
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
  </numFmts>
  <fonts count="16">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Arial"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><b/><sz val="16"/><color rgb="FF0F172A"/><name val="Arial"/></font>
    <font><sz val="10"/><color rgb="FF64748B"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF1B8A4B"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FFDC2626"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF1E3A5F"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF0D9488"/><name val="Arial"/></font>
    <font><b/><sz val="16"/><color rgb="FF0F172A"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF15803D"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FFB91C1C"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF0F766E"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><color rgb="FF1B8A4B"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><color rgb="FFDC2626"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF14532D"/><name val="Arial"/></font>
    <font><b/><sz val="9"/><color rgb="FF7F1D1D"/><name val="Arial"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B8A4B"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDC2626"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0D9488"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF334155"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="10">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFD1FAE5"/></left><right style="thin"><color rgb="FFD1FAE5"/></right><top style="thin"><color rgb="FFD1FAE5"/></top><bottom style="thin"><color rgb="FFD1FAE5"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FFFECACA"/></left><right style="thin"><color rgb="FFFECACA"/></right><top style="thin"><color rgb="FFFECACA"/></top><bottom style="thin"><color rgb="FFFECACA"/></bottom><diagonal/></border>
    <border><left style="medium"><color rgb="FF1B8A4B"/></left><right/><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
    <border><left style="medium"><color rgb="FFDC2626"/></left><right/><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
    <border><left style="medium"><color rgb="FF1E3A5F"/></left><right/><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
    <border><left style="medium"><color rgb="FF0D9488"/></left><right/><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FF1B8A4B"/></left><right style="thin"><color rgb="FF1B8A4B"/></right><top style="thin"><color rgb="FF1B8A4B"/></top><bottom style="thin"><color rgb="FF1B8A4B"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FFDC2626"/></left><right style="thin"><color rgb="FFDC2626"/></right><top style="thin"><color rgb="FFDC2626"/></top><bottom style="thin"><color rgb="FFDC2626"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="36">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="8" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="8" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="6" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="7" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="5" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="7" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="8" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="8" fillId="7" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="8" fillId="7" borderId="5" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="7" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="9" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="10" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="11" borderId="5" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="11" fillId="12" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="12" fillId="8" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="13" fillId="8" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="7" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="7" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="10" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="8" borderId="0" xfId="0" applyFill="1"/>
    <xf numFmtId="0" fontId="0" fillId="8" borderId="9" xfId="0" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="8" borderId="9" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`;
}

function buildDashboardWorksheetXml(state: FinanceState): string {
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const walMap = new Map(state.wallets.map((w) => [w.id, w.name]));

  const totalInitial = state.wallets.reduce((s, w) => s + Number(w.initialBalance || 0), 0);
  const incomes = state.transactions
    .filter((t) => t.type === 'income')
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const expenses = state.transactions
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  const totalIncome = incomes.reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpense = expenses.reduce((s, t) => s + Number(t.amount || 0), 0);
  const netFlow = totalIncome - totalExpense;
  const endingBalance = totalInitial + netFlow;
  const expensePct = totalIncome > 0 ? Math.min(999, (totalExpense / totalIncome) * 100) : 0;
  const savingsPct = totalIncome > 0 ? Math.max(0, Math.min(100, (netFlow / totalIncome) * 100)) : 0;

  const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const allDates = state.transactions.map((t) => t.date.slice(0, 10)).filter(Boolean).sort();
  const now = new Date();
  let periodeLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  if (allDates.length > 0) {
    const f = allDates[0].split('-');
    const l = allDates[allDates.length - 1].split('-');
    if (f.length === 3 && l.length === 3) {
      const m1 = monthNames[Math.max(0, parseInt(f[1], 10) - 1)] || f[1];
      const m2 = monthNames[Math.max(0, parseInt(l[1], 10) - 1)] || l[1];
      periodeLabel = f[0] === l[0] && m1 === m2 ? `${m1} ${f[0]}` : `${m1} ${f[0]} - ${m2} ${l[0]}`;
    }
  }
  const updatedAt = now.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const strCell = (col: number, row: number, val: string, style: number) =>
    `<c r="${colIndexToLetter(col)}${row}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
  const numCell = (col: number, row: number, val: number, style: number) =>
    `<c r="${colIndexToLetter(col)}${row}" s="${style}"><v>${Math.round(val)}</v></c>`;
  const formulaCell = (col: number, row: number, formula: string, val: number, style: number) =>
    `<c r="${colIndexToLetter(col)}${row}" s="${style}"><f>${escapeXml(formula)}</f><v>${Math.round(val)}</v></c>`;
  const blankRange = (startCol: number, endCol: number, row: number, style: number) => {
    let out = '';
    for (let c = startCol; c <= endCol; c++) {
      out += `<c r="${colIndexToLetter(c)}${row}" s="${style}"/>`;
    }
    return out;
  };

  const merges = [
    'B2:N2',
    'B3:N3',
    'B6:D6', 'B7:D7', 'B8:D8',
    'E6:G6', 'E7:G7', 'E8:G8',
    'I6:K6', 'I7:K7', 'I8:K8',
    'L6:N6', 'L7:N7', 'L8:N8',
    'B10:G10', 'I10:N10',
  ];

  const colWidths = [3, 12, 26, 16, 14, 17, 12, 3.5, 12, 26, 16, 14, 17, 12, 3];
  const colsXml = `<cols>${colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`;

  const rowsXml: string[] = [];
  rowsXml.push(`<row r="1" ht="10" customHeight="1">${blankRange(1, 15, 1, 33)}</row>`);
  rowsXml.push(`<row r="2" ht="28" customHeight="1">${blankRange(1, 1, 2, 33)}${strCell(2, 2, 'LAPORAN KEUANGAN: PEMASUKAN & PENGELUARAN', 3)}${blankRange(3, 14, 2, 3)}${blankRange(15, 15, 2, 33)}</row>`);
  rowsXml.push(`<row r="3" ht="19" customHeight="1">${blankRange(1, 1, 3, 33)}${strCell(2, 3, `Periode: ${periodeLabel}  |  Status: Berjalan  |  Diperbarui: ${updatedAt}`, 4)}${blankRange(3, 14, 3, 4)}${blankRange(15, 15, 3, 33)}</row>`);
  rowsXml.push(`<row r="4" ht="10" customHeight="1">${blankRange(1, 15, 4, 33)}</row>`);
  rowsXml.push(`<row r="5" ht="6" customHeight="1">${blankRange(1, 15, 5, 33)}</row>`);

  rowsXml.push(
    `<row r="6" ht="19" customHeight="1">` +
      blankRange(1, 1, 6, 33) +
      strCell(2, 6, '  TOTAL PEMASUKAN', 9) + blankRange(3, 4, 6, 9) +
      strCell(5, 6, '  TOTAL PENGELUARAN', 10) + blankRange(6, 7, 6, 10) +
      blankRange(8, 8, 6, 33) +
      strCell(9, 6, '  SALDO AKHIR (NET BALANCE)', 11) + blankRange(10, 11, 6, 11) +
      strCell(12, 6, '  PERSENTASE TABUNGAN', 12) + blankRange(13, 14, 6, 12) +
      blankRange(15, 15, 6, 33) +
      `</row>`
  );

  rowsXml.push(
    `<row r="7" ht="30" customHeight="1">` +
      blankRange(1, 1, 7, 33) +
      numCell(2, 7, totalIncome, 13) + blankRange(3, 4, 7, 13) +
      numCell(5, 7, totalExpense, 14) + blankRange(6, 7, 7, 14) +
      blankRange(8, 8, 7, 33) +
      numCell(9, 7, endingBalance, 15) + blankRange(10, 11, 7, 15) +
      strCell(12, 7, `  ${savingsPct.toFixed(1)}% Tersimpan`, 16) + blankRange(13, 14, 7, 16) +
      blankRange(15, 15, 7, 33) +
      `</row>`
  );

  rowsXml.push(
    `<row r="8" ht="19" customHeight="1">` +
      blankRange(1, 1, 8, 33) +
      strCell(2, 8, `  ${incomes.length} transaksi masuk tercatat`, 17) + blankRange(3, 4, 8, 17) +
      strCell(5, 8, `  ${expensePct.toFixed(1)}% dari total pemasukan`, 18) + blankRange(6, 7, 8, 18) +
      blankRange(8, 8, 8, 33) +
      strCell(9, 8, `  Selisih arus kas: ${netFlow >= 0 ? '+' : '-'}Rp ${Math.abs(Math.round(netFlow)).toLocaleString('id-ID')}`, 19) + blankRange(10, 11, 8, 19) +
      strCell(12, 8, `  ${buildProgressBarText(savingsPct)}`, 20) + blankRange(13, 14, 8, 20) +
      blankRange(15, 15, 8, 33) +
      `</row>`
  );

  rowsXml.push(`<row r="9" ht="14" customHeight="1">${blankRange(1, 15, 9, 33)}</row>`);
  rowsXml.push(
    `<row r="10" ht="22" customHeight="1">` +
      blankRange(1, 1, 10, 33) +
      strCell(2, 10, 'TABEL PEMASUKAN (INCOME)', 21) + blankRange(3, 7, 10, 21) +
      blankRange(8, 8, 10, 33) +
      strCell(9, 10, 'TABEL PENGELUARAN (EXPENSES)', 22) + blankRange(10, 14, 10, 22) +
      blankRange(15, 15, 10, 33) +
      `</row>`
  );

  const inH = ['Tanggal', 'Sumber / Keterangan', 'Kategori', 'Metode', 'Jumlah (Rp)', 'Status'];
  const outH = ['Tanggal', 'Keterangan', 'Kategori', 'Metode', 'Jumlah (Rp)', 'Status'];
  rowsXml.push(
    `<row r="11" ht="23" customHeight="1">` +
      blankRange(1, 1, 11, 33) +
      inH.map((h, i) => strCell(2 + i, 11, h, 5)).join('') +
      blankRange(8, 8, 11, 33) +
      outH.map((h, i) => strCell(9 + i, 11, h, 6)).join('') +
      blankRange(15, 15, 11, 33) +
      `</row>`
  );

  const dataRowCount = Math.max(incomes.length, expenses.length, 1);
  for (let i = 0; i < dataRowCount; i++) {
    const rNum = 12 + i;
    const isZebra = i % 2 === 1;
    const sInTxt = isZebra ? 24 : 23;
    const sInCur = isZebra ? 26 : 25;
    const sOutTxt = isZebra ? 29 : 28;
    const sOutCur = isZebra ? 31 : 30;

    let left = '';
    if (i < incomes.length) {
      const ti = incomes[i];
      left =
        strCell(2, rNum, shortIndoDate(ti.date), sInTxt) +
        strCell(3, rNum, ti.title || ti.note || 'Pemasukan', sInTxt) +
        strCell(4, rNum, catMap.get(ti.categoryId) || ti.categoryId || 'Lainnya', sInTxt) +
        strCell(5, rNum, ti.paymentMethod || walMap.get(ti.walletId) || '-', sInTxt) +
        numCell(6, rNum, Number(ti.amount || 0), sInCur) +
        strCell(7, rNum, 'Selesai', 27);
    } else if (i === 0 && incomes.length === 0) {
      left =
        strCell(2, rNum, '-', sInTxt) +
        strCell(3, rNum, 'Belum ada catatan pemasukan', sInTxt) +
        strCell(4, rNum, '-', sInTxt) +
        strCell(5, rNum, '-', sInTxt) +
        numCell(6, rNum, 0, sInCur) +
        strCell(7, rNum, '-', sInTxt);
    } else {
      left = blankRange(2, 7, rNum, sInTxt);
    }

    let right = '';
    if (i < expenses.length) {
      const te = expenses[i];
      right =
        strCell(9, rNum, shortIndoDate(te.date), sOutTxt) +
        strCell(10, rNum, te.title || te.note || 'Pengeluaran', sOutTxt) +
        strCell(11, rNum, catMap.get(te.categoryId) || te.categoryId || 'Lainnya', sOutTxt) +
        strCell(12, rNum, te.paymentMethod || walMap.get(te.walletId) || '-', sOutTxt) +
        numCell(13, rNum, Number(te.amount || 0), sOutCur) +
        strCell(14, rNum, 'Lunas', 32);
    } else if (i === 0 && expenses.length === 0) {
      right =
        strCell(9, rNum, '-', sOutTxt) +
        strCell(10, rNum, 'Belum ada catatan pengeluaran', sOutTxt) +
        strCell(11, rNum, '-', sOutTxt) +
        strCell(12, rNum, '-', sOutTxt) +
        numCell(13, rNum, 0, sOutCur) +
        strCell(14, rNum, '-', sOutTxt);
    } else {
      right = blankRange(9, 14, rNum, sOutTxt);
    }

    rowsXml.push(
      `<row r="${rNum}" ht="20" customHeight="1">${blankRange(1, 1, rNum, 33)}${left}${blankRange(8, 8, rNum, 33)}${right}${blankRange(15, 15, rNum, 33)}</row>`
    );
  }

  const totalRow = 12 + dataRowCount;
  merges.push(`B${totalRow}:E${totalRow}`, `I${totalRow}:L${totalRow}`);
  rowsXml.push(
    `<row r="${totalRow}" ht="23" customHeight="1">` +
      blankRange(1, 1, totalRow, 33) +
      strCell(2, totalRow, 'TOTAL PEMASUKAN', 27) + blankRange(3, 5, totalRow, 27) +
      formulaCell(6, totalRow, `SUM(F12:F${totalRow - 1})`, totalIncome, 26) +
      strCell(7, totalRow, `${incomes.length} item`, 27) +
      blankRange(8, 8, totalRow, 33) +
      strCell(9, totalRow, 'TOTAL PENGELUARAN', 32) + blankRange(10, 12, totalRow, 32) +
      formulaCell(13, totalRow, `SUM(M12:M${totalRow - 1})`, totalExpense, 31) +
      strCell(14, totalRow, `${expenses.length} item`, 32) +
      blankRange(15, 15, totalRow, 33) +
      `</row>`
  );

  const mergesXml = `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView showGridLines="0" workbookViewId="0"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  ${colsXml}
  <sheetData>${rowsXml.join('')}</sheetData>
  ${mergesXml}
</worksheet>`;
}

export async function buildFinanceXlsxBlob(state: FinanceState): Promise<Blob> {
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const walMap = new Map(state.wallets.map((w) => [w.id, w.name]));

  const sheets: SheetSpec[] = [
    {
      name: 'Transaksi',
      headerStyleId: 1,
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
      headerStyleId: 7,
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
      headerStyleId: 5,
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
      headerStyleId: 1,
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
      headerStyleId: 1,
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
      headerStyleId: 6,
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
      headerStyleId: 8,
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

  const allSheetNames = ['Dashboard Utama', ...sheets.map((s) => s.name)];
  const zip = new JSZip();

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.styles+xml"/>
  ${allSheetNames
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
    ${allSheetNames
      .map(
        (name, i) =>
          `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${allSheetNames
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${allSheetNames.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('xl/workbook.xml', workbookXml);
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  zip.file('xl/styles.xml', buildStylesXml());

  zip.file('xl/worksheets/sheet1.xml', buildDashboardWorksheetXml(state));
  sheets.forEach((spec, idx) => {
    zip.file(`xl/worksheets/sheet${idx + 2}.xml`, buildWorksheetXml(spec));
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
    message: `File Excel Dashboard + 7 tab (${fileName}) berhasil diunduh.`,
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

