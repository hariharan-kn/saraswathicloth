import { resolveThemes, mountThemeWidget } from './themes.js';
// Shared UI: header, auth, product cards, product modal, save-to-collection sheet, toasts.

const svg = (body, cls = '') => `<svg viewBox="0 0 24 24" class="i ${cls}" aria-hidden="true">${body}</svg>`;
export const icons = {
  heart: svg('<path class="i-fill" d="M12 20.3s-7.4-4.5-9.2-9C1.5 8 3.4 4.6 7 4.6c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.5 3.4 4.2 6.7-1.8 4.5-9.2 9-9.2 9z"/>'),
  bookmark: svg('<path class="i-fill" d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4.6L5.5 21V4.5a1 1 0 0 1 1-1z"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  sliders: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  back: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
  grid: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  folder: svg('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  more: svg('<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'),
  edit: svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  logout: svg('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>'),
  shield: svg('<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/>'),
  store: svg('<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8h13v-8M10 20v-5h4v5"/>'),
  chevron: svg('<path d="m6 9 6 6 6-6"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  chart: svg('<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>'),
  sparkle: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>'),
  phone: svg('<path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  bag: svg('<path d="M5.5 8h13l-1 12.5h-11z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
  whatsapp: svg('<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9.2 8.6c.3-.6.6-.6.9-.6h.6c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c.6 1.1 1.5 2 2.6 2.6l.6-.5c.2-.2.4-.2.6-.1l1.7.7c.3.1.4.3.4.5v.6c0 .3 0 .6-.6.9-.6.3-1.6.4-2.9-.2a9 9 0 0 1-4.3-4.3c-.6-1.3-.5-2.3-.2-2.9z"/>'),
  tag: svg('<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7a1 1 0 0 1 .7.3l7.8 7.8a1 1 0 0 1 0 1.4l-7.7 7.7a1 1 0 0 1-1.4 0l-7.8-7.8a1 1 0 0 1-.3-.7z"/><circle cx="8" cy="8" r="1.6"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'),
};

export const lotus = `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="#fff"><path d="M16 5.5c3.2 4 3.4 10 0 15.5-3.4-5.5-3.2-11.5 0-15.5z"/><path d="M16 21c-5.2-.8-8.6-4.6-9-9.6 4 .9 7.4 4.4 9 9.6zM16 21c5.2-.8 8.6-4.6 9-9.6-4 .9-7.4 4.4-9 9.6z" opacity=".9"/><path d="M16 22.2c-4.8.8-9.2-.6-11.6-4.2 4.2-.6 8.4.9 11.6 4.2zM16 22.2c4.8.8 9.2-.6 11.6-4.2-4.2-.6-8.4.9-11.6 4.2z" opacity=".7"/></g><path d="M9 25.6h14" stroke="#f3d79a" stroke-width="1.6" stroke-linecap="round"/></svg>`;

export const googleG = `<svg class="google-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

// Replace <span data-icon="name"> placeholders in static HTML.
export function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const name = el.dataset.icon;
    el.insertAdjacentHTML('afterbegin', name === 'lotus' ? lotus : icons[name] || '');
    el.removeAttribute('data-icon');
  });
}

export const STORE = {
  email: 'saraswathicloth@gmail.com',
  phone: '094464 37399',
  tel: 'tel:+919446437399',
  address: 'Pollachi Road, Kozhinjampara, Palakkad, Kerala 678555',
  maps: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Saraswathi Cloth, Pollachi Road, Kozhinjampara, Palakkad, Kerala 678555'),
};

// Resize a photo in the browser before upload (keeps storage small and pages fast).
// Long side ≤ maxSide px, JPEG ~82% quality. GIFs are left alone (animation).
export async function shrinkImage(file, { maxSide = 1600, quality = 0.82 } = {}) {
  const asDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  if (file.type === 'image/gif') return asDataUrl(file);
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return asDataUrl(file); }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // transparent PNGs get a white background in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
  return asDataUrl(blob && blob.size < file.size ? blob : file);
}

// ---------- utils ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const fmtPrice = (n) => inr.format(n);

// Selling price with the original price struck out (both set by the owner).
export function priceHTML(price, mrp, { from = false, off = true } = {}) {
  const pct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return `<span class="price">${from ? '<small class="from">from</small>' : ''}<b>${fmtPrice(price)}</b>${pct ? `<s>${fmtPrice(mrp)}</s>${off ? `<em class="off">${pct}% off</em>` : ''}` : ''}</span>`;
}
const hasPriceRange = (p) => p.variants.length > 1 && p.variants.some((v) => v.price !== p.variants[0].price);
export const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const isNew = (p) => Date.now() - p.createdAt < 10 * 864e5;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'saraswathi' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- state ----------
export const state = { user: null, isAdmin: false, savedCount: 0, cartCount: 0, googleEnabled: false, devLogin: false, themes: [], activeThemes: [] };
export const products = new Map(); // id -> product (shared cache so all views stay in sync)
export const remember = (list) => list.map((p) => { const cur = products.get(p.id); const merged = cur ? Object.assign(cur, p) : p; products.set(p.id, merged); return merged; });
const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));

// ---------- toast ----------
let toastWrap;
export function toast(msg, { action, onAction, error = false, ms = 4200 } = {}) {
  if (!toastWrap) {
    toastWrap = Object.assign(document.body.appendChild(document.createElement('div')), { className: 'toasts' });
    toastWrap.setAttribute('popover', 'manual'); // top layer, so toasts sit above open dialogs
  }
  try { toastWrap.hidePopover(); toastWrap.showPopover(); } catch { /* popover unsupported */ }
  const t = document.createElement('div');
  t.className = 'toast' + (error ? ' err' : '');
  t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  t.querySelector('button')?.addEventListener('click', () => { t.remove(); onAction?.(); });
  toastWrap.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
export const fail = (e) => toast(e.message || 'Something went wrong', { error: true });

// ---------- modal ----------
export function modal(html, { className = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = `modal ${className}`;
  d.innerHTML = html;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));
  d.showModal();
  return d;
}

export function confirmDialog({ title, text, ok = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const d = modal(`<div class="modal-box"><h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn" data-close>Cancel</button>
      <button class="btn btn-primary" data-ok>${esc(ok)}</button></div></div>`);
    let result = false;
    d.querySelector('[data-ok]').addEventListener('click', () => { result = true; d.close(); });
    d.addEventListener('close', () => resolve(result));
  });
}

export function promptDialog({ title, label, value = '', ok = 'Save', placeholder = '' }) {
  return new Promise((resolve) => {
    const d = modal(`<form class="modal-box" method="dialog"><h2>${esc(title)}</h2>
      <label class="field" style="margin-top:14px"><span>${esc(label)}</span><input class="input" name="v" maxlength="40" required value="${esc(value)}" placeholder="${esc(placeholder)}"></label>
      <div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">${esc(ok)}</button></div></form>`);
    const input = d.querySelector('input');
    input.select();
    let result = null;
    d.querySelector('form').addEventListener('submit', () => { result = input.value.trim() || null; });
    d.addEventListener('close', () => resolve(result));
  });
}

// ---------- auth ----------
export function signInUrl() {
  return `/auth/google?next=${encodeURIComponent(location.pathname + location.search)}`;
}

export function openLogin(reason = 'Sign in to save the pieces you love and sort them into your own collections.') {
  modal(`<div class="modal-box login-box"><button class="close-x" data-close aria-label="Close">${icons.close}</button>
    <div class="brand-mark">${lotus}</div>
    <h2>Welcome to Saraswathi</h2><p>${esc(reason)}</p>
    <a class="btn btn-google" href="${signInUrl()}">${googleG} Continue with Google</a>
    ${state.googleEnabled || state.devLogin ? '<p class="fine">We only use your name, email and photo to keep your saves, cart and orders.</p>' : '<p class="fine">Google sign-in is being set up — please check back soon.</p>'}
  </div>`);
}

const needUser = () => { if (state.user) return true; openLogin(); return false; };

export async function loadMe({ visit = false } = {}) {
  Object.assign(state, await api(visit ? '/api/me?visit=1' : '/api/me'));
  return state;
}

// ---------- header ----------
export async function initHeader(active = '') {
  try { await loadMe({ visit: true }); } catch { /* offline: render signed-out header */ }
  state.activeThemes = resolveThemes(state.themes);
  if (active !== 'admin') mountThemeWidget(state.activeThemes);
  const el = document.getElementById('site-header');
  el.className = 'site-header';
  el.innerHTML = `<div class="container nav-wrap">
    <a class="brand" href="/" aria-label="Saraswathi Cloth home"><span class="brand-mark">${lotus}</span>
      <span class="brand-text"><b>Saraswathi <em>Cloth</em></b><small class="script">சரஸ்வதி · സരസ്വതി</small></span></a>
    <nav class="nav-links" id="nav-links">
      <a href="/#collection" data-section="collection">Collection</a>
      <a href="/#story" data-section="story">Our Story</a>
      <a href="/#visit" data-section="visit">Contact Us</a>
      <a href="/saved" class="menu-only">Saved</a>
    </nav>
    <div class="nav-right">
      <form class="search-pill header-search" action="/" method="get" role="search">
        ${icons.search}<label class="sr-only" for="hq">Search</label>
        <input id="hq" name="q" placeholder="Search sarees, veshti, silk…" autocomplete="off">
      </form>
      <a class="pill saved-pill ${active === 'saved' ? 'active' : ''}" href="/saved" aria-label="Saved items">
        <span class="pill-icon">${icons.heart}</span><span class="saved-count">${state.savedCount}</span><span class="hide-sm">saved</span></a>
      <a class="pill cart-pill ${active === 'cart' ? 'active' : ''}" href="/cart" aria-label="Cart">
        <span class="pill-icon">${icons.bag}</span><span class="cart-count">${state.cartCount}</span><span class="hide-sm">cart</span></a>
      <div class="user-slot"></div>
      <button class="icon-btn menu-btn" aria-label="Open menu" aria-expanded="false">${icons.menu}</button>
    </div></div>`;

  const slot = el.querySelector('.user-slot');
  if (state.user) {
    const u = state.user;
    slot.innerHTML = `<div class="user-menu"><button class="pill user-btn" aria-haspopup="menu" aria-expanded="false">${avatar(u)}<span class="name">${esc(u.name.split(' ')[0])}</span>${icons.chevron}</button>
      <div class="dropdown" role="menu"><div class="who"><b>${esc(u.name)}</b><span class="muted">${esc(u.email)}</span></div>
      <a href="/cart#orders" role="menuitem">${icons.bag} My orders</a>
      ${state.isAdmin ? `<a href="/admin" role="menuitem">${icons.shield} Admin dashboard</a>` : ''}
      <button type="button" data-logout role="menuitem">${icons.logout} Sign out</button></div></div>`;
    const btn = slot.querySelector('.user-btn');
    const dd = slot.querySelector('.dropdown');
    btn.addEventListener('click', (e) => { e.stopPropagation(); const open = dd.classList.toggle('open'); btn.setAttribute('aria-expanded', open); });
    document.addEventListener('click', () => { dd.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });
    slot.querySelector('[data-logout]').addEventListener('click', async () => {
      await api('/api/logout', { method: 'POST' }).catch(() => {});
      location.href = '/';
    });
  } else {
    slot.innerHTML = `<a class="btn signin-btn" href="${signInUrl()}">${googleG}<span>Sign in</span></a>`;
  }

  el.querySelector('.cart-pill').addEventListener('click', (e) => { if (!state.user) { e.preventDefault(); openLogin('Sign in to see your cart and place orders.'); } });
  el.querySelector('.saved-pill').addEventListener('click', (e) => { if (!state.user) { e.preventDefault(); openLogin('Sign in to see the pieces you have saved.'); } });

  const menuBtn = el.querySelector('.menu-btn');
  const nav = el.querySelector('#nav-links');
  menuBtn.addEventListener('click', () => { const open = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', open); });
  nav.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    // Same-page section links: scroll ourselves (offset for the sticky header) instead of a full navigation.
    if (a.pathname !== location.pathname || !a.hash || !document.querySelector(a.hash)) return;
    e.preventDefault();
    scrollToSection(a.hash);
  });
  if (active === 'home') spyOnSections(nav);

  const params = new URLSearchParams(location.search);
  if (params.get('auth') === 'failed') toast('Google sign-in did not complete. Please try again.', { error: true });
  if (params.get('auth') === 'unavailable') toast('Google sign-in isn’t set up yet — please try again later.', { error: true });
  return state;
}

export function scrollToSection(hash) {
  const target = document.querySelector(hash);
  if (!target) return;
  const headerH = document.getElementById('site-header')?.offsetHeight || 0;
  const top = target.getBoundingClientRect().top + scrollY - headerH - 8;
  const dest = Math.min(Math.max(0, top), document.documentElement.scrollHeight - innerHeight);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: dest, behavior: reduce ? 'auto' : 'smooth' });
  // Some embedded/background browsers stall smooth scrolling — make sure we always arrive.
  if (!reduce) setTimeout(() => { if (Math.abs(scrollY - dest) > 4) scrollTo({ top: dest, behavior: 'auto' }); }, 900);
  history.replaceState(null, '', location.pathname + location.search + hash);
}

