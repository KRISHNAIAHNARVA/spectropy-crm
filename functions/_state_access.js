import { isProgramService, packageSnapshot, programServiceCharges, quoteEditable } from '../src/quotation-pricing.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
const periodKey = value => typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : '';

export const isSuperAdmin = user => user?.id === 'u1';
export const isScopedPartner = user => ['Channel', 'Distributor'].includes(user?.role);
export const isPartnerSales = user => user?.role === 'PartnerSales';
export const canManagePartnerTeam = user => isScopedPartner(user);
const has = (user, permission) => !!user?.perms?.[permission] ||
  (isScopedPartner(user) && ['allLeads', 'assign', 'invoices', 'reports'].includes(permission));
export const canManageTeam = user => isSuperAdmin(user) || has(user, 'team');
export const canSeeAllLeads = user => isSuperAdmin(user) || has(user, 'allLeads');

function partnerOwnerId(user) {
  if (isScopedPartner(user)) return user.id;
  return isPartnerSales(user) ? user.partnerId : null;
}

export function validAdminVisibility(visibility, users) {
  if (!visibility || typeof visibility !== 'object' || !Array.isArray(visibility.adminIds))
    return false;
  if (visibility.mode === 'all') return visibility.adminIds.length === 0;
  return visibility.mode === 'selected' && visibility.adminIds.length > 0 &&
    visibility.adminIds.length <= 100 &&
    new Set(visibility.adminIds).size === visibility.adminIds.length &&
    visibility.adminIds.every(id => typeof id === 'string' && id !== 'u1' &&
      users.some(user => user.id === id && user.role === 'Admin'));
}

// Channel/Distributor organizations (the partner plus its sales staff) are visible only to
// the Super Admin, to Admins allowed by the partner's adminVisibility, and to the
// organization itself. Other internal roles never see partner organization data.
function canSeePartner(actor, partner) {
  if (!isScopedPartner(partner) || isSuperAdmin(actor) || partnerOwnerId(actor) === partner.id) return true;
  if (actor.role !== 'Admin') return false;
  const visibility = partner.adminVisibility;
  if (!visibility || visibility.mode === 'all') return true;
  return visibility.mode === 'selected' &&
    Array.isArray(visibility.adminIds) && visibility.adminIds.includes(actor.id);
}

export function withAccountProfiles(state, accounts) {
  const result = clone(state);
  const profiles = new Map(accounts.map(account => [account.user_id, account]));
  result.users = result.users.map(user => {
    const account = profiles.get(user.id);
    return account ? { ...user, name: account.display_name, phone: account.phone, email: account.email } : user;
  });
  return result;
}

