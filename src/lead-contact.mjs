export function normalizeLeadPhone(phone) {
  const raw = String(phone ?? '').trim();
  const rawDigits = raw.replace(/\D/g, '');
  if (!rawDigits) return null;

  const hasInternationalPrefix = raw.startsWith('+') || raw.startsWith('00');
  let digits = raw.startsWith('00') ? rawDigits.slice(2) : rawDigits;

  if (!hasInternationalPrefix) {
    if (digits.length === 10) digits = `91${digits}`;
    else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
    else if (digits.length < 11) return null;
  }

  if (digits.length === 13 && digits.startsWith('910')) digits = `91${digits.slice(3)}`;
  if (digits.length < 7 || digits.length > 15) return null;

  return { tel: `+${digits}`, whatsapp: digits };
}

export function leadContactMessage(lead) {
  const person = String(lead?.person ?? '').trim();
  const school = String(lead?.school ?? '').trim();
  return `Hello${person ? ` ${person}` : ''}, following up from SPECTROPY regarding ${school || 'your school'} programme.`;
}
