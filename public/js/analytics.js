// Admin → Analytics: sales, orders, visits and product interest over a chosen period.
import { api, initHeader, icons, esc, fmtPrice, fail, signInUrl, googleG, state, plural } from './common.js';

const app = document.getElementById('app');
const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months'], [0, 'All time']];
const METRICS = {
  revenue: { label: 'Revenue', fmt: (n) => fmtPrice(n), axis: (n) => compactINR(n) },
  orders: { label: 'Orders', fmt: (n) => plural(n, 'order'), axis: (n) => String(n) },
  visits: { label: 'Page visits', fmt: (n) => plural(n, 'visit'), axis: (n) => compact(n) },
  productViews: { label: 'Product views', fmt: (n) => plural(n, 'view'), axis: (n) => compact(n) },
};
const STATUS = [['new', 'New', '#c58f2c'], ['confirmed', 'Confirmed', '#24508a'], ['completed', 'Completed', '#4f6b3a'], ['cancelled', 'Cancelled', '#a8998b']];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

let days = Number(new URLSearchParams(location.search).get('days') ?? 30);
if (!RANGES.some(([d]) => d === days)) days = 30;
let metric = 'revenue';
let data;

const compact = (n) => (n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(n));
const compactINR = (n) => `₹${compact(n)}`;
const dayLabel = (d, opts = { day: 'numeric', month: 'short' }) => new Date(`${d}T00:00`).toLocaleDateString('en-IN', opts);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function delta(cur, prev, { money = false } = {}) {
  if (!prev) return cur ? '<span class="an-delta up">New this period</span>' : '<span class="an-delta">No change</span>';
  const d = Math.round(((cur - prev) / prev) * 100);
  if (d === 0) return '<span class="an-delta">Same as before</span>';
  return `<span class="an-delta ${d > 0 ? 'up' : 'down'}" title="Previous period: ${money ? fmtPrice(prev) : prev}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}% vs previous</span>`;
}

// Group long ranges into weeks or months so bars stay readable.
function bucket(series) {
  if (series.length <= 92) return series.map((r) => ({ ...r, label: dayLabel(r.day), tip: dayLabel(r.day, { weekday: 'short', day: 'numeric', month: 'short' }) }));
  const monthly = series.length > 400;
  const out = new Map();
  for (const r of series) {
    const d = new Date(`${r.day}T00:00`);
    if (!monthly) d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday of that week
    const key = monthly ? r.day.slice(0, 7) : d.toISOString().slice(0, 10);
    const b = out.get(key) || { revenue: 0, orders: 0, visits: 0, productViews: 0,
      label: monthly ? d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : dayLabel(r.day),
      tip: monthly ? d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : `Week of ${dayLabel(r.day)}` };
    for (const k of Object.keys(METRICS)) b[k] += r[k];
    out.set(key, b);
  }
  return [...out.values()];
}

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}

