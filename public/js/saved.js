import { api, initHeader, icons, esc, fmtPrice, remember, openProduct, modal, confirmDialog, promptDialog, toast, fail, avatar, coverHTML, plural, signInUrl, googleG, state, products } from './common.js';

const app = document.getElementById('app');
let data = { saved: [], collections: [] };

const route = () => {
  const p = new URLSearchParams(location.search);
  return { c: Number(p.get('c')) || null, tab: ['collections', 'all'].includes(p.get('tab')) ? p.get('tab') : 'collections' };
};
const go = (qs) => { history.pushState(null, '', `/saved${qs ? '?' + qs : ''}`); render(); scrollTo({ top: 0 }); };

function postsHTML(list, empty) {
  if (!list.length) return empty;
  return `<div class="posts">${list.map((p) => `<button class="post" data-pid="${p.id}" aria-label="${esc(p.name)}">
    <img src="${esc(p.image)}" alt="" loading="lazy">
    <span class="post-ov"><b>${esc(p.name)}</b><span>${fmtPrice(p.price)}${p.mrp > p.price ? ` <s style="opacity:.7">${fmtPrice(p.mrp)}</s>` : ''}${p.inStock ? '' : ' · Out of stock'}</span></span></button>`).join('')}</div>`;
}

const emptyBox = (title, text) => `<div class="empty"><h3>${title}</h3><p>${text}</p><a class="btn btn-primary" href="/#collection">Browse the collection</a></div>`;

async function load() {
  const r = await api('/api/saved');
  data = { saved: remember(r.saved), collections: r.collections };
}

function profileHTML() {
  const u = state.user;
  return `<section class="profile">${avatar(u, 'avatar-lg')}
    <div><h1>${esc(u.name)}</h1>
    <div class="stats"><span><b>${data.saved.length}</b> saved</span><span><b>${data.collections.length}</b> ${data.collections.length === 1 ? 'collection' : 'collections'}</span></div>
    <p class="muted" style="margin:6px 0 0;font-size:13.5px">Only you can see what you've saved.</p></div></section>`;
}

function tabsHTML(tab) {
  const t = (k, icon, label) => `<button class="tab ${tab === k ? 'on' : ''}" data-tab="${k}">${icons[icon]}<span>${label}</span></button>`;
  return `<nav class="tabs" role="tablist">${t('collections', 'grid', 'Collections')}${t('all', 'heart', 'All saved')}</nav>`;
}

function collectionsHTML() {
  const all = `<button class="col-tile" data-tab="all">${coverHTML(data.saved.map((p) => p.image))}<div><b>All saved</b><span>${plural(data.saved.length, 'item')}</span></div></button>`;
  const cols = data.collections.map((c) => `<button class="col-tile" data-c="${c.id}">${coverHTML(c.covers)}<div><b>${esc(c.name)}</b><span>${plural(c.count, 'item')}</span></div></button>`).join('');
  const add = `<button class="col-tile new" data-new><div class="col-cover none">${icons.plus}</div><div><b>New collection</b><span>Group your saves</span></div></button>`;
  return `<div class="col-grid">${all}${cols}${add}</div>`;
}

async function render() {
  const { c, tab } = route();
  document.title = 'Saved · Saraswathi Cloth';
  if (c) return renderCollection(c);
  let body;
  if (tab === 'all') body = postsHTML(data.saved, emptyBox('Save what you love', 'Tap the heart on any piece to keep it here.'));
  else body = collectionsHTML();
  app.innerHTML = profileHTML() + tabsHTML(tab) + body + '<div style="height:60px"></div>';
}

async function renderCollection(id) {
  app.innerHTML = '<div class="skeleton" style="height:240px;margin-top:40px;aspect-ratio:auto"></div>';
  let r;
  try { r = await api(`/api/collections/${id}`); } catch (e) {
    app.innerHTML = `<div class="gate"><h1>Collection not found</h1><p>It may have been deleted.</p><a class="btn btn-primary" href="/saved">Back to saved</a></div>`;
    return;
  }
  const items = remember(r.items);
  document.title = `${r.collection.name} · Saved · Saraswathi Cloth`;
  app.innerHTML = `<div class="col-head">
      <button class="icon-btn" data-back aria-label="Back to saved">${icons.back}</button>
      <div><h1>${esc(r.collection.name)}</h1><span class="count">${plural(items.length, 'item')}</span></div>
      <div class="actions">
        <button class="btn btn-sm" data-rename>${icons.edit}<span class="hide-sm">Rename</span></button>
        <button class="btn btn-sm btn-danger" data-delete>${icons.trash}<span class="hide-sm">Delete</span></button>
      </div></div>
    ${postsHTML(items, emptyBox('This collection is empty', 'Open any piece and choose “Add to collection”.'))}
    <div style="height:60px"></div>`;
  app.dataset.collection = id;

  app.querySelector('[data-rename]').onclick = async () => {
    const name = await promptDialog({ title: 'Rename collection', label: 'Name', value: r.collection.name });
    if (!name) return;
    try { await api(`/api/collections/${id}`, { method: 'PATCH', body: { name } }); await load(); renderCollection(id); } catch (e) { fail(e); }
  };
  app.querySelector('[data-delete]').onclick = async () => {
    const ok = await confirmDialog({ title: `Delete “${r.collection.name}”?`, text: 'The collection will be removed. The pieces stay in your saved items.', ok: 'Delete collection', danger: true });
    if (!ok) return;
    try { await api(`/api/collections/${id}`, { method: 'DELETE' }); await load(); toast('Collection deleted'); go(''); } catch (e) { fail(e); }
  };
}

