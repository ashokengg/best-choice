export type XlsxRow = {
  rowNumber: number;
  cells: string[];
};

const UTF8 = new TextDecoder();
const XML_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function readUint16(view: DataView, offset: number) {
  return view.getUint16(offset, true);
}

function readUint32(view: DataView, offset: number) {
  return view.getUint32(offset, true);
}

async function unzipXlsx(file: File) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose an Excel file smaller than 5 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimumEndOffset = Math.max(0, bytes.length - 65_557);
  let endOffset = -1;
  for (let offset = bytes.length - 22; offset >= minimumEndOffset; offset -= 1) {
    if (readUint32(view, offset) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error('This file is not a valid .xlsx workbook.');

  const fileCount = readUint16(view, endOffset + 10);
  const centralDirectoryOffset = readUint32(view, endOffset + 16);
  if (fileCount > 500) throw new Error('This Excel workbook contains too many files.');

  const entries = new Map<string, Uint8Array>();
  let centralOffset = centralDirectoryOffset;
  let totalExpandedSize = 0;
  for (let index = 0; index < fileCount; index += 1) {
    if (readUint32(view, centralOffset) !== 0x02014b50) throw new Error('This Excel workbook could not be read.');
    const compressionMethod = readUint16(view, centralOffset + 10);
    const compressedSize = readUint32(view, centralOffset + 20);
    const expandedSize = readUint32(view, centralOffset + 24);
    const nameLength = readUint16(view, centralOffset + 28);
    const extraLength = readUint16(view, centralOffset + 30);
    const commentLength = readUint16(view, centralOffset + 32);
    const localHeaderOffset = readUint32(view, centralOffset + 42);
    const path = UTF8.decode(bytes.subarray(centralOffset + 46, centralOffset + 46 + nameLength));
    centralOffset += 46 + nameLength + extraLength + commentLength;

    totalExpandedSize += expandedSize;
    if (totalExpandedSize > 12 * 1024 * 1024) throw new Error('This Excel workbook expands beyond the 12 MB import limit.');
    if (!['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml'].includes(path)
      && !/^xl\/worksheets\/[^/]+\.xml$/.test(path)) continue;
    if (readUint32(view, localHeaderOffset) !== 0x04034b50) throw new Error('This Excel workbook could not be read.');

    const localNameLength = readUint16(view, localHeaderOffset + 26);
    const localExtraLength = readUint16(view, localHeaderOffset + 28);
    const dataOffset = localHeaderOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let expanded: Uint8Array;
    if (compressionMethod === 0) {
      expanded = compressed;
    } else if (compressionMethod === 8) {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      expanded = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      throw new Error('This Excel workbook uses an unsupported compression format. Save it as a standard .xlsx file and try again.');
    }
    entries.set(path, expanded);
  }
  return entries;
}

function parseXml(xml: string) {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.getElementsByTagName('parsererror').length > 0) throw new Error('This Excel workbook contains invalid XML.');
  return document;
}

function xmlEntry(entries: Map<string, Uint8Array>, path: string) {
  const bytes = entries.get(path);
  return bytes ? parseXml(UTF8.decode(bytes)) : null;
}

function cellColumn(address: string) {
  const letters = address.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? '';
  let column = 0;
  for (const letter of letters) column = column * 26 + letter.charCodeAt(0) - 64;
  return column;
}

function cellText(cell: Element, sharedStrings: string[]) {
  const type = cell.getAttribute('t');
  if (type === 'inlineStr') return Array.from(cell.getElementsByTagNameNS(XML_NS, 't')).map((node) => node.textContent ?? '').join('');
  const value = cell.getElementsByTagNameNS(XML_NS, 'v')[0]?.textContent ?? '';
  if (type === 's') return sharedStrings[Number(value)] ?? '';
  if (type === 'b') return value === '1' ? 'Yes' : value === '0' ? 'No' : value;
  return value;
}