// Highlight the nav link for the section currently in view.
function spyOnSections(nav) {
  const links = [...nav.querySelectorAll('[data-section]')];
  const update = () => {
    const line = (document.getElementById('site-header')?.offsetHeight || 0) + innerHeight * 0.3;
    let current = null;
    for (const a of links) {
      const sec = document.getElementById(a.dataset.section);
      if (sec && sec.getBoundingClientRect().top <= line) current = a;
    }
    // At the very bottom, the footer ("Visit Us") is in view even if its top never crosses the line.
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = links.at(-1);
    links.forEach((a) => a.classList.toggle('active', a === current));
  };
  addEventListener('scroll', update, { passive: true }); // cheap: three rect reads
  addEventListener('resize', update);
  update();
}

export function avatar(u, cls = '') {
  return u.avatar
    ? `<img class="avatar ${cls}" src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">`
    : `<span class="avatar ${cls}">${esc((u.name || '?').trim()[0].toUpperCase())}</span>`;
}

export function setCartCount(n) {
  state.cartCount = n;
  document.querySelectorAll('.cart-count').forEach((e) => { e.textContent = n; });
}

export async function addToCart(p, variant = '', btn) {
  if (!needUser()) return;
  if (!p.inStock) return toast('This piece is out of stock right now', { error: true });
  if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  try {
    const r = await api('/api/cart', { method: 'POST', body: { productId: p.id, variant } });
    setCartCount(r.count);
    toast(`Added to cart${variant ? ` · ${variant}` : ''}`, { action: 'View cart', onAction: () => { location.href = '/cart'; } });
  } catch (e) { fail(e); }
}

