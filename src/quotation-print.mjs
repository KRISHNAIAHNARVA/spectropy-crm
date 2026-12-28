/* The printed quotation: A4 portrait, one page when it fits and never more than two.
   quotationHtml() builds the document; fitQuotation() lays it out in the opened window. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const rate = n => `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const count = n => (Number(n) || 0).toLocaleString('en-IN');
const plural = (n, word) => `${count(n)} ${word}${Number(n) === 1 ? '' : 's'}`;

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']])
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  return '';
}
export function rupeesInWords(amount) {
  const n = Math.round(Number(amount) || 0);
  return `Rupees ${n > 0 ? words(n) : 'Zero'} Only`;
}

const parseDay = day => { const [y, m, d] = String(day).split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = date => Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
export function validUntil(day, days) {
  if (!Number(days)) return '';
  const date = parseDay(day);
  date.setDate(date.getDate() + Number(days));
  return longDate(date);
}

export const quotationNumber = quote => `SP-Q-${String(quote.id).replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}-V${quote.ver}`;

/* Grades of the same programme, subjects and price share one line, so long quotations stay short. */
export function groupItems(items) {
  const groups = new Map();
  for (const item of items) {
    const key = [item.kind, item.title, item.detail, item.unit, item.rate].join('|');
    const group = groups.get(key) || { ...item, qty: 0, value: 0, grades: new Map() };
    group.qty += item.qty;
    group.value += item.value;
    if (item.grade != null) group.grades.set(String(item.grade), (group.grades.get(String(item.grade)) || 0) + item.qty);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => ({ ...group, grades: [...group.grades].sort((a, b) => Number(a[0]) - Number(b[0])) }));
}

const WATERMARKS = { 'Pending approval': 'Pending approval', Superseded: 'Superseded' };

