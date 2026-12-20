import assert from 'node:assert/strict';
import test from 'node:test';
import { columnName, sheetNames, xlsxBytes } from '../src/xlsx.mjs';

/* Read the stored (uncompressed) zip produced by xlsxBytes back into { name: text }. */
function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), files = {}, dec = new TextDecoder();
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const size = view.getUint32(at + 18, true), nameLength = view.getUint16(at + 26, true);
    const name = dec.decode(bytes.subarray(at + 30, at + 30 + nameLength));
    files[name] = dec.decode(bytes.subarray(at + 30 + nameLength, at + 30 + nameLength + size));
    at += 30 + nameLength + size;
  }
  return files;
}

test('column names follow Excel lettering', () => {
  assert.deepEqual([0, 25, 26, 51, 701, 702].map(columnName), ['A', 'Z', 'AA', 'AZ', 'ZZ', 'AAA']);
});

test('sheet names are cleaned, shortened and unique', () => {
  assert.deepEqual(sheetNames(['Staff x Stage', 'Staff x Stage', 'A/B: [test]?', 'x'.repeat(40)]),
    ['Staff x Stage', 'Staff x Stage (2)', 'A B   test', 'x'.repeat(31)]);
});

test('workbook has styles, a frozen header, filters and formatted numbers', () => {
  const files = unzip(xlsxBytes([{
    name: 'By state', header: 2, formats: ['text', 'int', 'inr', 'pct'],
    rows: [[{ v: 'State report', s: 'title' }], [], ['State', 'Leads', 'Won value', 'Win rate'],
      ['Telangana & AP', 3, 150000, 0.5], [{ v: 'Total', s: 'bold' }, { v: 3, s: 'intBold' }, { v: 150000, s: 'inrBold' }, 0.5]]
  }]));
  assert.ok(files['xl/styles.xml'].includes('&quot;₹&quot;#,##0'));
  assert.ok(files['[Content_Types].xml'].includes('/xl/styles.xml'));
  assert.ok(files['xl/workbook.xml'].includes('name="By state"'));
  const sheet = files['xl/worksheets/sheet1.xml'];
  assert.ok(sheet.includes('<pane ySplit="3" topLeftCell="A4"'));
  assert.ok(sheet.includes('<autoFilter ref="A3:D5"/>'));
  assert.ok(sheet.includes('<c r="A1" s="5" t="inlineStr"><is><t xml:space="preserve">State report</t></is></c>'));
  assert.ok(sheet.includes('<c r="A3" s="1" t="inlineStr">'));
  assert.ok(sheet.includes('Telangana &amp; AP'));
  assert.ok(sheet.includes('<c r="B4" s="4"><v>3</v></c>'));
  assert.ok(sheet.includes('<c r="C4" s="2"><v>150000</v></c>'));
  assert.ok(sheet.includes('<c r="D4" s="3"><v>0.5</v></c>'));
  assert.ok(sheet.includes('<c r="C5" s="7"><v>150000</v></c>'));
});

test('control characters that Excel rejects are removed', () => {
  const files = unzip(xlsxBytes([{ name: 'Leads', rows: [['bad\u0001text']] }]));
  assert.ok(files['xl/worksheets/sheet1.xml'].includes('>badtext<'));
});

test('a totals row below filterTo stays outside the auto-filter', () => {
  const files = unzip(xlsxBytes([{ name: 'T', header: 0, filterTo: 2, rows: [['A', 'B'], ['x', 1], ['y', 2], ['Total', 3]] }]));
  assert.ok(files['xl/worksheets/sheet1.xml'].includes('<autoFilter ref="A1:B3"/>'));
});
