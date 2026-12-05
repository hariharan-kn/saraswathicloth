import { mountThemeEffects } from './themes.js';
import { scrollToSection, coverHTML, priceHTML, api, initHeader, fillIcons, icons, esc, fmtPrice, debounce, cardHTML, bindCards, remember, openProduct, openLogin, state, plural, fail } from './common.js';

const $ = (s) => document.querySelector(s);
const STEP = 50;
let meta;
const f = { q: '', cat: [], for: [], tags: [], min: null, max: null, sort: 'newest', stock: false, offer: null, fresh: false };

function readURL() {
  const p = new URLSearchParams(location.search);
  const list = (k) => (p.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
  f.q = p.get('q') || '';
  f.cat = list('cat');
  f.for = list('for');
  f.tags = list('tags');
  f.min = p.get('min') ? Number(p.get('min')) : null;
  f.max = p.get('max') ? Number(p.get('max')) : null;
  f.sort = p.get('sort') || 'newest';
  f.stock = p.get('stock') === 'in';
  f.offer = Number(p.get('offer')) || null;
  f.fresh = p.get('new') === '1';
}

function query() {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.cat.length) p.set('cat', f.cat.join(','));
  if (f.for.length) p.set('for', f.for.join(','));
  if (f.tags.length) p.set('tags', f.tags.join(','));
  if (f.min !== null && f.min > meta.price.min) p.set('min', f.min);
  if (f.max !== null && f.max < meta.price.max) p.set('max', f.max);
  if (f.sort !== 'newest') p.set('sort', f.sort);
  if (f.stock) p.set('stock', 'in');
  if (f.offer) p.set('offer', f.offer);
  if (f.fresh) p.set('new', '1');
  return p;
}

const activeCount = () => (f.offer ? 1 : 0) + (f.fresh ? 1 : 0) + (f.stock ? 1 : 0) + f.cat.length + f.for.length + f.tags.length + (query().has('min') || query().has('max') ? 1 : 0);

// ---------- filters UI ----------
let newCount = 0;
// Offers + "New arrivals" as single-choice chips in the sidebar.
function renderOfferFilter() {
  const offers = [...offerInfo.values()];
  const group = $('#f-offers-group');
  group.hidden = !offers.length && !newCount;
  $('#f-offers').innerHTML = [
    ...offers.map((o) => `<button type="button" class="chip ${f.offer === o.id ? 'on' : ''}" role="radio" aria-checked="${f.offer === o.id}" data-offer="${o.id}" data-facet="offers" data-key="${o.id}">${esc(o.title)} <small class="count">${o.count}</small></button>`),
    newCount ? `<button type="button" class="chip ${f.fresh ? 'on' : ''}" role="radio" aria-checked="${f.fresh}" data-offer="new" data-facet="new" data-key="">New arrivals <small class="count">${newCount}</small></button>` : '',
  ].join('');
}

let lastFacets = null;
// Refresh every count in the sidebar from the latest search; options with no matches are dimmed.
function applyFacets(facets = lastFacets) {
  if (!facets) return;
  lastFacets = facets;
  document.querySelectorAll('#filters [data-facet]').forEach((el) => {
    const group = facets[el.dataset.facet];
    const n = typeof group === 'number' ? group : group?.[el.dataset.key] || 0;
    const c = el.querySelector('.count');
    if (c) c.textContent = n;
    const selected = el.classList.contains('on') || el.querySelector('input')?.checked;
    el.classList.toggle('zero', n === 0 && !selected);
  });
}

