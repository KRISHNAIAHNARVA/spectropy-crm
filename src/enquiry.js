/* The public enquiry pages. Each form has its own page, named by data-form; /enquiry only links to them. No login is needed. */
import './styles.css';
import './enquiry.css';
import { checkEnquiry, ENQUIRY_FORMS, enquiryFields } from './enquiry-forms.mjs';
import { icon } from './theme.mjs';

const root = document.getElementById('enquiry');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
const localToday = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

const type = root.dataset.form || '', submissionId = newId(), answers = {};
let sending = false;

function control(field) {
  const id = `f-${field.name}`, value = answers[field.name] ?? '';
  const common = `id="${id}" name="${field.name}" aria-describedby="${id}-e"${field.required ? ' aria-required="true"' : ''}${field.autocomplete ? ` autocomplete="${field.autocomplete}"` : ''}`;
  if (field.type === 'select') return `<select ${common}><option value="">Select…</option>${field.options.map(o => `<option${o === value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (field.type === 'textarea') return `<textarea ${common} rows="${field.rows || 4}" maxlength="${field.max}">${esc(value)}</textarea>`;
  const kind = { tel: 'type="tel" inputmode="tel"', email: 'type="email"', date: `type="date" min="${localToday()}"`, number: 'type="text" inputmode="numeric"', pincode: 'type="text" inputmode="numeric"' }[field.type] || 'type="text"';
  return `<input ${common} ${kind}${field.max ? ` maxlength="${field.max}"` : ''} value="${esc(value)}" />`;
}
function fieldHtml(field) {
  const id = `f-${field.name}`, label = `${esc(field.label)}${field.required ? ' <span class="enq-req" aria-hidden="true">*</span>' : ' <span class="enq-opt">(optional)</span>'}`;
  const error = `<p class="enq-error" id="${id}-e"></p>`;
  if (field.type === 'checks') return `<fieldset class="enq-field full" data-field="${field.name}" aria-describedby="${id}-e"><legend>${label}</legend><div class="enq-chips${field.name === 'grades' ? ' grades' : ''}">${field.options.map(o =>
    `<label><input type="checkbox" name="${field.name}" value="${esc(o)}"${(answers[field.name] || []).includes(o) ? ' checked' : ''} /><span>${esc(o)}</span></label>`).join('')}</div>${error}</fieldset>`;
  return `<div class="enq-field${field.full ? ' full' : ''}" data-field="${field.name}"><label for="${id}">${label}</label>${control(field)}${error}</div>`;
}
const choices = () => `<nav class="enq-types" aria-label="Choose a form">${Object.entries(ENQUIRY_FORMS).map(([key, form]) =>
  `<a href="${form.path}" data-hue="${form.hue}"><i>${icon(form.icon)}</i><span><b>${form.title}</b><small>${form.intro}</small></span></a>`).join('')}</nav>`;

function render() {
  const form = ENQUIRY_FORMS[type];
  document.body.dataset.hue = form?.hue || 'indigo';
  document.title = `${form?.title || 'Contact'} · SPECTROPY`;
  root.innerHTML = `<div class="enq-head"><h1 tabindex="-1">${form ? form.title : 'How can we help?'}</h1><p>${form ? form.intro : 'Choose a form to begin. It takes about two minutes.'}</p></div>${form ? `
    <form id="enquiryForm" class="enq-form" novalidate>
      ${form.sections.map((section, i) => `<section class="panel"><h2><span aria-hidden="true">${i + 1}</span>${section.title}</h2><div class="enq-grid">${section.fields.map(fieldHtml).join('')}</div></section>`).join('')}
      <div class="enq-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off" /></label></div>
      <div class="enq-send"><p class="enq-status" id="enqStatus" role="alert"></p><button type="submit">${form.button}</button><p class="sub">Your details go to the SPECTROPY team so they can reply to you.</p></div>
    </form>` : choices()}`;
}
function collect() {
  const form = document.getElementById('enquiryForm');
  if (!form) return;
  const data = new FormData(form);
  for (const field of enquiryFields(type)) answers[field.name] = field.type === 'checks' ? data.getAll(field.name) : String(data.get(field.name) || '');
}
function mark(name, message) {
  const box = root.querySelector(`[data-field="${name}"]`);
  if (!box) return;
  box.classList.toggle('bad', !!message);
  box.querySelector('.enq-error').textContent = message || '';
  box.querySelectorAll('input,select,textarea').forEach(input => message ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'));
}
function showErrors(errors) {
  for (const field of enquiryFields(type)) mark(field.name, errors[field.name]);
  const names = enquiryFields(type).filter(field => errors[field.name]), status = document.getElementById('enqStatus');
  status.textContent = names.length ? `Please check: ${names.map(field => field.label).join(', ')}.` : '';
  if (names.length) {
    const box = root.querySelector(`[data-field="${names[0].name}"]`);
    box.querySelector('input,select,textarea').focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center' });
  }
  return names.length > 0;
}
function success(reference) {
  const form = ENQUIRY_FORMS[type];
  root.innerHTML = `<section class="panel enq-done"><i>${icon('check')}</i><h1 tabindex="-1">Thank you. We have received your request.</h1><p>${form.title} reference</p><strong>${esc(reference)}</strong><p>Please quote this number if you contact us about it.</p><a class="ghost" href="${form.path}">Send another request</a></section>`;
  root.querySelector('h1').focus({ preventScroll: true });
  scrollTo(0, 0);
}
async function send(event) {
  event.preventDefault();
  if (sending) return;
  collect();
  if (showErrors(checkEnquiry(type, answers).errors)) return;
  const form = event.target, button = form.querySelector('button[type=submit]'), status = document.getElementById('enqStatus');
  const details = Object.fromEntries(enquiryFields(type).map(field => [field.name, answers[field.name]]));
  sending = true; button.disabled = true; button.textContent = 'Sending…';
  try {
    const response = await fetch('/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, submissionId, website: form.elements.website.value, details }) });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body.reference) {
      success(body.reference);
      return;
    }
    if (!(body.errors && showErrors(body.errors))) status.textContent = body.error || 'Your request could not be sent. Please try again.';
  } catch {
    status.textContent = 'No connection. Your answers are still here; please try again.';
  } finally {
    sending = false;
    if (button.isConnected) { button.disabled = false; button.textContent = ENQUIRY_FORMS[type].button; }
  }
}

root.addEventListener('submit', send);
root.addEventListener('input', event => { const box = event.target.closest('.bad'); if (box) mark(box.dataset.field, ''); });
render();