function drawChart() {
  const box = app.querySelector('#an-chart');
  const rows = bucket(data.series);
  const m = METRICS[metric];
  const W = Math.max(280, box.clientWidth);
  const H = 240;
  const pad = { l: 46, r: 8, t: 12, b: 26 };
  const max = niceMax(Math.max(...rows.map((r) => r[metric]), 0));
  const band = (W - pad.l - pad.r) / rows.length;
  const bw = Math.max(2, Math.min(26, band * 0.62));
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - pad.l) / 64)));
  const bar = (x, top, base) => {
    const h = base - top;
    if (h <= 0) return '';
    const r = Math.min(4, bw / 2, h);
    return `M${x} ${base}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${base}Z`;
  };
  const total = rows.reduce((n, r) => n + r[metric], 0);
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${m.label} per ${rows.length > 92 ? 'period' : 'day'}: ${m.fmt(total)} in total">
    ${ticks.map((t) => `<g class="an-gl"><line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${m.axis(Math.round(t))}</text></g>`).join('')}
    ${rows.map((r, i) => {
      const x = pad.l + band * i + (band - bw) / 2;
      return `<g class="an-col" data-i="${i}"><rect class="hit" x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${H - pad.t - pad.b}"/>
        <path d="${bar(x, y(r[metric]), y(0))}"/>
        ${i % every === 0 ? `<text class="an-x" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(r.label)}</text>` : ''}</g>`;
    }).join('')}
  </svg><div class="an-tip" hidden></div>`;
  const tip = box.querySelector('.an-tip');
  const svg = box.querySelector('svg');
  const show = (g) => {
    svg.querySelectorAll('.an-col.on').forEach((x) => x.classList.remove('on'));
    if (!g) { tip.hidden = true; return; }
    g.classList.add('on');
    const r = rows[g.dataset.i];
    tip.innerHTML = `<span>${esc(r.tip)}</span><b>${m.fmt(r[metric])}</b>${metric === 'revenue' && r.orders ? `<span>${plural(r.orders, 'order')}</span>` : ''}`;
    tip.hidden = false;
    const hit = g.querySelector('.hit').getBBox();
    const left = Math.min(Math.max(hit.x + hit.width / 2 - tip.offsetWidth / 2, 0), W - tip.offsetWidth);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(0, y(r[metric]) - tip.offsetHeight - 8)}px`;
  };
  svg.addEventListener('pointermove', (e) => show(e.target.closest('.an-col')));
  svg.addEventListener('pointerleave', () => show(null));
  app.querySelector('#an-chart-total').innerHTML = `${m.fmt(total)} <span class="muted">in ${rangeText()}</span>`;
}

function rangeText() {
  return days ? RANGES.find(([d]) => d === days)[1].replace(/^(\d+) days$/, 'the last $1 days').replace('12 months', 'the last 12 months') : `all time (since ${dayLabel(data.range.from, { day: 'numeric', month: 'short', year: 'numeric' })})`;
}

function hbars(rows, { value, label, fmt, color = 'var(--accent)', note } = {}) {
  const max = Math.max(...rows.map(value), 0) || 1;
  return `<ul class="an-hbars">${rows.map((r) => `<li><span class="an-hl">${label(r)}</span>
    <span class="an-track"><i style="width:${Math.max(value(r) ? 2 : 0, (value(r) / max) * 100)}%;background:${typeof color === 'function' ? color(r) : color}"></i></span>
    <b>${fmt(value(r))}</b>${note ? `<small class="muted">${note(r)}</small>` : ''}</li>`).join('')}</ul>`;
}

const empty = (text) => `<p class="an-empty muted">${text}</p>`;

