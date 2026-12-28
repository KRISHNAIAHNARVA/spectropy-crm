const finiteAmount = value => Number.isFinite(Number(value)) && Number(value) >= 0;

export const PROGRAM_SERVICE_BASES = ['programStudent', 'programGrade'];
export const isProgramService = service => PROGRAM_SERVICE_BASES.includes(service?.basis);
const configuredRate = value => value != null && value !== '' && finiteAmount(value);

/*
 * Charges for a service priced per programme:
 * - programStudent: the programme's rate × the students quoted for that programme
 * - programGrade: the programme's rate once for each distinct grade quoted for that programme
 * Programmes without a configured rate are not offered for the service and are skipped.
 */
export function programServiceCharges(service, rows, products = []) {
  const byProgram = new Map();
  for (const row of rows || []) {
    // Bundle package rows already include their services in the package price.
    if (!row || typeof row.p !== 'string' || row.pkg) continue;
    if (!byProgram.has(row.p)) byProgram.set(row.p, { students: 0, grades: new Set(), name: row.programName });
    const entry = byProgram.get(row.p);
    entry.students += Number(row.n) || 0;
    entry.grades.add(String(row.grade));
  }
  const charges = [];
  for (const [programId, entry] of byProgram) {
    const rate = service.programRates?.[programId];
    if (!configuredRate(rate)) continue;
    const programName = entry.name || products.find(item => item.id === programId)?.name || 'Programme';
    if (service.basis === 'programStudent') {
      charges.push({ p: programId, programName, units: entry.students, rate: Number(rate) });
    } else {
      for (const grade of [...entry.grades].sort((a, b) => Number(a) - Number(b)))
        charges.push({ p: programId, programName, grade, units: 1, rate: Number(rate) });
    }
  }
  return charges;
}

/*
 * A bundle package combines a programme, a subject group (its subjects) and included
 * services under one price per student. Quotations store this snapshot so later catalogue
 * changes do not alter a saved quotation.
 */
export function packageSnapshot(pkg, { products = [], services = [], subjectGroups = [] } = {}) {
  if (!pkg) throw new Error('Choose a bundle package for each grade.');
  const product = products.find(item => item.id === pkg.p);
  const group = subjectGroups.find(item => item.id === pkg.group);
  if (!product) throw new Error(`The programme in package ${pkg.name} no longer exists.`);
  if (!group || !Array.isArray(group.subjects) || !group.subjects.length)
    throw new Error(`The subject group in package ${pkg.name} no longer exists.`);
  if (!finiteAmount(pkg.price)) throw new Error(`Set a valid price per student for package ${pkg.name}.`);
  const included = (pkg.services || []).map(entry => {
    const service = services.find(item => item.id === entry.id);
    if (!service) throw new Error(`A service in package ${pkg.name} no longer exists.`);
    return entry.visits == null ? { id: service.id, name: service.name }
      : { id: service.id, name: service.name, visits: Number(entry.visits) };
  });
  return {
    pkg: pkg.id,
    packageName: pkg.name,
    p: product.id,
    programName: product.name,
    group: group.id,
    groupName: group.name,
    subjects: [...group.subjects],
    services: included,
    unitPrice: Number(pkg.price)
  };
}

export const packageServiceText = services => (services || [])
  .map(item => item.visits ? `${item.name} (${item.visits} visit${item.visits === 1 ? '' : 's'})` : item.name).join(', ');

function discountBreakdown(base, students, quote, tiers, specials) {
  const tier = quote.discountSnapshot?.tier ??
    [...tiers].sort((a, b) => Number(b.min) - Number(a.min)).find(item => students >= Number(item.min)) ??
    { min: 0, pct: 0 };
  const special = quote.discountSnapshot?.special ??
    specials.find(item => item.id === quote.special);
  const strengthDiscount = base * (Number(tier.pct) || 0) / 100;
  const specialDiscount = special ? (base - strengthDiscount) * (Number(special.pct) || 0) / 100 : 0;
  return {
    tier,
    special,
    strengthDiscount,
    specialDiscount,
    total: base - strengthDiscount - specialDiscount
  };
}

