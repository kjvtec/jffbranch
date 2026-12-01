// Minimal .xlsx writer: one sheet, no external library, keeps leading zeros as text.
export interface XlsxRow {
  s: number;
  c: (string | number | null | undefined)[];
}

export function makeXlsx(
  sheetName: string,
  rows: XlsxRow[],
  widths: number[],
  headerRow: number,
  lastDataRow: number
): Uint8Array {
  const enc = new TextEncoder();
  const esc = (t: unknown) =>
    String(t)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const col = (i: number) => {
    let s = '';
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) {
      s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    }
    return s;
  };

  const data = rows
    .map((row, r) => {
      const cells = row.c
        .map((v, c) => {
          const ref = col(c) + (r + 1);
          const s = row.s ? ` s="${row.s}"` : '';
          if (v === '' || v === null || v === undefined) {
            return row.s ? `<c r="${ref}"${s}/>` : '';
          }
          if (typeof v === 'number') {
            return `<c r="${ref}"${s}><v>${v}</v></c>`;
          }
          return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        })
        .join('');
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join('');

  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const range = `A${headerRow}:${col(widths.length - 1)}${lastDataRow}`;
  const quoted = `'${sheetName.replace(/'/g, "''")}'`;

  const files: Record<string, string> = {
    '[Content_Types].xml':
      head +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels':
      head +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      head +
      `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
      `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${esc(quoted)}!$A$${headerRow}:$${col(widths.length - 1)}$${lastDataRow}</definedName>` +
      `<definedName name="_xlnm.Print_Titles" localSheetId="0">${esc(quoted)}!$${headerRow}:$${headerRow}</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels':
      head +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':
      head +
      `<styleSheet xmlns="${main}"><fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF0057B0"/><name val="Arial"/></font>` +
      '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF0057B0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF4C2"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
      '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':
      head +
      `<worksheet xmlns="${main}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
      `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      '<sheetFormatPr defaultRowHeight="13.2"/><cols>' +
      widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') +
      `</cols><sheetData>${data}</sheetData><autoFilter ref="${range}"/>` +
      '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>',
  };

  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  const crc = (b: Uint8Array) => {
    let x = 0xffffffff;
    for (let i = 0; i < b.length; i++) x = table[(x ^ b[i]) & 255] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  };
  const bytes = (parts: [number, number][]) => {
    const out: number[] = [];
    for (const [val, len] of parts) {
      for (let i = 0; i < len; i++) out.push((val >>> (8 * i)) & 255);
    }
    return new Uint8Array(out);
  };

  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const name of Object.keys(files)) {
    const nb = enc.encode(name);
    const body = enc.encode(files[name]);
    const sum = crc(body);
    const local = bytes([
      [0x04034b50, 4], [20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2],
      [sum, 4], [body.length, 4], [body.length, 4], [nb.length, 2], [0, 2],
    ]);
    chunks.push(local, nb, body);
    central.push(
      bytes([
        [0x02014b50, 4], [20, 2], [20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2],
        [sum, 4], [body.length, 4], [body.length, 4], [nb.length, 2],
        [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4],
      ]),
      nb
    );
    offset += local.length + nb.length + body.length;
    count++;
  }

  const size = central.reduce((a, b) => a + b.length, 0);
  const end = bytes([
    [0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [offset, 4], [0, 2],
  ]);
  const all = [...chunks, ...central, end];
  const result = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let at = 0;
  for (const b of all) {
    result.set(b, at);
    at += b.length;
  }
  return result;
}