const CSS = `
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{background:#e6ebf4;color:#12213b;font-family:"Segoe UI",system-ui,Roboto,Arial,sans-serif}
.toolbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px;background:#13223b;color:#fff;font-size:14px}
.toolbar div{display:flex;gap:8px}.toolbar button{min-height:40px;padding:0 18px;border:0;border-radius:10px;background:#fff;color:#1d4ed8;font:600 14px "Segoe UI",system-ui,sans-serif;cursor:pointer}.toolbar button.plain{background:#ffffff26;color:#fff}
.sheet{--k:1;position:relative;display:flex;flex-direction:column;width:210mm;height:296.8mm;margin:18px auto;overflow:hidden;background:#fff;box-shadow:0 12px 40px #1c3e6e2e;font-size:calc(9.6pt*var(--k));line-height:1.42}
.sheet::before{content:"";flex:none;height:2.6mm;background:linear-gradient(100deg,#1d4ed8,#0369a1 55%,#22b8c0)}
.body{flex:1;min-height:0;overflow:hidden;padding:6mm 13mm 0}
.head{display:flex;justify-content:space-between;align-items:center;gap:2.36em;padding-bottom:1.33em;border-bottom:.3mm solid #dce5f1}
.head img{display:block;height:5.6em;width:auto}
.doc{text-align:right}.doc h1{color:#1d4ed8;font-size:1.95em;line-height:1.1;letter-spacing:-.02em}
.doc dl{display:inline-grid;grid-template-columns:auto auto;gap:.1em 1.1em;margin-top:.5em}.doc dt{color:#52657d;text-align:right}.doc dd{font-weight:700;text-align:right}
.pill{display:inline-block;margin-top:.5em;padding:.15em .9em;border-radius:99px;background:#fff0cf;color:#7d4a00;font-weight:700}.pill.ok{background:#dcf5e5;color:#0f6231}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:1.33em;margin-top:1.33em}
.party{padding:1.06em 1.3em;border:.3mm solid #dce5f1;border-left:1.1mm solid #1d4ed8;border-radius:2.4mm}.party.us{border-left-color:#0f766e}
.label{color:#1d4ed8;font-size:.79em;font-weight:700;letter-spacing:.09em;text-transform:uppercase}.us .label{color:#0f766e}
.party h2{margin:.15em 0 .2em;font-size:1.28em;line-height:1.25;overflow-wrap:anywhere}.party p{color:#33435c;overflow-wrap:anywhere}
.intro{margin-top:1.18em}
.hero{display:grid;grid-template-columns:1fr 1.15fr 1.4fr;margin-top:1.18em;overflow:hidden;border-radius:3mm;background:linear-gradient(108deg,#1d4ed8,#0369a1);color:#fff}
.hero div{padding:0.94em 1.36em}.hero div+div{border-left:.3mm solid #ffffff45}.hero span{display:block;font-size:.86em}.hero b{display:block;font-size:1.75em;line-height:1.2;letter-spacing:-.02em}
h3{margin:1.36em 0 0.47em;color:#1d4ed8;font-size:1.12em}
table{width:100%;border-collapse:collapse}thead th{padding:0.47em 0.59em;background:#e8effe;color:#27406f;font-size:.88em;text-align:left}
td{padding:0.5em 0.59em;border-bottom:.25mm solid #dce5f1;vertical-align:top}tr>:first-child{width:7mm}.n{text-align:right!important;white-space:nowrap;font-variant-numeric:tabular-nums}
td small{display:block;color:#52657d;font-size:.88em;line-height:1.35}td b{overflow-wrap:anywhere}
.kind{padding:0.32em 0.59em;background:#f5f8fd;color:#52657d;font-size:.82em;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.totals{display:grid;grid-template-columns:1fr 78mm;gap:2.36em;align-items:end;margin-top:0.89em}
.words{padding:0.89em 1.18em;border-radius:2.4mm;background:#f5f8fd}.words b{display:block}
.sum p{display:flex;justify-content:space-between;gap:1.48em;padding:0.27em 0.59em}.sum p b{white-space:nowrap}.sum .less{color:#0f6231}
.sum .grand{margin-top:0.35em;padding:0.65em 0.89em;border-radius:2mm;background:#12213b;color:#fff;font-size:1.22em;font-weight:700}
.pay{display:grid;grid-template-columns:repeat(auto-fit,minmax(44mm,1fr));gap:0.89em}.pay div{padding:0.77em 1em;border:.3mm solid #dce5f1;border-top:.9mm solid #0369a1;border-radius:2mm}.pay b{display:block;font-size:1.18em}.pay small{display:block;color:#52657d;font-size:.9em}
ol{padding-left:1.4em;color:#33435c}li{padding:.12em 0;overflow-wrap:anywhere}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:1.77em;margin-top:1.48em}.sign>div{padding:1em 1.3em;border:.3mm solid #dce5f1;border-radius:2.4mm}
.sign p{display:flex;gap:0.59em;margin-top:1em;color:#52657d;font-size:.92em}.sign p::after{content:"";flex:1;border-bottom:.25mm solid #9fb0c7}.sign .name{margin:.3em 0 0;color:#12213b;font-size:1em}.sign .name::after{content:none}
.foot{flex:none;display:flex;justify-content:space-between;align-items:center;gap:8mm;margin:0 13mm;padding:2.6mm 0 5.5mm;border-top:.3mm solid #dce5f1;color:#52657d;font-size:7.6pt;line-height:1.4}.foot b{color:#12213b}.foot span:last-child{white-space:nowrap}
.mark{position:absolute;top:46%;left:50%;z-index:2;transform:translate(-50%,-50%) rotate(-28deg);color:#b4232c;font-size:50pt;font-weight:800;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;opacity:.11;pointer-events:none}
.cont{display:flex;justify-content:space-between;padding-bottom:0.77em;border-bottom:.3mm solid #dce5f1;color:#52657d}.cont b{color:#12213b}
/* very long quotations: one line of details for each item */
.tight td{padding:.22em .5em;line-height:1.25}.tight td small{display:inline;font-size:.86em}.tight td small::before{content:" · "}.tight .kind{padding:.15em .5em}
@media print{body{background:#fff}.toolbar{display:none}.sheet{margin:0;box-shadow:none;break-after:page}.sheet:last-of-type{break-after:auto}}
`;