function renderFilters() {
  renderOfferFilter();
  $('#f-cat').innerHTML = meta.categories.map((c) => `<label class="check" data-facet="category" data-key="${esc(c.name)}"><input type="checkbox" value="${esc(c.name)}" ${f.cat.includes(c.name) ? 'checked' : ''}>${esc(c.name)}<span class="count">${c.count}</span></label>`).join('');
  const order = ['Women', 'Men', 'Kids', 'Unisex'];
  $('#f-for').innerHTML = meta.genders.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
    .map((g) => `<button type="button" class="chip ${f.for.includes(g.name) ? 'on' : ''}" data-v="${esc(g.name)}" data-facet="for" data-key="${esc(g.name)}">${esc(g.name)} <small class="count">${g.count}</small></button>`).join('');
  $('#f-tags').innerHTML = meta.tags.map((t) => `<button type="button" class="chip ${f.tags.includes(t.name) ? 'on' : ''}" data-v="${esc(t.name)}" data-facet="tags" data-key="${esc(t.name)}">#${esc(t.name)} <small class="count">${t.count}</small></button>`).join('');

  const lo = Math.floor(meta.price.min / STEP) * STEP;
  const hi = Math.ceil(meta.price.max / STEP) * STEP;
  for (const el of [$('#min'), $('#max')]) Object.assign(el, { min: lo, max: hi, step: STEP });
  $('#min').value = f.min ?? lo;
  $('#max').value = f.max ?? hi;
  paintRange();
  $('#q').value = f.q;
  $('#f-stock').checked = f.stock;
  applyFacets();
  $('#sort').value = f.sort;
}

function paintRange() {
  const min = $('#min'), max = $('#max');
  const lo = Number(min.min), hi = Number(min.max);
  const a = Number(min.value), b = Number(max.value);
  $('.range-fill').style.left = `${((a - lo) / (hi - lo)) * 100}%`;
  $('.range-fill').style.right = `${100 - ((b - lo) / (hi - lo)) * 100}%`;
  $('#min-v').textContent = fmtPrice(a);
  $('#max-v').textContent = fmtPrice(b);
}

function renderActive(total) {
  const chip = (label, kind, v) => `<button type="button" class="chip on" data-kind="${kind}" data-v="${esc(v)}">${esc(label)} ${icons.close}</button>`;
  const parts = [
    ...f.cat.map((c) => chip(c, 'cat', c)),
    ...f.for.map((g) => chip(g, 'for', g)),
    ...f.tags.map((t) => chip('#' + t, 'tags', t)),
  ];
  const q = query();
  if (q.has('min') || q.has('max')) parts.push(chip(`${fmtPrice(f.min ?? meta.price.min)} – ${fmtPrice(f.max ?? meta.price.max)}`, 'price', ''));
  if (f.q) parts.push(chip(`“${f.q}”`, 'q', ''));
  if (f.stock) parts.push(chip('In stock', 'stock', ''));
  if (f.offer) parts.unshift(chip(`Offer: ${offerInfo.get(f.offer)?.title || 'selected'}`, 'offer', ''));
  if (f.fresh) parts.unshift(chip('New arrivals', 'fresh', ''));
  $('#active-row').innerHTML = `<span>${plural(total, 'piece')}</span>${parts.join('')}${parts.length > 1 ? '<button class="link-btn" data-kind="all">Clear all</button>' : ''}`;
  const n = activeCount();
  $('#f-badge').hidden = !n;
  $('#f-badge').textContent = n;
  $('#apply').textContent = `Show ${plural(total, 'result')}`;
}

// ---------- data ----------
let reqId = 0;
async function load({ push = true } = {}) {
  const id = ++reqId;
  const q = query();
  if (push) history.replaceState(null, '', `${location.pathname}${q.toString() ? '?' + q : ''}${location.hash}`);
  const grid = $('#grid');
  if (!grid.children.length) grid.innerHTML = '<div class="skeleton"></div>'.repeat(6);
  try {
    const { products, total, facets } = await api(`/api/products?${q}`);
    if (id !== reqId) return;
    const list = remember(products);
    renderActive(total);
    applyFacets(facets);
    drawOfferBanner();
    grid.innerHTML = list.length ? list.map(cardHTML).join('') : `<div class="empty" style="grid-column:1/-1">
      <h3>Nothing on this shelf… yet</h3><p>Try removing a filter or searching for something else.</p>
      <button class="btn" data-kind="all">Clear filters</button></div>`;
  } catch (e) { fail(e); }
}
const reload = debounce(() => load(), 200);