function setSavedCount(n) {
  state.savedCount = n;
  document.querySelectorAll('.saved-count').forEach((e) => { e.textContent = n; });
}

// ---------- cards ----------
// Offer ribbon at the bottom of a product photo (first live offer, "+N" if in more).
function offerRibbon(p) {
  const o = p.offers?.[0];
  if (!o) return '';
  // Compact label: the % from the offer's badge ("Up to 20% off" → 20%), else the product's own discount.
  const fromBadge = /(\d{1,2})\s*%/.exec(o.badge || '');
  const own = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
  const short = fromBadge ? `${fromBadge[1]}%` : own ? `${own}%` : 'Offer';
  const more = p.offers.length > 1 ? ` · +${p.offers.length - 1} more` : '';
  return `<a class="card-offer" href="/?offer=${o.id}#collection" data-offer-link="${o.id}" aria-label="${esc(`${o.badge || 'Offer'} — ${o.title}. See the offer`)}">
    ${icons.tag}<b>${esc(short)}</b><span class="co-tip" role="tooltip"><b>${esc(o.badge || 'Offer')}</b><span>${esc(o.title)}${more}</span><small>Tap to see the offer →</small></span></a>`;
}
export function cardHTML(p) {
  return `<article class="card${p.inStock ? '' : ' is-oos'}" data-pid="${p.id}">
    <div class="card-media" data-open>
      <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
      ${!p.inStock ? '<span class="card-tag oos">Out of stock</span>' : isNew(p) ? '<span class="card-tag new">New</span>' : ''}
      ${offerRibbon(p)}
      <div class="card-actions">
        <button class="icon-btn save ${p.saved ? 'is-on' : ''}" aria-label="Save" aria-pressed="${p.saved}">${icons.heart}</button>
        ${p.inStock ? `<button class="icon-btn cart-btn" aria-label="${p.variants.length > 1 ? 'Choose an option and add to cart' : 'Add to cart'}">${icons.bag}</button>` : ''}
      </div>
    </div>
    <div class="card-body">
      <h3 data-open>${esc(p.name)}</h3>
      <div class="card-price">${priceHTML(p.price, p.mrp, { from: hasPriceRange(p) })}</div>
      <p class="card-meta">${esc(p.category)} · ${esc(p.tags.slice(0, 3).map((t) => '#' + t).join(' '))}</p>
    </div></article>`;
}

