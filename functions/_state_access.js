const clone = value => JSON.parse(JSON.stringify(value));
const has = (user, permission) => !!user?.perms?.[permission];

export const isSuperAdmin = user => user?.id === 'u1';
export const canManageTeam = user => isSuperAdmin(user) || has(user, 'team');
export const canSeeAllLeads = user => isSuperAdmin(user) || has(user, 'allLeads');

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
  const allLeads = canSeeAllLeads(actor);
  const teamManager = canManageTeam(actor);
  const leads = state.leads.filter(lead => allLeads ||
    lead.to === actor.id || lead.by === actor.id || (ownLead && lead.id === ownLead));
  const leadIds = new Set(leads.map(lead => lead.id));
  const visibleUserIds = new Set([actor.id, ...leads.flatMap(lead => [lead.to, lead.by])]);

  result.leads = leads;
  result.fu = state.fu.filter(item => leadIds.has(item.lead));
  result.quotes = has(actor, 'quotes') ? state.quotes.filter(item => leadIds.has(item.lead)) : [];
  result.inv = has(actor, 'invoices') ? state.inv.filter(item => leadIds.has(item.lead)) : [];
  const invoiceIds = new Set(result.inv.map(item => item.id));
  result.pays = has(actor, 'invoices') ? state.pays.filter(item => invoiceIds.has(item.inv)) : [];
  result.released = teamManager
    ? state.released
    : Object.fromEntries(Object.entries(state.released).filter(([key]) => key.startsWith(`${actor.id}|`)));
  result.log = teamManager ? state.log : state.log.filter(item => item.u === actor.id);
  result.users = teamManager ? state.users : state.users.map(user => {
    if (user.id === actor.id) return user;
    return { ...user, email: undefined, phone: visibleUserIds.has(user.id) ? user.phone : '', perms: {} };
  });
  return result;
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const denied = message => ({ error: message, status: 403 });

function mergeVisibleItems(existing, incoming, visibleIds, validateCreate, validateUpdate) {
  const oldVisible = existing.filter(item => visibleIds.has(item.id));
  const oldById = new Map(oldVisible.map(item => [item.id, item]));
  const incomingById = new Map();
  for (const item of incoming) {
    if (!item || typeof item.id !== 'string' || incomingById.has(item.id))
      return denied('Invalid or duplicate record');
    incomingById.set(item.id, item);
  }
  for (const item of oldVisible) {
    if (!incomingById.has(item.id)) return denied('Deleting records is not allowed');
    const next = incomingById.get(item.id);
    if (!same(item, next) && !validateUpdate(item, next)) return denied('You do not have permission to change this record');
  }
  const allExistingIds = new Set(existing.map(item => item.id));
  const additions = incoming.filter(item => !oldById.has(item.id));
  if (additions.some(item => allExistingIds.has(item.id))) return denied('Record ID already exists');
  if (additions.some(item => !validateCreate(item))) return denied('You do not have permission to add this record');
  const updates = incomingById;
  return {
    value: existing.map(item => updates.has(item.id) && visibleIds.has(item.id) ? updates.get(item.id) : item).concat(additions)
  };
}

export function mergeUserState(existing, incoming, actor) {
  if (!incoming || incoming.v !== existing.v || !Array.isArray(incoming.users) ||
      !Array.isArray(incoming.leads) || !Array.isArray(incoming.fu) ||
      !Array.isArray(incoming.quotes) || !Array.isArray(incoming.inv) ||
      !Array.isArray(incoming.pays) || !Array.isArray(incoming.log))
    return denied('Invalid CRM data');

  const teamManager = canManageTeam(actor);
  const base = visibleState(existing, actor);
  const catalogKeys = ['products', 'services', 'tiers', 'specials', 'sched', 'rel', 'releaseDay'];
  const protectedKeys = [
    ...(!has(actor, 'catalog') ? catalogKeys : []),
    ...(!teamManager ? ['users', 'released'] : [])
  ];
  if (protectedKeys.some(key => !same(base[key], incoming[key])))
    return denied('You do not have permission to change CRM settings or users');
  if (teamManager) {
    const userError = validateManagedUsers(existing.users, incoming.users, actor);
    if (userError) return userError;
  }

  const visibleLeadIds = new Set(base.leads.map(item => item.id));
  const leadResult = mergeVisibleItems(existing.leads, incoming.leads, visibleLeadIds,
    item => has(actor, 'addLeads') && item.by === actor.id &&
      (has(actor, 'assign') || item.to === actor.id) &&
      typeof item.school === 'string' && item.school.trim().length > 0 &&
      typeof item.created === 'string',
    (before, after) => {
      if (actor.role === 'School' || before.by !== after.by || before.created !== after.created) return false;
      if (!has(actor, 'assign') && before.to !== after.to) return false;
      return has(actor, 'addLeads') || before.by === actor.id || before.to === actor.id;
    });
  if (leadResult.error) return leadResult;
  const leadIds = new Set(leadResult.value.map(item => item.id));

  const followupIds = new Set(base.fu.map(item => item.id));
  const followupResult = mergeVisibleItems(existing.fu, incoming.fu, followupIds,
    item => item.by === actor.id && leadIds.has(item.lead) && typeof item.note === 'string',
    (before, after) => before.by === actor.id && before.lead === after.lead &&
      before.type === after.type && before.due === after.due && before.note === after.note);
  if (followupResult.error) return followupResult;

  let quotes = existing.quotes;
  if (has(actor, 'quotes')) {
    const quoteResult = mergeVisibleItems(existing.quotes, incoming.quotes,
      new Set(base.quotes.map(item => item.id)),
      item => leadIds.has(item.lead),
      (before, after) => before.lead === after.lead);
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
      invoices = existing.concat(additions);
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
      ...(has(actor, 'catalog') ? Object.fromEntries(catalogKeys.map(key => [key, incoming[key]])) : {}),
      ...(teamManager ? { users: incoming.users, released: incoming.released } : {}),
      leads: leadResult.value,
      fu: followupResult.value,
      quotes,
      inv: invoices,
      pays: payments,
      log: newLog.concat(existing.log)
    }
  };
}

function validateManagedUsers(existing, incoming, actor) {
  const before = new Map(existing.map(user => [user.id, user]));
  const after = new Map(incoming.map(user => [user.id, user]));
  if (before.size !== after.size || [...before.keys()].some(id => !after.has(id)))
    return denied('Create logins through the account form; users cannot be inserted or deleted here');
  const root = after.get('u1'), currentActor = after.get(actor.id);
  if (!root || !root.active || root.role !== 'Admin' || !root.perms?.team ||
      !currentActor || !currentActor.active || !currentActor.perms?.team)
    return denied('The Super Admin and your own account-management access cannot be disabled here');
  if (actor.id !== 'u1') {
    const oldActor = before.get(actor.id);
    if (oldActor.role !== currentActor.role || !same(oldActor.perms, currentActor.perms))
      return denied('Only the Super Admin can change your own role or permissions');
    for (const [id, user] of before) {
      const updated = after.get(id);
      if ((user.role === 'Admin' || updated.role === 'Admin') &&
          (user.role !== updated.role || !same(user.perms, updated.perms)))
        return denied('Only the Super Admin can change administrator roles or permissions');
    }
  }
  return null;
}