function renderCats() {
  $('#cats').innerHTML = meta.categories.map((c) => `<button class="cat" data-cat="${esc(c.name)}">
    <span class="cat-img"><img src="${esc(c.image)}" alt="" loading="lazy"></span><b>${esc(c.name)}</b><span>${plural(c.count, 'piece')}</span></button>`).join('');
}

// ---------- hero carousel: admin-curated offers (+ automatic "New arrivals") ----------
const hero = { slides: [], i: 0, timer: null, paused: false };
const offerInfo = new Map(); // id -> offer (for the collection banner)
const fmtDay = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
// "Ends today" / "Ends in 3 days" for near deadlines, otherwise the date.
function endsText(t) {
  if (!t) return '';
  const days = Math.ceil((t - Date.now()) / 864e5);
  if (days <= 0) return 'Ends today';
  if (days === 1) return 'Ends tomorrow';
  if (days <= 14) return `Ends in ${days} days`;
  return `Till ${fmtDay(t)}`;
}

function slideCover(sl) {
  return sl.image ? `<img src="${esc(sl.image)}" alt="">` : coverHTML(sl.covers, 'col-cover hs-mosaic');
}

function drawHeroCopy() {
  const sl = hero.slides[hero.i];
  const isNew = sl.kind === 'new';
  $('#hs-copy').innerHTML = `<div class="hs-slide">
    <span class="eyebrow ${isNew ? 'new' : 'offer'}">${esc(sl.label || (isNew ? 'Just in' : 'Offer'))}</span>
    <h1 class="hs-title">${esc(sl.title)}</h1>
    ${sl.badge ? `<p class="hs-badge">${icons.tag}<span>${esc(sl.badge)}</span></p>` : ''}
    <p class="hs-meta">${plural(sl.count, 'piece')}${endsText(sl.endsAt) ? ` · <b class="hs-ends">${endsText(sl.endsAt)}</b>` : ''}</p>
    ${sl.description ? `<p class="lead">${esc(sl.description)}</p>` : ''}
    <div class="hero-cta">
      <button type="button" class="btn btn-primary" data-open-slide>${isNew ? 'See what’s new' : 'View the offer'} ${icons.arrow}</button>
      <a class="btn" href="#collection" data-browse-all>Browse everything</a>
    </div>
    ${hero.slides.length > 1 ? `<p class="hs-count"><b>${String(hero.i + 1).padStart(2, '0')}</b> / ${String(hero.slides.length).padStart(2, '0')}</p>` : ''}
  </div>`;
  const chip = $('#hs-chip');
  chip.hidden = false;
  chip.className = `float-chip f1 ${isNew ? 'new' : 'offer'}`;
  chip.innerHTML = `<span class="dot">${isNew ? icons.sparkle : icons.bag}</span><div>${plural(sl.count, 'piece')}<small>${isNew ? 'fresh on the shelf' : 'tap the card to see them'}</small></div>`;
}

function positionCards() {
  const n = hero.slides.length;
  $('#hs-stack').querySelectorAll('.hs-card').forEach((el, j) => {
    const d = (j - hero.i + n) % n;
    const pos = d === 0 ? 'active' : d === 1 ? 'next' : d === n - 1 ? 'prev' : 'hidden';
    el.dataset.pos = pos;
    el.setAttribute('aria-hidden', pos === 'active' ? 'false' : 'true');
    el.tabIndex = pos === 'hidden' ? -1 : 0;
  });
  $('#hs-nav .hs-dots').querySelectorAll('button').forEach((b, j) => { b.classList.toggle('on', j === hero.i); b.setAttribute('aria-selected', j === hero.i); });
}

function goHero(i, { user = false } = {}) {
  const n = hero.slides.length;
  hero.i = (i + n) % n;
  positionCards();
  drawHeroCopy();
  if (user) restartAutoplay();
}