// Update every rendered element for a product after save changes.
export function syncProduct(p) {
  document.querySelectorAll(`[data-pid="${p.id}"]`).forEach((root) => {
    root.querySelectorAll('.save').forEach((b) => { b.classList.toggle('is-on', p.saved); b.setAttribute('aria-pressed', p.saved); });
    root.querySelectorAll('.save-label').forEach((e) => { e.textContent = p.saved ? 'Saved' : 'Save'; });
  });
}

export async function toggleSave(p, btn) {
  if (!needUser()) return;
  if (p.saved) return unsave(p, { undo: true });
  p.saved = true; syncProduct(p);
  if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  try {
    const r = await api(`/api/products/${p.id}/save`, { method: 'PUT' });
    setSavedCount(r.savedCount);
    toast('Saved', { action: 'Add to collection', onAction: () => openSaveSheet(p) });
    emit('sc:changed', { product: p });
  } catch (e) { p.saved = false; syncProduct(p); fail(e); }
}

export async function unsave(p, { undo = false } = {}) {
  p.saved = false; syncProduct(p);
  try {
    const r = await api(`/api/products/${p.id}/save`, { method: 'DELETE' });
    setSavedCount(r.savedCount);
    toast('Removed from saved (and its collections)', undo ? { action: 'Undo', onAction: () => toggleSave(p) } : {});
    emit('sc:changed', { product: p });
  } catch (e) { p.saved = true; syncProduct(p); fail(e); }
}