/* data: { quote, calc, lead:{school,person,role,phone,location}, staff:{name,role,phone,email}, company, schedule, logo, preview } */
export function quotationHtml({ quote, calc, lead, staff, company = {}, schedule = [], logo, preview = false }) {
  const number = quote.id === 'preview' ? 'Assigned when saved' : quotationNumber(quote);
  const until = validUntil(quote.date, company.validDays);
  const mark = preview ? 'Preview' : WATERMARKS[quote.status];
  const groups = groupItems(calc.items || []);
  const kinds = [['program', 'Programmes'], ['package', 'All-inclusive packages'], ['service', 'Services']];
  let line = 0;
  const rows = kinds.map(([kind, label]) => {
    const list = groups.filter(group => group.kind === kind);
    if (!list.length) return '';
    return `<tr class="kindrow"><td colspan="5" class="kind">${label}</td></tr>${list.map(group => `<tr><td>${++line}</td><td><b>${esc(group.title)}</b>${group.detail ? `<small>${esc(group.detail)}</small>` : ''}${group.grades.length ? `<small>${group.unit === 'grade'
      ? `Grades: ${group.grades.map(([grade]) => esc(grade)).join(', ')}`
      : `Students by grade: ${group.grades.map(([grade, n]) => `Grade\u00a0${esc(grade)}\u00a0–\u00a0${count(n)}`).join(' · ')}`}</small>` : ''}</td><td class="n">${plural(group.qty, group.unit)}</td><td class="n">${rate(group.rate)}</td><td class="n"><b>${money(group.value)}</b></td></tr>`).join('')}`;
  }).join('');
  const programmes = calc.programBase - (calc.packageBase || 0);
  const sums = [
    programmes ? ['Programmes', money(programmes)] : null,
    calc.packageBase ? ['Packages', money(calc.packageBase)] : null,
    calc.serviceBase ? ['Services', money(calc.serviceBase)] : null,
    calc.d1 ? [`Strength discount (${Number(calc.tier.pct)}%)`, `− ${money(calc.d1)}`, 'less'] : null,
    calc.sp && calc.d2 ? [`${calc.sp.name} (${Number(calc.sp.pct)}%)`, `− ${money(calc.d2)}`, 'less'] : null
  ].filter(Boolean);
  const terms = [
    'Prices are in Indian Rupees. The student count is the total of the grade counts shown in this quotation.',
    ...(until ? [`This quotation is valid until ${until}.`] : []),
    ...String(company.terms || '').split('\n').map(term => term.trim()).filter(Boolean)
  ];
  const status = ['Accepted', 'Pending approval', 'Superseded'].includes(quote.status) && !preview
    ? `<span class="pill${quote.status === 'Accepted' ? ' ok' : ''}">${esc(quote.status)}</span>` : '';
  const contact = [company.phone, company.email, 'www.spectropy.com'].filter(Boolean).map(esc).join(' · ');
  const foot = `<footer class="foot"><span><b>SPECTROPY</b> · Filling The Learning Gap${company.address ? `<br>${esc(company.address)}` : ''}<br>${contact}${company.gstin ? ` · GSTIN ${esc(company.gstin)}` : ''}</span><span data-page></span></footer>`;
  const watermark = mark ? `<div class="mark">${esc(mark)}</div>` : '';
  const lines = list => list.filter(Boolean).map(value => `<p>${esc(value)}</p>`).join('');
  const title = `SPECTROPY Quotation - ${lead.school} - v${quote.ver}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=850"><title>${esc(title)}</title><style>${CSS}</style></head><body>
<div class="toolbar"><span>${preview ? 'Preview. This quotation is not saved yet.' : esc(title)}</span><div><button type="button" class="plain" id="closeQuote">Close</button>${preview ? '' : '<button type="button" id="printQuote">Print / Save as PDF</button>'}</div></div>
<section class="sheet" id="page1">${watermark}<div class="body">
<div class="head"><img src="${esc(logo)}" alt="SPECTROPY"><div class="doc"><h1>Programme Quotation</h1><dl><dt>Quotation no.</dt><dd>${esc(number)}</dd><dt>Date</dt><dd>${esc(longDate(parseDay(quote.date)))}</dd>${until ? `<dt>Valid until</dt><dd>${esc(until)}</dd>` : ''}</dl>${status ? `<div>${status}</div>` : ''}</div></div>
<div class="parties"><div class="party"><span class="label">Prepared for</span><h2>${esc(lead.school)}</h2>${lines([[lead.person, lead.role].filter(Boolean).join(', '), lead.phone, lead.location])}</div>
<div class="party us"><span class="label">Your SPECTROPY contact</span><h2>${esc(staff.name)}</h2>${lines([staff.role, staff.phone, staff.email])}</div></div>
<div class="hero"><div><span>Students</span><b>${count(calc.n)}</b></div><div><span>Price per student</span><b>${money(calc.per)}</b></div><div><span>Total quotation value</span><b>${money(calc.total)}</b></div></div>
<div class="items"><h3>Programmes and services</h3><table><thead><tr><th>#</th><th>Description</th><th class="n">Quantity</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead><tbody id="items">${rows || '<tr><td colspan="5">No quotation items</td></tr>'}</tbody></table></div>
<div class="totals"><div class="words"><span class="label">Amount in words</span><b>${rupeesInWords(calc.total)}</b></div><div class="sum">${sums.map(([label, value, type]) => `<p${type ? ` class="${type}"` : ''}><span>${esc(label)}</span><b>${value}</b></p>`).join('')}<p class="grand"><span>Total</span><span>${money(calc.total)}</span></p></div></div>
${schedule.length ? `<div class="back"><h3>Payment schedule</h3><div class="pay">${schedule.map(step => `<div><span>${esc(step.label)}</span><b>${money(calc.total * step.pct / 100)}</b><small>${Number(step.pct)}% · ${Number(step.days) ? `within ${plural(step.days, 'day')} of acceptance` : 'on acceptance'}</small></div>`).join('')}</div></div>` : ''}
<div class="back"><h3>Terms</h3><ol>${terms.map(term => `<li>${esc(term)}</li>`).join('')}</ol></div>
<div class="back sign"><div><span class="label">Accepted for ${esc(lead.school)}</span><p>Name</p><p>Designation</p><p>Signature and seal</p><p>Date</p></div><div><span class="label">For SPECTROPY</span><p class="name"><b>${esc(staff.name)}</b></p><p>Signature</p><p>Date</p></div></div>
</div>${foot}</section>
<section class="sheet" id="page2" hidden>${watermark}<div class="body"><div class="cont"><span><b>Programme Quotation</b> · ${esc(lead.school)}</span><span>${esc(number)}</span></div></div>${foot}</section>
</body></html>`;
}