export async function readFirstXlsxWorksheet(file: File): Promise<XlsxRow[]> {
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Upload an Excel workbook saved as .xlsx.');
  const entries = await unzipXlsx(file);
  const workbook = xmlEntry(entries, 'xl/workbook.xml');
  const relationships = xmlEntry(entries, 'xl/_rels/workbook.xml.rels');
  if (!workbook || !relationships) throw new Error('This Excel workbook is missing its worksheet details.');

  const sheet = workbook.getElementsByTagNameNS(XML_NS, 'sheet')[0];
  const relationshipId = sheet?.getAttributeNS(REL_NS, 'id') ?? sheet?.getAttribute('r:id');
  const relationship = Array.from(relationships.getElementsByTagName('Relationship'))
    .find((node) => node.getAttribute('Id') === relationshipId);
  const target = relationship?.getAttribute('Target');
  if (!target || target.includes('..')) throw new Error('This Excel workbook does not have a readable first sheet.');
  const worksheetPath = target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target}`;
  const worksheet = xmlEntry(entries, worksheetPath);
  if (!worksheet) throw new Error('The first sheet in this Excel workbook could not be found.');

  const sharedStringsDocument = xmlEntry(entries, 'xl/sharedStrings.xml');
  const sharedStrings = sharedStringsDocument
    ? Array.from(sharedStringsDocument.getElementsByTagNameNS(XML_NS, 'si')).map((item) =>
      Array.from(item.getElementsByTagNameNS(XML_NS, 't')).map((node) => node.textContent ?? '').join(''),
    )
    : [];

  return Array.from(worksheet.getElementsByTagNameNS(XML_NS, 'row')).map((row, rowIndex) => {
    const rowNumber = Number(row.getAttribute('r')) || rowIndex + 1;
    const cells: string[] = [];
    for (const cell of Array.from(row.getElementsByTagNameNS(XML_NS, 'c'))) {
      const column = cellColumn(cell.getAttribute('r') ?? '');
      if (column > 0 && column <= 32) cells[column - 1] = cellText(cell, sharedStrings);
    }
    return { rowNumber, cells };
  });
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(files: Array<{ name: string; contents: string }>) {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;
  let centralSize = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const content = encoder.encode(file.contents);
    const crc = crc32(content);
    const local = new Uint8Array(30 + name.length + content.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, content.length, true);
    localView.setUint32(22, content.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(content, 30 + name.length);
    localParts.push(local);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, content.length, true);
    centralView.setUint32(24, content.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length;
    centralSize += central.length;
  }

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, localOffset, true);

  const result = new Uint8Array(localOffset + centralSize + end.length);
  let offset = 0;
  for (const part of [...localParts, ...centralParts, end]) {
    result.set(part, offset);
    offset += part.length;
  }
  return result.buffer;
}

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function worksheetXml(rows: string[][]) {
  const rowXml = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      let columnName = '';
      let valueIndex = columnIndex + 1;
      while (valueIndex > 0) {
        valueIndex -= 1;
        columnName = String.fromCharCode(65 + valueIndex % 26) + columnName;
        valueIndex = Math.floor(valueIndex / 26);
      }
      const reference = `${columnName}${rowIndex + 1}`;
      return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${XML_NS}"><sheetData>${rowXml}</sheetData></worksheet>`;
}

export function createPeopleTemplateXlsx() {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
  const rootRelationships = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${XML_NS}" xmlns:r="${REL_NS}"><sheets><sheet name="People" sheetId="1" r:id="rId1"/><sheet name="Instructions" sheetId="2" r:id="rId2"/></sheets></workbook>`;
  const workbookRelationships = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>`;
  const fields = [
    'Name (required, max 10 characters)',
    'Gender (required)',
    'Passion (required, max 250 characters)',
    'Marital status (required)',
    'Instagram link or username (optional)',
    'LinkedIn link (optional)',
    'Contact email (optional)',
    'Email consent (optional, Yes or No)',
  ];
  const instructions = [
    ['How to use this template'],
    ['Fill in one person per row on the People sheet. Keep the header row unchanged.'],
    ['Gender values: Woman, Man, Non-binary, Prefer not to say.'],
    ['Marital status values: Married, Not married.'],
    ['Instagram is optional. Photos are not included in the sheet; a profile photo may be used when available, otherwise a gender based avatar is shown.'],
    ['Upload up to 100 people at a time. Rows with errors will be listed before importing.'],
  ];
  return createStoredZip([
    { name: '[Content_Types].xml', contents: contentTypes },
    { name: '_rels/.rels', contents: rootRelationships },
    { name: 'xl/workbook.xml', contents: workbook },
    { name: 'xl/_rels/workbook.xml.rels', contents: workbookRelationships },
    { name: 'xl/worksheets/sheet1.xml', contents: worksheetXml([fields]) },
    { name: 'xl/worksheets/sheet2.xml', contents: worksheetXml(instructions) },
  ]);
}