// Delegated click handling for a container of cards / posts.
export function bindCards(container, { onOpen } = {}) {
  container.addEventListener('click', (e) => {
    const root = e.target.closest('[data-pid]');
    if (!root) return;
    const p = products.get(Number(root.dataset.pid));
    if (!p) return;
    if (e.target.closest('[data-offer-link]')) return; // a link to the offer, not 'open product' (home page filters in place)
    const save = e.target.closest('.save');
    const cart = e.target.closest('.cart-btn');
    if (cart) {
      e.stopPropagation();
      // Several options? Let the shopper pick one in the product view first.
      if (p.variants.length > 1) return (onOpen || openProduct)(p);
      return addToCart(p, p.variants[0]?.name || '', cart);
    }
    if (save) { e.stopPropagation(); return toggleSave(p, save); }
    if (e.target.closest('[data-open]') || root.matches('[data-open]')) (onOpen || openProduct)(p);
  });
}

export function coverHTML(images, cls = 'col-cover') {
  const imgs = images.slice(0, 4);
  if (!imgs.length) return `<div class="${cls} none">${icons.heart}</div>`;
  return `<div class="${cls} n${imgs.length}">${imgs.map((src) => `<img src="${esc(src)}" alt="" loading="lazy">`).join('')}</div>`;
}

