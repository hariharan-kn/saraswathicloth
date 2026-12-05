// Festive / seasonal widget: a small greeting in the bottom-left corner on every page,
// plus a light, optional animation in the home page hero. Nothing else on the site changes.
import { THEMES, PARTICLES, themeById } from './theme-catalogue.js';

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

// Light particle layer inside a container (the home hero). Respects reduced motion.
export function mountThemeEffects(container, themes) {
  container.querySelector('.fest-fx')?.remove();
  const t = themes.find((x) => x.effects && x.fx);
  if (!t || reducedMotion()) return;
  const { shape, colors, motion, count } = t.fx;
  const n = innerWidth < 640 ? Math.ceil(count * 0.6) : count;
  const layer = document.createElement('div');
  layer.className = `fest-fx fx-${motion}`;
  layer.setAttribute('aria-hidden', 'true');
  const rnd = (a, b) => a + Math.random() * (b - a);
  layer.innerHTML = Array.from({ length: n }, (_, k) => {
    const size = rnd(9, motion === 'twinkle' ? 14 : 17).toFixed(1);
    const style = [
      `--x:${rnd(2, 98).toFixed(1)}%`, `--y:${rnd(4, 92).toFixed(1)}%`, `--s:${size}px`,
      `--dur:${rnd(motion === 'twinkle' ? 2.5 : 9, motion === 'twinkle' ? 5 : 17).toFixed(1)}s`,
      `--delay:${(-rnd(0, 17)).toFixed(1)}s`, `--r:${rnd(-180, 180).toFixed(0)}deg`, `--sway:${rnd(-40, 40).toFixed(0)}px`,
      `color:${colors[k % colors.length]}`,
    ].join(';');
    return `<span style="${style}"><svg viewBox="0 0 12 12" fill="currentColor">${PARTICLES[shape]}</svg></span>`;
  }).join('');
  container.prepend(layer);
}

export { THEMES };