function restartAutoplay() {
  clearInterval(hero.timer);
  if (hero.slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  hero.timer = setInterval(() => { if (!hero.paused && !document.hidden && !document.querySelector('dialog[open]')) goHero(hero.i + 1); }, 6000);
}

// Show the products behind a slide in the collection below.
function openSlide(sl) {
  Object.assign(f, { q: '', cat: [], for: [], tags: [], min: null, max: null, stock: false, offer: null, fresh: false });
  if (sl.kind === 'new') { f.fresh = true; f.sort = 'newest'; } else f.offer = sl.id;
  renderFilters();
  load();
  scrollToSection('#collection');
}

async function renderHero() {
  let data;
  try { data = await api('/api/offers'); } catch { return; }
  hero.slides = data.offers.map((o) => ({ kind: 'offer', ...o }));
  for (const o of data.offers) offerInfo.set(o.id, o);
  newCount = data.newArrivals.count;
  renderOfferFilter();
  applyFacets();
  if (data.newArrivals.count) hero.slides.push({ kind: 'new', title: 'New arrivals', label: 'Just in', description: 'The latest pieces to reach our shelves — fresh weaves, new colours and festive picks.', count: data.newArrivals.count, covers: data.newArrivals.covers });
  if (f.offer) drawOfferBanner();
  if (!hero.slides.length) { document.querySelector('.hero').hidden = true; return; }

  const stack = $('#hs-stack');
  stack.innerHTML = hero.slides.map((sl, j) => `<div class="hs-card" data-j="${j}" role="group" aria-roledescription="slide" aria-label="${j + 1} of ${hero.slides.length}: ${esc(sl.title)}">
      ${slideCover(sl)}
      <div class="hs-ribbon ${sl.kind === 'new' ? 'new' : ''}"><span>${esc(sl.label || (sl.kind === 'new' ? 'Just in' : 'Offer'))}</span><b>${esc(sl.badge || sl.title)}</b></div></div>`).join('');
  const nav = $('#hs-nav');
  nav.hidden = hero.slides.length < 2;
  nav.querySelector('.hs-dots').innerHTML = hero.slides.map((sl, j) => `<button type="button" role="tab" aria-label="${esc(sl.title)}" data-j="${j}"></button>`).join('');

  stack.addEventListener('click', (e) => {
    const c = e.target.closest('.hs-card');
    if (!c) return;
    const j = Number(c.dataset.j);
    if (j === hero.i) openSlide(hero.slides[j]); else goHero(j, { user: true });
  });
  stack.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.hs-card')) e.target.click(); });
  $('#hs-copy').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-slide]')) openSlide(hero.slides[hero.i]);
  });
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hs], [data-j]');
    if (!b) return;
    goHero(b.dataset.hs === 'prev' ? hero.i - 1 : b.dataset.hs === 'next' ? hero.i + 1 : Number(b.dataset.j), { user: true });
  });
  const art = $('#hero-art');
  art.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') goHero(hero.i - 1, { user: true });
    if (e.key === 'ArrowRight') goHero(hero.i + 1, { user: true });
  });
  // Drag / swipe: the front card follows the finger (or mouse), then slides to the next card or springs back.
  const drag = { id: null, x0: 0, y0: 0, t0: 0, dx: 0, active: false };
  const front = () => stack.querySelector('.hs-card[data-pos="active"]');
  const neighbour = (dir) => stack.querySelector(`.hs-card[data-pos="${dir < 0 ? 'next' : 'prev'}"]`);
  const clearDrag = () => {
    for (const el of stack.querySelectorAll('.hs-card')) { el.style.transform = ''; el.style.transition = ''; }
    art.classList.remove('dragging');
  };
  art.addEventListener('pointerdown', (e) => {
    if (hero.slides.length < 2 || e.button > 0 || e.target.closest('[data-hs], .hs-dots')) return;
    Object.assign(drag, { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), dx: 0, active: false });
  });
  art.addEventListener('pointermove', (e) => {
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { drag.id = null; return; } // vertical: let the page scroll
      if (Math.abs(dx) < 6) return;
      drag.active = true;
      hero.paused = true;
      art.classList.add('dragging');
      try { art.setPointerCapture(e.pointerId); } catch { /* pointer already gone — dragging still works */ }
    }
    drag.dx = dx;
    const f = front();
    const w = art.clientWidth;
    if (f) { f.style.transition = 'none'; f.style.transform = `translateX(${dx}px) rotate(${-2 + dx / 18}deg)`; }
    // The card coming in peeks forward as you drag towards it.
    const n = neighbour(dx);
    if (n) { const k = Math.min(1, Math.abs(dx) / (w * 0.45)); n.style.transition = 'none'; n.style.transform = `rotate(${(dx < 0 ? 8 : -9) * (1 - k)}deg) scale(${1 + 0.06 * k})`; }
  });
  const endDrag = (e) => {
    if (drag.id !== e.pointerId) return;
    drag.id = null;
    if (!drag.active) return;
    const dx = drag.dx;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - drag.t0); // px per ms
    hero.paused = false;
    clearDrag();
    art.dataset.swiped = '1';
    setTimeout(() => delete art.dataset.swiped, 60);
    if (Math.abs(dx) > art.clientWidth * 0.18 || (Math.abs(dx) > 30 && speed > 0.5)) {
      goHero(hero.i + (dx < 0 ? 1 : -1), { user: true });
      try { sessionStorage.setItem('sc-swiped', '1'); } catch { /* private mode */ }
      art.classList.add('swiped');
    }
  };
  art.addEventListener('pointerup', endDrag);
  art.addEventListener('pointercancel', (e) => { if (drag.id === e.pointerId) { drag.id = null; hero.paused = false; clearDrag(); } });
  try { if (sessionStorage.getItem('sc-swiped')) art.classList.add('swiped'); } catch { /* private mode */ }
  art.addEventListener('click', (e) => { if (art.dataset.swiped) e.stopPropagation(); }, true);
  const hs = document.querySelector('.hero');
  hs.addEventListener('mouseenter', () => { hero.paused = true; });
  hs.addEventListener('mouseleave', () => { hero.paused = false; });
  hs.addEventListener('focusin', () => { hero.paused = true; });
  hs.addEventListener('focusout', () => { hero.paused = false; });

  goHero(0);
  restartAutoplay();
}