async function newCollection() {
  const d = modal(`<form class="modal-box" style="width:min(560px,calc(100vw - 32px))">
    <button type="button" class="close-x" data-close aria-label="Close">${icons.close}</button>
    <h2>New collection</h2>
    <label class="field" style="margin-top:14px"><span>Name</span><input class="input" name="cname" required maxlength="40" placeholder="e.g. Wedding guest, Onam looks"></label>
    ${data.saved.length ? `<span class="field" style="margin:0"><span>Add from your saved <small class="muted" data-picked>(0 selected)</small></span></span>
    <div class="pick-grid">${data.saved.map((p) => `<button type="button" class="pick" data-id="${p.id}" aria-pressed="false" aria-label="${esc(p.name)}"><img src="${esc(p.image)}" alt="" loading="lazy"><span class="tick">${icons.check}</span></button>`).join('')}</div>` : '<p style="margin:0">Tip: save a few pieces first, then you can add them here.</p>'}
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Create</button></div>
  </form>`);
  const picked = new Set();
  d.querySelector('.pick-grid')?.addEventListener('click', (e) => {
    const b = e.target.closest('.pick');
    if (!b) return;
    const id = Number(b.dataset.id);
    picked.has(id) ? picked.delete(id) : picked.add(id);
    b.classList.toggle('on', picked.has(id));
    b.setAttribute('aria-pressed', picked.has(id));
    d.querySelector('[data-picked]').textContent = `(${picked.size} selected)`;
  });
  d.querySelector('input').focus();
  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api('/api/collections', { method: 'POST', body: { name: d.querySelector('input').value, productIds: [...picked] } });
      d.close();
      await load();
      toast(`Created “${r.collection.name}”`);
      go(`c=${r.collection.id}`);
    } catch (err) { fail(err); }
  });
}

function openFromGrid(p) {
  const cid = Number(app.dataset.collection) || null;
  const inCollection = route().c;
  openProduct(p, inCollection ? {
    extraActions: `<button class="btn btn-ghost btn-danger" data-extra style="align-self:flex-start">${icons.trash} Remove from this collection</button>`,
    onExtra: async () => {
      try { await api(`/api/collections/${cid}/items/${p.id}`, { method: 'DELETE' }); await load(); toast('Removed from collection'); renderCollection(cid); } catch (e) { fail(e); }
    },
  } : {});
}

app.addEventListener('click', (e) => {
  const t = e.target;
  const tab = t.closest('[data-tab]');
  if (tab) return go(tab.dataset.tab === 'collections' ? '' : `tab=${tab.dataset.tab}`);
  const col = t.closest('[data-c]');
  if (col) return go(`c=${col.dataset.c}`);
  if (t.closest('[data-new]')) return newCollection();
  if (t.closest('[data-back]')) return go('');
  const post = t.closest('.post');
  if (post) openFromGrid(products.get(Number(post.dataset.pid)));
});

// Refresh lists when anything is saved/collected (from modal or sheet).
let pending;
document.addEventListener('sc:changed', () => {
  clearTimeout(pending);
  pending = setTimeout(async () => {
    try {
      await load();
      // Avoid yanking the page while a dialog is open; re-render after it closes.
      const open = document.querySelector('dialog[open]');
      if (open) open.addEventListener('close', render, { once: true }); else render();
    } catch (e) { fail(e); }
  }, 150);
});
addEventListener('popstate', render);

(async function main() {
  await initHeader('saved');
  if (!state.user) {
    app.innerHTML = `<div class="gate"><div class="icon-lg">${icons.heart}</div><h1>Your saved collections</h1>
      <p>Sign in with Google to save the pieces you love and organise them into collections — just like a moodboard.</p>
      <a class="btn btn-google" href="${signInUrl()}" style="max-width:320px;margin:0 auto">${googleG} Continue with Google</a></div>`;
    return;
  }
  try { await load(); } catch (e) { return fail(e); }
  render();
})();