// ---------- product modal ----------
const SWATCH = { maroon: '#7d1f2a', gold: '#c9a227', 'off-white': '#f5efe0', cream: '#f2e8d2', ivory: '#f4ecd8', white: '#ffffff', mustard: '#d8892f', indigo: '#2f3e6b', teal: '#2e6f6a', red: '#b8322f', green: '#2f7d4f', turmeric: '#e0a43a', sage: '#a9b99a', rust: '#8a3a2c', magenta: '#a3245a', black: '#222', blue: '#2f5d9a', pink: '#e59ab0', purple: '#6b3f8f', yellow: '#e8c547', orange: '#e07b2f', brown: '#6b4a32', grey: '#9a9a9a', gray: '#9a9a9a', beige: '#e8dcc2', navy: '#1f2a4d' };

const cheapestIdx = (p) => p.variants.reduce((best, v, i, a) => (v.price < a[best].price ? i : best), 0);

export function openProduct(p, { extraActions = '' , onExtra } = {}) {
  if (!state.isAdmin) api(`/api/products/${p.id}/view`, { method: 'POST' }).catch(() => {}); // anonymous view count
  const d = modal(`<div class="pm" data-pid="${p.id}">
    <button class="close-x" data-close aria-label="Close">${icons.close}</button>
    <div class="pm-media"><img src="${esc(p.image)}" alt="${esc(p.name)}"></div>
    <div class="pm-info">
      <span class="eyebrow">${esc(p.category)} · ${esc(p.genders.join(' · '))}</span>
      <h2>${esc(p.name)}</h2>
      <p class="pm-price" data-pm-price>${priceHTML(p.price, p.mrp)}</p>
      <p class="pm-desc">${esc(p.description)}</p>
      ${p.colors.length ? `<div class="pm-group"><h4>Colours</h4><div class="chips">${p.colors.map((c) => `<span class="chip static"><span class="swatch" style="background:${SWATCH[c.toLowerCase()] || '#ddd'}"></span>${esc(c)}</span>`).join('')}</div></div>` : ''}
      ${p.variants.length ? `<div class="pm-group"><h4>${esc(p.variantLabel || 'Options')}</h4><div class="chips variant-chips" role="radiogroup" aria-label="${esc(p.variantLabel || 'Options')}">${p.variants.map((v, i) => `<button type="button" class="chip variant ${i === cheapestIdx(p) ? 'on' : ''}" role="radio" aria-checked="${i === cheapestIdx(p)}" data-v="${i}">${esc(v.name)}<small>${fmtPrice(v.price)}</small></button>`).join('')}</div></div>` : ''}
      ${p.tags.length ? `<div class="pm-group"><h4>Tags</h4><div class="chips">${p.tags.map((t) => `<a class="chip" href="/?tags=${encodeURIComponent(t)}#collection">#${esc(t)}</a>`).join('')}</div></div>` : ''}
      ${(p.offers || []).map((o) => `<a class="pm-offer" href="/?offer=${o.id}#collection" data-offer-link="${o.id}">${icons.tag}<span><b>${esc(o.badge || o.label || 'Offer')}</b> · part of <u>${esc(o.title)}</u></span>${icons.arrow}</a>`).join('')}
      ${p.inStock ? '' : `<p class="oos-note"><b>Out of stock</b> — you can still save it, and call us to check when it's back.</p>`}
      <div class="pm-actions">
        <button class="btn btn-primary pm-cart" data-add-cart ${p.inStock ? '' : 'disabled'}>${icons.bag} ${p.inStock ? 'Add to cart' : 'Out of stock'}</button>
        <button class="btn save ${p.saved ? 'is-on' : ''}">${icons.heart}<span class="save-label">${p.saved ? 'Saved' : 'Save'}</span></button>
        <button class="btn" data-collect>${icons.folder} Add to collection</button>
      </div>
      ${extraActions}
      <p class="pm-note">${icons.store}<span>No online payment — order here and we'll confirm on WhatsApp, or call <a href="${STORE.tel}"><b>${STORE.phone}</b></a> and quote <b data-ref>SC-${String(p.id).padStart(4, '0')}${p.variants.length ? ` · ${esc(p.variants[cheapestIdx(p)].name)}` : ''}</b>.</span></p>
    </div></div>`);
  d.querySelector('.save').addEventListener('click', (e) => toggleSave(p, e.currentTarget));
  let chosen = p.variants.length ? p.variants[cheapestIdx(p)].name : '';
  d.querySelector('[data-add-cart]').addEventListener('click', (e) => addToCart(p, chosen, e.currentTarget));
  d.querySelector('.variant-chips')?.addEventListener('click', (e) => {
    const b = e.target.closest('.variant');
    if (!b) return;
    const v = p.variants[Number(b.dataset.v)];
    chosen = v.name;
    d.querySelectorAll('.variant').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    d.querySelector('[data-pm-price]').innerHTML = priceHTML(v.price, v.mrp);
    d.querySelector('[data-ref]').textContent = `SC-${String(p.id).padStart(4, '0')} · ${v.name}`;
  });
  d.querySelector('[data-collect]').addEventListener('click', () => { if (needUser()) openSaveSheet(p); });
  d.querySelector('[data-extra]')?.addEventListener('click', () => { d.close(); onExtra?.(p); });
  return d;
}

// ---------- save-to-collection sheet ----------
export async function openSaveSheet(p) {
  if (!needUser()) return;
  const d = modal(`<div class="sheet">
    <div class="sheet-head"><img src="${esc(p.image)}" alt=""><div><b>Save to collection</b><span>${esc(p.name)}</span></div>
      <button class="close-x" data-close aria-label="Close">${icons.close}</button></div>
    <div class="sheet-list"><p class="muted" style="padding:12px">Loading…</p></div>
    <form class="sheet-new"><input class="input" name="cname" placeholder="New collection, e.g. Onam looks" maxlength="40" required>
      <button class="btn btn-primary">${icons.plus}<span class="hide-sm">Create</span></button></form>
    <div class="sheet-foot"><button class="link-btn" data-unsave>${p.saved ? 'Remove from saved' : ''}</button><button class="btn btn-sm" data-close>Done</button></div>
  </div>`, { className: 'sheet-dlg' });

  const list = d.querySelector('.sheet-list');
  const render = (cols) => {
    list.innerHTML = cols.length ? cols.map((c) => `<button class="sheet-row ${c.has ? 'on' : ''}" data-cid="${c.id}" type="button">
        ${coverHTML(c.covers, 'mini-cover' + (c.covers.length === 1 ? ' one' : ''))}
        <span class="meta"><b>${esc(c.name)}</b><span>${plural(c.count, 'item')}</span></span>
        <span class="tick">${icons.check}</span></button>`).join('')
      : `<p class="muted" style="padding:12px 14px;margin:0">No collections yet. Create your first one below — like <i>Wedding guest</i> or <i>Pongal 2027</i>.</p>`;
  };
  let cols = [];
  try { cols = (await api(`/api/collections?productId=${p.id}`)).collections; render(cols); } catch (e) { fail(e); }

  list.addEventListener('click', async (e) => {
    const row = e.target.closest('.sheet-row');
    if (!row) return;
    const c = cols.find((x) => x.id === Number(row.dataset.cid));
    const add = !c.has;
    c.has = add; c.count += add ? 1 : -1; render(cols);
    try {
      const r = await api(`/api/collections/${c.id}/items/${p.id}`, { method: add ? 'PUT' : 'DELETE' });
      if (add && !p.saved) { p.saved = true; syncProduct(p); }
      if (r.savedCount !== undefined) setSavedCount(r.savedCount);
      emit('sc:changed', { product: p });
    } catch (err) { c.has = !add; c.count += add ? -1 : 1; render(cols); fail(err); }
  });

  d.querySelector('.sheet-new').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = e.currentTarget.querySelector('input');
    try {
      const r = await api('/api/collections', { method: 'POST', body: { name: input.value, productIds: [p.id] } });
      cols.unshift({ ...r.collection, has: true });
      render(cols);
      input.value = '';
      if (!p.saved) { p.saved = true; syncProduct(p); }
      setSavedCount(r.savedCount);
      toast(`Added to “${r.collection.name}”`);
      emit('sc:changed', { product: p });
    } catch (err) { fail(err); }
  });

  d.querySelector('[data-unsave]').addEventListener('click', async () => {
    if (!p.saved) return;
    d.close();
    await unsave(p);
  });
}
