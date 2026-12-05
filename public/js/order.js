import { api, initHeader, icons, esc, fmtPrice, priceHTML, toast, fail, signInUrl, googleG, state, STORE, plural, remember, openProduct } from './common.js';

const app = document.getElementById('app');
const LABEL = { new: 'Placed', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
const BUYER_STATUS = { new: 'Waiting for the store to confirm', confirmed: 'Confirmed by the store', completed: 'Completed', cancelled: 'Cancelled' };
const STEPS = ['new', 'confirmed', 'completed'];
const id = Number(new URLSearchParams(location.search).get('id'));
let order;
let admin = false;

const fmt = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const digits = (n) => String(n).replace(/\D/g, '');

function trackerHTML(o) {
  const at = Object.fromEntries(o.events.map((e) => [e.status, e.at])); // latest time per status
  if (o.status === 'cancelled') {
    return `<ol class="tracker cancelled"><li class="done"><b>Placed</b><span>${fmt(o.createdAt)}</span></li><li class="done bad"><b>Cancelled</b><span>${fmt(at.cancelled || o.updatedAt)}</span></li></ol>`;
  }
  const cur = STEPS.indexOf(o.status);
  return `<ol class="tracker">${STEPS.map((s, i) => `<li class="${i <= cur ? 'done' : ''} ${i === cur ? 'current' : ''}"><b>${LABEL[s]}</b><span>${i <= cur && at[s] ? fmt(at[s]) : i === cur + 1 ? 'Next' : ''}</span></li>`).join('')}</ol>`;
}

function render() {
  const o = order;
  const savings = o.mrpTotal - o.total;
  const chatCustomer = `https://wa.me/${digits(o.whatsapp)}?text=${encodeURIComponent(`Hello ${o.name}, this is Saraswathi Cloth about your order ${o.ref} (${fmtPrice(o.total)}).`)}`;
  const chatStore = `https://wa.me/${digits(STORE.tel)}?text=${encodeURIComponent(`Hello Saraswathi Cloth, I have a question about my order ${o.ref}.`)}`;
  document.title = `${o.ref} · Saraswathi Cloth`;
  app.innerHTML = `
  <div class="print-store"><b>Saraswathi Cloth</b><span>${esc(STORE.address)} · ${esc(STORE.phone)} · ${esc(STORE.email)}</span></div>
  <div class="od-head">
    <a class="icon-btn" href="${admin ? '/admin#orders' : '/cart'}" aria-label="Back">${icons.back}</a>
    <div><span class="eyebrow">Order</span><h1>${o.ref}</h1><p class="muted">Placed ${fmt(o.createdAt)} · ${plural(o.count, 'item')}</p></div>
    <div class="od-actions">
      <span class="status s-${o.status}">${admin ? LABEL[o.status] : BUYER_STATUS[o.status]}</span>
      <button class="btn btn-sm no-print" data-print>Print</button>
    </div>
  </div>

  ${trackerHTML(o)}

  <div class="od-grid">
    <section class="od-card">
      <h2>Items</h2>
      <ul class="od-items">${o.items.map((i, n) => `<li>
        <img src="${esc(i.image)}" alt="">
        <div class="od-item-info">
          ${i.productId ? `<button class="link-name" data-product="${i.productId}">${esc(i.name)}</button>` : `<b>${esc(i.name)}</b> <small class="muted">(no longer in the shop)</small>`}
          ${i.variant ? `<span class="muted">${esc(i.variantLabel || 'Option')}: ${esc(i.variant)}</span>` : ''}
          <span class="od-unit">${priceHTML(i.price, i.mrp, { off: false })} <span class="muted">× ${i.qty}</span></span>
        </div>
        <b class="od-line">${fmtPrice(i.price * i.qty)}</b>
      </li>`).join('')}</ul>
      <dl class="sum">
        <div><dt>Price (${plural(o.count, 'item')})</dt><dd>${fmtPrice(o.mrpTotal)}</dd></div>
        ${savings > 0 ? `<div class="save-row"><dt>Discount</dt><dd>− ${fmtPrice(savings)}</dd></div>` : ''}
        <div class="total"><dt>Order total</dt><dd>${fmtPrice(o.total)}</dd></div>
      </dl>
      <p class="pay-note">${icons.store}<span>No online payment was taken. Payment is arranged with the store when the order is confirmed.</span></p>
    </section>

    <aside class="od-side">
      <section class="od-card od-delivery">
        <h2>Delivery details</h2>
        <dl class="od-dl">
          <dt>Name</dt><dd>${esc(o.name)}</dd>
          <dt>WhatsApp</dt><dd><a href="https://wa.me/${digits(o.whatsapp)}" target="_blank" rel="noopener">${esc(o.whatsapp)}</a></dd>
          <dt>Address</dt><dd class="pre">${esc(o.address)}</dd>
          ${o.note ? `<dt>Note</dt><dd class="pre">${esc(o.note)}</dd>` : ''}
          ${admin && o.account ? `<dt>Account</dt><dd>${esc(o.account.name)}<br><span class="muted">${esc(o.account.email)}</span></dd>` : ''}
        </dl>
      </section>

      ${admin ? `<section class="od-card no-print">
        <h2>Manage</h2>
        <label class="field"><span>Status</span><select class="input" data-status>${Object.entries(LABEL).map(([k, l]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${k === 'new' ? 'New' : l}</option>`).join('')}</select></label>
        <a class="btn btn-wa" style="width:100%" href="${esc(chatCustomer)}" target="_blank" rel="noopener">${icons.whatsapp} Message ${esc(o.name.split(' ')[0])} on WhatsApp</a>
        <h3 class="od-sub">History</h3>
        <ul class="od-history">${o.events.slice().reverse().map((e) => `<li><span class="status s-${e.status}">${LABEL[e.status]}</span><span class="muted">${fmt(e.at)}</span></li>`).join('')}</ul>
      </section>` : `<section class="od-card no-print">
        <h2>Need help?</h2>
        <p class="muted" style="margin:0 0 12px">We'll message you on WhatsApp about this order. You can also reach us directly.</p>
        <a class="btn btn-wa" style="width:100%" href="${esc(chatStore)}" target="_blank" rel="noopener">${icons.whatsapp} Message the store</a>
        <p class="fine" style="margin-top:10px"><a href="${STORE.tel}">${STORE.phone}</a> · <a href="mailto:${STORE.email}">${STORE.email}</a></p>
      </section>`}
    </aside>
  </div><div class="od-spacer"></div>`;
}

app.addEventListener('click', async (e) => {
  if (e.target.closest('[data-print]')) return print();
  const pb = e.target.closest('[data-product]');
  if (pb) {
    try { const { product } = await api(`/api/products/${pb.dataset.product}`); openProduct(remember([product])[0]); } catch (err) { fail(err); }
  }
});

app.addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-status]');
  if (!sel) return;
  try {
    ({ order } = await api(`/api/admin/orders/${order.id}`, { method: 'PATCH', body: { status: sel.value } }));
    toast(`Order marked ${sel.selectedOptions[0].textContent.toLowerCase()}`);
    render();
  } catch (err) { fail(err); }
});

(async function main() {
  await initHeader(state.isAdmin ? 'admin' : 'cart');
  if (!state.user) {
    app.innerHTML = `<div class="gate"><div class="icon-lg">${icons.bag}</div><h1>Sign in to view this order</h1>
      <p>Orders are visible to the shopper who placed them and to the store.</p>
      <a class="btn btn-google" href="${signInUrl()}" style="max-width:320px;margin:0 auto">${googleG} Continue with Google</a></div>`;
    return;
  }
  try {
    ({ order, isAdmin: admin } = await api(`/api/orders/${id}`));
  } catch {
    app.innerHTML = `<div class="gate"><h1>Order not found</h1><p>It may belong to a different account.</p><a class="btn btn-primary" href="/cart">Your orders</a></div>`;
    return;
  }
  render();
})();