function render() {
  const { totals: t, previous: p } = data;
  const conv = t.visits ? `${((t.orders / t.visits) * 100).toFixed(1)}%` : '—';
  const tiles = [
    ['Revenue', fmtPrice(t.revenue), delta(t.revenue, p.revenue, { money: true }), 'Orders not cancelled'],
    ['Orders', t.orders, delta(t.orders, p.orders), t.cancelled ? `${t.cancelled} cancelled (not counted)` : 'Cancelled orders not counted'],
    ['Average order', fmtPrice(t.aov), delta(t.aov, p.aov, { money: true }), `${plural(t.itemsSold, 'piece')} sold`],
    ['Page visits', t.visits, delta(t.visits, p.visits), `${plural(t.productViews, 'product view')}`],
    ['Visit → order', conv, '', 'Orders per 100 visits'],
    ['New shoppers', t.newShoppers, delta(t.newShoppers, p.newShoppers), `${plural(t.cartAdds, 'add')} to cart`],
  ];
  const statusTotal = Object.values(data.status).reduce((a, b) => a + b, 0);
  const catTotal = data.categories.reduce((n, c) => n + c.revenue, 0);
  const wkMax = Math.max(...data.weekdays, 0);

  app.querySelector('#an-body').innerHTML = `
    <div class="an-tiles">${tiles.map(([l, v, d, s]) => `<div class="stat an-tile"><span>${l}</span><b>${v}</b>${d}<small class="muted">${s}</small></div>`).join('')}</div>
    ${data.trackingSince ? '' : '<p class="alert-banner an-note">Visit, product-view and add-to-cart counts start from today, so those numbers will grow as shoppers use the site.</p>'}
    ${data.trackingSince && data.trackingSince > data.range.from ? `<p class="alert-banner an-note">Visits and product views are counted from ${dayLabel(data.trackingSince, { day: 'numeric', month: 'short', year: 'numeric' })}, so earlier days show none.</p>` : ''}

    <section class="an-card an-wide">
      <div class="an-card-head"><h2 id="an-chart-total"></h2>
        <div class="an-seg" role="tablist" aria-label="Chart measure">${Object.entries(METRICS).map(([k, m]) => `<button type="button" role="tab" aria-selected="${k === metric}" class="${k === metric ? 'on' : ''}" data-metric="${k}">${m.label}</button>`).join('')}</div></div>
      <div class="an-chart" id="an-chart"></div>
    </section>

    <div class="an-grid">
      <section class="an-card">
        <h2>Order status</h2><p class="muted an-sub">${plural(statusTotal, 'order')} placed in this period</p>
        ${statusTotal ? hbars(STATUS.map(([k, l, c]) => ({ k, l, c, n: data.status[k] || 0 })), { value: (r) => r.n, label: (r) => r.l, fmt: (n) => `${n}`, color: (r) => r.c, note: (r) => `${pct(r.n, statusTotal)}%` }) : empty('No orders in this period yet.')}
      </section>

      <section class="an-card">
        <h2>Revenue by category</h2><p class="muted an-sub">Which kinds of pieces bring in the most</p>
        ${data.categories.length ? hbars(data.categories, { value: (r) => r.revenue, label: (r) => esc(r.category), fmt: fmtPrice, note: (r) => `${pct(r.revenue, catTotal)}% · ${plural(r.units, 'piece')}` }) : empty('No sales in this period yet.')}
      </section>

      <section class="an-card an-wide">
        <h2>Best sellers</h2><p class="muted an-sub">Top pieces by revenue, with how much interest they got</p>
        ${data.topProducts.length ? `<div class="table-wrap"><table class="atable an-table"><thead><tr><th>Piece</th><th class="num">Sold</th><th>Revenue</th><th class="num">Views</th><th class="num">Cart adds</th><th class="num">Saved by</th></tr></thead><tbody>
          ${(() => { const mx = Math.max(...data.topProducts.map((r) => r.revenue)) || 1; return data.topProducts.map((r) => `<tr>
            <td><b>${esc(r.name)}</b><br><small class="muted">${esc(r.category)}</small></td><td class="num">${r.units}</td>
            <td><div class="an-inline"><span class="an-track"><i style="width:${(r.revenue / mx) * 100}%"></i></span><b>${fmtPrice(r.revenue)}</b></div></td>
            <td class="num">${r.views}</td><td class="num">${r.cartAdds}</td><td class="num">${r.saves}</td></tr>`).join(''); })()}
          </tbody></table></div>` : empty('Best sellers will appear here once orders come in.')}
      </section>

      <section class="an-card">
        <h2>Popular, but not ordered yet</h2><p class="muted an-sub">Pieces people look at, save or add to cart without buying — worth a nudge or an offer</p>
        ${data.interest.length ? `<ul class="an-list">${data.interest.map((r) => `<li><b>${esc(r.name)}</b>${r.inStock ? '' : ' <span class="status s-cancelled">Out of stock</span>'}<span class="muted">${[r.views && plural(r.views, 'view'), r.saves && `saved by ${r.saves}`, r.cartAdds && plural(r.cartAdds, 'cart add'), r.inCarts && `${r.inCarts} in carts now`].filter(Boolean).join(' · ')}</span></li>`).join('')}</ul>` : empty('Nothing stands out yet.')}
      </section>

      <section class="an-card">
        <h2>Out of stock, still wanted</h2><p class="muted an-sub">Restock these first</p>
        ${data.outOfStock.length ? `<ul class="an-list">${data.outOfStock.map((r) => `<li><b>${esc(r.name)}</b><span class="muted">${[r.views && plural(r.views, 'view'), r.saves && `saved by ${r.saves}`, r.inCarts && `${r.inCarts} in carts`].filter(Boolean).join(' · ') || 'No recent interest'}</span></li>`).join('')}</ul>` : empty('Every piece is in stock.')}
      </section>

      <section class="an-card">
        <h2>Offers</h2><p class="muted an-sub">Sales of the pieces in each offer during this period</p>
        ${data.offers.length ? `<div class="table-wrap"><table class="atable an-table"><thead><tr><th>Offer</th><th class="num">Orders</th><th class="num">Pieces sold</th><th class="num">Revenue</th></tr></thead><tbody>
          ${data.offers.map((o) => `<tr><td><b>${esc(o.title)}</b> ${o.live ? '<span class="status s-offer-live">Live</span>' : ''}<br><small class="muted">${plural(o.products, 'piece')} · ${plural(o.views, 'view')}</small></td><td class="num">${o.orders}</td><td class="num">${o.units}</td><td class="num">${fmtPrice(o.revenue)}</td></tr>`).join('')}
          </tbody></table></div>` : empty('No offers yet.')}
      </section>

      <section class="an-card">
        <h2>Busiest days</h2><p class="muted an-sub">Orders by day of the week</p>
        ${wkMax ? `<div class="an-week">${data.weekdays.map((n, i) => `<div title="${WEEKDAYS[i]}: ${plural(n, 'order')}"><span class="an-wbar"><i style="height:${(n / wkMax) * 100}%"></i></span><b>${n}</b><small>${WEEKDAYS[i]}</small></div>`).join('')}</div>` : empty('No orders in this period yet.')}
      </section>
    </div>`;
  drawChart();
}