// Banner above the grid while viewing an offer (or new arrivals).
async function drawOfferBanner() {
  const el = $('#offer-banner');
  if (!f.offer && !f.fresh) { el.hidden = true; return; }
  let o;
  if (f.offer) {
    o = offerInfo.get(f.offer);
    if (!o) { try { o = (await api(`/api/offers/${f.offer}`)).offer; offerInfo.set(o.id, o); } catch { o = { title: 'This offer has ended', description: 'Browse the rest of the collection below.' }; } }
  } else o = { title: 'New arrivals', label: 'Just in', description: 'The latest pieces to reach our shelves.' };
  el.hidden = false;
  el.innerHTML = `<div>${o.label ? `<span class="eyebrow offer">${esc(o.label)}</span>` : ''}<h3>${esc(o.title)}</h3>${o.description ? `<p>${esc(o.description)}</p>` : ''}</div>
    ${o.badge ? `<span class="offer-badge">${esc(o.badge)}</span>` : ''}
    <button type="button" class="btn btn-sm" data-kind="${f.offer ? 'offer' : 'fresh'}" data-v="">Show all pieces</button>`;
}

// ---------- events ----------
function bind() {
  $('#f-cat').addEventListener('change', (e) => {
    const v = e.target.value;
    f.cat = e.target.checked ? [...f.cat, v] : f.cat.filter((x) => x !== v);
    reload();
  });
  for (const [sel, key] of [['#f-for', 'for'], ['#f-tags', 'tags']]) {
    $(sel).addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      const v = b.dataset.v;
      f[key] = f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v];
      b.classList.toggle('on');
      reload();
    });
  }
  const onRange = (e) => {
    const min = $('#min'), max = $('#max');
    if (Number(min.value) > Number(max.value) - STEP) {
      if (e.target === min) min.value = Number(max.value) - STEP; else max.value = Number(min.value) + STEP;
    }
    f.min = Number(min.value); f.max = Number(max.value);
    paintRange();
    reload();
  };
  $('#min').addEventListener('input', onRange);
  $('#max').addEventListener('input', onRange);
  $('#f-offers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-offer]');
    if (!b) return;
    const v = b.dataset.offer;
    if (v === 'new') { f.fresh = !f.fresh; f.offer = null; if (f.fresh) f.sort = 'newest'; }
    else { const id = Number(v); f.offer = f.offer === id ? null : id; f.fresh = false; }
    renderFilters();
    load();
  });
  $('#f-stock').addEventListener('change', (e) => { f.stock = e.target.checked; reload(); });
  $('#q').addEventListener('input', (e) => { f.q = e.target.value.trim(); reload(); });
  $('#sort').addEventListener('change', (e) => { f.sort = e.target.value; load(); });

  const clearAll = () => { Object.assign(f, { q: '', cat: [], for: [], tags: [], min: null, max: null, stock: false, offer: null, fresh: false }); renderFilters(); load(); };
  $('#clear-all').addEventListener('click', clearAll);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#active-row [data-kind], .empty [data-kind], #offer-banner [data-kind]');
    if (!b) return;
    const { kind, v } = b.dataset;
    if (kind === 'all') return clearAll();
    if (kind === 'price') { f.min = null; f.max = null; }
    else if (kind === 'q') f.q = '';
    else if (kind === 'stock') f.stock = false;
    else if (kind === 'offer') f.offer = null;
    else if (kind === 'fresh') f.fresh = false;
    else f[kind] = f[kind].filter((x) => x !== v);
    renderFilters();
    load();
  });

  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('.cat');
    if (!b) return;
    f.cat = [b.dataset.cat];
    renderFilters();
    load();
    scrollToSection('#collection');
  });

  // mobile drawer
  const open = (on) => { $('#filters').classList.toggle('open', on); $('#scrim').classList.toggle('on', on); document.body.style.overflow = on ? 'hidden' : ''; };
  $('#filter-toggle').addEventListener('click', () => open(true));
  $('#scrim').addEventListener('click', () => open(false));
  $('#apply').addEventListener('click', () => { open(false); scrollToSection('#collection'); });

  // header search on the home page filters in place
  const hs = document.querySelector('.header-search');
  hs?.addEventListener('submit', (e) => {
    e.preventDefault();
    f.q = hs.q.value.trim();
    $('#q').value = f.q;
  $('#f-stock').checked = f.stock;
    load();
    scrollToSection('#collection');
  });

  bindCards($('#grid'));

  // Offer ribbons on cards / product popup: filter in place instead of reloading the page.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-offer-link]');
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    document.querySelector('dialog[open]')?.close();
    const id = Number(a.dataset.offerLink);
    const o = [...offerInfo.values()].find((x) => x.id === id);
    openSlide(o ? { kind: 'offer', ...o } : { kind: 'offer', id });
  });

  // In-page anchors (e.g. hero "Explore the collection") use the same offset-aware scroll as the nav.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('main a[href^="#"]');
    if (!a || !document.querySelector(a.getAttribute('href'))) return;
    e.preventDefault();
    scrollToSection(a.getAttribute('href'));
  });

}

// ---------- boot ----------
(async function main() {
  readURL();
  fillIcons();
  $('#year').textContent = new Date().getFullYear();
  await initHeader('home');
  mountThemeEffects(document.querySelector('.hero'), state.activeThemes);
  try { meta = await api('/api/meta'); } catch (e) { return fail(e); }
  renderFilters();
  renderCats();
  bind();
  renderHero();
  await load({ push: false });
  if (location.hash) scrollToSection(location.hash);
  else if ([...new URLSearchParams(location.search).keys()].some((k) => k !== 'theme')) scrollToSection('#collection');
})();
