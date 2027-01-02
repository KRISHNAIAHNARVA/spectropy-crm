/* Shared look with SPECTROPY Academy: page colours, icons, line art and the page parts built from them.
   Colours are set in styles.css by data-hue. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  dash: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  school: 'M3 21h18M5 21V8l7-5 7 5v13M10 21v-6h4v6M9 10h.01M15 10h.01',
  calendar: 'M4 6h16v15H4zM8 3v5M16 3v5M4 11h16M9 16l2 2 4-4',
  pin: 'M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  mail: 'M3 5h18v14H3zM3 7l9 6 9-6',
  invoice: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  quote: 'M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6',
  rupee: 'M7 4h10M7 8h10M7 4h3a4 4 0 0 1 0 8H7l7 8',
  report: 'M3 3v18h18M7 14l4-4 4 3 6-7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  catalog: 'M12 6c-2-2-5-2.500-9-2.500V18c4 0 7 .5 9 2.500 2-2 5-2.500 9-2.500V3.500c-4 0-7 .5-9 2.500zM12 6v14.500',
  partners: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10.700 7.700L6.300 16.300M13.300 7.700l4.400 8.600M8 19h8',
  shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3zM8.500 12l2.500 2.500 4.500-5',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-3.500 3-5.500 7-5.500s7 2 7 5.500M16 4.300a3.500 3.500 0 0 1 0 6.400M18.500 15c2.200.8 3.500 2.500 3.500 5',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  students: 'M12 4 2 9l10 5 10-5-10-5zM6 11.500V17c3 2.500 9 2.500 12 0v-5.500M22 9v6',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5H3v1a4 4 0 0 0 4 4M17 5h4v1a4 4 0 0 1-4 4M12 14v4M8 21h8M9 18h6v3',
  wallet: 'M4 7h15v13H4zM4 7l11-4v4M15 13.500h4',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  percent: 'M5 19L19 5M7.500 10a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM16.500 19a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  route: 'M6 21a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.500 18.500H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500',
  check: 'M5 12l5 5 9-10',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7'
};
export const iconPath = name => ICONS[name] || ICONS.clock;
export const icon = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(name)}"/></svg>`;

/* Every page: a short name for the dock, a colour, an icon and the drawing in its heading. */
export const PAGES = {
  dash: { hue: 'indigo', icon: 'dash', art: 'orbit' },
  leads: { hue: 'blue', icon: 'school', art: 'geometry' },
  fu: { hue: 'orange', icon: 'calendar', art: 'wave' },
  tracker: { hue: 'cyan', icon: 'pin', art: 'orbit' },
  chat: { hue: 'teal', icon: 'chat', art: 'molecule' },
  enq: { hue: 'pink', icon: 'mail', art: 'wave' },
  inv: { hue: 'green', icon: 'invoice', art: 'atom' },
  quotes: { hue: 'violet', icon: 'quote', art: 'flask' },
  earn: { hue: 'violet', icon: 'rupee', art: 'circuit', short: 'Incentives' },
  rep: { hue: 'pink', icon: 'report', art: 'wave' },
  log: { hue: 'cyan', icon: 'clock', art: 'orbit', short: 'Activity' },
  cat: { hue: 'orange', icon: 'catalog', art: 'flask', short: 'Catalog' },
  part: { hue: 'teal', icon: 'partners', art: 'molecule' },
  team: { hue: 'indigo', icon: 'shield', art: 'circuit', short: 'Team' },
  pteam: { hue: 'indigo', icon: 'people', art: 'circuit', short: 'My team' },
  profile: { hue: 'violet', icon: 'person', art: 'orbit' }
};
export const pageOf = view => PAGES[view] || PAGES.dash;

/* A phone shows four pages and More; the open page always keeps a place. */
export function phoneMenu(keys, active) {
  if (keys.length <= 5) return keys;
  const near = keys.slice(0, 4);
  if (keys.includes(active) && !near.includes(active)) near[3] = active;
  return near;
}

