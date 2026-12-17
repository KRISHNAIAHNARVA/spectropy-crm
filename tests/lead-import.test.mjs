import assert from 'node:assert/strict';
import test from 'node:test';
import { LEAD_CSV_TEMPLATE, parseLeadCsv, prepareLeadImport } from '../src/lead-import.mjs';

const header = 'Type,School,Area,City,District,State,Decision Maker,Role,Phone,Student Strength,Source,Renewal Cycle';

test('CSV template headers are accepted by the upload validator', () => {
  const result = prepareLeadImport(`${LEAD_CSV_TEMPLATE}New,Template School,,,,,,,,250,,`, []);
  assert.deepEqual(result.errors, []);
  assert.equal(result.rows[0].school, 'Template School');
  assert.equal(result.skippedSampleRows, 1);
});

test('skips the example row when the template is uploaded unchanged', () => {
  const result = prepareLeadImport(LEAD_CSV_TEMPLATE, []);
  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.errors, []);
  assert.equal(result.skippedSampleRows, 1);
});

test('imports the sample row once its school placeholder is replaced', () => {
  const editedTemplate = LEAD_CSV_TEMPLATE.replace('SAMPLE ROW - REPLACE BEFORE UPLOAD', 'Real School');
  const result = prepareLeadImport(editedTemplate, []);
  assert.deepEqual(result.errors, []);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].school, 'Real School');
});

test('parses quoted CSV values, escaped quotes, and embedded line breaks', () => {
  const rows = parseLeadCsv(`${header}\r\nNew,"North, Sunrise","Green ""Zone""",Hyderabad,District,State,"Ms\nRao",Principal,9876543210,120,Referral,`);
  assert.equal(rows[0].school, 'North, Sunrise');
  assert.equal(rows[0].area, 'Green "Zone"');
  assert.equal(rows[0].person, 'Ms\nRao');
});

test('prepares New leads with geography and a whole-number student strength', () => {
  const result = prepareLeadImport(`${header}\nNew,Sunrise Annex,West Area,Delhi,New Delhi,Delhi,Mr Rao,Owner,9876543210,"1,200",Referral,`, []);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.rows[0], {
    line: 2, type: 'New', school: 'Sunrise Annex', area: 'West Area', city: 'Delhi',
    district: 'New Delhi', state: 'Delhi', person: 'Mr Rao', prole: 'Owner',
    phone: '9876543210', strength: 1200, source: 'Referral'
  });
});

test('accepts Existing schools that are not already in CRM', () => {
  const result = prepareLeadImport(`${header}\nExisting,Sunrise School,South Area,Delhi,New Delhi,Delhi,Ms Rao,Principal,9876543210,140,,AY 2027-28`, []);
  assert.deepEqual(result.errors, []);
  assert.equal(result.rows[0].school, 'Sunrise School');
  assert.equal(result.rows[0].area, 'South Area');
  assert.equal(result.rows[0].district, 'New Delhi');
  assert.equal(result.rows[0].strength, 140);
  assert.equal('renewalOf' in result.rows[0], false);
});

test('reports duplicate cycles and invalid values instead of silently importing them', () => {
  const csv = `${header}\nExisting,Sunrise School,,,,,,,,120,,AY 2027-28\nExisting,Sunrise School,,,,,,,,130,, ay   2027-28 \nUnknown,Other School,,,,,,,,not-a-number,,,`;
  const result = prepareLeadImport(csv, []);
  assert.equal(result.rows.length, 1);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /already exists/i);
  assert.match(result.errors[1], /Type must be New or Existing/);
});

test('rejects a repeated Existing school cycle already in CRM', () => {
  const csv = `${header}\nExisting,Sunrise School,,,,,,,,140,,AY 2027-28`;
  const leads = [{ id: 'l2', type: 'Existing', school: ' sunrise   school ', renewalPeriod: ' ay 2027-28 ' }];
  const result = prepareLeadImport(csv, leads);
  assert.equal(result.rows.length, 0);
  assert.match(result.errors[0], /already exists/i);
});

test('rejects malformed or incomplete CSV files', () => {
  assert.throws(() => parseLeadCsv('Type,School,Student Strength\nNew,"unclosed,10'), /Unclosed quoted field/);
  assert.throws(() => parseLeadCsv('School,Type\nSunrise,New'), /missing the required "strength" column/);
});
