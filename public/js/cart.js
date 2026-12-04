import { api, initHeader, icons, esc, fmtPrice, priceHTML, toast, fail, signInUrl, googleG, state, setCartCount, STORE, plural } from './common.js';

const app = document.getElementById('app');
const STATUS = { new: 'Waiting for confirmation', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
let cart = { items: [], count: 0, subtotal: 0, mrpTotal: 0 };
let orders = [];

const fmtDate = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const key = (i) => `${i.productId}|${i.variant}`;

function itemHTML(i) {
  return `<li class="ci ${i.available ? '' : 'unavailable'}" data-key="${esc(key(i))}">
    <img src="${esc(i.image)}" alt="" loading="lazy">
    <div class="ci-info">
      <b>${esc(i.name)}</b>
      ${i.variant ? `<span class="muted">${esc(i.variantLabel || 'Option')}: ${esc(i.variant)}</span>` : ''}
      ${i.available ? priceHTML(i.price, i.mrp, { off: false }) : `<span class="ci-warn">${i.inStock ? 'This option is no longer available' : 'Out of stock'} — please remove it</span>`}
    </div>
    <div class="ci-qty">
      ${i.available ? `<div class="stepper" role="group" aria-label="Quantity">
        <button type="button" data-dec aria-label="Decrease quantity">−</button><span>${i.qty}</span><button type="button" data-inc aria-label="Increase quantity" ${i.qty >= 20 ? 'disabled' : ''}>+</button></div>` : ''}
      <button type="button" class="link-btn" data-remove>Remove</button>
    </div>
    <b class="ci-total">${i.available ? fmtPrice(i.price * i.qty) : ''}</b>
  </li>`;
}

function ordersHTML() {
  if (!orders.length) return '';
  return `<section class="orders" id="orders"><h2>Your orders</h2>${orders.map((o) => `<a class="order" href="/order?id=${o.id}">
    <div class="order-head"><b>${o.ref}</b><span class="status s-${o.status}">${STATUS[o.status]}</span><span class="muted">${fmtDate(o.createdAt)}</span><b class="order-total">${fmtPrice(o.total)}</b></div>
    <ul>${o.items.map((i) => `<li>${esc(i.name)}${i.variant ? ` · ${esc(i.variant)}` : ''} × ${i.qty}</li>`).join('')}</ul>
    <span class="order-more">View full order ${icons.arrow}</span>
  </a>`).join('')}</section>`;
}

function render() {
  const last = orders[0];
  const savings = cart.mrpTotal - cart.subtotal;
  const blocked = cart.items.some((i) => !i.available);
  if (!cart.items.length) {
    app.innerHTML = `<div class="page-head"><h1>Your cart</h1></div>
      <div class="empty"><h3>Your cart is empty</h3><p>Tap the bag icon on any piece to add it here.</p><a class="btn btn-primary" href="/#collection">Browse the collection</a></div>
      ${ordersHTML()}<div style="height:60px"></div>`;
    return;
  }
  app.innerHTML = `<div class="page-head"><h1>Your cart</h1><span class="muted">${plural(cart.count, 'item')}</span></div>
  <div class="cart-grid">
    <ul class="cart-list">${cart.items.map(itemHTML).join('')}</ul>
    <aside class="checkout">
      <h2>Order summary</h2>
      <dl class="sum">
        <div><dt>Price (${plural(cart.count, 'item')})</dt><dd>${fmtPrice(cart.mrpTotal)}</dd></div>
        ${savings > 0 ? `<div class="save-row"><dt>You save</dt><dd>− ${fmtPrice(savings)}</dd></div>` : ''}
        <div class="total"><dt>Total</dt><dd>${fmtPrice(cart.subtotal)}</dd></div>
      </dl>
      <p class="pay-note">${icons.store}<span>No online payment. We'll message you on WhatsApp to confirm the order, delivery and how you'd like to pay.</span></p>
      <form class="co-form" novalidate>
        <h3>Delivery details</h3>
        <label class="field"><span>Your name</span><input class="input" name="name" required maxlength="80" autocomplete="name" value="${esc(last?.name || state.user.name)}"></label>
        <label class="field"><span>WhatsApp number</span><input class="input" name="whatsapp" type="tel" required inputmode="tel" autocomplete="tel" placeholder="e.g. 98765 43210" value="${esc(last?.whatsapp || '')}">
          <small>We'll send your order confirmation here.</small></label>
        <label class="field"><span>Delivery address</span><textarea class="input" name="address" required maxlength="600" rows="4" autocomplete="street-address" placeholder="House / street, area, town, district, PIN code">${esc(last?.address || '')}</textarea></label>
        <label class="field"><span>Note for the store <small>(optional)</small></span><input class="input" name="note" maxlength="500" placeholder="e.g. Need it before Friday"></label>
        <p class="form-error" data-err></p>
        <button class="btn btn-primary co-submit" ${blocked ? 'disabled' : ''}>${icons.bag} Purchase · ${fmtPrice(cart.subtotal)}</button>
      </form>
    </aside>
  </div>
  ${ordersHTML()}<div style="height:60px"></div>`;
}

function renderPlaced(order, whatsappUrl) {
  app.innerHTML = `<div class="placed">
    <div class="icon-lg ok">${icons.check}</div>
    <h1>Order placed!</h1>
    <p>Your order <b>${order.ref}</b> for <b>${fmtPrice(order.total)}</b> has reached Saraswathi Cloth.
      We'll message you on WhatsApp at <b>${esc(order.whatsapp)}</b> to confirm availability, delivery and payment.</p>
    <div class="placed-actions">
      <a class="btn btn-wa" href="${esc(whatsappUrl)}" target="_blank" rel="noopener">${icons.whatsapp} Also send it to us on WhatsApp</a>
      <a class="btn" href="/order?id=${order.id}">View order details</a>
      <a class="btn btn-ghost" href="/#collection">Continue browsing</a>
    </div>
    <p class="muted fine">Questions? Call <a href="${STORE.tel}">${STORE.phone}</a> or email <a href="mailto:${STORE.email}">${STORE.email}</a>.</p>
  </div>${ordersHTML()}<div style="height:60px"></div>`;
  scrollTo({ top: 0 });
}

async function load() {
  [cart, { orders }] = await Promise.all([api('/api/cart'), api('/api/orders')]);
  setCartCount(cart.count);
}

app.addEventListener('click', async (e) => {
  const row = e.target.closest('.ci');
  if (!row) return;
  const item = cart.items.find((i) => key(i) === row.dataset.key);
  let qty = null;
  if (e.target.closest('[data-inc]')) qty = item.qty + 1;
  else if (e.target.closest('[data-dec]')) qty = item.qty - 1;
  else if (e.target.closest('[data-remove]')) qty = 0;
  if (qty === null) return;
  try {
    cart = await api('/api/cart', { method: 'PATCH', body: { productId: item.productId, variant: item.variant, qty } });
    setCartCount(cart.count);
    if (qty === 0) toast(`Removed ${item.name}`);
    render();
  } catch (err) { fail(err); }
});

app.addEventListener('submit', async (e) => {
  if (!e.target.matches('.co-form')) return;
  e.preventDefault();
  const f = e.target;
  const body = Object.fromEntries(new FormData(f));
  const err = f.querySelector('[data-err]');
  const digits = body.whatsapp.replace(/\D/g, '');
  if (!body.name.trim()) return (err.textContent = 'Enter your name');
  if (digits.length < 10) return (err.textContent = 'Enter a valid WhatsApp number');
  if (body.address.trim().length < 10) return (err.textContent = 'Enter your full address with PIN code');
  err.textContent = '';
  const btn = f.querySelector('.co-submit');
  btn.disabled = true;
  try {
    const { order, whatsappUrl } = await api('/api/orders', { method: 'POST', body });
    setCartCount(0);
    orders.unshift(order);
    cart = { items: [], count: 0, subtotal: 0, mrpTotal: 0 };
    renderPlaced(order, whatsappUrl);
  } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
});

(async function main() {
  await initHeader('cart');
  if (!state.user) {
    app.innerHTML = `<div class="gate"><div class="icon-lg">${icons.bag}</div><h1>Your cart</h1>
      <p>Sign in with Google to add pieces to your cart and place an order. No online payment — we confirm everything on WhatsApp.</p>
      <a class="btn btn-google" href="${signInUrl()}" style="max-width:320px;margin:0 auto">${googleG} Continue with Google</a></div>`;
    return;
  }
  try { await load(); } catch (e) { return fail(e); }
  render();
  if (location.hash === '#orders') document.getElementById('orders')?.scrollIntoView();
})();
