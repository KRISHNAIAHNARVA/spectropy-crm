/* Lead grouping, filtering and aggregation shared by the Leads views (table / Kanban)
   and the Reports module. Pure functions: everything they need comes through `ctx`.

   ctx = {
     stages: ['New', ...],
     users: [{ id, name, role }],
     products: [{ id, name }],
     quotes: [{ id, lead, status, rows: [{ p, grade, n }] }],
     roleLabel: role => string,
     quotedValue: lead => number,   // value of the lead's current quotation
     wonValue: lead => number,      // contract value when Won, else 0
     collected: lead => number      // payments received for the lead
   } */

export const GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

export const DIMENSIONS = {
  stage: { label: 'Stage', empty: 'No stage' },
  owner: { label: 'Sales staff & admin', empty: 'Unassigned' },
  addedBy: { label: 'Added by', empty: 'Unknown' },
  role: { label: 'Team type', empty: 'Unassigned' },
  state: { label: 'State', empty: 'State not set' },
  district: { label: 'District', empty: 'District not set' },
  city: { label: 'City', empty: 'City not set' },
  program: { label: 'Programme', empty: 'No programme yet' },
  grade: { label: 'Grade', empty: 'No grade yet' },
  source: { label: 'Lead source', empty: 'Source not set' },
  type: { label: 'Lead type', empty: 'New' },
  month: { label: 'Created month', empty: 'No date' },
  status: { label: 'Active status', empty: 'Active' }
};

/* Dimensions offered as multi-select filters, in display order. */
export const FILTER_DIMENSIONS = ['stage', 'owner', 'state', 'district', 'city', 'program', 'grade', 'source', 'type', 'addedBy', 'role'];

export const MEASURES = {
  count: { label: 'Number of leads', format: 'int' },
  students: { label: 'Student strength', format: 'int' },
  open: { label: 'Open leads', format: 'int' },
  won: { label: 'Won leads', format: 'int' },
  lost: { label: 'Lost leads', format: 'int' },
  quoted: { label: 'Quoted value', format: 'inr' },
  pipeline: { label: 'Open pipeline value', format: 'inr' },
  wonValue: { label: 'Won contract value', format: 'inr' },
  collected: { label: 'Fees collected', format: 'inr' }
};

export const DATE_PRESETS = [
  ['all', 'All dates'], ['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'],
  ['thisMonth', 'This month'], ['lastMonth', 'Last month'], ['thisQuarter', 'This quarter'],
  ['thisFy', 'This financial year (Apr–Mar)'], ['lastFy', 'Last financial year'],
  ['thisYear', 'This calendar year'], ['custom', 'Custom range']
];

const CLOSED = ['Won', 'Lost'];
const text = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const key = value => text(value).toLowerCase();
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const isOpenLead = lead => lead?.active !== false && !CLOSED.includes(lead?.stage);

/* The quotation that describes a lead: the accepted one, else the latest still in play. */
export function currentQuote(leadId, quotes = []) {
  const live = quotes.filter(quote => quote.lead === leadId && quote.status !== 'Superseded');
  return live.filter(quote => quote.status === 'Accepted').at(-1) || live.at(-1) || null;
}

const unique = list => [...new Set(list.filter(Boolean))];

/* Programme ids for a lead: from its current quotation, else the programmes of interest on the lead. */
export function leadPrograms(lead, quotes = []) {
  const rows = currentQuote(lead.id, quotes)?.rows || [];
  const quoted = unique(rows.map(row => row.p));
  return quoted.length ? quoted : unique(Array.isArray(lead.programs) ? lead.programs : []);
}

/* Grades for a lead: from its current quotation, else the grades of interest on the lead. */
export function leadGrades(lead, quotes = []) {
  const rows = currentQuote(lead.id, quotes)?.rows || [];
  const quoted = unique(rows.map(row => text(row.grade)));
  const list = quoted.length ? quoted : unique((Array.isArray(lead.grades) ? lead.grades : []).map(text));
  return list.sort(compareGrades);
}

/* Students quoted per programme id and per grade on the lead's current quotation. */
export function quotedStudents(lead, quotes = []) {
  const byProgram = {}, byGrade = {};
  for (const row of currentQuote(lead.id, quotes)?.rows || []) {
    const n = Number(row.n) || 0;
    if (row.p) byProgram[row.p] = (byProgram[row.p] || 0) + n;
    const grade = text(row.grade);
    if (grade) byGrade[grade] = (byGrade[grade] || 0) + n;
  }
  return { byProgram, byGrade };
}

function compareGrades(a, b) {
  const x = Number(a), y = Number(b);
  if (Number.isFinite(x) && Number.isFinite(y)) return x - y;
  if (Number.isFinite(x)) return 1;
  if (Number.isFinite(y)) return -1;
  return String(a).localeCompare(String(b));
}