const text = (x, y, value, size = 18) => `<text x="${x}" y="${y}" font-size="${size}" fill="currentColor" stroke="none" font-family="Cambria, Georgia, serif" font-style="italic">${value}</text>`;
const ART = {
  atom: `<g class="spin"><ellipse cx="160" cy="80" rx="74" ry="26"/><ellipse cx="160" cy="80" rx="74" ry="26" transform="rotate(60 160 80)"/><ellipse cx="160" cy="80" rx="74" ry="26" transform="rotate(120 160 80)"/><circle cx="234" cy="80" r="5" fill="currentColor"/><circle cx="123" cy="16" r="5" fill="currentColor"/><circle cx="123" cy="144" r="5" fill="currentColor"/></g><circle cx="160" cy="80" r="11" fill="currentColor"/>${text(250, 44, 'E = mc²')}${text(20, 132, 'λ = h/p')}`,
  molecule: `<path d="M150 34l40 23v46l-40 23-40-23V57zM150 46l30 17M120 97V63M150 114l30-17M190 57l34-20M190 103l34 20M110 103l-34 20"/><circle cx="232" cy="33" r="10" class="glow"/><circle cx="232" cy="127" r="10" class="glow"/><circle cx="68" cy="127" r="10" class="glow"/>${text(20, 50, 'C₆H₆')}${text(258, 84, 'H₂O')}`,
  wave: `<path d="M24 20v120h276M24 80h276" opacity=".6"/><path class="flow" d="M24 80${Array.from({ length: 6 }, (_, i) => `q23 ${i % 2 ? 92 : -92} 46 0`).join('')}"/>${text(196, 22, 'y = A sin ωt')}`,
  geometry: `<path d="M60 134h180L60 30zM60 118h16v16"/><circle cx="101.5" cy="92.5" r="41"/><path d="M206 134a34 34 0 0 1 5-17"/>${text(186, 48, 'a² + b² = c²')}${text(192, 128, 'θ', 16)}${text(256, 104, 'πr²')}`,
  flask: `<path d="M136 20h48M144 20v44l-44 72c-4 7 0 12 8 12h104c8 0 12-5 8-12l-44-72V20M118 108h84"/><circle class="bubble" cx="146" cy="126" r="6"/><circle class="bubble b2" cx="170" cy="132" r="4"/><circle class="bubble b3" cx="182" cy="120" r="7"/>${text(236, 60, 'pH 7')}${text(22, 70, 'NaCl')}`,
  circuit: `<path d="M40 50h40l8-14 14 28 14-28 14 28 14-28 14 28 8-14h64v24M230 98v32H40V98M26 74h28M32 98h16M40 50v24"/><circle cx="230" cy="86" r="16" class="glow"/><path d="M219 75l22 22M241 75l-22 22"/>${text(262, 60, 'V = IR')}${text(112, 116, 'P = VI')}`,
  orbit: `<circle cx="150" cy="80" r="15" fill="currentColor"/><ellipse cx="150" cy="80" rx="60" ry="30"/><ellipse cx="150" cy="80" rx="118" ry="60"/><circle cx="210" cy="80" r="6" fill="currentColor" class="glow"/><circle cx="66" cy="38" r="9" class="glow"/>${text(226, 28, 'F = Gm₁m₂/r²', 16)}`
};

/* The coloured heading at the top of a page. title, info and actions are HTML. */
export const pageHead = (view, title, info = '', actions = '', className = '') =>
  `<div class="page-head${className ? ` ${className}` : ''}"><svg class="stem-art" viewBox="0 0 320 160" aria-hidden="true" fill="none" stroke="currentColor">${ART[pageOf(view).art]}</svg><div class="page-title"><h2>${title}</h2>${info ? (/^<(p|div)/.test(info) ? info : `<p class="sub">${info}</p>`) : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;

/* Number tiles choose their colour and icon from the label, so a measure looks the same on every page. */
const STATS = [
  [/overdue|not punched/i, 'red', 'alert'],
  [/outstanding|balance|still to collect|locked|queued/i, 'orange', 'wallet'],
  [/collected|^paid/i, 'green', 'wallet'],
  [/rate|conversion/i, 'teal', 'percent'],
  [/follow-up/i, 'orange', 'calendar'],
  [/distance|average per working/i, 'cyan', 'route'],
  [/punch|time/i, 'indigo', 'clock'],
  [/tracking|gps/i, 'teal', 'pin'],
  [/working days/i, 'violet', 'calendar'],
  [/student/i, 'green', 'students'],
  [/value|incentive|commission|invoiced/i, 'violet', 'rupee'],
  [/won|partnership/i, 'green', 'trophy']
];
export function statLook(label) {
  const [, hue, name] = STATS.find(([test]) => test.test(label)) || [null, 'blue', 'school'];
  return { hue, icon: name };
}
export function statTile(value, label, accent) {
  const look = statLook(label);
  return `<div class="kpi${accent ? ' a' : ''}" data-hue="${look.hue}"><i>${icon(look.icon)}</i><div><b>${value}</b><span>${label}</span></div></div>`;
}

const HUES = ['blue', 'teal', 'violet', 'orange', 'green', 'pink', 'indigo', 'cyan'];
export const hueOf = name => HUES[[...String(name)].reduce((n, c) => n + c.codePointAt(0), 0) % HUES.length];
export const initials = name => (String(name || '').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) || ['?']).slice(0, 2).map(x => [...x][0]).join('').toUpperCase();
export const avatar = name => `<span class="avatar" data-hue="${hueOf(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