function calculateLegacyQuote(quote, { products, services, tiers, specials }) {
  let students = 0, base = 0, programBase = 0;
  const lines = [], items = [];
  for (const row of quote.rows || []) {
    const product = products.find(item => item.id === row.p);
    if (!product) continue;
    const count = Number(row.n) || 0;
    const value = Number(product.price) * count;
    students += count;
    programBase += value;
    base += value;
    lines.push([`${product.name} · Grade ${row.grade}`, `${count} × ${product.price}`, value]);
    items.push({ kind: 'program', title: product.name, detail: '', grade: row.grade, qty: count, unit: 'student', rate: Number(product.price), value });
  }
  for (const serviceId of quote.svc || []) {
    const service = services.find(item => item.id === serviceId);
    if (!service) continue;
    const value = service.basis === 'student' ? Number(service.cost) * students : Number(service.cost);
    base += value;
    lines.push([
      service.name,
      service.basis === 'student' ? `${students} × ${service.cost}` : 'per school',
      value
    ]);
    items.push({ kind: 'service', title: service.name, detail: '', qty: service.basis === 'student' ? students : 1,
      unit: service.basis === 'student' ? 'student' : 'school', rate: Number(service.cost), value });
  }
  const discount = discountBreakdown(base, students, quote, tiers, specials);
  return {
    n: students, base, programBase, serviceBase: base - programBase,
    tier: discount.tier, sp: discount.special,
    d1: discount.strengthDiscount, d2: discount.specialDiscount,
    total: discount.total, lines, items, per: students ? discount.total / students : 0
  };
}

function packageRowLine(row, packages, catalog) {
  const pkg = packages.find(item => item.id === row.pkg);
  let detail = row.packageName ? row : null;
  if (!detail && pkg) {
    try { detail = packageSnapshot(pkg, catalog); } catch { detail = null; }
  }
  const unitPrice = Number(row.unitPrice ?? detail?.unitPrice ?? 0);
  const count = Number(row.n) || 0;
  const parts = detail ? [
    `${detail.programName} · ${detail.groupName} (${detail.subjects.join(', ')})`,
    detail.services?.length ? `incl. ${packageServiceText(detail.services)}` : ''
  ].filter(Boolean).join(' · ') : '';
  return {
    count, value: unitPrice * count,
    item: { kind: 'package', title: detail?.packageName || pkg?.name || 'Bundle package', detail: parts, grade: row.grade, qty: count, unit: 'student', rate: unitPrice, value: unitPrice * count },
    line: [
      `${detail?.packageName || pkg?.name || 'Bundle package'} package${parts ? ` — ${parts}` : ''} · Grade ${row.grade}`,
      `${count} × ${unitPrice} per student (all-inclusive)`,
      unitPrice * count
    ]
  };
}

function calculateBundleQuote(quote, { products, services, tiers, specials, subjectGroups, packages }) {
  let students = 0, programBase = 0, serviceBase = 0, packageBase = 0;
  /* lines: text for the CRM screens. items: the same charges as data, for the builder and the printed quotation. */
  const lines = [], items = [];
  for (const row of quote.rows || []) {
    if (row?.pkg) {
      const item = packageRowLine(row, packages, { products, services, subjectGroups });
      students += item.count;
      programBase += item.value;
      packageBase += item.value;
      lines.push(item.line);
      items.push(item.item);
      continue;
    }
    const product = products.find(item => item.id === row.p);
    const group = subjectGroups.find(item => item.id === row.group);
    const subjects = row.subjects || group?.subjects || [];
    const subjectPrices = row.subjectPrices || product?.subjectPrices || {};
    const unitPrice = row.unitPrice ?? subjects.reduce((sum, subject) => sum + Number(subjectPrices[subject] || 0), 0);
    const count = Number(row.n) || 0;
    const value = unitPrice * count;
    students += count;
    programBase += value;
    lines.push([
      `${row.programName || product?.name || 'Programme'} · ${row.groupName || group?.name || 'Subject group'} (${subjects.join(', ')}) · Grade ${row.grade}`,
      `${count} × ${unitPrice} per student`,
      value
    ]);
    items.push({ kind: 'program', title: row.programName || product?.name || 'Programme',
      detail: `${row.groupName || group?.name || 'Subject group'}: ${subjects.join(', ')}`, grade: row.grade, qty: count, unit: 'student', rate: unitPrice, value });
  }
  for (const selection of quote.svc || []) {
    const serviceId = typeof selection === 'string' ? selection : selection.id;
    const service = services.find(item => item.id === serviceId);
    if (!service) continue;
    const charges = Array.isArray(selection.charges) ? selection.charges
      : isProgramService(service) ? programServiceCharges(service, quote.rows, products) : null;
    if (charges) {
      for (const charge of charges) {
        const value = Number(charge.units) * Number(charge.rate);
        serviceBase += value;
        lines.push(charge.grade == null
          ? [`${selection.name || service.name} · ${charge.programName}`, `${charge.units} students × ${charge.rate} per student`, value]
          : [`${selection.name || service.name} · ${charge.programName} · Grade ${charge.grade}`, `${charge.rate} per grade`, value]);
        items.push({ kind: 'service', title: selection.name || service.name, detail: charge.programName, grade: charge.grade,
          qty: Number(charge.units), unit: charge.grade == null ? 'student' : 'grade', rate: Number(charge.rate), value });
      }
      continue;
    }
    const visits = typeof selection === 'string' ? 1 : Number(selection.visits) || 1;
    const rate = typeof selection === 'string' ? Number(service.cost) : Number(selection.rate ?? service.cost);
    const value = rate * visits;
    serviceBase += value;
    lines.push([selection.name || service.name, `${visits} × ${rate} per visit / school`, value]);
    items.push({ kind: 'service', title: selection.name || service.name, detail: '', qty: visits, unit: 'visit', rate, value });
  }
  const base = programBase + serviceBase;
  const discount = discountBreakdown(base, students, quote, tiers, specials);
  return {
    n: students, base, programBase, serviceBase, packageBase,
    tier: discount.tier, sp: discount.special,
    d1: discount.strengthDiscount, d2: discount.specialDiscount,
    total: discount.total, lines, items, per: students ? discount.total / students : 0,
    programPer: students ? programBase / students : 0
  };
}