export function visibleState(state, actor) {
  const result = clone(state);
  const ownLead = actor.role === 'School' ? actor.lead : null;
  const partnerManager = canManagePartnerTeam(actor);
  const teamManager = canManageTeam(actor);
  const hiddenPartnerIds = new Set(state.users
    .filter(user => isScopedPartner(user) && !canSeePartner(actor, user))
    .map(user => user.id));
  const hiddenOrgUserIds = new Set(state.users
    .filter(user => hiddenPartnerIds.has(partnerOwnerId(user)))
    .map(user => user.id));
  // A lead the actor works on directly (or a school's own record) stays visible even when it
  // came from a hidden partner organization; the partner's users and other records do not.
  const hiddenLeadIds = new Set(state.leads
    .filter(lead => (hiddenOrgUserIds.has(lead.to) || hiddenOrgUserIds.has(lead.by)) &&
      lead.to !== actor.id && lead.by !== actor.id && lead.id !== ownLead)
    .map(lead => lead.id));
  const partnerTeamIds = partnerManager
    ? new Set(state.users.filter(user => user.id === actor.id || user.partnerId === actor.id)
      .map(user => user.id))
    : new Set();
  const allLeads = canSeeAllLeads(actor) && !partnerManager && !isPartnerSales(actor);
  const leads = state.leads.filter(lead => !hiddenLeadIds.has(lead.id) &&
    (partnerManager
      ? partnerTeamIds.has(lead.to) || partnerTeamIds.has(lead.by)
      : isPartnerSales(actor)
        ? lead.to === actor.id || lead.by === actor.id
        : allLeads || lead.to === actor.id || lead.by === actor.id ||
          (ownLead && lead.id === ownLead)));
  const leadIds = new Set(leads.map(lead => lead.id));
  const visibleUserIds = new Set([
    actor.id, ...partnerTeamIds, ...(isPartnerSales(actor) ? [actor.partnerId] : []),
    ...leads.flatMap(lead => [lead.to, lead.by])
  ]);

  result.leads = leads;
  result.fu = state.fu.filter(item => leadIds.has(item.lead));
  // A school login sees (read-only) its own quotations, except ones still awaiting discount
  // approval, and its own invoices and payments.
  result.quotes = has(actor, 'quotes') ? state.quotes.filter(item => leadIds.has(item.lead))
    : ownLead ? state.quotes.filter(item => item.lead === ownLead && item.status !== 'Pending approval') : [];
  result.inv = has(actor, 'invoices') || ownLead ? state.inv.filter(item => leadIds.has(item.lead)) : [];
  const invoiceIds = new Set(result.inv.map(item => item.id));
  result.pays = has(actor, 'invoices') || ownLead ? state.pays.filter(item => invoiceIds.has(item.inv)) : [];
  result.released = teamManager
    ? Object.fromEntries(Object.entries(state.released).filter(([key]) => {
      const [userId, leadId] = key.split('|');
      return !hiddenOrgUserIds.has(userId) && !hiddenLeadIds.has(leadId);
    }))
    : partnerManager
      ? Object.fromEntries(Object.entries(state.released).filter(([key]) => {
        const [userId, leadId] = key.split('|');
        return partnerTeamIds.has(userId) && leadIds.has(leadId);
      }))
    : Object.fromEntries(Object.entries(state.released).filter(([key]) => key.startsWith(`${actor.id}|`)));
  result.log = teamManager
    ? state.log.filter(item => !hiddenOrgUserIds.has(item.u))
    : partnerManager
      ? state.log.filter(item => partnerTeamIds.has(item.u))
      : state.log.filter(item => item.u === actor.id);
  const users = state.users.filter(user => !hiddenOrgUserIds.has(user.id) &&
    (!partnerManager || partnerTeamIds.has(user.id)) &&
    (!isPartnerSales(actor) || user.id === actor.id || user.id === actor.partnerId));
  // Partner managers get full records for their own team (users is already limited to it).
  result.users = teamManager || partnerManager ? users : users.map(user => {
    if (user.id === actor.id) return user;
    return { ...user, email: undefined, phone: visibleUserIds.has(user.id) ? user.phone : '', perms: {} };
  });
  return result;
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const denied = message => ({ error: message, status: 403 });

function mergeVisibleItems(existing, incoming, visibleIds, validateCreate, validateUpdate, validateDelete = () => false) {
  const oldVisible = existing.filter(item => visibleIds.has(item.id));
  const oldById = new Map(oldVisible.map(item => [item.id, item]));
  const incomingById = new Map();
  for (const item of incoming) {
    if (!item || typeof item.id !== 'string' || incomingById.has(item.id))
      return denied('Invalid or duplicate record');
    incomingById.set(item.id, item);
  }
  for (const item of oldVisible) {
    if (!incomingById.has(item.id)) {
      if (!validateDelete(item)) return denied('This record cannot be deleted while it has linked CRM history');
      continue;
    }
    const next = incomingById.get(item.id);
    if (!same(item, next) && !validateUpdate(item, next)) return denied('You do not have permission to change this record');
  }
  const allExistingIds = new Set(existing.map(item => item.id));
  const additions = incoming.filter(item => !oldById.has(item.id));
  if (additions.some(item => allExistingIds.has(item.id))) return denied('Record ID already exists');
  if (additions.some(item => !validateCreate(item))) return denied('You do not have permission to add this record');
  const updates = incomingById;
  return {
    value: existing
      .filter(item => !visibleIds.has(item.id) || updates.has(item.id))
      .map(item => updates.has(item.id) && visibleIds.has(item.id) ? updates.get(item.id) : item)
      .concat(additions)
  };
}

export function mergeUserState(existing, incoming, actor) {
  if (!incoming || incoming.v !== existing.v || !Array.isArray(incoming.users) ||
      !Array.isArray(incoming.leads) || !Array.isArray(incoming.fu) ||
      !Array.isArray(incoming.quotes) || !Array.isArray(incoming.inv) ||
      !Array.isArray(incoming.pays) || !Array.isArray(incoming.log))
    return denied('Invalid CRM data');

  const teamManager = canManageTeam(actor);
  const partnerManager = canManagePartnerTeam(actor);
  const userManager = teamManager || partnerManager;
  const base = visibleState(existing, actor);
  let users = existing.users;
  let released = existing.released;
  const catalogKeys = ['products', 'services', 'tiers', 'specials', 'sched', 'rel', 'releaseDay'];
  const protectedKeys = [
    ...(!has(actor, 'catalog') ? catalogKeys : []),
    ...(!isSuperAdmin(actor) ? ['subjects', 'subjectGroups', 'packages', 'company'] : []),
    ...(!userManager ? ['users'] : []),
    ...(!teamManager && !partnerManager ? ['released'] : [])
  ];
  if (protectedKeys.some(key => !same(base[key], incoming[key])))
    return denied('You do not have permission to change CRM settings or users');
  if (userManager) {
    const visibleUserIds = new Set(base.users.map(user => user.id));
    const visibleLeadIds = new Set(base.leads.map(lead => lead.id));
    const hiddenUserIds = new Set(existing.users
      .filter(user => !visibleUserIds.has(user.id))
      .map(user => user.id));
    const hiddenLeadIds = new Set(existing.leads
      .filter(lead => !visibleLeadIds.has(lead.id))
      .map(lead => lead.id));
    users = [
      ...incoming.users,
      ...existing.users.filter(user => hiddenUserIds.has(user.id))
    ];
    if (partnerManager && !teamManager) {
      const partnerTeamIds = new Set(existing.users
        .filter(user => user.partnerId === actor.id) // staff only: the partner's own commission is paid by SPECTROPY
        .map(user => user.id));
      const releaseError = validatePartnerReleases(base.released, incoming.released,
        partnerTeamIds, visibleLeadIds);
      if (releaseError) return releaseError;
    }
    if (teamManager || partnerManager) {
      released = {
        ...incoming.released,
        ...Object.fromEntries(Object.entries(existing.released).filter(([key]) => {
          const [userId, leadId] = key.split('|');
          return hiddenUserIds.has(userId) || hiddenLeadIds.has(leadId);
        }))
      };
    }
    const userError = validateManagedUsers(existing, users, actor);
    if (userError) return userError;
  }

  const visibleLeadIds = new Set(base.leads.map(item => item.id));
  const orgOwnerId = partnerOwnerId(actor);
  const orgTeamIds = orgOwnerId
    ? new Set(existing.users.filter(user => user.id === orgOwnerId || user.partnerId === orgOwnerId)
      .map(user => user.id))
    : null;
  const validAssignee = to => !orgTeamIds || orgTeamIds.has(to);
  const quoteSource = has(actor, 'quotes') ? incoming.quotes : existing.quotes;
  for (const before of existing.leads) {
    if (!visibleLeadIds.has(before.id) || before.stage === 'Won') continue;
    const after = incoming.leads.find(item => item.id === before.id);
    if (after?.stage === 'Won' &&
        !quoteSource.some(quote => quote.lead === before.id && quote.status === 'Accepted'))
      return denied('Accept a quotation before marking the lead Won');
  }
  const leadResult = mergeVisibleItems(existing.leads, incoming.leads, visibleLeadIds,
    item => has(actor, 'addLeads') && item.by === actor.id &&
      (has(actor, 'assign') || item.to === actor.id) && validAssignee(item.to) &&
      typeof item.school === 'string' && item.school.trim().length > 0 &&
      typeof item.created === 'string' && item.stage === 'New' &&
      validLeadFields(item) && validLeadOpportunity(item, existing.leads, incoming.leads),
    (before, after) => {
      if (actor.role === 'School' || before.by !== after.by || before.created !== after.created) return false;
      if (before.type !== after.type || before.renewalOf !== after.renewalOf ||
          before.renewalPeriod !== after.renewalPeriod) return false;
      if (before.to !== after.to && (!has(actor, 'assign') || !validAssignee(after.to))) return false;
      return (has(actor, 'addLeads') || before.by === actor.id || before.to === actor.id) &&
        validLeadFields(after) && validLeadOpportunity(after, existing.leads, incoming.leads);
    },
    item => has(actor, 'addLeads') &&
      (canSeeAllLeads(actor) || item.by === actor.id || item.to === actor.id) &&
      !hasLeadDependencies(existing, item.id));
  if (leadResult.error) return leadResult;
  const leadIds = new Set(leadResult.value.map(item => item.id));

  const followupIds = new Set(base.fu.map(item => item.id));
  const followupResult = mergeVisibleItems(existing.fu, incoming.fu, followupIds,
    item => item.by === actor.id && leadIds.has(item.lead) && typeof item.note === 'string',
    (before, after) => before.by === actor.id && before.lead === after.lead &&
      before.type === after.type && before.due === after.due && before.note === after.note &&
      before.photo === after.photo && before.selfie === after.selfie);
  if (followupResult.error) return followupResult;

  let products = existing.products, services = existing.services;
  if (has(actor, 'catalog')) {
    if (!validDiscountRules(incoming.tiers, incoming.specials))
      return denied('Discount slabs and special discounts must use valid percentages from 0 to 100');
    if (!validReleaseRules(incoming.rel) ||
        !Number.isInteger(incoming.releaseDay) || incoming.releaseDay < 1 || incoming.releaseDay > 28)
      return denied('Configure valid incentive stages and a monthly release day from 1 to 28');
    if (isSuperAdmin(actor) &&
        (incoming.subjects !== undefined || incoming.subjectGroups !== undefined) &&
        (!validSubjects(incoming.subjects) || !validSubjectGroups(incoming.subjectGroups, incoming.subjects)))
      return denied('Configure valid subjects and subject groups before saving');
    const productResult = mergeVisibleItems(existing.products, incoming.products,
      new Set(existing.products.map(item => item.id)),
      item => validProduct(item, incoming.subjects) && (isSuperAdmin(actor) || hasNoSubjectPrices(item)),
      (before, after) => validProduct(after, incoming.subjects) && before.id === after.id &&
        (isSuperAdmin(actor) || same(before.subjectPrices, after.subjectPrices)),
      item => !existing.quotes.some(quote => quote.rows?.some(row => row.p === item.id)) &&
        !(existing.packages || []).some(pkg => pkg.p === item.id));
    if (productResult.error) return productResult;
    products = productResult.value;
    const serviceResult = mergeVisibleItems(existing.services, incoming.services,
      new Set(existing.services.map(item => item.id)),
      item => validService(item) && (isSuperAdmin(actor) || !isProgramService(item)),
      (before, after) => validService(after) && before.id === after.id &&
        (isSuperAdmin(actor) || (before.basis === after.basis &&
          same(before.programRates ?? null, after.programRates ?? null))),
      item => !existing.quotes.some(quote => quote.svc?.some(selection =>
        (typeof selection === 'string' ? selection : selection.id) === item.id)) &&
        !(existing.packages || []).some(pkg => pkg.services?.some(entry => entry.id === item.id)));
    if (serviceResult.error) return serviceResult;
    services = serviceResult.value;
  }

  if (isSuperAdmin(actor) && incoming.company !== undefined && !validCompany(incoming.company))
    return denied('Enter valid company details for quotations');

  let packages = existing.packages;
  if (isSuperAdmin(actor) && incoming.packages !== undefined) {
    if (!Array.isArray(incoming.packages) || incoming.packages.length > 200)
      return denied('Invalid bundle packages');
    const packageCatalog = {
      products, services, subjectGroups: incoming.subjectGroups ?? existing.subjectGroups ?? []
    };
    const packageResult = mergeVisibleItems(existing.packages || [], incoming.packages,
      new Set((existing.packages || []).map(item => item.id)),
      item => validPackage(item, packageCatalog),
      (before, after) => before.id === after.id && validPackage(after, packageCatalog),
      item => !existing.quotes.some(quote => quote.rows?.some(row => row.pkg === item.id)));
    if (packageResult.error) return packageResult;
    // A package must keep pointing at a subject group that still exists.
    if (packageResult.value.some(pkg => !packageCatalog.subjectGroups.some(group => group.id === pkg.group)))
      return denied('A subject group used by a bundle package cannot be removed');
    packages = packageResult.value;
  }

  let quotes = existing.quotes;
  if (has(actor, 'quotes')) {
    const quoteResult = mergeVisibleItems(existing.quotes, incoming.quotes,
      new Set(base.quotes.map(item => item.id)),
      item => leadIds.has(item.lead) && validQuoteCreate(item, incoming, leadIds),
      (before, after) => before.lead === after.lead && (validQuoteStatusChange(before, after, actor) ||
        (quoteEditable(before) && before.ver === after.ver && validQuoteCreate(after, incoming, leadIds))),
      quoteEditable);
    if (quoteResult.error) return quoteResult;
    quotes = quoteResult.value;
  } else if (!same(base.quotes, incoming.quotes)) return denied('You do not have permission to change quotations');

  let invoices = existing.inv, payments = existing.pays;
  if (has(actor, 'invoices')) {
    if (!same(base.inv, incoming.inv)) {
      if (incoming.inv.length < base.inv.length) return denied('Deleting invoices is not allowed');
      const oldInvoices = new Map(base.inv.map(item => [item.id, item]));
      const additions = incoming.inv.filter(item => !oldInvoices.has(item.id));
      if (base.inv.some(item => !same(item, incoming.inv.find(next => next.id === item.id))) ||
          additions.some(item => !leadIds.has(item.lead) || !Number.isFinite(item.amt) || item.amt < 0))
        return denied('Invalid invoice update');
      invoices = existing.inv.concat(additions);
    }
    if (!same(base.pays, incoming.pays)) {
      if (incoming.pays.length < base.pays.length ||
          base.pays.some((item, index) => !same(item, incoming.pays[index])))
        return denied('Editing or deleting payments is not allowed');
      const additions = incoming.pays.slice(base.pays.length);
      const invoiceById = new Map(invoices.filter(item => leadIds.has(item.lead)).map(item => [item.id, item]));
      const paidByInvoice = new Map();
      for (const payment of additions) {
        const invoice = invoiceById.get(payment.inv);
        const prior = paidByInvoice.has(payment.inv) ? paidByInvoice.get(payment.inv) :
          existing.pays.filter(item => item.inv === payment.inv).reduce((sum, item) => sum + item.amt, 0);
        if (!invoice || !Number.isFinite(payment.amt) || payment.amt <= 0 || payment.amt > invoice.amt - prior)
          return denied('Invalid payment');
        paidByInvoice.set(payment.inv, prior + payment.amt);
      }
      payments = existing.pays.concat(additions);
    }
  } else if (!same(base.inv, incoming.inv) || !same(base.pays, incoming.pays))
    return denied('You do not have permission to change invoices or payments');

  const oldLog = base.log;
  const newLogCount = incoming.log.length - oldLog.length;
  const newLog = incoming.log.slice(0, Math.max(0, newLogCount));
  if (newLogCount < 0 || oldLog.some((item, index) => !same(item, incoming.log[newLogCount + index])) ||
      newLog.some(item => item.u !== actor.id))
    return denied('Activity log entries cannot be edited');

  return {
    value: {
      ...existing,
      ...(has(actor, 'catalog') ? {
        products, services,
        ...Object.fromEntries(catalogKeys.filter(key => key !== 'products' && key !== 'services')
          .map(key => [key, incoming[key]]))
      } : {}),
      ...(isSuperAdmin(actor) ? {
        subjects: incoming.subjects ?? existing.subjects,
        subjectGroups: incoming.subjectGroups ?? existing.subjectGroups,
        ...(incoming.company !== undefined ? { company: incoming.company } : {}),
        ...(packages !== undefined ? { packages } : {})
      } : {}),
      ...(userManager ? { users } : {}),
      ...(teamManager || partnerManager ? { released } : {}),
      leads: leadResult.value,
      fu: followupResult.value,
      quotes,
      inv: invoices,
      pays: payments,
      log: newLog.concat(existing.log)
    }
  };
}

function validLeadOpportunity(item, existing, incoming) {
  const type = item.type ?? 'New';
  if (type === 'New') return item.renewalOf == null && item.renewalPeriod == null;
  if (type !== 'Existing' || item.renewalOf != null ||
      typeof item.renewalPeriod !== 'string' || !periodKey(item.renewalPeriod) ||
      item.renewalPeriod.trim().length > 40 || item.source !== 'Existing customer renewal') return false;

  const validDetails = ['area', 'city', 'district', 'state', 'person', 'prole', 'phone'].every(key =>
    typeof item[key] === 'string' && item[key].length <= 120) &&
    typeof item.school === 'string' && item.school.trim().length > 0 && item.school.length <= 160 &&
    Number.isFinite(Number(item.strength)) && Number(item.strength) >= 0;
  if (!validDetails) return false;

  return ![...existing, ...incoming].some(lead =>
    lead.id !== item.id && lead.type === 'Existing' &&
    periodKey(lead.school) === periodKey(item.school) &&
    periodKey(lead.renewalPeriod) === periodKey(item.renewalPeriod));
}

function validLeadFields(item) {
  const optionalText = ['area', 'city', 'district', 'state', 'person', 'prole', 'phone', 'source'];
  return typeof item.school === 'string' && item.school.trim().length > 0 && item.school.length <= 160 &&
    optionalText.every(key => item[key] == null ||
      (typeof item[key] === 'string' && item[key].length <= (key === 'phone' ? 40 : 120))) &&
    Number.isFinite(Number(item.strength)) && Number(item.strength) >= 0 &&
    (item.active == null || typeof item.active === 'boolean') &&
    validInterestList(item.programs, 80) && validInterestList(item.grades, 12);
}

/* Programmes (catalogue ids) and grades a school is interested in: optional short string lists. */
function validInterestList(list, max) {
  return list == null || (Array.isArray(list) && list.length <= max &&
    list.every(value => typeof value === 'string' && value.length > 0 && value.length <= 64));
}

function validateManagedUsers(state, incoming, actor) {
  const partnerManager = canManagePartnerTeam(actor);
  const before = new Map(state.users.map(user => [user.id, user]));
  const after = new Map(incoming.map(user => [user.id, user]));
  if (after.size !== incoming.length) return denied('Invalid or duplicate user record');
  if ([...after.keys()].some(id => !before.has(id)))
    return denied('Create logins through the account form');
  const deleted = [...before.values()].filter(user => !after.has(user.id));
  if (deleted.some(user => user.id === 'u1' || user.id === actor.id || user.role === 'Admin' ||
      hasUserDependencies(state, user.id)))
    return denied('This user cannot be deleted while protected or linked CRM history exists');
  if (incoming.some(user => !validUser(user, incoming)))
    return denied('Enter valid team member details');
  const root = after.get('u1'), currentActor = after.get(actor.id);
  if (!root || !root.active || root.role !== 'Admin' || !root.perms?.team ||
      !currentActor || !currentActor.active || (!currentActor.perms?.team && !partnerManager))
    return denied('The Super Admin and your own account-management access cannot be disabled here');
  if (actor.id !== 'u1') {
    const oldActor = before.get(actor.id);
    if (oldActor.role !== currentActor.role || !same(oldActor.perms, currentActor.perms))
      return denied('Only the Super Admin can change your own role or permissions');
    for (const [id, user] of before) {
      const updated = after.get(id);
      if (updated && isPartnerSales(user) && user.partnerId !== updated.partnerId)
        return denied('Partner sales staff must remain in their assigned partner organization');
      if (partnerManager && id === actor.id && updated) {
        const terms = ({ name, phone, email, ...rest }) => rest;
        if (!same(terms(user), terms(updated)))
          return denied('Only the Super Admin can change your commission rate or account status');
      }
      if (partnerManager && id !== actor.id) {
        const belongsToActor = user.partnerId === actor.id;
        if (!belongsToActor && updated && !same(user, updated))
          return denied('Partner managers can only manage their own sales staff');
        if (belongsToActor && updated &&
            (user.role !== updated.role || user.partnerId !== updated.partnerId ||
              !same(user.perms, updated.perms) ||
              !same(user.adminVisibility ?? null, updated.adminVisibility ?? null) ||
              user.email !== updated.email))
          return denied('Partner managers cannot change staff roles or permissions');
      }
      if (updated && (isScopedPartner(user) || isScopedPartner(updated)) &&
          (user.role !== updated.role ||
            !same(user.adminVisibility ?? { mode: 'all', adminIds: [] },
              updated.adminVisibility ?? { mode: 'all', adminIds: [] })))
        return denied('Only the Super Admin can change Channel/Distributor visibility');
      if (updated && (user.role === 'Admin' || updated.role === 'Admin') &&
          (user.role !== updated.role || !same(user.perms, updated.perms)))
        return denied('Only the Super Admin can change administrator roles or permissions');
    }
  }
  return null;
}

const validProduct = (item, subjects) => item && typeof item.id === 'string' &&
  typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 160 &&
  typeof item.grades === 'string' && item.grades.length <= 80 &&
  Number.isFinite(Number(item.price)) && Number(item.price) >= 0 &&
  typeof item.active === 'boolean' &&
  (item.subjectPrices == null || (item.subjectPrices && typeof item.subjectPrices === 'object' &&
    !Array.isArray(item.subjectPrices) && Object.entries(item.subjectPrices).every(([subject, price]) =>
      typeof subject === 'string' && subject.length <= 60 &&
      (price === null || (Number.isFinite(Number(price)) && Number(price) >= 0))) &&
    (!Array.isArray(subjects) || subjects.every(subject => subject in item.subjectPrices))));

const validService = item => item && typeof item.id === 'string' &&
  typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 160 &&
  ['student', 'school', 'visit', 'programStudent', 'programGrade'].includes(item.basis) &&
  Number.isFinite(Number(item.cost)) && Number(item.cost) >= 0 &&
  typeof item.on === 'boolean' &&
  (!isProgramService(item) || validProgramRates(item.programRates));

const validPackage = (item, catalog) => {
  if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 80 ||
      typeof item.name !== 'string' || !item.name.trim() || item.name.length > 160 ||
      (item.description != null && (typeof item.description !== 'string' || item.description.length > 500)) ||
      typeof item.on !== 'boolean' ||
      !Number.isFinite(Number(item.price)) || Number(item.price) < 0 ||
      !catalog.products.some(product => product.id === item.p) ||
      !catalog.subjectGroups.some(group => group.id === item.group) ||
      !Array.isArray(item.services) || item.services.length > 50) return false;
  const ids = item.services.map(entry => entry?.id);
  return new Set(ids).size === ids.length && item.services.every(entry => entry &&
    catalog.services.some(service => service.id === entry.id) &&
    (entry.visits == null || (Number.isInteger(entry.visits) && entry.visits >= 1 && entry.visits <= 1000)));
};