/* Keys a lead falls under for one dimension. Programme and grade can give several keys. */
export function dimensionKeys(lead, dimension, ctx) {
  switch (dimension) {
    case 'stage': return [lead.stage || 'New'];
    case 'owner': return [lead.to || ''];
    case 'addedBy': return [lead.by || ''];
    case 'role': return [ctx.users.find(user => user.id === lead.to)?.role || ''];
    case 'state': case 'district': case 'city': case 'source': return [key(lead[dimension])];
    case 'program': { const list = leadPrograms(lead, ctx.quotes); return list.length ? list : ['']; }
    case 'grade': { const list = leadGrades(lead, ctx.quotes); return list.length ? list : ['']; }
    case 'type': return [lead.type === 'Existing' ? 'Existing' : 'New'];
    case 'month': return [String(lead.created || '').slice(0, 7)];
    case 'status': return [lead.active === false ? 'Inactive' : 'Active'];
    default: throw new Error(`Unknown dimension ${dimension}`);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Human label for a key. Free-text keys (state, district…) keep the first spelling seen in `leads`. */
export function dimensionLabel(dimension, value, ctx, leads = []) {
  const info = DIMENSIONS[dimension];
  if (value === '' || value == null) return info.empty;
  switch (dimension) {
    case 'owner': case 'addedBy': {
      const user = ctx.users.find(item => item.id === value);
      return user ? user.name : 'Former user';
    }
    case 'role': return ctx.roleLabel ? ctx.roleLabel(value) : value;
    case 'program': return ctx.products.find(item => item.id === value)?.name || 'Removed programme';
    case 'grade': return Number.isFinite(Number(value)) ? `Grade ${value}` : value;
    case 'month': {
      const [y, m] = String(value).split('-');
      return MONTHS[Number(m) - 1] ? `${MONTHS[Number(m) - 1]} ${y}` : value;
    }
    case 'state': case 'district': case 'city': case 'source': {
      const found = leads.find(lead => key(lead[dimension]) === value);
      return found ? text(found[dimension]) : value;
    }
    default: return String(value);
  }
}

function orderKeys(dimension, keys, ctx, labelOf) {
  const sorted = [...keys];
  const emptyLast = (a, b) => (a === '') - (b === '');
  if (dimension === 'stage') {
    const at = stage => { const index = ctx.stages.indexOf(stage); return index < 0 ? 99 : index; };
    return sorted.sort((a, b) => at(a) - at(b));
  }
  if (dimension === 'grade') return sorted.sort((a, b) => emptyLast(a, b) || compareGrades(a, b));
  if (dimension === 'month') return sorted.sort((a, b) => emptyLast(a, b) || a.localeCompare(b));
  if (dimension === 'type') return sorted.sort((a, b) => (a === 'Existing') - (b === 'Existing'));
  if (dimension === 'status') return sorted.sort((a, b) => (a === 'Inactive') - (b === 'Inactive'));
  return sorted.sort((a, b) => emptyLast(a, b) || labelOf(a).localeCompare(labelOf(b)));
}

/* Group leads by a dimension. A lead quoted for several programmes or grades appears in each.
   `ensure` adds groups with no leads (for example every stage, so Kanban columns are complete). */
export function groupLeads(leads, dimension, ctx, { ensure = [], sort = 'natural', labelLeads = leads } = {}) {
  const map = new Map(ensure.map(item => [item, []]));
  for (const lead of leads) {
    for (const value of dimensionKeys(lead, dimension, ctx)) {
      if (!map.has(value)) map.set(value, []);
      map.get(value).push(lead);
    }
  }
  const labelOf = value => dimensionLabel(dimension, value, ctx, labelLeads);
  let keys = orderKeys(dimension, map.keys(), ctx, labelOf);
  if (sort === 'count') keys = keys.sort((a, b) => (a === '') - (b === '') || map.get(b).length - map.get(a).length);
  return keys.map(value => ({ key: value, label: labelOf(value), leads: map.get(value) }));
}

/* Filter values a user can pick from: every key present in `leads` for that dimension. */
export function filterOptions(leads, dimension, ctx) {
  return groupLeads(leads, dimension, ctx).map(group => ({ key: group.key, label: group.label, count: group.leads.length }));
}

export function emptyFilters(preset = 'all', today) {
  const filters = { q: '', status: 'active', preset, from: '', to: '' };
  for (const dimension of FILTER_DIMENSIONS) filters[dimension] = [];
  if (today) Object.assign(filters, datePresetRange(preset, today));
  return filters;
}

export function searchText(lead) {
  return [lead.school, lead.person, lead.phone, lead.area, lead.city, lead.district, lead.state,
    lead.source, lead.type === 'Existing' ? 'Existing' : 'New', lead.renewalPeriod].map(text).join(' ').toLowerCase();
}

/* Apply filters. `skipDates` ignores the created-date range (used by activity reports
   whose own dates, such as follow-up due dates or payment dates, are filtered instead). */
export function filterLeads(leads, filters, ctx, { skipDates = false } = {}) {
  const query = key(filters.q);
  return leads.filter(lead => {
    if (filters.status === 'active' && lead.active === false) return false;
    if (filters.status === 'inactive' && lead.active !== false) return false;
    if (!skipDates) {
      if (filters.from && !(lead.created >= filters.from)) return false;
      if (filters.to && !(lead.created <= filters.to)) return false;
    }
    if (query && !searchText(lead).includes(query)) return false;
    for (const dimension of FILTER_DIMENSIONS) {
      const chosen = filters[dimension];
      if (chosen?.length && !dimensionKeys(lead, dimension, ctx).some(value => chosen.includes(value))) return false;
    }
    return true;
  });
}

export const inDateRange = (date, filters) =>
  !!date && (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);

/* Readable list of the active filters, for report headers, PDF and Excel. */
export function describeFilters(filters, ctx, leads = []) {
  const parts = [['Created', filters.from || filters.to ? `${filters.from || 'start'} to ${filters.to || 'today'}` : 'All dates']];
  parts.push(['Lead status', filters.status === 'all' ? 'Active and inactive' : filters.status === 'inactive' ? 'Inactive only' : 'Active only']);
  for (const dimension of FILTER_DIMENSIONS) {
    const chosen = filters[dimension];
    if (chosen?.length) parts.push([DIMENSIONS[dimension].label, chosen.map(value => dimensionLabel(dimension, value, ctx, leads)).join(', ')]);
  }
  if (text(filters.q)) parts.push(['Search', text(filters.q)]);
  return parts;
}

export function datePresetRange(preset, today) {
  const now = new Date(`${today}T00:00:00`);
  const shift = days => { const d = new Date(now); d.setDate(d.getDate() + days); return iso(d); };
  const y = now.getFullYear(), m = now.getMonth();
  const fyStart = m >= 3 ? y : y - 1;
  switch (preset) {
    case 'today': return { from: today, to: today };
    case '7d': return { from: shift(-6), to: today };
    case '30d': return { from: shift(-29), to: today };
    case 'thisMonth': return { from: iso(new Date(y, m, 1)), to: today };
    case 'lastMonth': return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case 'thisQuarter': return { from: iso(new Date(y, m - m % 3, 1)), to: today };
    case 'thisFy': return { from: `${fyStart}-04-01`, to: today };
    case 'lastFy': return { from: `${fyStart - 1}-04-01`, to: `${fyStart}-03-31` };
    case 'thisYear': return { from: `${y}-01-01`, to: today };
    default: return { from: '', to: '' };
  }
}

/* Totals for a set of leads. Each lead counts once, however many groups it falls in. */
export function summarize(leads, ctx) {
  const list = [...new Set(leads)];
  const won = list.filter(lead => lead.stage === 'Won'), lost = list.filter(lead => lead.stage === 'Lost');
  const open = list.filter(isOpenLead);
  const wonValue = won.reduce((sum, lead) => sum + ctx.wonValue(lead), 0);
  return {
    count: list.length,
    open: open.length,
    won: won.length,
    lost: lost.length,
    inactive: list.filter(lead => lead.active === false).length,
    students: list.reduce((sum, lead) => sum + (Number(lead.strength) || 0), 0),
    quoted: list.reduce((sum, lead) => sum + ctx.quotedValue(lead), 0),
    pipeline: open.reduce((sum, lead) => sum + ctx.quotedValue(lead), 0),
    wonValue,
    collected: list.reduce((sum, lead) => sum + ctx.collected(lead), 0),
    winRate: won.length + lost.length ? won.length / (won.length + lost.length) : 0,
    conversion: list.length ? won.length / list.length : 0,
    avgDeal: won.length ? wonValue / won.length : 0
  };
}

export const measureValue = (leads, measure, ctx) => summarize(leads, ctx)[measure] ?? 0;

/* Matrix (pivot) of leads: rows × columns, one measure. Row, column and grand totals
   count each lead once, so they can be less than the sum of cells for programme or grade. */
export function pivotLeads(leads, rowDimension, columnDimension, measure, ctx, { ensureRows = [], ensureColumns = [] } = {}) {
  const rows = groupLeads(leads, rowDimension, ctx, { ensure: ensureRows });
  const columns = groupLeads(leads, columnDimension, ctx, { ensure: ensureColumns });
  const columnSets = columns.map(column => new Set(column.leads));
  return {
    rows: rows.map(row => ({
      key: row.key,
      label: row.label,
      cells: columnSets.map(set => measureValue(row.leads.filter(lead => set.has(lead)), measure, ctx)),
      total: measureValue(row.leads, measure, ctx)
    })),
    columns: columns.map(column => ({ key: column.key, label: column.label, total: measureValue(column.leads, measure, ctx) })),
    total: measureValue(leads, measure, ctx)
  };
}