export function calculateQuote(quote, catalog) {
  const data = {
    products: catalog.products || [],
    services: catalog.services || [],
    tiers: catalog.tiers || [],
    specials: catalog.specials || [],
    subjectGroups: catalog.subjectGroups || [],
    packages: catalog.packages || []
  };
  return quote.pricingVersion === 2
    ? calculateBundleQuote(quote, data)
    : calculateLegacyQuote(quote, data);
}

/* Once a quotation is approved or accepted it is a fixed record. */
export const quoteEditable = quote => ['Draft', 'Pending approval'].includes(quote?.status);

export function snapshotBundleQuote(draft, catalog) {
  const rows = (draft.rows || []).map(row => {
    if (row.pkg) {
      const pkg = (catalog.packages || []).find(item => item.id === row.pkg && item.on !== false);
      if (!pkg) throw new Error('Choose an active bundle package for each grade.');
      const count = Number(row.n);
      if (!Number.isInteger(count) || count < 0)
        throw new Error('Enter a whole-number student count for each grade.');
      return { ...packageSnapshot(pkg, catalog), grade: row.grade, n: count };
    }
    const product = catalog.products.find(item => item.id === row.p && item.active);
    const group = catalog.subjectGroups.find(item => item.id === row.group);
    if (!product) throw new Error('Choose an active programme for each grade.');
    if (!group || !Array.isArray(group.subjects) || !group.subjects.length)
      throw new Error('Choose a configured subject group for each grade.');
    const subjectPrices = {};
    for (const subject of group.subjects) {
      const price = product.subjectPrices?.[subject];
      if (price == null || price === '' || !finiteAmount(price))
        throw new Error(`Set a valid ${subject} per-student price for ${product.name} in Super Admin settings.`);
      subjectPrices[subject] = Number(price);
    }
    const count = Number(row.n);
    if (!Number.isInteger(count) || count < 0)
      throw new Error('Enter a whole-number student count for each grade.');
    return {
      ...row,
      n: count,
      programName: product.name,
      groupName: group.name,
      subjects: [...group.subjects],
      subjectPrices,
      unitPrice: Object.values(subjectPrices).reduce((sum, price) => sum + price, 0)
    };
  });
  const students = rows.reduce((sum, row) => sum + row.n, 0);
  if (!rows.length || students <= 0) throw new Error('Enter student counts by grade before saving the quotation.');

  const svc = (draft.svc || []).map(selection => {
    const service = catalog.services.find(item => item.id === selection.id && item.on !== false);
    if (!service) throw new Error('Remove inactive services from this quotation.');
    if (isProgramService(service)) {
      const charges = programServiceCharges(service, rows, catalog.products);
      if (!charges.length)
        throw new Error(`${service.name} has no price for the programmes in this quotation. Set it in Catalog & pricing or untick the service.`);
      return { id: service.id, name: service.name, basis: service.basis, charges };
    }
    const visits = Number(selection.visits);
    if (!Number.isInteger(visits) || visits < 1 || visits > 1000)
      throw new Error(`Enter between 1 and 1,000 visits for ${service.name}.`);
    if (!finiteAmount(service.cost)) throw new Error(`Set a valid per-visit price for ${service.name}.`);
    return { id: service.id, name: service.name, visits, rate: Number(service.cost) };
  });

  const tier = [...catalog.tiers].sort((a, b) => Number(b.min) - Number(a.min))
    .find(item => students >= Number(item.min)) || { min: 0, pct: 0 };
  const chosenSpecial = catalog.specials.find(item => item.id === draft.special);
  return {
    ...draft,
    pricingVersion: 2,
    rows,
    svc,
    discountSnapshot: {
      tier: { min: Number(tier.min) || 0, pct: Number(tier.pct) || 0 },
      special: chosenSpecial ? {
        id: chosenSpecial.id,
        name: chosenSpecial.name,
        pct: Number(chosenSpecial.pct) || 0,
        approval: !!chosenSpecial.approval
      } : null
    }
  };
}
