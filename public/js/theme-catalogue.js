// Festive & seasonal themes. Pure data (shared by the browser and the server).
// Each theme is a small greeting widget plus an optional light animation in the home hero.
//   when:  usual start [month, day] — or a rule — used to sort by "coming up" (approximate for lunar festivals)
//   days:  roughly how long the occasion/season lasts, so "in season now" can be shown
//   fx:    hero animation — shape, colours, motion (fall | rise | twinkle | drift)

const ring = (n, el, cx = 24, cy = 24) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i} ${cx} ${cy})">${el}</g>`).join('');
const svg = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

const ICONS = {
  diwali: svg(`<path class="t-flame" d="M24 7c4.2 5.2 5.2 9.3 5.2 12.2a5.2 5.2 0 0 1-10.4 0c0-2.9 1-7 5.2-12.2z" fill="#f4b23c"/><path class="t-flame" d="M24 14.5c1.9 2.5 2.4 4.3 2.4 5.7a2.4 2.4 0 0 1-4.8 0c0-1.4.5-3.2 2.4-5.7z" fill="#fff3c4"/><path d="M7 27h34c-1.6 7.6-8.4 12-17 12S8.6 34.6 7 27z" fill="#c8642c"/><path d="M7 27h34" stroke="#8a3d1a" stroke-width="2.4" stroke-linecap="round"/><path d="M14 33h20" stroke="#f4c96a" stroke-width="1.6" stroke-dasharray="1.5 3" stroke-linecap="round"/>`),
  karthigai: svg(`<path d="M2 42 18 18l7 8 5-5 16 21z" fill="#9a6b4a"/><path d="M18 18l4 5-4 2-3-2z" fill="#7a5238"/><path class="t-flame" d="M18 5c3 3.8 3.7 6.6 3.7 8.6a3.7 3.7 0 0 1-7.4 0c0-2 .7-4.8 3.7-8.6z" fill="#f4b23c"/>${[10, 24, 38].map((x) => `<path d="M${x - 5} 40h10c-.5 3-2.5 4.4-5 4.4s-4.5-1.4-5-4.4z" fill="#c8642c"/><path class="t-flame" d="M${x} 33.5c1.6 2 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .4-2.4 2-4.4z" fill="#f4b23c"/>`).join('')}`),
  sabarimala: svg(`<path d="M0 42 14 22l8 8 10-14 16 26z" fill="#3f6b4a"/><path d="M0 42l10-10 9 6 9-4 20 8z" fill="#2c4a36"/><path class="t-twinkle" d="M34 4l1.6 4 4 1.6-4 1.6L34 15l-1.6-3.8-4-1.6 4-1.6z" fill="#f4b23c"/><circle cx="34" cy="9.6" r="7" fill="#f4b23c" opacity=".15"/>`),
  christmas: svg(`<path d="M24 7l9 12h-5l8 10h-6l8 10H10l8-10h-6l8-10h-5z" fill="#3f7a4a"/><rect x="21" y="39" width="6" height="5" rx="1" fill="#8a5a3a"/><circle cx="20" cy="24" r="1.7" fill="#e3463a"/><circle cx="28.5" cy="31" r="1.7" fill="#f4b23c"/><circle cx="18" cy="35" r="1.7" fill="#f4b23c"/><circle cx="29" cy="21" r="1.5" fill="#e3463a"/><circle cx="23" cy="30" r="1.4" fill="#fff"/><path class="t-twinkle" d="M24 1l1.4 3 3.2.4-2.4 2.2.7 3.2L24 8.2l-2.9 1.6.7-3.2-2.4-2.2 3.2-.4z" fill="#f4b23c"/>`),
  newyear: svg(`<g class="t-burst" stroke-linecap="round" stroke-width="2.6"><path d="M24 7v8M24 33v8M7 24h8M33 24h8" stroke="#e8772e"/><path d="M12 12l5.6 5.6M30.4 30.4 36 36M36 12l-5.6 5.6M17.6 30.4 12 36" stroke="#a3302a"/></g><circle cx="24" cy="24" r="3.4" fill="#d9a441"/>${[[24, 3.5], [24, 44.5], [3.5, 24], [44.5, 24], [9, 9], [39, 39], [39, 9], [9, 39]].map(([x, y]) => `<circle class="t-twinkle" cx="${x}" cy="${y}" r="1.7" fill="#d9a441"/>`).join('')}`),
  pongal: svg(`<path d="M37 3l-5 37" stroke="#5f8a3a" stroke-width="3" stroke-linecap="round"/><path d="M35.6 13l3 .4M34.3 23l3 .4M33 33l3 .4" stroke="#3f6b2a" stroke-width="1.4"/><path d="M38 4c4-1 6 1 7 3-3 1-5 0-7-3z" fill="#7fae4a"/><path d="M13 22h20c1.6 0 1.6 3 0 3h-.5c3 2.6 4.5 5.6 4.5 8.6C37 39.6 31.2 44 23 44S9 39.6 9 33.6c0-3 1.5-6 4.5-8.6H13c-1.6 0-1.6-3 0-3z" fill="#c8642c"/><path d="M11 33h24" stroke="#f4d58a" stroke-width="2.2" stroke-dasharray=".1 3.6" stroke-linecap="round"/><path class="t-boil" d="M12.5 22.5c-.6-3.6 2.6-5.6 5-4.2.8-3.6 6.2-3.8 7.2-.4 2-2.2 6.4-1 6.4 2.2 1.8 0 3 .9 3 2.4z" fill="#fffaf0" stroke="#ead9b2"/>`),
  onam: svg(`<circle cx="24" cy="24" r="21" fill="#f4b23c"/><circle cx="24" cy="24" r="16.5" fill="#e8772e"/>${ring(10, '<path d="M24 8.5c2.6 3 2.6 5.6 0 8-2.6-2.4-2.6-5 0-8z" fill="#a3302a"/>')}<circle cx="24" cy="24" r="9.5" fill="#fff6e0"/>${ring(8, '<circle cx="24" cy="17.5" r="1.6" fill="#e8772e"/>')}<circle cx="24" cy="24" r="5" fill="#4f7a3a"/><circle cx="24" cy="24" r="2" fill="#f4b23c"/>`),
  vishu: svg(`<path d="M3 9c13 3 29 3 42 0" stroke="#6b4a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M8 7c-3-3-1-5 2-5 0 3-1 4-2 5zM40 7c3-3 1-5-2-5 0 3 1 4 2 5z" fill="#5f8a3a"/>${[[12, 5], [24, 6], [36, 5]].map(([x, n], k) => `<g class="t-sway" style="--d:${k * 0.4}s"><path d="M${x} 11v${n * 5}" stroke="#a88a2a" stroke-width="1"/>${Array.from({ length: n }, (_, i) => `<circle cx="${x + (i % 2 ? 2 : -2)}" cy="${14 + i * 5}" r="${3.2 - i * 0.35}" fill="${i % 2 ? '#f4c400' : '#ffd84a'}"/>`).join('')}</g>`).join('')}`),
  ramzan: svg(`<path d="M24 2v5" stroke="#8a5a3a" stroke-width="2" stroke-linecap="round"/><path d="M18 11h12l-2.4-4h-7.2z" fill="#b5832a"/><path d="M17 11h14l3.5 8v13L31 39H17l-3.5-7V19z" fill="#d9a441"/><path class="t-glow" d="M19.5 17h9v17h-9z" fill="#fff3c4"/><path d="M24 17v17M19.5 25.5h9" stroke="#d9a441" stroke-width="1.2"/><path d="M20 39h8l-1.2 4h-5.6z" fill="#b5832a"/><path d="M41 6a6 6 0 1 0 3.6 10.6A4.8 4.8 0 1 1 41 6z" fill="#d9a441"/>`),
  bakrid: svg(`<path d="M30 5a19 19 0 1 0 14.4 31.3A15.4 15.4 0 1 1 30 5z" fill="#d9a441"/><path class="t-twinkle" d="M33 17l1.8 4.2 4.5.4-3.4 3 1 4.4-3.9-2.3-3.9 2.3 1-4.4-3.4-3 4.5-.4z" fill="#4f7a3a"/>`),
  ipl: svg(`<g transform="rotate(-38 22 24)"><rect x="19.5" y="2" width="5" height="12" rx="2" fill="#7a4a2a"/><rect x="16" y="13" width="12" height="29" rx="4.5" fill="#e9c68a"/><path d="M22 16v22" stroke="#d4ab68" stroke-width="1.4"/></g><g class="t-bounce"><circle cx="37" cy="36" r="6.5" fill="#c0392b"/><path d="M32 32.4c3.4 1.4 7 4.4 9 8.2" stroke="#fff" stroke-width="1" stroke-dasharray="1.4 1.4" fill="none"/></g>`),
  fifa: svg(`<path d="M15 5h18v9c0 6-4 10-9 10s-9-4-9-10z" fill="#d9a441"/><path d="M15 8H9c0 6 3 9 7 9M33 8h6c0 6-3 9-7 9" stroke="#d9a441" stroke-width="2.6" fill="none"/><path d="M21 24h6l-1 8h-4z" fill="#c8932f"/><rect x="15" y="32" width="18" height="5" rx="1.5" fill="#4f7a3a"/><rect x="13" y="37" width="22" height="5" rx="1.5" fill="#2c4a36"/><path class="t-twinkle" d="M24 9l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#fff6d8"/>`),
  isl: svg(`<g class="t-spin"><circle cx="24" cy="24" r="18" fill="#fff" stroke="#22303f" stroke-width="2"/><path d="M24 16.5l7.2 5.2-2.8 8.4h-8.8l-2.8-8.4z" fill="#22303f"/><path d="M24 16.5V6.5M31.2 21.7l9-3M28.4 30.1l5.6 7.8M19.6 30.1 14 37.9M16.8 21.7l-9-3" stroke="#22303f" stroke-width="1.8"/></g><path d="M4 44c6-3 12-3 18 0" stroke="#e8772e" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M26 44c6-3 12-3 18 0" stroke="#2c6fb5" stroke-width="3" stroke-linecap="round" fill="none"/>`),
  halloween: svg(`<path d="M24 13c-9.4 0-17 6-17 14s7.6 14 17 14 17-6 17-14-7.6-14-17-14z" fill="#e8772e"/><path d="M24 13c-4.4 0-6.6 6-6.6 14s2.2 14 6.6 14 6.6-6 6.6-14S28.4 13 24 13z" fill="#d6651f"/><path d="M24 13c.8-3.4 3-5.6 6.4-6.6" stroke="#4f7a3a" stroke-width="3.2" stroke-linecap="round" fill="none"/><path class="t-glow" d="M15 24l4-4 3 4zM26 24l3-4 4 4zM15 30c3 3 6 4 9 4s6-1 9-4l-3 1-2-2-2 2-2-2-2 2-2-2-2 2z" fill="#5a2a10"/>`),
  holi: svg(`<g class="t-pulse"><circle cx="17" cy="19" r="10" fill="#e84a8a" opacity=".9"/><circle cx="31" cy="17" r="8.5" fill="#f4b23c" opacity=".9"/><circle cx="23" cy="31" r="10" fill="#3fa5d9" opacity=".85"/><circle cx="35" cy="32" r="6.5" fill="#5bbf6a" opacity=".9"/><circle cx="9" cy="34" r="3" fill="#8a4fbf"/><circle cx="41" cy="9" r="2.5" fill="#e8772e"/></g>`),
  mensday: svg(`<g transform="translate(0 -4)"><path d="M15 12l9 5 9-5 6 8-7 4v22H16V24l-7-4z" fill="#2c4a7a"/><path d="M18.6 11l5.4 6.4 5.4-6.4" fill="#fff" stroke="#dfe6f0"/><path d="M24 17.4l-2.6 3 2.6 15 2.6-15z" fill="#a3302a"/></g>`),
  womensday: svg(`<circle cx="24" cy="17" r="10.5" fill="none" stroke="#8a4fbf" stroke-width="4.2"/><path d="M24 27.5V44M17 37h14" stroke="#8a4fbf" stroke-width="4.2" stroke-linecap="round"/>${ring(5, '<ellipse cx="24" cy="12.6" rx="2.4" ry="3.6" fill="#e84a8a"/>', 24, 17)}<circle cx="24" cy="17" r="2.2" fill="#f4b23c"/>`),
  childrensday: svg(`${[[15, 15, '#e3463a', 0], [27, 11, '#f4b23c', 0.5], [34, 19, '#3fa5d9', 1]].map(([x, y, c, d]) => `<g class="t-float" style="--d:${d}s"><path d="M${x} ${y + 9}c-1 6 3 10 7 ${44 - y - 9}" stroke="#8a7a6a" stroke-width="1" fill="none"/><ellipse cx="${x}" cy="${y}" rx="6.5" ry="8" fill="${c}"/><path d="M${x - 1.4} ${y + 8}h2.8l-1.4 2z" fill="${c}"/><ellipse cx="${x - 2.2}" cy="${y - 3}" rx="1.4" ry="2.2" fill="#fff" opacity=".6"/></g>`).join('')}`),
  mothersday: svg(`<path class="t-pulse" d="M24 41S7 31 7 18.5C7 12.6 11.4 9 16 9c3.4 0 6.2 1.8 8 4.6C25.8 10.8 28.6 9 32 9c4.6 0 9 3.6 9 9.5C41 31 24 41 24 41z" fill="#e84a6a"/>${ring(5, '<ellipse cx="24" cy="18" rx="2" ry="3" fill="#fff"/>', 24, 21.5)}<circle cx="24" cy="21.5" r="1.8" fill="#f4b23c"/>`),
  fathersday: svg(`<path d="M17 4h14l-3 6h-8z" fill="#2c4a7a"/><path d="M20 10h8l4 22-8 12-8-12z" fill="#2c4a7a"/><path d="M19.3 16l9.6 4.6M18.3 22.4l11.6 5.6M17.6 29l10 4.8" stroke="#d9a441" stroke-width="1.6"/>`),
  teachersday: svg(`<path d="M24 15c-5-3.2-12-4.2-19-3v27c7-1.2 14-.2 19 3 5-3.2 12-4.2 19-3V12c-7-1.2-14-.2-19 3z" fill="#fffaf0" stroke="#2c4a7a" stroke-width="2" stroke-linejoin="round"/><path d="M24 15v27" stroke="#2c4a7a" stroke-width="2"/><path d="M9 19c4-.6 8 0 11 1.4M9 24.5c4-.6 8 0 11 1.4M28 20.4c3-1.4 7-2 11-1.4M28 25.9c3-1.4 7-2 11-1.4" stroke="#9fb2cc" stroke-width="1.4" stroke-linecap="round"/><path class="t-twinkle" d="M38 2l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#f4b23c"/>`),
  independence: svg(`<path d="M9 5v40" stroke="#6b4a2a" stroke-width="2.6" stroke-linecap="round"/><g class="t-wave"><path d="M10 7c9-3.4 16 3.4 29 0v8.6c-13 3.4-20-3.4-29 0z" fill="#ff9933"/><path d="M10 15.6c9-3.4 16 3.4 29 0v8.6c-13 3.4-20-3.4-29 0z" fill="#fff" stroke="#efe6d6" stroke-width=".6"/><path d="M10 24.2c9-3.4 16 3.4 29 0v8.6c-13 3.4-20-3.4-29 0z" fill="#138808"/><circle cx="24.5" cy="20" r="2.8" fill="none" stroke="#000080" stroke-width="1.1"/></g>`),
  republic: svg(`<circle cx="24" cy="24" r="21" fill="none" stroke="#ff9933" stroke-width="3" stroke-dasharray="44 22"/><circle cx="24" cy="24" r="21" fill="none" stroke="#138808" stroke-width="3" stroke-dasharray="44 22" stroke-dashoffset="-66" transform="rotate(180 24 24)"/><g class="t-spin-slow"><circle cx="24" cy="24" r="13" fill="#fff" stroke="#000080" stroke-width="2"/>${ring(24, '<path d="M24 24V12.4" stroke="#000080" stroke-width=".9"/>')}<circle cx="24" cy="24" r="2.6" fill="#000080"/></g>`),
  summer: svg(`<g class="t-spin-slow" stroke="#e8a21f" stroke-width="3" stroke-linecap="round">${ring(8, '<path d="M24 3.5v6"/>')}</g><circle cx="24" cy="24" r="10.5" fill="#f4b23c"/><circle cx="24" cy="24" r="10.5" fill="none" stroke="#e8a21f" stroke-width="1.4"/>`),
  monsoon: svg(`<path d="M13 28a8 8 0 0 1 .8-16A11 11 0 0 1 35 13a7.6 7.6 0 0 1 0 15z" fill="#9fb2c4"/><path d="M13 28a8 8 0 0 1 1-15.8" stroke="#8399ad" stroke-width="1.4" fill="none"/>${[[16, 0], [24, 0.4], [32, 0.8]].map(([x, d]) => `<path class="t-rain" style="--d:${d}s" d="M${x} 33c1.6 2.4 2.2 3.8 2.2 4.8a2.2 2.2 0 0 1-4.4 0c0-1 .6-2.4 2.2-4.8z" fill="#3f86c6"/>`).join('')}`),
  winter: svg(`<g class="t-spin-slow" stroke="#5a8fb8" stroke-width="2.6" stroke-linecap="round" fill="none">${ring(6, '<path d="M24 24V5M24 11l-4.4-4.4M24 11l4.4-4.4M24 17.5l-3.4-3.4M24 17.5l3.4-3.4"/>')}</g><circle cx="24" cy="24" r="3" fill="#5a8fb8"/>`),
  spring: svg(`<g class="t-sway">${ring(5, '<path d="M24 23c-5-3-6-9-3.6-13.4C21.8 8.2 23 9 24 11c1-2 2.2-2.8 3.6-1.4C30 14 29 20 24 23z" fill="#f2a5bf"/>')}<circle cx="24" cy="24" r="4" fill="#f4b23c"/>${ring(5, '<circle cx="24" cy="18.4" r=".9" fill="#c86a8a"/>')}</g>`),
  autumn: svg(`<g class="t-sway"><path d="M24 4l3 8 6-3-1.6 8 7.6-1.4-3.6 6.4 5.6 2-8.6 6 1.6 3.6-8.4-1.6L24 44l-1.6-12.4-8.4 1.6 1.6-3.6-8.6-6 5.6-2-3.6-6.4 7.6 1.4L15 9l6 3z" fill="#d6651f"/><path d="M24 14v30" stroke="#8a3d1a" stroke-width="1.4"/></g>`),
};