async function load() {
  app.querySelector('#an-body').classList.add('loading');
  try {
    data = await api(`/api/admin/analytics?days=${days}`);
    render();
  } catch (e) { fail(e); }
  app.querySelector('#an-body').classList.remove('loading');
}

(async function main() {
  await initHeader('admin');
  if (!state.user || !state.isAdmin) {
    app.innerHTML = `<div class="gate"><div class="icon-lg">${icons.shield}</div><h1>Admins only</h1>
      <p>${state.user ? `You're signed in as ${esc(state.user.email)}, which isn't on the admin list.` : 'Sign in with an admin Google account to see the shop analytics.'}</p>
      ${state.user ? '<a class="btn" href="/">Back to the shop</a>' : `<a class="btn btn-google" href="${signInUrl()}" style="max-width:320px;margin:0 auto">${googleG} Continue with Google</a>`}</div>`;
    return;
  }
  app.innerHTML = `<div class="admin-head"><div><a class="an-back" href="/admin">${icons.back} Admin dashboard</a><h1>Analytics</h1></div>
      <div class="chips an-ranges" role="group" aria-label="Period">${RANGES.map(([d, l]) => `<button type="button" class="chip ${d === days ? 'on' : ''}" data-days="${d}">${l}</button>`).join('')}</div></div>
    <div id="an-body"><div class="skeleton" style="height:320px;aspect-ratio:auto"></div></div><div style="height:60px"></div>`;
  app.querySelector('.an-ranges').addEventListener('click', (e) => {
    const b = e.target.closest('[data-days]');
    if (!b) return;
    days = Number(b.dataset.days);
    app.querySelectorAll('.an-ranges .chip').forEach((x) => x.classList.toggle('on', x === b));
    history.replaceState(null, '', days === 30 ? '/analytics' : `/analytics?days=${days}`);
    load();
  });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-metric]');
    if (!b) return;
    metric = b.dataset.metric;
    app.querySelectorAll('[data-metric]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    drawChart();
  });
  let w = innerWidth;
  addEventListener('resize', () => { if (data && innerWidth !== w) { w = innerWidth; drawChart(); } });
  load();
})();
