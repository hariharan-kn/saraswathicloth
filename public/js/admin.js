import { createOffersAdmin } from './admin-offers.js';
import { createThemesAdmin } from './admin-themes.js';
import { shrinkImage, api, initHeader, icons, esc, fmtPrice, priceHTML, modal, confirmDialog, toast, fail, signInUrl, googleG, state, debounce } from './common.js';

const app = document.getElementById('app');
const CATEGORIES = ['Sarees', 'Veshti & Mundu', 'Kurtas', 'Shirts', 'Kids', 'Dupattas'];
const GENDERS = ['Women', 'Men', 'Kids', 'Unisex'];
const ART = { saree: 'Silk saree (temple border)', kasavu: 'Kasavu saree', veshti: 'Veshti / mundu', shirt: 'Shirt', kurta: 'Kurta', pavadai: 'Pattu pavadai', dupatta: 'Dupatta' };
let all = [];
let filter = '';
const picked = new Set(); // catalogue bulk selection
let offersAdmin;
let themesAdmin;
let orderFilter = '';
const ORDER_LABEL = { new: 'New', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
const telLink = (num) => `tel:+${String(num).replace(/\D/g, '')}`;

async function loadOrders() {
  const box = app.querySelector('#orders');
  try {
    const { orders } = await api(`/api/admin/orders${orderFilter ? `?status=${orderFilter}` : ''}`);
    box.innerHTML = orders.length ? orders.map((o) => `<article class="a-order st-${o.status}">
      <div>
        <h3>${o.ref} <span class="status s-${o.status}">${ORDER_LABEL[o.status]}</span><span class="muted" style="font-weight:500">${new Date(o.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></h3>
        <div class="who"><b>${esc(o.name)}</b> · <a href="${telLink(o.whatsapp)}">${icons.phone}${esc(o.whatsapp)}</a></div>
        <p class="addr">${esc(o.address)}</p>
        ${o.note ? `<p class="addr"><b>Note:</b> ${esc(o.note)}</p>` : ''}
      </div>
      <ul>${o.items.map((i) => `<li><img src="${esc(i.image)}" alt="">${esc(i.name)}${i.variant ? ` · ${esc(i.variant)}` : ''} × ${i.qty}<span>${fmtPrice(i.price * i.qty)}</span></li>`).join('')}</ul>
      <div class="side"><b>${fmtPrice(o.total)}</b>
        <a class="btn btn-sm" href="/order?id=${o.id}">View full order</a>
        <label class="sr-only" for="os-${o.id}">Status</label>
        <select class="input" id="os-${o.id}" data-oid="${o.id}">${Object.entries(ORDER_LABEL).map(([k, l]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div></article>`).join('')
      : `<div class="empty"><h3>No orders${orderFilter ? ` marked ${ORDER_LABEL[orderFilter].toLowerCase()}` : ' yet'}</h3><p>When shoppers place an order it shows up here with their WhatsApp number and address.</p></div>`;
  } catch (e) { fail(e); }
}

const fmtDate = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

async function loadStats() {
  try {
    const s = await api('/api/admin/stats');
    app.querySelector('#stats').innerHTML = [['newOrders', 'New orders'], ['liveOffers', 'Live offers'], ['products', 'Products'], ['outOfStock', 'Out of stock'], ['users', 'Shoppers']]
      .map(([k, l]) => `<div class="stat"><b>${s[k]}</b><span>${l}</span></div>`).join('');
    let warn = app.querySelector('#storage-warn');
    if (s.storageTemporary && !warn) {
      app.querySelector('#stats').insertAdjacentHTML('beforebegin', `<div class="alert-banner danger" id="storage-warn">${icons.store}<span><b>Data isn't being saved permanently.</b> No storage volume is attached on Railway, so orders, carts, accounts and photos are wiped on every redeploy. Attach a volume to this service.</span></div>`);
    } else if (!s.storageTemporary && warn) warn.remove();
    const badge = app.querySelector('[data-new-count]');
    if (badge) { badge.textContent = s.newOrders; badge.hidden = !s.newOrders; }
    const wa = app.querySelector('#wa-banner');
    if (wa) {
      wa.hidden = false;
      wa.classList.toggle('on', Boolean(s.whatsappAlerts));
      wa.innerHTML = s.whatsappAlerts
        ? `${icons.whatsapp}<span><b>WhatsApp alerts are on.</b> You get a message for every new order and every status change.</span><button type="button" class="btn btn-sm" data-wa-test>Send test alert</button>`
        : `${icons.whatsapp}<span><b>WhatsApp alerts are off.</b> Add the WhatsApp settings to your server's variables to get a message for every new order and status change (see README).</span>`;
    }
  } catch { /* stats are optional */ }
}

async function loadProducts() {
  all = (await api('/api/products?sort=newest')).products;
  renderTable();
}

function renderTable() {
  const q = filter.toLowerCase();
  const rows = all.filter((p) => !q || [p.name, p.category, ...p.genders, ...p.tags, ...p.variants.map((v) => v.name)].join(' ').toLowerCase().includes(q));
  app.querySelector('#count').textContent = `${rows.length} of ${all.length}`;
  const inOffers = offersAdmin?.byProduct() || new Map();
  app.querySelector('#rows').innerHTML = rows.map((p) => `<tr data-id="${p.id}" class="${picked.has(p.id) ? 'picked' : ''}">
    <td class="c-pick"><input type="checkbox" data-pick aria-label="Select ${esc(p.name)}" ${picked.has(p.id) ? 'checked' : ''}></td>
    <td class="c-prod"><div class="a-prod"><img src="${esc(p.image)}" alt="" loading="lazy"><div><b>${esc(p.name)}</b>${(inOffers.get(p.id) || []).map((o) => `<em class="offer-pill">${esc(o.title)}</em>`).join('')}<span>${esc(p.category)} · ${esc(p.genders.join(', '))}${p.variants.length ? ` · ${p.variants.length} ${esc(p.variantLabel.toLowerCase() || 'variant')} options` : ''} · SC-${String(p.id).padStart(4, '0')}</span></div></div></td>
    <td class="c-price">${priceHTML(p.price, p.mrp, { from: p.variants.some((v) => v.price !== p.price), off: false })}</td>
    <td class="c-tags"><div class="a-tags">${p.tags.map((t) => `<span>#${esc(t)}</span>`).join('')}</div></td>
    <td class="c-stock"><button type="button" class="stock-pill ${p.inStock ? 'in' : 'out'}" data-stock aria-pressed="${!p.inStock}" title="Click to mark as ${p.inStock ? 'out of stock' : 'in stock'}">${p.inStock ? 'In stock' : 'Out of stock'}</button><small class="muted saves-n">${p.saves} saved</small></td>
    <td class="c-date muted">${fmtDate(p.createdAt)}</td>
    <td class="c-actions"><div class="a-actions"><button class="icon-btn" data-edit aria-label="Edit ${esc(p.name)}">${icons.edit}</button><button class="icon-btn danger" data-del aria-label="Delete ${esc(p.name)}">${icons.trash}</button></div></td>
  </tr>`).join('') || `<tr><td colspan="7" class="muted" style="text-align:center;padding:40px">No products match “${esc(filter)}”.</td></tr>`;
  const all_ = app.querySelector('[data-pick-all]');
  if (all_) { all_.checked = rows.length > 0 && rows.every((p) => picked.has(p.id)); all_.indeterminate = !all_.checked && rows.some((p) => picked.has(p.id)); }
  renderBulk();
}

function visibleRows() {
  const q = filter.toLowerCase();
  return all.filter((p) => !q || [p.name, p.category, ...p.genders, ...p.tags, ...p.variants.map((v) => v.name)].join(' ').toLowerCase().includes(q));
}

function renderBulk() {
  const bar = app.querySelector('#bulk');
  if (!bar) return;
  for (const id of [...picked]) if (!all.some((p) => p.id === id)) picked.delete(id);
  bar.hidden = picked.size === 0;
  if (!picked.size) return;
  const offers = offersAdmin?.list() || [];
  const keep = bar.querySelector('select')?.value;
  bar.innerHTML = `<b>${picked.size} selected</b>
    <label class="sr-only" for="bulk-offer">Offer</label>
    <select class="input" id="bulk-offer">${offers.map((o) => `<option value="${o.id}" ${String(o.id) === keep ? 'selected' : ''}>${esc(o.title)}</option>`).join('')}<option value="new" ${keep === 'new' || !offers.length ? 'selected' : ''}>＋ New offer with these…</option></select>
    <button type="button" class="btn btn-primary btn-sm" data-bulk="add">Add to offer</button>
    ${offers.length ? '<button type="button" class="btn btn-sm" data-bulk="remove">Remove from offer</button>' : ''}
    <button type="button" class="link-btn" data-bulk="clear">Clear</button>`;
}

// ---------- form ----------
function tagInput(root, initial) {
  const values = [...initial];
  const input = root.querySelector('input');
  const draw = () => {
    root.querySelectorAll('.t').forEach((e) => e.remove());
    input.insertAdjacentHTML('beforebegin', values.map((v, i) => `<span class="t">${esc(v)}<button type="button" data-i="${i}" aria-label="Remove ${esc(v)}">${icons.close}</button></span>`).join(''));
  };
  const commit = () => {
    input.value.split(',').map((s) => s.trim()).filter(Boolean).forEach((v) => { if (!values.includes(v)) values.push(v); });
    input.value = '';
    draw();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); }
    if (e.key === 'Backspace' && !input.value && values.length) { values.pop(); draw(); }
  });
  input.addEventListener('blur', commit);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (b) { values.splice(Number(b.dataset.i), 1); draw(); } else input.focus();
  });
  draw();
  return () => { commit(); return values; };
}

function parseArt(url) {
  const m = /^\/art\/(\w+)\.svg\?(.*)$/.exec(url || '');
  if (!m) return null;
  const q = new URLSearchParams(m[2]);
  return { kind: m[1], body: q.get('body') || '9b2335', border: q.get('border') || 'c9a227', zari: q.get('zari') || 'e8c766', bg: q.get('bg') || 'f4e9d8' };
}

function openForm(p) {
  const isNew = !p;
  p ??= { name: '', description: '', price: '', category: CATEGORIES[0], gender: 'Women', tags: [], colors: [], variants: [], variantLabel: '', image: '', inStock: true, genders: ['Women'] };
  const art = parseArt(p.image) || { kind: 'saree', body: '9b2335', border: 'c9a227', zari: 'e8c766', bg: 'f4e9d8' };
  const startMode = !p.image ? 'art' : p.image.startsWith('/art/') ? 'art' : p.image.startsWith('/uploads/') ? 'upload' : 'url';
  // Existing categories with how many products use each; sample defaults appear even when unused.
  const catCounts = new Map(CATEGORIES.map((c) => [c, 0]));
  for (const x of all) catCounts.set(x.category, (catCounts.get(x.category) || 0) + 1);
  const cats = [...catCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const d = modal(`<form class="drawer" novalidate>
    <div class="drawer-head"><h2>${isNew ? 'New product' : 'Edit product'}</h2><button type="button" class="close-x" data-close aria-label="Close">${icons.close}</button></div>
    <div class="drawer-body">
      <div class="img-col">
        <div class="img-preview" id="preview">${icons.image}</div>
        <div class="seg" role="tablist">
          <button type="button" data-mode="upload">Upload</button><button type="button" data-mode="url">Link</button><button type="button" data-mode="art">Illustration</button>
        </div>
        <div class="img-pane" data-pane="upload"><label class="btn btn-sm" style="width:100%">${icons.image} Choose photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden id="file"></label>
          <small class="muted" style="display:block;margin-top:6px">PNG, JPG or WEBP · resized automatically. Portrait 4:5 looks best.</small></div>
        <div class="img-pane" data-pane="url"><input class="input" id="img-url" placeholder="https://…" value="${esc(startMode === 'url' ? p.image : '')}"></div>
        <div class="img-pane" data-pane="art">
          <select class="input" id="art-kind">${Object.entries(ART).map(([k, l]) => `<option value="${k}" ${art.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <div class="colors">
            <label><input type="color" id="c-body" value="#${art.body}">Body</label>
            <label><input type="color" id="c-border" value="#${art.border}">Border</label>
            <label><input type="color" id="c-zari" value="#${art.zari}">Zari</label>
            <label><input type="color" id="c-bg" value="#${art.bg}">Backdrop</label>
          </div>
        </div>
      </div>
      <div>
        <label class="field"><span>Name</span><input class="input" name="name" maxlength="120" required value="${esc(p.name)}" placeholder="e.g. Kanchipuram Pure Silk Saree"></label>
        <div class="field"><span>For <small>— pick one or more</small></span>
          <div class="chips">${GENDERS.map((g) => `<label class="chip check-chip"><input type="checkbox" name="genders" value="${g}" ${p.genders.includes(g) ? 'checked' : ''}>${g}</label>`).join('')}</div></div>
        <div class="field"><label for="cat-input"><span>Category</span></label>
          <div class="combo">
            <input class="input" id="cat-input" name="category" required maxlength="40" value="${esc(p.category)}" placeholder="Search or type a new category" autocomplete="off"
              role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cat-opts">
            <span class="combo-caret" aria-hidden="true">${icons.chevron}</span>
            <ul class="combo-list" id="cat-opts" role="listbox" hidden></ul>
          </div></div>
        <label class="field"><span>Description</span><textarea class="input" name="description" maxlength="2000" placeholder="Fabric, weave, occasion, care…">${esc(p.description)}</textarea></label>
        <div class="field"><span>Tags <small>— press Enter or comma. Used for filters, e.g. silk, onam, wedding</small></span><div class="tag-input" data-tags="tags"><input placeholder="Add tag"></div></div>
        <div class="field"><span>Colours</span><div class="tag-input" data-tags="colors"><input placeholder="e.g. Maroon"></div></div>

        <fieldset class="price-box">
          <legend>Pricing</legend>
          <div data-base-price>
            <div class="field-row">
              <label class="field"><span>Selling price (₹)</span><input class="input" name="price" type="number" min="0" step="1" value="${esc(p.variants.length ? '' : p.price)}" placeholder="1500"></label>
              <label class="field"><span>Original price (₹) <small>— shown struck out</small></span><input class="input" name="mrp" type="number" min="0" step="1" value="${esc(p.variants.length ? '' : p.mrp)}" placeholder="1800"></label>
            </div>
            <p class="price-preview" data-base-preview></p>
          </div>
          <p class="muted variant-note" data-variant-note hidden>Prices come from the variants below. Cards show the lowest one as “from ₹…”.</p>

          <div class="variants-head"><b>Variants</b><small>Different sizes, thickness, lengths… each with its own price. Leave empty if there's only one.</small></div>
          <label class="field" data-vlabel><span>Variant type</span><input class="input" name="variantLabel" list="vlabel-list" maxlength="24" value="${esc(p.variantLabel)}" placeholder="e.g. Size, Thickness, Length">
            <datalist id="vlabel-list"><option value="Size"><option value="Thickness"><option value="Length"><option value="Age"><option value="Weight"><option value="Fabric"></datalist></label>
          <div class="v-row v-head" data-vhead hidden><span>Name</span><span>Price (₹)</span><span>Original (₹)</span><span></span></div>
          <div class="v-table" data-variants></div>
          <button type="button" class="btn btn-sm" data-add-variant>${icons.plus} Add variant</button>
        </fieldset>
        <label class="switch-row"><input type="checkbox" name="oos" ${p.inStock ? '' : 'checked'}><span class="switch"></span>
          <span><b>Mark as out of stock</b><small>Shoppers still see and save it, with an “Out of stock” badge.</small></span></label>
      </div>
    </div>
    <div class="drawer-foot"><span class="form-error" id="err"></span><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary" id="submit">${isNew ? 'Create product' : 'Save changes'}</button></div>
  </form>`, { className: 'drawer-dlg' });

  const getTags = tagInput(d.querySelector('[data-tags=tags]'), p.tags);
  const getColors = tagInput(d.querySelector('[data-tags=colors]'), p.colors);

  // ---- category combobox: pick an existing one, or create a new one ----
  const catInput = d.querySelector('#cat-input');
  const catList = d.querySelector('#cat-opts');
  let catActive = -1;
  let catOpts = [];
  const findCat = (v) => cats.find(([c]) => c.toLowerCase() === v.trim().toLowerCase())?.[0];
  const drawCats = () => {
    const q = catInput.value.trim().toLowerCase();
    const matches = cats.filter(([c]) => !q || c.toLowerCase().includes(q));
    const hl = (c) => { const i = q ? c.toLowerCase().indexOf(q) : -1; return i < 0 ? esc(c) : `${esc(c.slice(0, i))}<mark>${esc(c.slice(i, i + q.length))}</mark>${esc(c.slice(i + q.length))}`; };
    catOpts = matches.map(([c, n]) => ({ value: c, html: `<span>${hl(c)}</span><small>${n ? `${n} item${n === 1 ? '' : 's'}` : 'unused'}</small>` }));
    if (q && !findCat(q)) catOpts.push({ value: catInput.value.trim().replace(/\s+/g, ' '), html: `${icons.plus}<span>Create “${esc(catInput.value.trim())}”</span>`, create: true });
    catActive = Math.min(Math.max(catActive, 0), catOpts.length - 1);
    catList.innerHTML = catOpts.length ? catOpts.map((o, i) => `<li role="option" id="cat-o${i}" class="${o.create ? 'create' : ''} ${i === catActive ? 'active' : ''}" aria-selected="${i === catActive}" data-i="${i}">${o.html}</li>`).join('')
      : '<li class="none">Type to add a category</li>';
    catInput.setAttribute('aria-activedescendant', catActive >= 0 ? `cat-o${catActive}` : '');
  };
  const openCats = () => { catList.hidden = false; catInput.setAttribute('aria-expanded', 'true'); drawCats(); };
  const closeCats = () => { catList.hidden = true; catInput.setAttribute('aria-expanded', 'false'); };
  const pickCat = (i) => { const o = catOpts[i]; if (!o) return; catInput.value = o.value; closeCats(); };
  catInput.addEventListener('focus', () => { catActive = -1; openCats(); });
  catInput.addEventListener('click', () => { if (catList.hidden) { catActive = -1; openCats(); } });
  catInput.addEventListener('input', () => { catActive = 0; openCats(); });
  catInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (catList.hidden) openCats();
      catActive = (catActive + (e.key === 'ArrowDown' ? 1 : -1) + catOpts.length) % Math.max(catOpts.length, 1);
      drawCats();
      catList.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !catList.hidden && catActive >= 0) { e.preventDefault(); pickCat(catActive); }
    else if (e.key === 'Escape' && !catList.hidden) { e.preventDefault(); e.stopPropagation(); closeCats(); }
  });
  catList.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); pickCat(Number(li.dataset.i)); } });
  catInput.addEventListener('blur', () => {
    closeCats();
    const existing = findCat(catInput.value);
    if (existing) catInput.value = existing; // "sarees" → "Sarees", so categories don't split
  });
  d.querySelector('.combo-caret').addEventListener('mousedown', (e) => { e.preventDefault(); catList.hidden ? (catInput.focus(), openCats()) : closeCats(); });

  // ---- variants editor ----
  const vBox = d.querySelector('[data-variants]');
  const vRow = (v = {}) => `<div class="v-row">
      <input class="input" data-k="name" placeholder="Name, e.g. M or 2 mm" maxlength="40" value="${esc(v.name ?? '')}" aria-label="Variant name">
      <input class="input" data-k="price" type="number" min="0" placeholder="Price" value="${esc(v.price ?? '')}" aria-label="Selling price">
      <input class="input" data-k="mrp" type="number" min="0" placeholder="Original" value="${esc(v.mrp ?? '')}" aria-label="Original price">
      <button type="button" class="icon-btn" data-del-variant aria-label="Remove variant">${icons.close}</button></div>`;
  const readVariants = () => [...vBox.querySelectorAll('.v-row')].map((r) => Object.fromEntries([...r.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value.trim()])))
    .filter((v) => v.name || v.price || v.mrp);
  const refreshPricing = () => {
    const hasV = vBox.children.length > 0;
    d.querySelector('[data-base-price]').hidden = hasV;
    d.querySelector('[data-variant-note]').hidden = !hasV;
    d.querySelector('[data-vlabel]').hidden = !hasV;
    d.querySelector('[data-vhead]').hidden = !hasV;
    vBox.classList.toggle('has-rows', hasV);
    const pr = Number(d.querySelector('[name=price]').value), mr = Number(d.querySelector('[name=mrp]').value);
    d.querySelector('[data-base-preview]').innerHTML = pr && mr ? `Shoppers see: ${priceHTML(pr, mr)}` : '';
  };
  vBox.innerHTML = p.variants.map(vRow).join('');
  d.querySelector('[data-add-variant]').addEventListener('click', () => {
    const fresh = !vBox.children.length;
    // First variant starts from the current product price so nothing is lost.
    vBox.insertAdjacentHTML('beforeend', vRow(fresh ? { price: d.querySelector('[name=price]').value, mrp: d.querySelector('[name=mrp]').value } : {}));
    if (fresh && !d.querySelector('[name=variantLabel]').value) d.querySelector('[name=variantLabel]').value = 'Size';
    refreshPricing();
    vBox.lastElementChild.querySelector('input').focus();
  });
  vBox.addEventListener('click', (e) => { if (e.target.closest('[data-del-variant]')) { e.target.closest('.v-row').remove(); refreshPricing(); } });
  d.querySelectorAll('[name=price], [name=mrp]').forEach((i) => i.addEventListener('input', refreshPricing));
  refreshPricing();

  let mode = startMode;
  let uploaded = startMode === 'upload' ? p.image : '';
  const artUrl = () => `/art/${d.querySelector('#art-kind').value}.svg?` + new URLSearchParams({
    bg: d.querySelector('#c-bg').value.slice(1), body: d.querySelector('#c-body').value.slice(1),
    border: d.querySelector('#c-border').value.slice(1), zari: d.querySelector('#c-zari').value.slice(1),
  });
  const currentImage = () => (mode === 'upload' ? uploaded : mode === 'url' ? d.querySelector('#img-url').value.trim() : artUrl());
  const preview = () => {
    const src = currentImage();
    d.querySelector('#preview').innerHTML = src ? `<img src="${esc(src)}" alt="Preview">` : icons.image;
  };
  const setMode = (m) => {
    mode = m;
    d.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    d.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('on', x.dataset.pane === m));
    preview();
  };
  d.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  d.querySelectorAll('[data-pane=art] select, [data-pane=art] input').forEach((x) => x.addEventListener('input', preview));
  d.querySelector('#img-url').addEventListener('input', debounce(preview, 300));
  d.querySelector('#file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return toast('Please choose a photo under 25 MB', { error: true });
    const dataUrl = await shrinkImage(file);
    d.querySelector('#preview').innerHTML = '<div class="skeleton" style="width:100%;height:100%"></div>';
    try { uploaded = (await api('/api/admin/upload', { method: 'POST', body: { dataUrl } })).url; preview(); toast('Photo uploaded'); }
    catch (err) { fail(err); preview(); }
  });
  setMode(mode);

  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      name: fd.get('name'), price: fd.get('price'), mrp: fd.get('mrp'), genders: fd.getAll('genders'), category: fd.get('category'), description: fd.get('description'),
      variantLabel: fd.get('variantLabel'), variants: readVariants(),
      tags: getTags(), colors: getColors(), image: currentImage(), inStock: !fd.get('oos'),
    };
    const err = d.querySelector('#err');
    if (!body.name.trim()) return (err.textContent = 'Name is required');
    if (!body.genders.length) return (err.textContent = 'Choose who it is for');
    if (!body.variants.length && (body.price === '' || body.mrp === '')) return (err.textContent = 'Enter both the selling price and the original price');
    if (!body.image) return (err.textContent = 'Add an image');
    err.textContent = '';
    const btn = d.querySelector('#submit');
    btn.disabled = true;
    try {
      await api(isNew ? '/api/admin/products' : `/api/admin/products/${p.id}`, { method: isNew ? 'POST' : 'PUT', body });
      d.close();
      toast(isNew ? `“${body.name}” added to the shelf` : 'Changes saved');
      await Promise.all([loadProducts(), loadStats()]);
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  });
}