const validProgramRates = rates => !!rates && typeof rates === 'object' && !Array.isArray(rates) &&
  Object.keys(rates).length <= 200 &&
  Object.entries(rates).every(([programId, price]) => programId.length <= 80 &&
    (price === null || (Number.isFinite(Number(price)) && Number(price) >= 0)));

const hasNoSubjectPrices = item => !item.subjectPrices ||
  Object.values(item.subjectPrices).every(price => price == null || price === '');

function validSubjects(subjects) {
  return Array.isArray(subjects) && subjects.length > 0 && subjects.length <= 32 &&
    subjects.every(subject => typeof subject === 'string' && subject.trim().length > 0 && subject.length <= 60) &&
    new Set(subjects).size === subjects.length;
}

function validSubjectGroups(groups, subjects) {
  if (!Array.isArray(groups) || groups.length > 64 || !validSubjects(subjects)) return false;
  const subjectSet = new Set(subjects);
  return groups.every(group => group && typeof group.id === 'string' && group.id.length <= 80 &&
    typeof group.name === 'string' && group.name.trim().length > 0 && group.name.length <= 80 &&
    Array.isArray(group.subjects) && group.subjects.length > 0 &&
    group.subjects.every(subject => subjectSet.has(subject)) &&
    new Set(group.subjects).size === group.subjects.length) &&
    new Set(groups.map(group => group.id)).size === groups.length;
}

