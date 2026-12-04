// Admin: Offers — curated groups of products shown in the home page carousel.
import { shrinkImage, api, icons, esc, fmtPrice, priceHTML, modal, confirmDialog, toast, fail, coverHTML, plural } from './common.js';

const STATUS = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended', hidden: 'Hidden' };
const fmtDay = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function createOffersAdmin({ app, getProducts, onChange }) {
  let offers = [];

  const byProduct = () => {
    const m = new Map();
    for (const o of offers) for (const id of o.productIds) m.set(id, [...(m.get(id) || []), o]);
    return m;
  };

  async function load() {
    offers = (await api('/api/admin/offers')).offers;
    render();
    onChange?.();
    return offers;
  }

  function cover(o, cls = 'col-cover') {
    return o.image ? `<div class="${cls} n1"><img src="${esc(o.image)}" alt=""></div>` : coverHTML(o.covers, cls);
  }

  function dates(o) {
    if (o.startsAt && o.endsAt) return `${fmtDay(o.startsAt)} – ${fmtDay(o.endsAt)}`;
    if (o.startsAt) return `From ${fmtDay(o.startsAt)}`;
    if (o.endsAt) return `Until ${fmtDay(o.endsAt)}`;
    return 'No end date';
  }

  function render() {
    const box = app.querySelector('#offers');
    if (!box) return;
    box.innerHTML = offers.length ? offers.map((o, i) => `<article class="a-offer st-${o.status}" data-oid="${o.id}">
        ${cover(o, 'col-cover a-offer-cover')}
        <div class="a-offer-info">
          <div class="a-offer-top">${o.label ? `<span class="eyebrow">${esc(o.label)}</span>` : ''}<span class="status s-offer-${o.status}">${STATUS[o.status]}</span></div>
          <h3>${esc(o.title)}</h3>
          ${o.badge ? `<span class="offer-badge">${esc(o.badge)}</span>` : ''}
          <p class="muted">${plural(o.count, 'product')} · ${dates(o)}</p>
          ${o.description ? `<p class="a-offer-desc">${esc(o.description)}</p>` : ''}
        </div>
        <div class="a-offer-actions">
          <div class="a-actions">
            <button class="icon-btn" data-move="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="icon-btn" data-move="1" aria-label="Move down" ${i === offers.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="icon-btn" data-edit-offer aria-label="Edit offer">${icons.edit}</button>
            <button class="icon-btn danger" data-del-offer aria-label="Delete offer">${icons.trash}</button>
          </div>
          <label class="switch-row compact"><input type="checkbox" data-active ${o.active ? 'checked' : ''}><span class="switch"></span><span><b>Show on home page</b></span></label>
          <a class="link-btn" href="/?offer=${o.id}#collection" target="_blank" rel="noopener">View on site ↗</a>
        </div>
      </article>`).join('')
      : `<div class="empty"><h3>No offers yet</h3><p>Create an offer — like “Onam Kasavu Festival” — pick its products, and it appears in the home page carousel.</p><button class="btn btn-primary" data-new-offer>${icons.plus} New offer</button></div>`;
  }

  async function move(id, dir) {
    const i = offers.findIndex((o) => o.id === id);
    const j = i + dir;
    if (j < 0 || j >= offers.length) return;
    [offers[i], offers[j]] = [offers[j], offers[i]];
    render();
    try { await api('/api/admin/offers-order', { method: 'POST', body: { ids: offers.map((o) => o.id) } }); } catch (e) { fail(e); load(); }
  }

  // ---------- form ----------
  function openForm(o, presetIds = [], { onSaved } = {}) {
    const isNew = !o;
    o ??= { title: '', label: '', badge: '', description: '', image: '', active: true, startDate: '', endDate: '', productIds: presetIds };
    const selected = new Set(o.productIds);
    let imgMode = !o.image ? 'auto' : o.image.startsWith('/uploads/') ? 'upload' : 'url';
    let uploaded = imgMode === 'upload' ? o.image : '';
    let onlySelected = false;

    const d = modal(`<form class="drawer" novalidate>
      <div class="drawer-head"><h2>${isNew ? 'New offer' : 'Edit offer'}</h2><button type="button" class="close-x" data-close aria-label="Close">${icons.close}</button></div>
      <div class="drawer-body offer-body">
        <div class="img-col">
          <div class="img-preview" data-preview></div>
          <div class="seg"><button type="button" data-mode="auto">Product photos</button><button type="button" data-mode="upload">Upload</button><button type="button" data-mode="url">Link</button></div>
          <div class="img-pane" data-pane="auto"><small class="muted">Uses the first four products' photos as the carousel card.</small></div>
          <div class="img-pane" data-pane="upload"><label class="btn btn-sm" style="width:100%">${icons.image} Choose photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-file></label>
            <small class="muted" style="display:block;margin-top:6px">Portrait 4:5 looks best · resized automatically.</small></div>
          <div class="img-pane" data-pane="url"><input class="input" data-url placeholder="https://…" value="${esc(imgMode === 'url' ? o.image : '')}"></div>
        </div>
        <div>
          <label class="field"><span>Title</span><input class="input" name="title" maxlength="80" required value="${esc(o.title)}" placeholder="e.g. Onam Kasavu Festival"></label>
          <div class="field-row">
            <label class="field"><span>Label <small>— small line above the title</small></span><input class="input" name="label" maxlength="40" value="${esc(o.label)}" placeholder="e.g. Festive offer"></label>
            <label class="field"><span>Badge <small>— highlight text</small></span><input class="input" name="badge" maxlength="40" value="${esc(o.badge)}" placeholder="e.g. Up to 30% off"></label>
          </div>
          <label class="field"><span>Description</span><textarea class="input" name="description" maxlength="600" placeholder="What's special about this offer — shown on the home page and above its products.">${esc(o.description)}</textarea></label>
          <div class="field-row">
            <label class="field"><span>Starts <small>(optional)</small></span><input class="input" type="date" name="startDate" value="${esc(o.startDate)}"></label>
            <label class="field"><span>Ends <small>(optional)</small></span><input class="input" type="date" name="endDate" value="${esc(o.endDate)}"></label>
          </div>
          <label class="switch-row" style="margin-bottom:16px"><input type="checkbox" name="active" ${o.active ? 'checked' : ''}><span class="switch"></span>
            <span><b>Show on home page</b><small>Live offers appear in the carousel between their start and end dates.</small></span></label>

          <fieldset class="price-box">
            <legend>Products in this offer · <span data-sel-count></span></legend>
            <div class="op-tools">
              <label class="search-pill">${icons.search}<span class="sr-only">Search products</span><input data-psearch type="search" placeholder="Search the catalogue"></label>
              <label class="check"><input type="checkbox" data-only> Selected only</label>
            </div>
            <ul class="op-list" data-plist></ul>
          </fieldset>
        </div>
      </div>
      <div class="drawer-foot"><span class="form-error" data-err></span><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary" data-submit>${isNew ? 'Create offer' : 'Save offer'}</button></div>
    </form>`, { className: 'drawer-dlg' });

    const products = getProducts();
    const imgOf = (id) => products.find((p) => p.id === id)?.image;
    const currentImage = () => (imgMode === 'upload' ? uploaded : imgMode === 'url' ? d.querySelector('[data-url]').value.trim() : '');
    const preview = () => {
      const src = currentImage();
      const covers = [...selected].map(imgOf).filter(Boolean).slice(0, 4);
      d.querySelector('[data-preview]').innerHTML = src ? `<img src="${esc(src)}" alt="Cover preview">`
        : covers.length ? coverHTML(covers, 'col-cover preview-mosaic') : `<span class="muted" style="padding:20px;text-align:center">Pick products to build the cover</span>`;
    };
    const setMode = (m) => {
      imgMode = m;
      d.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
      d.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('on', x.dataset.pane === m));
      preview();
    };
    d.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    d.querySelector('[data-url]').addEventListener('input', preview);
    d.querySelector('[data-file]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 25 * 1024 * 1024) return toast('Please choose a photo under 25 MB', { error: true });
      const dataUrl = await shrinkImage(file);
      try { uploaded = (await api('/api/admin/upload', { method: 'POST', body: { dataUrl } })).url; preview(); toast('Photo uploaded'); } catch (err) { fail(err); }
    });

    const list = d.querySelector('[data-plist]');
    const drawList = () => {
      const q = d.querySelector('[data-psearch]').value.trim().toLowerCase();
      const rows = products
        .filter((p) => (!onlySelected || selected.has(p.id)) && (!q || [p.name, p.category, ...p.tags].join(' ').toLowerCase().includes(q)))
        .sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)));
      list.innerHTML = rows.map((p) => `<li><label class="op-row ${selected.has(p.id) ? 'on' : ''}">
          <input type="checkbox" data-pid="${p.id}" ${selected.has(p.id) ? 'checked' : ''}>
          <img src="${esc(p.image)}" alt="" loading="lazy">
          <span class="op-name"><b>${esc(p.name)}</b><small class="muted">${esc(p.category)}${p.inStock ? '' : ' · Out of stock'}</small></span>
          ${priceHTML(p.price, p.mrp, { off: false })}
        </label></li>`).join('') || '<li class="muted" style="padding:14px">No products match.</li>';
      d.querySelector('[data-sel-count]').textContent = `${selected.size} selected`;
    };
    list.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-pid]');
      if (!cb) return;
      const id = Number(cb.dataset.pid);
      cb.checked ? selected.add(id) : selected.delete(id);
      cb.closest('.op-row').classList.toggle('on', cb.checked);
      d.querySelector('[data-sel-count]').textContent = `${selected.size} selected`;
      preview();
    });
    d.querySelector('[data-psearch]').addEventListener('input', drawList);
    d.querySelector('[data-only]').addEventListener('change', (e) => { onlySelected = e.target.checked; drawList(); });
    drawList();
    setMode(imgMode);

    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const body = {
        title: fd.get('title'), label: fd.get('label'), badge: fd.get('badge'), description: fd.get('description'),
        startDate: fd.get('startDate'), endDate: fd.get('endDate'), active: Boolean(fd.get('active')),
        image: currentImage(), productIds: [...selected],
      };
      const err = d.querySelector('[data-err]');
      if (!body.title.trim()) return (err.textContent = 'Give the offer a title');
      if (!selected.size) return (err.textContent = 'Pick at least one product');
      err.textContent = '';
      const btn = d.querySelector('[data-submit]');
      btn.disabled = true;
      try {
        await api(isNew ? '/api/admin/offers' : `/api/admin/offers/${o.id}`, { method: isNew ? 'POST' : 'PUT', body });
        d.close();
        toast(isNew ? `Offer “${body.title}” created` : 'Offer saved');
        onSaved?.();
        await load();
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
    });
  }

  // ---------- events on the Offers tab ----------
  app.addEventListener('click', async (e) => {
    if (e.target.closest('[data-new-offer]')) return openForm(null);
    const card = e.target.closest('.a-offer');
    if (!card) return;
    const o = offers.find((x) => x.id === Number(card.dataset.oid));
    const mv = e.target.closest('[data-move]');
    if (mv) return move(o.id, Number(mv.dataset.move));
    if (e.target.closest('[data-edit-offer]')) return openForm(o);
    if (e.target.closest('[data-del-offer]')) {
      const ok = await confirmDialog({ title: `Delete “${o.title}”?`, text: 'The offer is removed from the home page. Its products stay in the catalogue.', ok: 'Delete offer', danger: true });
      if (!ok) return;
      try { await api(`/api/admin/offers/${o.id}`, { method: 'DELETE' }); toast('Offer deleted'); load(); } catch (err) { fail(err); }
    }
  });
  app.addEventListener('change', async (e) => {
    const cb = e.target.closest('.a-offer [data-active]');
    if (!cb) return;
    const id = Number(cb.closest('.a-offer').dataset.oid);
    try { await api(`/api/admin/offers/${id}`, { method: 'PATCH', body: { active: cb.checked } }); toast(cb.checked ? 'Offer shown on the home page' : 'Offer hidden'); load(); } catch (err) { fail(err); }
  });

  // Catalogue bulk action: add/remove products to an offer.
  async function mapProducts(offerId, ids, remove = false) {
    const o = offers.find((x) => x.id === offerId);
    await api(`/api/admin/offers/${offerId}/products`, { method: 'POST', body: remove ? { remove: ids } : { add: ids } });
    toast(`${plural(ids.length, 'product')} ${remove ? 'removed from' : 'added to'} “${o.title}”`);
    await load();
  }

  return { load, openForm, mapProducts, list: () => offers, byProduct };
}