// Small particle shapes for the hero animation (12×12).
export const PARTICLES = {
  flame: '<path d="M6 1c2.4 3 3 5 3 6.4a3 3 0 0 1-6 0C3 6 3.6 4 6 1z"/>',
  star: '<path d="M6 0l1.4 4.6L12 6l-4.6 1.4L6 12l-1.4-4.6L0 6l4.6-1.4z"/>',
  snow: '<g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M6 1v10M1.7 3.5l8.6 5M1.7 8.5l8.6-5"/></g>',
  petal: '<path d="M6 0c3 3 3 9 0 12-3-3-3-9 0-12z"/>',
  leaf: '<path d="M1 11C1 5 5 1 11 1c0 6-4 10-10 10z"/>',
  drop: '<path d="M6 1c2.6 3.6 3.6 5.4 3.6 7a3.6 3.6 0 0 1-7.2 0c0-1.6 1-3.4 3.6-7z"/>',
  confetti: '<rect x="3" y="1" width="6" height="10" rx="1"/>',
  dot: '<circle cx="6" cy="6" r="5.5"/>',
  heart: '<path d="M6 11S0 7.4 0 3.6C0 1.6 1.5.4 3 .4c1.3 0 2.4.8 3 1.8C6.6 1.2 7.7.4 9 .4c1.5 0 3 1.2 3 3.2C12 7.4 6 11 6 11z"/>',
  balloon: '<ellipse cx="6" cy="4.6" rx="4" ry="4.6"/><path d="M6 9.4V12" stroke="currentColor" stroke-width=".6"/>',
  kite: '<path d="M6 0l5 5-5 7-5-7z"/>',
  bat: '<path d="M6 4c.6-1 1.4-1 2 0 1-1.6 3-2 4-1-1.6.4-2 2-2 3.4-1-.8-2-.6-2.6.4C6.8 7.4 6 8 6 8s-.8-.6-1.4-1.2C4 5.8 3 5.6 2 6.4 2 5 1.6 3.4 0 3c1-1 3-.6 4 1 .6-1 1.4-1 2 0z"/>',
  ball: '<circle cx="6" cy="6" r="5.4"/><path d="M2.6 2.6c2 1.4 4.8 4.4 6.8 6.8" stroke="#fff" stroke-width=".7" stroke-dasharray="1 1" fill="none"/>',
  football: '<circle cx="6" cy="6" r="5.4" fill="#fff" stroke="currentColor" stroke-width=".9"/><path d="M6 3.6l2.2 1.6-.8 2.6H4.6l-.8-2.6z"/>',
};