function validDiscountRules(tiers, specials) {
  if (!Array.isArray(tiers) || !Array.isArray(specials)) return false;
  const validPercent = value => Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100;
  return tiers.every(item => item && Number.isInteger(Number(item.min)) &&
    Number(item.min) >= 0 && validPercent(item.pct)) &&
    new Set(tiers.map(item => Number(item.min))).size === tiers.length &&
    specials.every(item => item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 80 &&
      typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 120 &&
      validPercent(item.pct) && typeof item.approval === 'boolean') &&
    new Set(specials.map(item => item.id)).size === specials.length;
}

function validReleaseRules(rules) {
  const conditions = new Set(['won', 'c50', 'c100', 'delivered']);
  return Array.isArray(rules) && rules.length <= 20 &&
    rules.every(rule => rule && typeof rule.name === 'string' &&
      rule.name.trim().length > 0 && rule.name.length <= 120 &&
      conditions.has(rule.cond) && Number.isFinite(Number(rule.share)) &&
      Number(rule.share) >= 0 && Number(rule.share) <= 100);
}

function validatePartnerReleases(before, after, teamIds, leadIds) {
  if (!after || typeof after !== 'object' || Array.isArray(after))
    return denied('Invalid incentive release data');
  for (const [key, value] of Object.entries(before)) {
    if (!Object.prototype.hasOwnProperty.call(after, key) || !same(after[key], value))
      return denied('Partner managers can only mark their team payouts as paid');
  }
  for (const [key, value] of Object.entries(after)) {
    if (Object.prototype.hasOwnProperty.call(before, key)) continue;
    const [userId, leadId, stage, ...extra] = key.split('|');
    if (extra.length || !teamIds.has(userId) || !leadIds.has(leadId) ||
        !/^\d+$/.test(stage) || typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value))
      return denied('Partner managers can only mark their team payouts as paid');
  }
  return null;
}