/* Lays the quotation out on one page, or two. Text is made smaller only as far as needed to stay within two pages. */
export function fitQuotation(doc) {
  const [page1, page2] = [doc.getElementById('page1'), doc.getElementById('page2')];
  const [body1, body2] = [page1.querySelector('.body'), page2.querySelector('.body')];
  const home = [...body1.children], itemRows = [...doc.getElementById('items').children];
  const fits = body => body.scrollHeight <= body.clientHeight + 1;
  const reset = scale => {
    for (const page of [page1, page2]) {
      page.style.setProperty('--k', scale);
      page.classList.toggle('tight', scale < .8);
    }
    doc.getElementById('items').append(...itemRows);
    body1.append(...home);
    body2.querySelector('.items')?.remove();
    page2.hidden = true;
    page2.style.display = 'none';
  };
  const finish = pages => {
    doc.querySelectorAll('[data-page]').forEach((el, i) => { el.textContent = `Page ${i + 1} of ${pages}`; });
    if (pages === 1) page2.remove();
    return pages;
  };
  for (const scale of [1, .96, .92, .88, .85]) {
    reset(scale);
    if (fits(body1)) return finish(1);
  }
  for (let scale = 1; ; scale -= scale > .4 ? .04 : .02) {
    reset(scale);
    page2.hidden = false;
    page2.style.display = '';
    /* The schedule, terms and signatures stay together on the second page. */
    const start = body2.firstElementChild;
    const moved = home.filter(block => block.classList.contains('back'));
    body2.append(...moved);
    if (!fits(body1)) {
      start.after(body1.querySelector('.totals'));
      if (!fits(body1)) {
        const items = body1.querySelector('.items'), rest = items.cloneNode(true), tbody = rest.querySelector('tbody');
        tbody.removeAttribute('id');
        tbody.replaceChildren();
        rest.querySelector('h3').textContent = 'Programmes and services (continued)';
        const rows = doc.getElementById('items');
        while (rows.children.length > 1 && !fits(body1)) tbody.prepend(rows.lastElementChild);
        /* A group name never stays behind without its first line. */
        if (rows.children.length > 1 && rows.lastElementChild.classList.contains('kindrow')) tbody.prepend(rows.lastElementChild);
        start.after(rest);
      }
    }
    if ((fits(body1) && fits(body2)) || scale < .1) return finish(2);
  }
}