const T = (id, name, type, when, days, greeting, line, icon, fx, keywords = '') => ({ id, name, type, when, days, greeting, line, icon: ICONS[icon || id], fx, keywords });
const fx = (shape, colors, motion, count = 14) => ({ shape, colors, motion, count });

export const THEME_TYPES = { festival: 'Festivals', sport: 'Sports', day: 'Special days', season: 'Seasons' };

export const THEMES = [
  T('diwali', 'Diwali', 'festival', { m: 10, d: 29, label: 'Oct–Nov' }, 5, 'Happy Diwali', 'May your home glow with light and joy.', 0, fx('flame', ['#f4b23c', '#e8772e'], 'rise'), 'deepavali lights diya lamp'),
  T('karthigai', 'Karthigai Deepam', 'festival', { m: 11, d: 25, label: 'Nov–Dec' }, 3, 'Happy Karthigai Deepam', 'May rows of lamps light up your home.', 0, fx('flame', ['#f4b23c', '#e8a21f'], 'rise', 12), 'karthikai deepam thiruvannamalai lamp agal'),
  T('pongal', 'Pongal', 'festival', { m: 1, d: 14, label: 'Mid-January' }, 4, 'Happy Pongal', 'Pongalo Pongal! A sweet, plentiful harvest to you.', 0, fx('dot', ['#f4b23c', '#e8772e', '#a3302a', '#4f7a3a'], 'twinkle', 16), 'thai pongal sankranti harvest kolam sugarcane'),
  T('onam', 'Onam', 'festival', { m: 9, d: 1, label: 'Aug–Sep' }, 10, 'Happy Onam', 'Onashamsakal from all of us.', 0, fx('petal', ['#f4b23c', '#e8772e', '#a3302a', '#fff1c9'], 'fall'), 'thiruvonam pookalam kerala athapookalam'),
  T('vishu', 'Vishu', 'festival', { m: 4, d: 14, label: 'Apr 14–15' }, 2, 'Happy Vishu', 'A golden, prosperous year ahead.', 0, fx('petal', ['#f4c400', '#ffd84a'], 'fall'), 'kani konna kerala new year'),
  T('christmas', 'Christmas', 'festival', { m: 12, d: 25, label: 'Dec 25' }, 7, 'Merry Christmas', 'Warm wishes for a joyful season.', 0, fx('snow', ['#a9bfd1', '#c6d4e0'], 'fall'), 'xmas santa tree snow'),
  T('newyear', 'New Year', 'festival', { m: 1, d: 1, label: 'Jan 1' }, 3, 'Happy New Year', 'Wishing you a bright year ahead.', 0, fx('confetti', ['#a3302a', '#d9a441', '#4f7a3a', '#e8772e'], 'fall', 18), 'new year eve fireworks celebration'),
  T('holi', 'Holi', 'festival', { m: 3, d: 21, label: 'Feb–Mar' }, 2, 'Happy Holi', 'May your days be full of colour.', 0, fx('dot', ['#e84a8a', '#f4b23c', '#3fa5d9', '#5bbf6a', '#8a4fbf'], 'drift', 16), 'colours rang festival of colours'),
  T('ramzan', 'Ramzan', 'festival', { m: 2, d: 8, label: 'Moves ~11 days earlier each year', lunar: true }, 30, 'Ramzan Mubarak', 'Wishing you a blessed, peaceful month.', 0, fx('star', ['#d9a441', '#f4c96a'], 'twinkle', 12), 'ramadan eid ul fitr iftar lantern'),
  T('bakrid', 'Bakrid', 'festival', { m: 5, d: 16, label: 'Moves ~11 days earlier each year', lunar: true }, 3, 'Eid Mubarak', 'Blessings and peace on Bakrid.', 0, fx('star', ['#d9a441', '#4f7a3a'], 'twinkle', 12), 'eid al adha bakri id'),
  T('sabarimala', 'Sabarimala season', 'festival', { m: 11, d: 16, label: 'Mid-Nov – mid-Jan' }, 62, 'Sabarimala season', 'Swamiye Saranam Ayyappa.', 0, fx('star', ['#f4b23c'], 'twinkle', 10), 'ayyappa mandala makaravilakku black veshti mala'),
  T('ipl', 'IPL', 'sport', { m: 3, d: 22, label: 'Mar–May' }, 70, 'IPL season is here', 'Cheer your team on in style.', 0, fx('ball', ['#c0392b'], 'drift', 8), 'cricket t20 indian premier league'),
  T('fifa', 'FIFA World Cup', 'sport', { m: 6, d: 11, label: 'Jun–Jul, every 4 years' }, 39, 'World Cup fever', 'Football season is here — game on!', 0, fx('football', ['#22303f'], 'drift', 8), 'football soccer world cup'),
  T('isl', 'ISL', 'sport', { m: 9, d: 20, label: 'Sep–Mar' }, 180, 'ISL season is on', 'Back your club this season.', 0, fx('football', ['#22303f'], 'drift', 8), 'indian super league football kerala blasters chennaiyin'),
  T('halloween', 'Halloween', 'festival', { m: 10, d: 31, label: 'Oct 31' }, 3, 'Happy Halloween', 'A little spooky, a lot of fun.', 0, fx('bat', ['#5a3a6a', '#3a2a40'], 'drift', 8), 'pumpkin spooky bats'),
  T('independence', 'Independence Day', 'day', { m: 8, d: 15, label: 'Aug 15' }, 2, 'Happy Independence Day', 'Jai Hind!', 0, fx('kite', ['#ff9933', '#138808', '#2c4a7a'], 'drift', 8), 'india flag tricolour august 15 kites'),
  T('republic', 'Republic Day', 'day', { m: 1, d: 26, label: 'Jan 26' }, 2, 'Happy Republic Day', 'Proud of our nation and its Constitution.', 0, fx('petal', ['#ff9933', '#138808', '#ffffff'], 'fall'), 'india january 26 tricolour chakra'),
  T('womensday', "Women's Day", 'day', { m: 3, d: 8, label: 'Mar 8' }, 1, "Happy Women's Day", 'Celebrating every woman, every day.', 0, fx('petal', ['#8a4fbf', '#e84a8a', '#f2a5bf'], 'fall', 12), 'international womens day march 8'),
  T('mensday', "Men's Day", 'day', { m: 11, d: 19, label: 'Nov 19' }, 1, "Happy Men's Day", 'Celebrating the men in our lives.', 0, fx('star', ['#2c4a7a', '#d9a441'], 'twinkle', 10), 'international mens day november 19'),
  T('childrensday', "Children's Day", 'day', { m: 11, d: 14, label: 'Nov 14' }, 1, "Happy Children's Day", 'Here’s to little smiles and big dreams.', 0, fx('balloon', ['#e3463a', '#f4b23c', '#3fa5d9', '#5bbf6a'], 'rise', 10), 'kids nehru november 14 bal diwas'),
  T('mothersday', "Mother's Day", 'day', { rule: 'nth-sunday', m: 5, n: 2, label: '2nd Sunday of May' }, 1, "Happy Mother's Day", 'For the one who does it all — thank you, Amma.', 0, fx('heart', ['#e84a6a', '#f2a5bf'], 'rise', 10), 'amma mom mother'),
  T('fathersday', "Father's Day", 'day', { rule: 'nth-sunday', m: 6, n: 3, label: '3rd Sunday of June' }, 1, "Happy Father's Day", 'To every Appa and Achan — thank you.', 0, fx('heart', ['#2c4a7a', '#9fb2cc'], 'rise', 10), 'appa achan dad father'),
  T('teachersday', "Teachers' Day", 'day', { m: 9, d: 5, label: 'Sep 5' }, 1, "Happy Teachers' Day", 'Thank you to every teacher who lights the way.', 0, fx('star', ['#d9a441', '#2c4a7a'], 'twinkle', 10), 'teachers day september 5 radhakrishnan'),
  T('summer', 'Summer', 'season', { m: 3, d: 1, label: 'Mar–May' }, 92, 'Hello, summer', 'Light cottons for sunny days.', 0, fx('dot', ['#f4d58a', '#f4b23c'], 'twinkle', 10), 'hot sunny vacation cotton'),
  T('monsoon', 'Monsoon', 'season', { m: 6, d: 1, label: 'Jun–Sep' }, 120, 'Monsoon is here', 'Easy, quick-dry weaves for rainy days.', 0, fx('drop', ['#7fa9cf', '#3f86c6'], 'fall', 16), 'rain rainy season kalavarsham'),
  T('winter', 'Winter', 'season', { m: 12, d: 1, label: 'Dec–Feb' }, 90, 'Winter wishes', 'Warm layers for cool evenings.', 0, fx('snow', ['#a9bfd1', '#c6d4e0'], 'fall'), 'cold mist'),
  T('spring', 'Spring', 'season', { m: 2, d: 15, label: 'Feb–Mar' }, 45, 'Spring is here', 'Fresh colours for a fresh season.', 0, fx('petal', ['#f2a5bf', '#f7c6d6'], 'fall', 12), 'vasant blossom'),
  T('autumn', 'Autumn', 'season', { m: 9, d: 23, label: 'Sep–Nov' }, 70, 'Hello, autumn', 'Rich, warm tones for the season.', 0, fx('leaf', ['#d6651f', '#c8932f', '#a3302a'], 'fall', 12), 'fall leaves'),
];

export const THEME_IDS = new Set(THEMES.map((t) => t.id));
export const themeById = (id) => THEMES.find((t) => t.id === id);

// Next start date (local) of a theme on or after `from`, and whether it is in season now.
function startIn(year, w) {
  if (w.rule === 'nth-sunday') {
    const first = new Date(year, w.m - 1, 1);
    return new Date(year, w.m - 1, 1 + ((7 - first.getDay()) % 7) + (w.n - 1) * 7);
  }
  return new Date(year, w.m - 1, w.d);
}
export function timing(theme, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (const y of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) {
    const start = startIn(y, theme.when);
    const end = new Date(start); end.setDate(end.getDate() + Math.max(1, theme.days) - 1);
    if (today >= start && today <= end) return { now: true, start, daysAway: 0 };
    if (start > today) return { now: false, start, daysAway: Math.round((start - today) / 864e5) };
  }
  return { now: false, start: null, daysAway: 999 };
}
