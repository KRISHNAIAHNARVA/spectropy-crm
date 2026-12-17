const aliases = {
  type: ['type', 'lead type'],
  school: ['school', 'school name'],
  area: ['area', 'locality'],
  city: ['city'],
  district: ['district'],
  state: ['state'],
  person: ['decision maker', 'contact person'],
  role: ['role', 'decision maker role'],
  phone: ['phone', 'phone number'],
  strength: ['student strength', 'strength'],
  source: ['source', 'lead source'],
  cycle: ['renewal cycle', 'academic year']
};
const headerKeys = new Map(Object.entries(aliases).flatMap(([key, names]) =>
  names.map(name => [name, key])));
const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export const LEAD_CSV_SAMPLE_SCHOOL = 'SAMPLE ROW - REPLACE BEFORE UPLOAD';
export const LEAD_CSV_TEMPLATE = `\uFEFFType,School,Area,City,District,State,Decision Maker,Role,Phone,Student Strength,Source,Renewal Cycle\r\nNew,"${LEAD_CSV_SAMPLE_SCHOOL}",Sample Area,Hyderabad,Hyderabad,Telangana,Sample Contact,Principal,0000000000,450,Referral,\r\n`;

function csvRows(text) {
  if (typeof text !== 'string') throw new Error('The selected CSV file could not be read.');
  const source = text.replace(/^\uFEFF/, '');
  const rows = [];
  let values = [], field = '', quoted = false, line = 1, rowLine = 1;
  const finishField = () => {
    values.push(field);
    field = '';
  };
  const finishRow = () => {
    finishField();
    rows.push({ values, line: rowLine });
    values = [];
    rowLine = line + 1;
  };

  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index++;
        } else quoted = false;
      } else if (character === '\r' || character === '\n') {
        field += '\n';
        if (character === '\r' && source[index + 1] === '\n') index++;
        line++;
      } else field += character;
      continue;
    }

    if (character === '"') {
      if (field.length) throw new Error(`Unexpected quote on line ${line}.`);
      quoted = true;
    } else if (character === ',') finishField();
    else if (character === '\r' || character === '\n') {
      finishRow();
      if (character === '\r' && source[index + 1] === '\n') index++;
      line++;
      rowLine = line;
    } else field += character;
  }
  if (quoted) throw new Error(`Unclosed quoted field starting on line ${rowLine}.`);
  if (field.length || values.length) finishRow();
  return rows.filter(row => row.values.some(value => value.trim()));
}

export function parseLeadCsv(text) {
  const rows = csvRows(text);
  if (rows.length < 2) throw new Error('The CSV must include a header and at least one lead row.');
  const [header, ...data] = rows;
  const columns = new Map();
  header.values.forEach((value, index) => {
    const key = headerKeys.get(normalize(value));
    if (!key) return;
    if (columns.has(key)) throw new Error(`The CSV has more than one column for "${key}".`);
    columns.set(key, index);
  });
  for (const required of ['type', 'school', 'strength']) {
    if (!columns.has(required)) throw new Error(`The CSV is missing the required "${required}" column.`);
  }
  if (data.length > 500) throw new Error('Upload no more than 500 leads at a time.');

  return data.map(row => {
    if (row.values.slice(header.values.length).some(value => value.trim()))
      throw new Error(`Row ${row.line} has more values than the header.`);
    const get = key => {
      const index = columns.get(key);
      return index === undefined ? '' : String(row.values[index] ?? '').trim();
    };
    return {
      line: row.line,
      type: get('type'),
      school: get('school'),
      area: get('area'),
      city: get('city'),
      district: get('district'),
      state: get('state'),
      person: get('person'),
      role: get('role'),
      phone: get('phone'),
      strength: get('strength'),
      source: get('source'),
      cycle: get('cycle')
    };
  });
}

export function prepareLeadImport(text, leads) {
  const rows = parseLeadCsv(text);
  const errors = [], prepared = [], importedCycles = new Set();
  let skippedSampleRows = 0;
  const existingLeads = Array.isArray(leads) ? leads : [];

  for (const row of rows) {
    const type = row.type.toLowerCase();
    const schoolName = row.school.trim();
    if (normalize(schoolName) === normalize(LEAD_CSV_SAMPLE_SCHOOL)) {
      skippedSampleRows++;
      continue;
    }
    if (!['new', 'existing'].includes(type)) {
      errors.push(`Row ${row.line}: Type must be New or Existing.`);
      continue;
    }
    if (!schoolName || schoolName.length > 160) {
      errors.push(`Row ${row.line}: School is required and must be 160 characters or fewer.`);
      continue;
    }
    const strengthText = row.strength.replace(/,/g, '');
    if (!/^\d+$/.test(strengthText) || !Number.isSafeInteger(Number(strengthText)) ||
        Number(strengthText) > 1000000) {
      errors.push(`Row ${row.line}: Student Strength must be a whole number from 0 to 1,000,000.`);
      continue;
    }
    const details = {
      area: row.area,
      city: row.city,
      district: row.district,
      state: row.state,
      person: row.person,
      prole: row.role,
      phone: row.phone
    };
    const tooLong = Object.entries(details).some(([, value]) => value.length > 120);
    if (tooLong || row.source.length > 120) {
      errors.push(`Row ${row.line}: Contact, location, and source fields must be 120 characters or fewer.`);
      continue;
    }

    if (type === 'new') {
      if (row.cycle) {
        errors.push(`Row ${row.line}: Leave Renewal Cycle blank for a New lead.`);
        continue;
      }
      prepared.push({
        line: row.line, type: 'New', school: schoolName, ...details, strength: Number(strengthText),
        source: row.source || 'Bulk upload'
      });
      continue;
    }

    const cycle = row.cycle.trim();
    if (!cycle || cycle.length > 40) {
      errors.push(`Row ${row.line}: Renewal Cycle is required and must be 40 characters or fewer.`);
      continue;
    }
    const cycleKey = `${normalize(schoolName)}|${normalize(cycle)}`;
    if (existingLeads.some(lead => lead.type === 'Existing' &&
        normalize(lead.school) === normalize(schoolName) &&
        normalize(lead.renewalPeriod) === normalize(cycle)) || importedCycles.has(cycleKey)) {
      errors.push(`Row ${row.line}: A renewal already exists for ${schoolName} in ${cycle}.`);
      continue;
    }
    importedCycles.add(cycleKey);
    prepared.push({
      line: row.line, type: 'Existing', renewalPeriod: cycle, school: schoolName,
      area: row.area, city: row.city, district: row.district, state: row.state,
      person: row.person, prole: row.role, phone: row.phone,
      strength: Number(strengthText), source: 'Existing customer renewal'
    });
  }

  return { rows: prepared, errors, skippedSampleRows };
}