/* Company details printed on quotations. validDays 0 leaves the validity date out. */
function validCompany(company) {
  const limits = { address: 240, phone: 60, email: 120, gstin: 20, terms: 1500 };
  return !!company && typeof company === 'object' && !Array.isArray(company) &&
    Object.keys(company).every(key => key === 'validDays' || key in limits) &&
    Object.entries(limits).every(([key, max]) => company[key] == null ||
      (typeof company[key] === 'string' && company[key].length <= max)) &&
    (company.validDays == null ||
      (Number.isInteger(company.validDays) && company.validDays >= 0 && company.validDays <= 365));
}

function validQuoteCreate(quote, state, leadIds) {
  if (!quote || typeof quote.id !== 'string' || !leadIds.has(quote.lead) ||
      !Number.isInteger(quote.ver) || quote.ver < 1 ||
      typeof quote.date !== 'string' || !quote.date ||
      !Array.isArray(quote.rows) || !quote.rows.length || quote.rows.length > 100 ||
      !Array.isArray(quote.svc)) return false;
  if (quote.pricingVersion !== 2) {
    let students = 0;
    for (const row of quote.rows) {
      const count = Number(row?.n);
      if (!row || !state.products.some(product => product.id === row.p) ||
          typeof row.grade !== 'string' || !row.grade ||
          !Number.isInteger(count) || count < 0) return false;
      students += count;
    }
    const special = (state.specials || []).find(item => item.id === quote.special);
    return students > 0 &&
      quote.svc.every(selection => typeof selection === 'string' &&
        state.services.some(service => service.id === selection)) &&
      (!quote.special || !!special) &&
      quote.status === (special?.approval ? 'Pending approval' : 'Draft');
  }
  const groups = state.subjectGroups || [];
  let students = 0;
  for (const row of quote.rows) {
    if (row?.pkg) {
      const pkg = (state.packages || []).find(item => item.id === row.pkg && item.on !== false);
      const count = Number(row.n);
      if (!pkg || !Number.isInteger(count) || count < 0 ||
          typeof row.grade !== 'string' || !/^(?:[1-9]|1[0-2])$/.test(row.grade)) return false;
      let expected;
      try { expected = packageSnapshot(pkg, state); } catch { return false; }
      if (Object.entries(expected).some(([key, value]) => !same(row[key], value))) return false;
      students += count;
      continue;
    }
    const product = state.products.find(item => item.id === row?.p && item.active);
    const group = groups.find(item => item.id === row?.group);
    const count = Number(row?.n);
    if (!product || !group || !Number.isInteger(count) || count < 0 ||
        typeof row.grade !== 'string' || !/^(?:[1-9]|1[0-2])$/.test(row.grade) ||
        !Array.isArray(row.subjects) || !same(row.subjects, group.subjects) ||
        row.programName !== product.name || row.groupName !== group.name ||
        !row.subjectPrices || typeof row.subjectPrices !== 'object' || Array.isArray(row.subjectPrices)) return false;
    let unitPrice = 0;
    for (const subject of group.subjects) {
      const expected = product.subjectPrices?.[subject];
      if (expected == null || !Number.isFinite(Number(expected)) ||
          Number(row.subjectPrices[subject]) !== Number(expected)) return false;
      unitPrice += Number(expected);
    }
    if (Number(row.unitPrice) !== unitPrice) return false;
    students += count;
  }
  if (students < 1) return false;
  for (const selection of quote.svc) {
    const service = state.services.find(item => item.id === selection?.id && item.on !== false);
    if (service && isProgramService(service)) {
      const expected = programServiceCharges(service, quote.rows, state.products);
      if (selection.name !== service.name || selection.basis !== service.basis || !expected.length ||
          !same(selection.charges, expected)) return false;
      continue;
    }
    if (!service || selection.name !== service.name ||
        !Number.isInteger(selection.visits) || selection.visits < 1 || selection.visits > 1000 ||
        Number(selection.rate) !== Number(service.cost)) return false;
  }
  const tier = [...(state.tiers || [])].sort((a, b) => Number(b.min) - Number(a.min))
    .find(item => students >= Number(item.min)) || { min: 0, pct: 0 };
  const tierSnapshot = quote.discountSnapshot?.tier;
  if (!tierSnapshot || Number(tierSnapshot.min) !== Number(tier.min) ||
      Number(tierSnapshot.pct) !== Number(tier.pct)) return false;
  const special = (state.specials || []).find(item => item.id === quote.special);
  const specialSnapshot = quote.discountSnapshot?.special;
  if (quote.special && !special) return false;
  if (special) {
    if (!specialSnapshot || specialSnapshot.id !== special.id ||
        specialSnapshot.name !== special.name || Number(specialSnapshot.pct) !== Number(special.pct) ||
        !!specialSnapshot.approval !== !!special.approval) return false;
  } else if (specialSnapshot != null) return false;
  const expectedStatus = special?.approval ? 'Pending approval' : 'Draft';
  return quote.status === expectedStatus;
}

