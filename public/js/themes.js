// Festive / seasonal widget: a small greeting in the bottom-left corner on every page,
// plus a themed animation behind the home page banner. Nothing else on the site changes.
import { THEMES, themeById } from './theme-catalogue.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// `active` comes from the server: [{ id, message, effects }]. `?theme=<id>` previews one theme.
export function resolveThemes(active = []) {
  const preview = new URLSearchParams(location.search).get('theme');
  const list = preview && themeById(preview) ? [{ id: preview, message: '', effects: true, preview: true }] : active;
  return list.map((a) => ({ ...themeById(a.id), message: a.message, effects: a.effects, preview: a.preview })).filter((t) => t.id);
}

export function mountThemeWidget(themes) {
  document.querySelector('.fest')?.remove();
  if (!themes.length) return;
  let i = 0;
  const key = (t) => `fest-seen:${t.id}:${new Date().getFullYear()}`;
  const el = document.createElement('aside');
  el.className = 'fest no-print';
  el.setAttribute('aria-label', 'Festive greeting');
  document.body.append(el);

  let timer;
  const draw = () => {
    const t = themes[i];
    el.innerHTML = `<button type="button" class="fest-icon" aria-expanded="${el.classList.contains('open')}" aria-label="${esc(t.greeting)}">${t.icon}</button>
      <div class="fest-card" role="status">
        <b>${esc(t.greeting)}</b><span>${esc(t.message || t.line)}</span>
        ${themes.length > 1 ? `<span class="fest-dots">${themes.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>` : ''}
        <button type="button" class="fest-x" aria-label="Hide greeting">×</button>
      </div>`;
  };
  const open = (yes) => {
    el.classList.toggle('open', yes);
    el.querySelector('.fest-icon')?.setAttribute('aria-expanded', yes);
    clearInterval(timer);
    if (yes && themes.length > 1) timer = setInterval(() => { i = (i + 1) % themes.length; draw(); }, 6000);
  };
  draw();
  el.addEventListener('click', (e) => {
    if (e.target.closest('.fest-x')) { themes.forEach((t) => store.set(key(t), '1')); return open(false); }
    if (e.target.closest('.fest-icon')) open(!el.classList.contains('open'));
  });
  // Greet once per theme per year, then stay as a small icon the shopper can tap.
  const unseen = themes.some((t) => !store.get(key(t))) || themes[0].preview;
  requestAnimationFrame(() => el.classList.add('in'));
  if (unseen) {
    setTimeout(() => open(true), 900);
    setTimeout(() => { if (!el.matches(':hover, :focus-within')) { open(false); themes.forEach((t) => store.set(key(t), '1')); } }, 12000);
  }
}

/* ------------------------------------------------------------------ */
/* Hero scenes                                                         */
/* ------------------------------------------------------------------ */

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');
const few = (n) => (innerWidth < 640 ? Math.max(1, Math.round(n * 0.55)) : n);
const sec = (a, b) => `${rnd(a, b).toFixed(2)}s`;
const ago = (max) => `${(-rnd(0, max)).toFixed(2)}s`; // negative delay = already mid-animation on load
const pct = (a, b) => `${rnd(a, b).toFixed(1)}%`;
const times = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('');

// Small shapes (fill: currentColor)
const SHAPES = {
  petal: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1c5.5 5 5.5 17 0 22-5.5-5-5.5-17 0-22z"/></svg>',
  leaf: '<svg viewBox="0 0 48 48"><path fill="currentColor" d="M24 4l3 8 6-3-1.6 8 7.6-1.4-3.6 6.4 5.6 2-8.6 6 1.6 3.6-8.4-1.6L24 44l-1.6-12.4-8.4 1.6 1.6-3.6-8.6-6 5.6-2-3.6-6.4 7.6 1.4L15 9l6 3z"/><path d="M24 14v30" stroke="rgba(0,0,0,.25)" stroke-width="1.4"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="M12 5.5 9.8 3.4M12 5.5l2.2-2.1M12 18.5l-2.2 2.1M12 18.5l2.2 2.1M6.4 8.8 3.5 9.6M6.4 8.8 5.6 5.9M17.6 15.2l2.9-.8M17.6 15.2l.8 2.9M6.4 15.2l-2.9-.8M6.4 15.2l-.8 2.9M17.6 8.8l.8-2.9M17.6 8.8l2.9.8"/></g></svg>',
  confetti: '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2" fill="currentColor"/></svg>',
  dot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22S1 15 1 7.5C1 4 3.7 1.5 6.8 1.5c2.3 0 4.2 1.3 5.2 3.2 1-1.9 2.9-3.2 5.2-3.2C20.3 1.5 23 4 23 7.5 23 15 12 22 12 22z"/></svg>',
  flower: `<svg viewBox="0 0 24 24">${times(5, (k) => `<ellipse cx="12" cy="6" rx="3.6" ry="5.4" fill="currentColor" transform="rotate(${k * 72} 12 12)"/>`)}<circle cx="12" cy="12" r="3.2" fill="#f4c542"/></svg>`,
  star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z"/></svg>',
  ember: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1c5 6 6.5 10 6.5 13a6.5 6.5 0 0 1-13 0C5.5 11 7 7 12 1z"/></svg>',
  balloon: '<svg viewBox="0 0 24 44"><path d="M12 25c-1 6 3 9 0 18" stroke="#8a7a6a" stroke-width=".8" fill="none"/><ellipse cx="12" cy="12" rx="10" ry="12" fill="currentColor"/><path d="M10 23.6h4L12 26.4z" fill="currentColor"/><ellipse cx="8" cy="7" rx="2.2" ry="3.4" fill="#fff" opacity=".45"/></svg>',
};

/* Fireworks: a rocket rises, then bursts into two rings of sparks with a soft flash. */
// Bursts stay in the open "sky" above the heading and the offer cards so they're never hidden.
const SKY = [5, 24];
function fireworks({ colors, count = 4 }) {
  return times(few(count), () => {
    const R = rnd(56, 96);
    return `<div class="fw" style="${css({ '--x': pct(4, 96), '--yy': rnd(...SKY).toFixed(1), '--dur': sec(3.8, 5.8), '--delay': ago(6), '--c': pick(colors), '--c2': pick(colors) })}">
      <b class="fw-rocket"></b><span class="fw-flash"></span>
      ${times(16, (k) => `<i style="--a:${(k * 360) / 16}deg;--r:${R.toFixed(0)}px"></i>`)}
      ${times(10, (k) => `<i class="in" style="--a:${(k * 360) / 9 + 20}deg;--r:${(R * 0.55).toFixed(0)}px"></i>`)}
    </div>`;
  });
}

/* Flowerpot crackers (anar) on the ground, spraying a fountain of sparks. */
function fountains({ colors, count = 3 }) {
  const xs = count === 1 ? [50] : Array.from({ length: count }, (_, k) => 24 + (k * 50) / (count - 1)); // clear of the greeting widget
  return xs.slice(0, few(count)).map((x) => `<div class="fn" style="--x:${x}%">
      <span class="fn-glow"></span>
      ${times(30, () => `<i style="${css({ '--dx': `${rnd(-55, 55).toFixed(0)}px`, '--h': `${rnd(55, 130).toFixed(0)}px`, '--d': sec(0.9, 1.7), '--delay': ago(1.7), '--c': pick(colors) })}"><u></u></i>`)}
      <b class="fn-base"><svg viewBox="0 0 20 22"><path d="M4 22 7 4h6l3 18z" fill="#a3302a"/><path d="M5.2 15h9.6M6.2 9h7.6" stroke="#f4c542" stroke-width="1.6"/><rect x="6" y="2" width="8" height="3" rx="1" fill="#7a2420"/></svg></b>
    </div>`).join('');
}

/* Things falling from the top: petals, leaves, snow, confetti. */
function fall({ shape, colors, count = 14, size = [10, 18], speed = [9, 16], flip = 1, sway = [10, 40], spin = 180, o = 0.8 }) {
  return times(few(count), () => `<span class="fl" style="${css({ '--x': pct(1, 99), '--dur': sec(...speed), '--delay': ago(speed[1]), '--s': `${rnd(...size).toFixed(1)}px`, '--sway': `${rnd(...sway).toFixed(0)}px`, '--spin': `${rnd(spin * 0.4, spin).toFixed(0)}deg`, '--flip': flip, '--o': o, color: pick(colors) })}"><i>${SHAPES[shape]}</i></span>`);
}

/* Things rising from the bottom: balloons, hearts, embers, flowers. */
function rise({ shape, colors, count = 10, size = [14, 22], speed = [10, 16], sway = [8, 24], spin = 20, o = 0.75, ar = 1 }) {
  return times(few(count), () => `<span class="rs" style="${css({ '--x': pct(2, 98), '--dur': sec(...speed), '--delay': ago(speed[1]), '--s': `${rnd(...size).toFixed(1)}px`, '--ar': ar, '--sway': `${rnd(...sway).toFixed(0)}px`, '--spin': `${rnd(-spin, spin).toFixed(0)}deg`, '--flip': 1, '--o': o, color: pick(colors) })}"><i>${SHAPES[shape]}</i></span>`);
}

/* Twinkling stars / sparkles / colour dots in place. */
function twinkle({ shape = 'star', colors, count = 10, size = [8, 16], area = [0, 100, 0, 70], o = 0.8 }) {
  return times(few(count), () => `<span class="tw" style="${css({ '--x': pct(area[0], area[1]), '--y': pct(area[2], area[3]), '--s': `${rnd(...size).toFixed(1)}px`, '--dur': sec(2.2, 4.5), '--delay': ago(4.5), '--o': o, color: pick(colors) })}">${SHAPES[shape]}</span>`);
}

/* Monsoon rain: thin streaks, all at the same slant, with small splashes on the ground. */
function rain({ count = 70 }) {
  return `<div class="rn">${times(few(count), () => `<i style="${css({ '--x': pct(0, 100), '--len': `${rnd(16, 30).toFixed(0)}px`, '--d': sec(0.75, 1.15), '--delay': ago(1.2) })}"></i>`)}</div>
    ${times(few(12), () => `<span class="sp" style="${css({ '--x': pct(2, 98), '--d': sec(0.8, 1.4), '--delay': ago(1.4) })}"></span>`)}`;
}

const RAINBOW = `<svg viewBox="0 0 200 100">${['#e8574a', '#f0913a', '#f4c542', '#6dbb5a', '#4a9ad8', '#5a64c8', '#8a5ac0'].map((c, k) => { const r = 96 - k * 6.5; return `<path d="M${100 - r} 100A${r} ${r} 0 0 1 ${100 + r} 100" fill="none" stroke="${c}" stroke-width="6.6"/>`; }).join('')}</svg>`;

/* Balls rolling and bouncing along the bottom (football / cricket ball). */
const FOOTBALL = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#22303f" stroke-width="2"/><path d="M24 15l8.6 6.2-3.3 10.1H18.7l-3.3-10.1z" fill="#22303f"/><path d="M24 15V3.5M32.6 21.2l10.7-3.6M29.3 31.3l6.6 9.3M18.7 31.3l-6.6 9.3M15.4 21.2 4.7 17.6" stroke="#22303f" stroke-width="2"/><path d="M4 17l5-4 1 6zM44 17l-5-4-1 6zM12 43l1-6 5 3zM36 43l-1-6-5 3zM20 3h8l-4 3z" fill="#22303f"/></svg>';
function roll({ count = 2 }) {
  return times(few(count), (k) => `<div class="rl ${k % 2 ? 'rev' : ''}" style="${css({ '--b': `${rnd(4, 14).toFixed(0)}px`, '--dur': sec(7, 11), '--delay': ago(11), '--h': `${rnd(28, 80).toFixed(0)}px`, '--bd': sec(0.9, 1.4), '--s': `${rnd(30, 42).toFixed(0)}px` })}"><div class="rl-b"><div class="rl-r">${FOOTBALL}</div></div><span class="rl-sh"></span></div>`);
}

/* IPL: batter plays and misses, the ball hits the stumps and the bails fly. */
function cricket() {
  return `<div class="ck"><svg viewBox="0 0 240 100">
    <path d="M0 96.5h240" stroke="#d9c4a2" stroke-width="1.5" stroke-dasharray="4 4"/>
    <ellipse cx="208" cy="96" rx="22" ry="3" fill="#000" opacity=".06"/>
    <g fill="#e6c48a" stroke="#b88a4a" stroke-width=".8"><rect x="199.5" y="52" width="3.6" height="44" rx="1.2"/><rect class="ck-mid" x="206.2" y="52" width="3.6" height="44" rx="1.2"/><rect x="212.9" y="52" width="3.6" height="44" rx="1.2"/></g>
    <rect class="ck-bail ck-b1" x="199" y="48.6" width="8.6" height="2.8" rx="1.3" fill="#c8932f"/>
    <rect class="ck-bail ck-b2" x="208.4" y="48.6" width="8.6" height="2.8" rx="1.3" fill="#c8932f"/>
    <g class="ck-bat"><rect x="175.6" y="20" width="4.8" height="18" rx="2" fill="#7a4a2a"/><rect x="174" y="22" width="8" height="2" fill="#5a3418"/><rect x="171" y="36" width="14" height="44" rx="4.5" fill="#e9c68a"/><path d="M178 40v36" stroke="#d4ab68" stroke-width="1.6"/></g>
    <g class="ck-ball"><circle r="4.6" fill="#c0392b"/><path d="M-3.2-3.2 3.2 3.2" stroke="#fff" stroke-width=".9" stroke-dasharray="1.2 1"/></g>
    <path class="ck-hit" d="M207 60l2.4 6.4 6.6-2-4.4 5 5 4.4-6.6-.8-1.2 6.6-2.6-6.2-6.4 2.2 4.2-5.2-4.8-4.6 6.6.8z" fill="#f4c542"/>
  </svg></div>`;
}

/* Clay lamps along the bottom with flickering flames (Karthigai). */
function lamps({ count = 9 }) {
  const n = few(count);
  return times(n, (k) => `<div class="lm" style="${css({ '--x': `${4 + (k * 92) / Math.max(1, n - 1)}%`, '--d': sec(0.9, 1.5) })}">
    <span class="lm-glow"></span>
    <svg viewBox="0 0 40 30"><path class="lm-fl" d="M20 2c3.4 4.2 4.2 7.2 4.2 9.4a4.2 4.2 0 0 1-8.4 0c0-2.2.8-5.2 4.2-9.4z" fill="#f4b23c"/><path class="lm-fl" d="M20 7.5c1.6 2 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .4-2.4 2-4.4z" fill="#fff3c4"/><path d="M4 17h32c-1.6 7-8 11-16 11S5.6 24 4 17z" fill="#c8642c"/><path d="M4 17h32" stroke="#8a3d1a" stroke-width="2.2" stroke-linecap="round"/></svg>
  </div>`);
}

/* Things hanging from the top edge and swaying: lanterns (Ramzan), kani konna (Vishu). */
const LANTERN = '<svg viewBox="0 0 30 46"><path d="M9 7h12l-2-5h-8z" fill="#b5832a"/><path d="M8 8h14l4 9v14l-4 7H8l-4-7V17z" fill="#d9a441"/><path class="hg-glow" d="M10.5 14h9v18h-9z" fill="#fff3c4"/><path d="M15 14v18M10.5 23h9" stroke="#d9a441" stroke-width="1.2"/><path d="M11 38h8l-1.5 5h-5z" fill="#b5832a"/><circle cx="15" cy="45" r="1.2" fill="#b5832a"/></svg>';
const KONNA = `<svg viewBox="0 0 30 70"><path d="M15 0v66" stroke="#a88a2a" stroke-width="1"/>${times(8, (i) => `<circle cx="${15 + (i % 2 ? 3 : -3)}" cy="${6 + i * 8}" r="${4.6 - i * 0.38}" fill="${i % 2 ? '#f4c400' : '#ffd84a'}"/>`)}<path d="M15 4c-6-3-10 0-11 3 4 1 8 0 11-3zM15 10c6-3 10 0 11 3-4 1-8 0-11-3z" fill="#5f8a3a"/></svg>`;
function hang({ kind, count = 5 }) {
  const art = kind === 'konna' ? KONNA : LANTERN;
  const n = few(count);
  return times(n, (k) => `<div class="hg ${kind}" style="${css({ '--x': `${3 + (k * 94) / Math.max(1, n - 1) + rnd(-2, 2)}%`, '--len': `${rnd(6, 46).toFixed(0)}px`, '--s': `${kind === 'konna' ? rnd(22, 30).toFixed(0) : rnd(24, 34).toFixed(0)}px`, '--ar': kind === 'konna' ? 2.3 : 1.53, '--d': sec(2.6, 4), '--delay': ago(4) })}"><i>${art}</i></div>`);
}

/* Christmas: a sagging string of twinkling bulbs across the top. */
function lights() {
  const swags = innerWidth < 640 ? 2 : 4;
  const y = (x) => 6 + 26 * Math.sin(Math.PI * ((x * swags) % 1));
  const wire = Array.from({ length: 161 }, (_, i) => `${(i / 160) * 1000},${y(i / 160).toFixed(2)}`).join(' ');
  const n = swags * 7;
  const colors = ['#e3463a', '#f4b23c', '#3f9a4a', '#3f86c6'];
  return `<div class="lt"><svg viewBox="0 0 1000 40" preserveAspectRatio="none"><polyline points="${wire}" fill="none" stroke="#5a4a3a" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>
    ${times(n, (k) => { const x = (k + 0.5) / n; return `<b style="${css({ left: `${(x * 100).toFixed(2)}%`, top: `${(y(x) + 1).toFixed(1)}px`, '--c': colors[k % 4], '--delay': `${((k % 4) * 0.4).toFixed(1)}s` })}"></b>`; })}</div>`;
}

/* Pongal: kolam patterns drawing themselves in the corners. */
const KOLAM = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
  ${times(5, (i) => times(5, (j) => `<circle cx="${10 + i * 20}" cy="${10 + j * 20}" r="1.7" fill="currentColor" stroke="none"/>`))}
  <path class="kl-p" style="--k:0" pathLength="1" d="M50 6C66 30 70 34 94 50 70 66 66 70 50 94 34 70 30 66 6 50 30 34 34 30 50 6Z"/>
  ${times(4, (r) => `<path class="kl-p" style="--k:${1 + r * 0.25}" pathLength="1" transform="rotate(${r * 90} 50 50)" d="M50 50C40 42 40 28 50 20 60 28 60 42 50 50Z"/>`)}
  ${[[30, 30], [70, 30], [70, 70], [30, 70]].map(([x, y], r) => `<path class="kl-p" style="--k:${2.2 + r * 0.2}" pathLength="1" d="M${x} ${y - 9}a9 9 0 1 1 -.01 0Z"/>`).join('')}
  <path class="kl-p" style="--k:3.2" pathLength="1" d="M50 2a48 48 0 1 1-.01 0Z"/>
</svg>`;
function kolam() {
  return `<div class="kl kl-a">${KOLAM}</div><div class="kl kl-b">${KOLAM}</div>`;
}

/* Holi: soft clouds of coloured powder puffing up and fading. */
function powder({ colors, count = 8 }) {
  return times(few(count), () => `<span class="pw" style="${css({ '--x': pct(3, 97), '--y': pct(5, 90), '--s': `${rnd(90, 190).toFixed(0)}px`, '--dur': sec(3.2, 5.2), '--delay': ago(5.2), '--c': pick(colors) })}"></span>`);
}

/* Flying across the banner: bats (Halloween), butterflies (Spring), paper planes (Teachers' Day). */
const FLYERS = {
  bat: '<svg viewBox="0 0 60 30"><path class="wing wl" d="M30 14c-4-6-10-8-16-6 2 2 2 5 0 7-4-1-8 0-12 4 6 0 10 2 12 6 4-4 10-6 16-6z" fill="#4a3456"/><path class="wing wr" d="M30 14c4-6 10-8 16-6-2 2-2 5 0 7 4-1 8 0 12 4-6 0-10 2-12 6-4-4-10-6-16-6z" fill="#4a3456"/><ellipse cx="30" cy="16" rx="3.4" ry="5" fill="#3a2846"/><path d="M27.6 11.6l.8-3 1.2 2.4zM32.4 11.6l-.8-3-1.2 2.4z" fill="#3a2846"/></svg>',
  butterfly: '<svg viewBox="0 0 40 32"><g class="wing wl"><path d="M20 16C16 6 6 0 3 5c-3 6 5 11 17 11z" fill="#f2a5bf"/><path d="M20 17c-9 0-15 4-12 9 3 4 9 1 12-9z" fill="#e87fa3"/></g><g class="wing wr"><path d="M20 16c4-10 14-16 17-11 3 6-5 11-17 11z" fill="#f2a5bf"/><path d="M20 17c9 0 15 4 12 9-3 4-9 1-12-9z" fill="#e87fa3"/></g><rect x="19" y="9" width="2" height="15" rx="1" fill="#5a3a3a"/><path d="M20 9c-1-4-3-6-5-7M20 9c1-4 3-6 5-7" stroke="#5a3a3a" stroke-width=".8" fill="none"/></svg>',
  plane: '<svg viewBox="0 0 40 24"><path d="M1 12 39 2 25 22l-7-6z" fill="#fffdf8" stroke="#2c4a7a" stroke-width="1.2" stroke-linejoin="round"/><path d="M39 2 18 16l-2 7 3-6" fill="#dfe6f0" stroke="#2c4a7a" stroke-width="1.2" stroke-linejoin="round"/></svg>',
};
function fly({ kind, count = 4, size = [30, 44], area = [6, 60] }) {
  return times(few(count), () => `<div class="fy ${kind}" style="${css({ '--y': pct(area[0], area[1]), '--dur': sec(kind === 'plane' ? 12 : 9, kind === 'plane' ? 18 : 15), '--delay': ago(18), '--bob': `${rnd(8, kind === 'plane' ? 40 : 22).toFixed(0)}px`, '--s': `${rnd(...size).toFixed(0)}px` })}"><div class="fy-b"><i>${FLYERS[kind]}</i></div></div>`);
}

/* Independence Day: kites hovering on the breeze, strings trailing down. */
function kites({ count = 4 }) {
  const fills = [['#ff9933', '#fff'], ['#138808', '#fff'], ['#2c4a7a', '#ff9933'], ['#e3463a', '#f4c542']];
  return times(few(count), (k) => { const [a, b] = fills[k % fills.length]; return `<div class="kt" style="${css({ '--x': pct(4 + k * 24, 14 + k * 24), '--y': pct(1, 9), '--d': sec(2.4, 3.6), '--delay': ago(3), '--s': `${rnd(28, 40).toFixed(0)}px` })}"><i><svg viewBox="0 0 40 110"><path d="M20 40C14 70 30 80 6 110" stroke="#8a7a6a" stroke-width=".7" fill="none"/><path d="M20 2 37 20 20 40 3 20z" fill="${a}"/><path d="M20 2v38M3 20h34" stroke="${b}" stroke-width="1.4"/><path class="kt-tail" d="M20 40c3 4-3 6 0 10s-3 6 0 10" stroke="${a}" stroke-width="2" fill="none"/></svg></i></div>`; });
}

/* A large, faint decoration in a corner (sun, moon, pookalam, chakra, rainbow…). */
function corner({ art, pos, size = 180, anim = '', o = 0.3 }) {
  return `<div class="cr ${anim}" style="${pos};--s:${size}px;--o:${o}">${art}</div>`;
}
const SUN = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#f4b23c" opacity=".25"/><g class="cr-rays" stroke="#e8a21f" stroke-width="4" stroke-linecap="round">${times(12, (k) => `<path d="M50 4v12" transform="rotate(${k * 30} 50 50)"/>`)}</g><circle cx="50" cy="50" r="22" fill="#f4b23c"/></svg>`;
const MOON = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#f4e6b4" opacity=".35"/><circle cx="50" cy="50" r="32" fill="#f1dc98"/><circle cx="40" cy="42" r="5" fill="#e6cc80"/><circle cx="58" cy="60" r="7" fill="#e6cc80"/><circle cx="60" cy="38" r="3" fill="#e6cc80"/></svg>';
const CRESCENT = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#f4e6b4" opacity=".3"/><path d="M58 14a36 36 0 1 0 28 58A29 29 0 1 1 58 14z" fill="#d9a441"/></svg>';
const MAKARA = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#f4b23c" opacity=".18"/><circle cx="50" cy="50" r="26" fill="#f4b23c" opacity=".25"/><path d="M50 22l5 23 23 5-23 5-5 23-5-23-23-5 23-5z" fill="#f4b23c"/></svg>';
const HILLS = '<svg viewBox="0 0 1000 160" preserveAspectRatio="none"><path d="M0 160V90l120-60 90 50 140-70 130 80 110-50 150 70 120-60 140 70v80z" fill="#3f6b4a"/><path d="M0 160v-40l160-40 140 40 180-50 160 50 170-40 190 40v40z" fill="#2c4a36"/></svg>';

const SCENES = {
  diwali: () => fireworks({ colors: ['#e8572a', '#d6336c', '#f0a500', '#c2410c', '#9b4dca', '#e3a008'], count: 6 })
    + fountains({ colors: ['#ff8c1a', '#ffb000', '#e8572a', '#f5c400'], count: 3 }),
  newyear: () => fireworks({ colors: ['#e3463a', '#e3a008', '#1f7fc4', '#2f9e4a', '#9b4dca', '#d6336c'], count: 7 })
    + fall({ shape: 'confetti', colors: ['#a3302a', '#d9a441', '#4f7a3a', '#3f86c6', '#b06ad9'], count: 16, size: [7, 11], speed: [7, 12], flip: 0.2, spin: 360 }),
  karthigai: () => lamps({ count: 9 }) + rise({ shape: 'ember', colors: ['#f4b23c', '#ffcf6a'], count: 10, size: [5, 9], speed: [6, 11], o: 0.7 }),
  christmas: () => lights() + fall({ shape: 'snow', colors: ['#9fb7cb', '#b4c7d6'], count: 18, size: [10, 18], speed: [10, 18], spin: 120 }),
  winter: () => fall({ shape: 'snow', colors: ['#9fb7cb', '#b4c7d6', '#8aa6bd'], count: 24, size: [9, 20], speed: [10, 18], spin: 120 }),
  monsoon: () => corner({ art: RAINBOW, pos: 'left:36%;top:-3%;width:min(46cqw,540px);height:auto;aspect-ratio:2/1', anim: 'cr-rainbow', o: 0.5 }) + rain({ count: 110 }),
  summer: () => corner({ art: SUN, pos: 'right:-50px;top:-50px', size: 210, anim: 'cr-sun', o: 0.75 })
    + twinkle({ shape: 'dot', colors: ['#f4d58a', '#f4b23c'], count: 10, size: [4, 8], o: 0.6 }),
  spring: () => fly({ kind: 'butterfly', count: 4, size: [26, 36], area: [10, 70] })
    + fall({ shape: 'petal', colors: ['#f2a5bf', '#f7c6d6', '#fbe0e8'], count: 12, size: [9, 14], flip: 0.3 }),
  autumn: () => fall({ shape: 'leaf', colors: ['#d6651f', '#c8932f', '#a3302a', '#e08a2e'], count: 14, size: [16, 26], speed: [10, 17], flip: 0.25, sway: [20, 60], spin: 300 }),
  onam: () => corner({ art: themeById('onam').icon, pos: 'right:-40px;bottom:-40px', size: 220, anim: 'cr-spin', o: 0.35 })
    + fall({ shape: 'petal', colors: ['#f4b23c', '#e8772e', '#a3302a', '#f6d35a'], count: 16, size: [9, 14], flip: 0.3 }),
  vishu: () => hang({ kind: 'konna', count: 8 }) + fall({ shape: 'petal', colors: ['#f4c400', '#ffd84a'], count: 10, size: [8, 12], flip: 0.3 }),
  pongal: () => kolam() + twinkle({ shape: 'dot', colors: ['#e3463a', '#f4b23c', '#4f7a3a', '#3f86c6'], count: 10, size: [4, 7], o: 0.7 }),
  holi: () => powder({ colors: ['#e84a8a', '#f4b23c', '#3fa5d9', '#5bbf6a', '#8a4fbf', '#ff7a3d'], count: 9 }),
  ramzan: () => hang({ kind: 'lantern', count: 6 }) + corner({ art: CRESCENT, pos: 'right:2%;top:4%', size: 120, anim: 'cr-pulse', o: 0.6 })
    + twinkle({ colors: ['#d9a441', '#f4c96a'], count: 12, size: [7, 13] }),
  bakrid: () => corner({ art: CRESCENT, pos: 'right:2%;top:4%', size: 140, anim: 'cr-pulse', o: 0.65 })
    + twinkle({ colors: ['#d9a441', '#f4c96a', '#4f7a3a'], count: 16, size: [7, 14] }),
  sabarimala: () => corner({ art: HILLS, pos: 'left:0;right:0;bottom:0;width:100%;height:min(26cqh,170px)', anim: '', o: 0.22 })
    + corner({ art: MAKARA, pos: 'right:4%;top:3%', size: 130, anim: 'cr-pulse', o: 0.85 })
    + twinkle({ colors: ['#f4b23c'], count: 8, size: [6, 11], area: [0, 100, 0, 50] }),
  ipl: () => cricket() + twinkle({ colors: ['#f4c542', '#fff1b8'], count: 6, size: [6, 10], area: [0, 100, 0, 30], o: 0.6 }),
  fifa: () => roll({ count: 2 }) + fall({ shape: 'confetti', colors: ['#d9a441', '#4f7a3a', '#2c4a7a'], count: 12, size: [7, 10], speed: [8, 13], flip: 0.2, spin: 360 }),
  isl: () => roll({ count: 3 }),
  halloween: () => corner({ art: MOON, pos: 'right:3%;top:3%', size: 130, anim: 'cr-pulse', o: 0.7 }) + fly({ kind: 'bat', count: 5, size: [34, 50], area: [4, 55] }),
  independence: () => kites({ count: 4 }) + fall({ shape: 'petal', colors: ['#ff9933', '#138808', '#ffffff'], count: 10, size: [8, 12], flip: 0.3, o: 0.7 }),
  republic: () => corner({ art: themeById('republic').icon, pos: 'right:-30px;bottom:-30px', size: 200, anim: 'cr-spin', o: 0.35 })
    + fall({ shape: 'petal', colors: ['#ff9933', '#138808', '#ffffff'], count: 16, size: [8, 13], flip: 0.3 }),
  womensday: () => rise({ shape: 'flower', colors: ['#8a4fbf', '#e84a8a', '#f2a5bf'], count: 11, size: [14, 22], spin: 120 }),
  mensday: () => twinkle({ colors: ['#2c4a7a', '#d9a441'], count: 14, size: [8, 15] }),
  childrensday: () => rise({ shape: 'balloon', colors: ['#e3463a', '#f4b23c', '#3fa5d9', '#5bbf6a', '#b06ad9'], count: 10, size: [20, 28], ar: 1.83, speed: [11, 17], spin: 8, o: 0.85 }),
  mothersday: () => rise({ shape: 'heart', colors: ['#e84a6a', '#f2a5bf'], count: 10, size: [12, 20] }) + fall({ shape: 'petal', colors: ['#f2a5bf', '#fbe0e8'], count: 6, size: [8, 12], flip: 0.3 }),
  fathersday: () => rise({ shape: 'heart', colors: ['#2c4a7a', '#7f9cc4'], count: 9, size: [12, 20] }) + twinkle({ colors: ['#d9a441'], count: 6, size: [7, 12] }),
  teachersday: () => fly({ kind: 'plane', count: 4, size: [32, 44], area: [6, 60] }) + twinkle({ colors: ['#d9a441', '#2c4a7a'], count: 8, size: [7, 12] }),
};

// Themed animation inside a container (the home hero). Respects reduced motion.
export function mountThemeEffects(container, themes) {
  container.querySelector('.fest-fx')?.remove();
  const t = themes.find((x) => x.effects && SCENES[x.id]);
  if (!t || reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = `fest-fx fx-${t.id}`;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = SCENES[t.id]();
  // Fireworks and powder puffs pop up somewhere new each time.
  layer.addEventListener('animationiteration', (e) => {
    const el = e.target.matches('.fw-rocket') ? e.target.parentElement : e.target.matches('.pw') ? e.target : null;
    if (!el) return;
    el.style.setProperty('--x', pct(6, 94));
    if (el.classList.contains('fw')) el.style.setProperty('--yy', rnd(...SKY).toFixed(1));
    else el.style.setProperty('--y', pct(5, 90));
  });
  container.prepend(layer);
}

export { THEMES };