async function toggleStock(p) {
  try {
    const { product } = await api(`/api/admin/products/${p.id}/stock`, { method: 'PATCH', body: { inStock: !p.inStock } });
    Object.assign(p, product);
    renderTable();
    loadStats();
    toast(`“${p.name}” marked ${p.inStock ? 'in stock' : 'out of stock'}`);
  } catch (e) { fail(e); }
}

async function remove(p) {
  const ok = await confirmDialog({ title: `Delete “${p.name}”?`, text: 'This removes it from the shop and from every shopper’s saved items and collections. This cannot be undone.', ok: 'Delete product', danger: true });
  if (!ok) return;
  try { await api(`/api/admin/products/${p.id}`, { method: 'DELETE' }); toast('Product deleted'); await Promise.all([loadProducts(), loadStats()]); } catch (e) { fail(e); }
}

(async function main() {
  await initHeader('admin');
  if (!state.user || !state.isAdmin) {
    app.innerHTML = `<div class="gate"><div class="icon-lg">${icons.shield}</div><h1>Admins only</h1>
      <p>${state.user ? `You're signed in as ${esc(state.user.email)}, which isn't on the admin list. Ask the owner to add your email to ADMIN_EMAILS.` : 'Sign in with an admin Google account to manage the catalogue.'}</p>
      ${state.user ? '<a class="btn" href="/">Back to the shop</a>' : `<a class="btn btn-google" href="${signInUrl()}" style="max-width:320px;margin:0 auto">${googleG} Continue with Google</a>`}</div>`;
    return;
  }
  app.innerHTML = `<div class="admin-head"><div><span class="eyebrow">Admin</span><h1>Saraswathi Cloth</h1></div>
      <div class="admin-head-actions"><a class="btn" href="/analytics">${icons.chart} Analytics</a><button class="btn btn-primary" id="new">${icons.plus} New product</button></div></div>
    <div class="stats-row" id="stats"></div>
    <nav class="admin-tabs"><button type="button" data-atab="catalogue" class="on">Catalogue</button><button type="button" data-atab="offers">Offers <span class="badge soft" data-live-count hidden></span></button><button type="button" data-atab="orders">Orders <span class="badge" data-new-count hidden></span></button><button type="button" data-atab="themes">Themes <span class="badge soft" data-theme-count hidden></span></button></nav>
    <section data-pane-tab="themes" hidden></section>
    <section data-pane-tab="orders" hidden>
      <div class="alert-banner" id="wa-banner" hidden></div>
      <div class="toolbar"><div class="chips" id="ostatus">${['', 'new', 'confirmed', 'completed', 'cancelled'].map((st) => `<button type="button" class="chip ${st === '' ? 'on' : ''}" data-st="${st}">${st ? ORDER_LABEL[st] : 'All'}</button>`).join('')}</div></div>
      <div id="orders"></div>
    </section>
    <section data-pane-tab="offers" hidden>
      <p class="muted" style="margin:0 0 16px">Live offers appear in the home page carousel in this order. Tip: in the Catalogue tab, tick products and use <b>Add to offer</b>.</p>
      <div id="offers"></div>
    </section>
    <section data-pane-tab="catalogue">
    <div class="toolbar"><label class="search-pill">${icons.search}<span class="sr-only">Search products</span><input id="aq" type="search" placeholder="Search products, tags, categories"></label><span class="muted" id="count"></span></div>
    <div class="table-wrap"><table class="atable"><thead><tr><th class="c-pick"><input type="checkbox" data-pick-all aria-label="Select all shown"></th><th>Product</th><th>Price</th><th>Tags</th><th>Stock</th><th>Added</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>
    <div class="bulk-bar" id="bulk" hidden></div>
    </section>
    <div style="height:60px"></div>`;
  app.querySelector('.admin-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-atab]');
    if (!b) return;
    app.querySelectorAll('[data-atab]').forEach((x) => x.classList.toggle('on', x === b));
    app.querySelectorAll('[data-pane-tab]').forEach((x) => { x.hidden = x.dataset.paneTab !== b.dataset.atab; });
    history.replaceState(null, '', b.dataset.atab === 'catalogue' ? '/admin' : `/admin#${b.dataset.atab}`);
    const nb = app.querySelector('#new');
    nb.hidden = b.dataset.atab === 'orders' || b.dataset.atab === 'themes';
    nb.innerHTML = `${icons.plus} ${b.dataset.atab === 'offers' ? 'New offer' : 'New product'}`;
    nb.dataset.kind = b.dataset.atab;
    if (b.dataset.atab === 'orders') loadOrders();
    if (b.dataset.atab === 'offers') offersAdmin.load().catch(fail);
    if (b.dataset.atab === 'themes') themesAdmin.load().catch(fail);
  });
  app.querySelector('#wa-banner').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-wa-test]');
    if (!b) return;
    b.disabled = true;
    try { await api('/api/admin/notify-test', { method: 'POST' }); toast('Test alert sent — check your WhatsApp'); }
    catch (err) { fail(err); }
    b.disabled = false;
  });
  app.querySelector('#ostatus').addEventListener('click', (e) => {
    const b = e.target.closest('[data-st]');
    if (!b) return;
    orderFilter = b.dataset.st;
    app.querySelectorAll('#ostatus .chip').forEach((x) => x.classList.toggle('on', x === b));
    loadOrders();
  });
  app.querySelector('#orders').addEventListener('change', async (e) => {
    const sel = e.target.closest('select[data-oid]');
    if (!sel) return;
    try {
      await api(`/api/admin/orders/${sel.dataset.oid}`, { method: 'PATCH', body: { status: sel.value } });
      toast(`Order marked ${ORDER_LABEL[sel.value].toLowerCase()}`);
      await Promise.all([loadOrders(), loadStats()]);
    } catch (err) { fail(err); }
  });
  app.querySelector('#new').addEventListener('click', (e) => (e.currentTarget.dataset.kind === 'offers' ? offersAdmin.openForm(null) : openForm(null)));
  offersAdmin = createOffersAdmin({
    app,
    getProducts: () => all,
    onChange: () => {
      const live = offersAdmin.list().filter((o) => o.status === 'live').length;
      const badge = app.querySelector('[data-live-count]');
      badge.textContent = `${live} live`; badge.hidden = !offersAdmin.list().length;
      if (all.length) renderTable();
      loadStats();
    },
  });
  app.querySelector('[data-pick-all]').addEventListener('change', (e) => {
    for (const p of visibleRows()) e.target.checked ? picked.add(p.id) : picked.delete(p.id);
    renderTable();
  });
  app.querySelector('#bulk').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-bulk]');
    if (!b) return;
    const ids = [...picked];
    if (b.dataset.bulk === 'clear') { picked.clear(); return renderTable(); }
    const target = app.querySelector('#bulk-offer').value;
    if (target === 'new') {
      if (b.dataset.bulk === 'add') offersAdmin.openForm(null, ids, { onSaved: () => picked.clear() });
      return;
    }
    try { await offersAdmin.mapProducts(Number(target), ids, b.dataset.bulk === 'remove'); picked.clear(); renderTable(); } catch (err) { fail(err); }
  });
  app.querySelector('#aq').addEventListener('input', (e) => { filter = e.target.value.trim(); renderTable(); });
  app.querySelector('#rows').addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-id]');
    if (!row) return;
    const p = all.find((x) => x.id === Number(row.dataset.id));
    if (e.target.closest('[data-pick]')) { e.target.checked ? picked.add(p.id) : picked.delete(p.id); row.classList.toggle('picked', e.target.checked); renderBulk(); const a = app.querySelector('[data-pick-all]'); const v = visibleRows(); a.checked = v.every((x) => picked.has(x.id)); a.indeterminate = !a.checked && v.some((x) => picked.has(x.id)); return; }
    if (e.target.closest('[data-stock]')) toggleStock(p);
    else if (e.target.closest('[data-del]')) remove(p);
    else if (e.target.closest('[data-edit]')) openForm(p);
  });
  themesAdmin = createThemesAdmin({
    app,
    onChange: () => {
      const n = themesAdmin.liveCount();
      const badge = app.querySelector('[data-theme-count]');
      badge.textContent = `${n} on`; badge.hidden = !n;
    },
  });
  await Promise.all([loadProducts(), loadStats(), offersAdmin.load().catch(fail), themesAdmin.load().catch(fail)]);
  const tab = location.hash.slice(1);
  if (['orders', 'offers', 'themes'].includes(tab)) app.querySelector(`[data-atab=${tab}]`).click();
})();