function validQuoteStatusChange(before, after, actor) {
  const original = { ...before }, updated = { ...after };
  delete original.status;
  delete updated.status;
  if (!same(original, updated)) return false;
  return (before.status === 'Pending approval' && after.status === 'Approved' && has(actor, 'approve')) ||
    (['Draft', 'Approved'].includes(before.status) && after.status === 'Accepted') ||
    (before.status === 'Accepted' && after.status === 'Superseded');
}

const validUser = (user, users) => user && typeof user.id === 'string' &&
  typeof user.name === 'string' && user.name.trim().length > 0 && user.name.length <= 100 &&
  typeof user.phone === 'string' && user.phone.length <= 40 &&
  Number.isFinite(Number(user.rate)) && Number(user.rate) >= 0 && Number(user.rate) <= 100 &&
  typeof user.active === 'boolean' &&
  ['Admin', 'Sales', 'Telecaller', 'Channel', 'Distributor', 'Freelancer', 'School', 'PartnerSales'].includes(user.role) &&
  user.perms && typeof user.perms === 'object' &&
  Object.values(user.perms).every(value => typeof value === 'boolean') &&
  (!isPartnerSales(user) || (typeof user.partnerId === 'string' &&
    users.some(parent => parent.id === user.partnerId && isScopedPartner(parent)))) &&
  (!isScopedPartner(user) || user.adminVisibility == null ||
    validAdminVisibility(user.adminVisibility, users));

function hasLeadDependencies(state, leadId) {
  const invoiceIds = new Set(state.inv.filter(item => item.lead === leadId).map(item => item.id));
  return state.leads.some(item => item.renewalOf === leadId) ||
    state.fu.some(item => item.lead === leadId) ||
    state.quotes.some(item => item.lead === leadId) ||
    invoiceIds.size > 0 ||
    state.pays.some(item => invoiceIds.has(item.inv)) ||
    Object.keys(state.released || {}).some(key => key.split('|')[1] === leadId) ||
    state.users.some(user => user.role === 'School' && user.lead === leadId);
}

function hasUserDependencies(state, userId) {
  return state.leads.some(item => item.to === userId || item.by === userId) ||
    state.fu.some(item => item.by === userId) ||
    state.log.some(item => item.u === userId) ||
    Object.keys(state.released || {}).some(key => key.startsWith(`${userId}|`)) ||
    state.users.some(user => user.partnerId === userId) ||
    state.users.some(user => user.id !== userId && user.role === 'School' && user.lead &&
      state.leads.some(lead => lead.id === user.lead && (lead.to === userId || lead.by === userId)));
}
