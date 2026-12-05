import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, tx, seedIfEmpty, DATA_DIR, STORAGE_TEMPORARY } from './db.js';
import { THEME_IDS } from './public/js/theme-catalogue.js';
import { garmentSvg, ART_KINDS } from './art.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- config ----------
const PORT = Number(process.env.PORT || 3000);
// Public address. Railway provides RAILWAY_PUBLIC_DOMAIN automatically once a domain is generated.
const BASE_URL = (process.env.BASE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : `http://localhost:${PORT}`)).replace(/\/$/, '');
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_ENABLED = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
const IS_PROD = process.env.NODE_ENV === 'production';
// Dev sign-in lets you test without Google credentials. Never available in production.
// Google is the only sign-in. A developer test sign-in exists only if explicitly turned on (DEV_LOGIN=1, never in production).
const DEV_LOGIN = !IS_PROD && process.env.DEV_LOGIN === '1';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || (DEV_LOGIN ? 'admin@example.com' : ''))
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const REDIRECT_URI = `${BASE_URL}/auth/google/callback`;
const SESSION_DAYS = 30;
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

seedIfEmpty();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const UPLOAD_PATH = '/api/admin/upload';
const smallJson = express.json({ limit: '100kb' });
app.use((req, res, next) => (req.path === UPLOAD_PATH ? next() : smallJson(req, res, next)));

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Content-Security-Policy': [
      "default-src 'self'",
      "img-src 'self' https: data: blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "script-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "form-action 'self' https://accounts.google.com",
    ].join('; '),
  });
  if (BASE_URL.startsWith('https://')) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) res.set('Cache-Control', 'no-store');
  next();
});

// ---------- rate limiting (in memory; fine for a single small server) ----------
const hits = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, 60_000).unref();
function rateLimit(name, { max, windowMs, key = (req) => req.ip, message = 'Too many requests — please wait a little and try again.' }) {
  return (req, res, next) => {
    const k = `${name}:${key(req)}`;
    const now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
    if (++h.n > max) {
      res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}
const byUser = (req) => (req.user ? `u${req.user.id}` : req.ip);

// ---------- helpers ----------
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore bad cookie */ }
    }
  }
  return out;
}

function setCookie(res, name, value, { maxAge } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (BASE_URL.startsWith('https://')) parts.push('Secure');
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  res.append('Set-Cookie', parts.join('; '));
}

function safeNext(next) {
  const n = String(next || '/');
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/';
}

function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_DAYS * 864e5);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  setCookie(res, 'sid', token, { maxAge: SESSION_DAYS * 86400 });
}

function upsertUser({ sub, email, name, avatar }) {
  db.prepare(`INSERT INTO users (google_sub, email, name, avatar, created_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, name = excluded.name, avatar = excluded.avatar`)
    .run(sub, email, name || email.split('@')[0], avatar || null, Date.now());
  return db.prepare('SELECT * FROM users WHERE google_sub = ?').get(sub);
}

const isAdmin = (u) => Boolean(u && ADMIN_EMAILS.includes(String(u.email).toLowerCase()));
const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, avatar: u.avatar };

// session middleware
app.use((req, _res, next) => {
  req.user = null;
  const sid = parseCookies(req).sid;
  if (sid) {
    const row = db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?').get(sha(sid), Date.now());
    if (row) req.user = row;
  }
  next();
});

// CSRF guard: state-changing API calls must come from our own scripts (custom header + same-origin).
app.use('/api', (req, res, next) => (req.method === 'GET' || req.method === 'HEAD' ? next() : apiWriteLimit(req, res, next)));
const apiWriteLimit = rateLimit('api-write', { max: 120, windowMs: 60_000 });
app.use('/auth', rateLimit('auth', { max: 30, windowMs: 10 * 60_000, message: 'Too many sign-in attempts — please wait a few minutes.' }));

app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (req.get('x-requested-with') !== 'saraswathi') return res.status(403).json({ error: 'Request blocked' });
  const origin = req.get('origin');
  if (origin && origin !== BASE_URL && origin !== `${req.protocol}://${req.get('host')}`) return res.status(403).json({ error: 'Request blocked' });
  next();
});

const requireUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Please sign in first' }));
const requireAdmin = (req, res, next) => (isAdmin(req.user) ? next() : res.status(403).json({ error: 'Admins only' }));

const intId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// ---------- products ----------
const PRODUCT_SQL = `SELECT p.*, (SELECT COUNT(*) FROM saves sv WHERE sv.product_id = p.id) AS save_count FROM products p`;

function toProduct(r) {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    price: r.price,
    mrp: Math.max(r.mrp || 0, r.price),
    category: r.category,
    genders: (() => { const g = JSON.parse(r.genders || '[]'); return g.length ? g : [r.gender]; })(),
    tags: JSON.parse(r.tags || '[]'),
    colors: JSON.parse(r.colors || '[]'),
    variantLabel: r.variant_label || '',
    variants: JSON.parse(r.variants || '[]'),
    image: r.image,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    saves: Number(r.save_count || 0),
    inStock: r.in_stock !== 0,
  };
}

// Live offers each product belongs to, in the admin's carousel order.
function liveOffersByProduct() {
  const now = Date.now();
  const rows = db.prepare(`SELECT o.*, op.product_id FROM offers o JOIN offer_products op ON op.offer_id = o.id ORDER BY o.position, o.id`).all();
  const m = new Map();
  for (const r of rows) {
    if (!isLive(r, now)) continue;
    const list = m.get(r.product_id) || [];
    list.push({ id: r.id, title: r.title, badge: r.badge, label: r.label, endsAt: r.ends_at });
    m.set(r.product_id, list);
  }
  return m;
}

function withFlags(user, products) {
  const offers = liveOffersByProduct();
  const saved = user ? new Set(db.prepare('SELECT product_id FROM saves WHERE user_id = ?').all(user.id).map((r) => r.product_id)) : new Set();
  return products.map((p) => ({ ...p, saved: saved.has(p.id), offers: offers.get(p.id) || [] }));
}

const allProducts = () => db.prepare(PRODUCT_SQL).all().map(toProduct);
const getProduct = (id) => {
  const r = db.prepare(`${PRODUCT_SQL} WHERE p.id = ?`).get(id);
  return r ? toProduct(r) : null;
};

const csv = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const num = (v) => (v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);

const SORTS = {
  newest: (a, b) => b.createdAt - a.createdAt,
  oldest: (a, b) => a.createdAt - b.createdAt,
  price_asc: (a, b) => a.price - b.price || b.createdAt - a.createdAt,
  price_desc: (a, b) => b.price - a.price || b.createdAt - a.createdAt,
  popular: (a, b) => b.saves - a.saves || b.createdAt - a.createdAt,
};

// ---------- offers ----------
const NEW_DAYS = 14;
const dayStart = (d) => { const t = new Date(`${d}T00:00:00`); return Number.isNaN(t.getTime()) ? null : t.getTime(); };
const dayEnd = (d) => { const t = dayStart(d); return t === null ? null : t + 864e5 - 1; };
const ymd = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isLive = (o, now = Date.now()) => o.active === 1 && (!o.starts_at || o.starts_at <= now) && (!o.ends_at || o.ends_at >= now);
const offerStatus = (o, now = Date.now()) => (o.active !== 1 ? 'hidden' : o.starts_at && o.starts_at > now ? 'scheduled' : o.ends_at && o.ends_at < now ? 'ended' : 'live');

function offerView(o, { forAdmin = false } = {}) {
  const items = db.prepare(`SELECT p.id, p.image FROM offer_products op JOIN products p ON p.id = op.product_id
    WHERE op.offer_id = ? ORDER BY op.position, p.id`).all(o.id);
  return {
    id: o.id, title: o.title, label: o.label, description: o.description, badge: o.badge, image: o.image,
    covers: items.slice(0, 4).map((i) => i.image), count: items.length,
    startsAt: o.starts_at, endsAt: o.ends_at, status: offerStatus(o),
    ...(forAdmin ? { active: o.active === 1, position: o.position, productIds: items.map((i) => i.id), startDate: ymd(o.starts_at), endDate: ymd(o.ends_at) } : {}),
  };
}

// Live offers for the home page carousel, in the admin's order.
app.get('/api/offers', (req, res) => {
  const offers = db.prepare('SELECT * FROM offers ORDER BY position, id').all().filter((o) => isLive(o)).map((o) => offerView(o)).filter((o) => o.count > 0);
  const fresh = db.prepare('SELECT image FROM products WHERE created_at > ? ORDER BY created_at DESC').all(Date.now() - NEW_DAYS * 864e5);
  res.json({ offers, newArrivals: { count: fresh.length, covers: fresh.slice(0, 4).map((r) => r.image) } });
});

app.get('/api/offers/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM offers WHERE id = ?').get(intId(req.params.id));
  if (!o || (!isLive(o) && !isAdmin(req.user))) return res.status(404).json({ error: 'This offer has ended' });
  res.json({ offer: offerView(o) });
});

app.get('/api/products', (req, res) => {
  const terms = String(req.query.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const cats = csv(req.query.cat);
  const genders = csv(req.query.for);
  const tags = csv(req.query.tags).map((t) => t.toLowerCase());
  const min = num(req.query.min);
  const max = num(req.query.max);
  const sort = SORTS[req.query.sort] ? req.query.sort : 'newest';
  const limit = intId(req.query.limit);
  const offerId = intId(req.query.offer);
  let offerSet = null;
  if (offerId) {
    const o = db.prepare('SELECT * FROM offers WHERE id = ?').get(offerId);
    offerSet = new Set(o && (isLive(o) || isAdmin(req.user)) ? db.prepare('SELECT product_id FROM offer_products WHERE offer_id = ?').all(offerId).map((r) => r.product_id) : []);
  }
  const freshOnly = req.query.new === '1';
  const inStockOnly = req.query.stock === 'in';

  // Each filter group is a separate test so we can compute "what if this group weren't set" counts.
  const fresh = (p) => Date.now() - p.createdAt <= NEW_DAYS * 864e5;
  const tests = {
    offer: (p) => (!offerSet || offerSet.has(p.id)) && (!freshOnly || fresh(p)),
    stock: (p) => !inStockOnly || p.inStock,
    cat: (p) => !cats.length || cats.includes(p.category),
    for: (p) => !genders.length || p.genders.some((g) => genders.includes(g)),
    tags: (p) => !tags.length || tags.every((t) => p.tags.includes(t)),
    price: (p) => (min === null || p.price >= min) && (max === null || p.price <= max),
    q: (p) => {
      if (!terms.length) return true;
      const hay = [p.name, p.description, p.category, ...p.genders, ...p.tags, ...p.colors, ...p.variants.map((v) => v.name)].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    },
  };
  const matches = (p, skip) => Object.entries(tests).every(([k, t]) => k === skip || t(p));
  const everything = allProducts();
  let items = everything.filter((p) => matches(p));

  // Live counts for the sidebar. Within a group, options are alternatives (Sarees OR Kurtas),
  // so a group's counts ignore its own selection; tags narrow together, so they count the results.
  const tally = (list, pick) => {
    const m = {};
    for (const p of list) for (const v of [].concat(pick(p))) m[v] = (m[v] || 0) + 1;
    return m;
  };
  const offerBase = everything.filter((p) => matches(p, 'offer'));
  const liveOffers = db.prepare('SELECT * FROM offers').all().filter((o) => isLive(o));
  const inOffer = db.prepare('SELECT product_id FROM offer_products WHERE offer_id = ?');
  const facets = {
    category: tally(everything.filter((p) => matches(p, 'cat')), (p) => p.category),
    for: tally(everything.filter((p) => matches(p, 'for')), (p) => p.genders),
    tags: tally(items, (p) => p.tags),
    offers: Object.fromEntries(liveOffers.map((o) => {
      const ids = new Set(inOffer.all(o.id).map((r) => r.product_id));
      return [o.id, offerBase.filter((p) => ids.has(p.id)).length];
    })),
    new: offerBase.filter(fresh).length,
    inStock: everything.filter((p) => matches(p, 'stock') && p.inStock).length,
  };
  items.sort(SORTS[sort]);
  const total = items.length;
  if (limit) items = items.slice(0, limit);
  res.json({ products: withFlags(req.user, items), total, facets });
});

app.get('/api/meta', (_req, res) => {
  const products = allProducts().sort(SORTS.newest);
  const count = (key) => {
    const m = new Map();
    for (const p of products) for (const v of [].concat(p[key])) m.set(v, (m.get(v) || 0) + 1);
    return [...m].map(([name, n]) => ({ name, count: n }));
  };
  const categories = count('category').map((c) => ({ ...c, image: products.find((p) => p.category === c.name)?.image }));
  const prices = products.map((p) => p.price);
  res.json({
    categories,
    genders: count('genders'),
    tags: count('tags').sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    total: products.length,
  });
});

app.get('/api/products/:id', (req, res) => {
  const p = getProduct(intId(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json({ product: withFlags(req.user, [p])[0] });
});

function requireProduct(req, res, next) {
  const id = intId(req.params.id);
  if (!id || !db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) return res.status(404).json({ error: 'Item not found' });
  req.productId = id;
  next();
}

// Anonymous daily counters for analytics (no personal data): page visits, product views, cart adds.
// Admin activity is not counted.
const bumpStat = (req, metric, ref = 0) => {
  if (isAdmin(req.user)) return;
  db.prepare('INSERT INTO daily_stats (day, metric, ref, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, metric, ref) DO UPDATE SET n = n + 1').run(istDay(), metric, ref);
};

app.post('/api/products/:id/view', requireProduct, (req, res) => { bumpStat(req, 'product_view', req.productId); res.status(204).end(); });

const savedCount = (uid) => db.prepare('SELECT COUNT(*) AS n FROM saves WHERE user_id = ?').get(uid).n;
const ensureSaved = (uid, pid) => db.prepare('INSERT OR IGNORE INTO saves (user_id, product_id, created_at) VALUES (?, ?, ?)').run(uid, pid, Date.now());

app.put('/api/products/:id/save', requireUser, requireProduct, (req, res) => {
  ensureSaved(req.user.id, req.productId);
  res.json({ saved: true, savedCount: savedCount(req.user.id) });
});
app.delete('/api/products/:id/save', requireUser, requireProduct, (req, res) => {
  tx(() => {
    db.prepare('DELETE FROM saves WHERE user_id = ? AND product_id = ?').run(req.user.id, req.productId);
    db.prepare('DELETE FROM collection_items WHERE product_id = ? AND collection_id IN (SELECT id FROM collections WHERE user_id = ?)').run(req.productId, req.user.id);
  });
  res.json({ saved: false, savedCount: savedCount(req.user.id) });
});

// ---------- saved + collections ----------
function collectionSummaries(uid, productId) {
  const rows = db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS n
    FROM collections c WHERE c.user_id = ? ORDER BY c.created_at DESC`).all(uid);
  const covers = db.prepare(`SELECT p.image FROM collection_items ci JOIN products p ON p.id = ci.product_id
    WHERE ci.collection_id = ? ORDER BY ci.added_at DESC LIMIT 4`);
  const has = db.prepare('SELECT 1 FROM collection_items WHERE collection_id = ? AND product_id = ?');
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    count: Number(c.n),
    createdAt: c.created_at,
    covers: covers.all(c.id).map((r) => r.image),
    ...(productId ? { has: Boolean(has.get(c.id, productId)) } : {}),
  }));
}

function ownCollection(req, res, next) {
  const id = intId(req.params.cid);
  const c = id && db.prepare('SELECT * FROM collections WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!c) return res.status(404).json({ error: 'Collection not found' });
  req.collection = c;
  next();
}

const cleanName = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 40);

app.get('/api/saved', requireUser, (req, res) => {
  const uid = req.user.id;
  const saved = db.prepare(`${PRODUCT_SQL} JOIN saves s ON s.product_id = p.id WHERE s.user_id = ? ORDER BY s.created_at DESC`).all(uid).map(toProduct);
  res.json({ saved: withFlags(req.user, saved), collections: collectionSummaries(uid) });
});

app.get('/api/collections', requireUser, (req, res) => {
  res.json({ collections: collectionSummaries(req.user.id, intId(req.query.productId)) });
});

app.post('/api/collections', requireUser, (req, res) => {
  const name = cleanName(req.body?.name);
  if (!name) return res.status(400).json({ error: 'Give your collection a name' });
  const ids = [].concat(req.body?.productIds || []).map(intId).filter(Boolean);
  const id = tx(() => {
    const { lastInsertRowid } = db.prepare('INSERT INTO collections (user_id, name, created_at) VALUES (?, ?, ?)').run(req.user.id, name, Date.now());
    const add = db.prepare('INSERT OR IGNORE INTO collection_items (collection_id, product_id, added_at) VALUES (?, ?, ?)');
    ids.forEach((pid, i) => {
      if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(pid)) return;
      ensureSaved(req.user.id, pid);
      add.run(lastInsertRowid, pid, Date.now() - i);
    });
    return Number(lastInsertRowid);
  });
  res.status(201).json({ collection: collectionSummaries(req.user.id).find((c) => c.id === id), savedCount: savedCount(req.user.id) });
});

app.get('/api/collections/:cid', requireUser, ownCollection, (req, res) => {
  const items = db.prepare(`${PRODUCT_SQL} JOIN collection_items ci ON ci.product_id = p.id WHERE ci.collection_id = ? ORDER BY ci.added_at DESC`)
    .all(req.collection.id).map(toProduct);
  res.json({ collection: { id: req.collection.id, name: req.collection.name, count: items.length }, items: withFlags(req.user, items) });
});

app.patch('/api/collections/:cid', requireUser, ownCollection, (req, res) => {
  const name = cleanName(req.body?.name);
  if (!name) return res.status(400).json({ error: 'Name cannot be empty' });
  db.prepare('UPDATE collections SET name = ? WHERE id = ?').run(name, req.collection.id);
  res.json({ ok: true, name });
});

app.delete('/api/collections/:cid', requireUser, ownCollection, (req, res) => {
  db.prepare('DELETE FROM collections WHERE id = ?').run(req.collection.id);
  res.json({ ok: true });
});

app.put('/api/collections/:cid/items/:id', requireUser, ownCollection, requireProduct, (req, res) => {
  tx(() => {
    ensureSaved(req.user.id, req.productId);
    db.prepare('INSERT OR IGNORE INTO collection_items (collection_id, product_id, added_at) VALUES (?, ?, ?)').run(req.collection.id, req.productId, Date.now());
  });
  res.json({ ok: true, savedCount: savedCount(req.user.id) });
});

app.delete('/api/collections/:cid/items/:id', requireUser, ownCollection, requireProduct, (req, res) => {
  db.prepare('DELETE FROM collection_items WHERE collection_id = ? AND product_id = ?').run(req.collection.id, req.productId);
  res.json({ ok: true });
});

// ---------- cart + orders (no online payment: the store confirms on WhatsApp) ----------
const STORE_WHATSAPP = '919446437399';
const ORDER_STATUSES = ['new', 'confirmed', 'completed', 'cancelled'];
const MAX_QTY = 20;

// Price for a product/variant pair right now; null if that variant no longer exists.
function priceOf(p, variant) {
  if (!p.variants.length) return variant ? null : { price: p.price, mrp: p.mrp };
  const v = p.variants.find((x) => x.name === variant);
  return v ? { price: v.price, mrp: v.mrp } : null;
}

function cartFor(uid) {
  const rows = db.prepare('SELECT product_id, variant, qty FROM cart_items WHERE user_id = ? ORDER BY added_at DESC').all(uid);
  const items = rows.map((r) => {
    const p = getProduct(r.product_id);
    const pr = p && priceOf(p, r.variant);
    return {
      productId: r.product_id, variant: r.variant, qty: r.qty,
      name: p.name, image: p.image, variantLabel: p.variantLabel, inStock: p.inStock,
      available: Boolean(pr) && p.inStock,
      price: pr?.price ?? p.price, mrp: pr?.mrp ?? p.mrp,
    };
  });
  const ok = items.filter((i) => i.available);
  return {
    items,
    count: items.reduce((n, i) => n + i.qty, 0),
    subtotal: ok.reduce((n, i) => n + i.price * i.qty, 0),
    mrpTotal: ok.reduce((n, i) => n + i.mrp * i.qty, 0),
  };
}
const cartCount = (uid) => db.prepare('SELECT COALESCE(SUM(qty), 0) AS n FROM cart_items WHERE user_id = ?').get(uid).n;

function cartTarget(req, res) {
  const pid = intId(req.body?.productId);
  const p = pid && getProduct(pid);
  if (!p) { res.status(404).json({ error: 'Item not found' }); return null; }
  const variant = String(req.body?.variant || '');
  if (!priceOf(p, variant)) { res.status(400).json({ error: p.variants.length ? `Choose a ${p.variantLabel.toLowerCase() || 'variant'}` : 'Unknown option' }); return null; }
  return { p, variant };
}

app.get('/api/cart', requireUser, (req, res) => res.json(cartFor(req.user.id)));

app.post('/api/cart', requireUser, (req, res) => {
  const t = cartTarget(req, res);
  if (!t) return;
  if (!t.p.inStock) return res.status(400).json({ error: 'This piece is out of stock right now' });
  const add = Math.max(1, Math.min(MAX_QTY, intId(req.body?.qty) || 1));
  db.prepare(`INSERT INTO cart_items (user_id, product_id, variant, qty, added_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, product_id, variant) DO UPDATE SET qty = MIN(${MAX_QTY}, qty + excluded.qty)`).run(req.user.id, t.p.id, t.variant, add, Date.now());
  bumpStat(req, 'cart_add', t.p.id);
  res.json({ count: cartCount(req.user.id) });
});

app.patch('/api/cart', requireUser, (req, res) => {
  const pid = intId(req.body?.productId);
  const variant = String(req.body?.variant || '');
  const qty = Math.max(0, Math.min(MAX_QTY, Math.round(Number(req.body?.qty)) || 0));
  if (!pid) return res.status(400).json({ error: 'Item not found' });
  if (qty === 0) db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?').run(req.user.id, pid, variant);
  else db.prepare('UPDATE cart_items SET qty = ? WHERE user_id = ? AND product_id = ? AND variant = ?').run(qty, req.user.id, pid, variant);
  res.json(cartFor(req.user.id));
});

function normaliseWhatsApp(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0') && d.length === 11) d = '91' + d.slice(1);
  if (/^[6-9]\d{9}$/.test(d)) d = '91' + d; // Indian mobile without country code
  return /^\d{10,15}$/.test(d) ? '+' + d : null;
}

const orderRef = (id) => `SCO-${String(id).padStart(5, '0')}`;

function orderView(o, { forAdmin = false } = {}) {
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id).map((i) => ({
    productId: i.product_id, name: i.name, variant: i.variant, variantLabel: i.variant_label, image: i.image, price: i.price, mrp: i.mrp, qty: i.qty,
  }));
  const events = db.prepare('SELECT status, at FROM order_events WHERE order_id = ? ORDER BY at').all(o.id);
  const view = {
    id: o.id, ref: orderRef(o.id), name: o.name, whatsapp: o.whatsapp, address: o.address, note: o.note,
    status: o.status, total: o.total, createdAt: o.created_at, updatedAt: o.updated_at, items,
    mrpTotal: items.reduce((n, i) => n + i.mrp * i.qty, 0),
    count: items.reduce((n, i) => n + i.qty, 0),
    events: events.length ? events : [{ status: 'new', at: o.created_at }],
  };
  if (forAdmin) {
    const u = o.user_id && db.prepare('SELECT name, email FROM users WHERE id = ?').get(o.user_id);
    view.account = u ? { name: u.name, email: u.email } : null;
  }
  return view;
}

// ---------- WhatsApp alert to the store owner ----------
// Providers: "callmebot" (free, for a personal number), "meta" (WhatsApp Business Cloud API), or "log" (print only, for testing).
const NOTIFY = {
  provider: (process.env.WHATSAPP_NOTIFY || '').toLowerCase(),
  to: (process.env.OWNER_WHATSAPP || '919446437399').replace(/\D/g, ''),
  callmebotKey: process.env.CALLMEBOT_APIKEY || '',
  metaToken: process.env.WHATSAPP_TOKEN || '',
  metaPhoneId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  metaTemplate: process.env.WHATSAPP_TEMPLATE || '',
  metaLang: process.env.WHATSAPP_TEMPLATE_LANG || 'en',
  metaVersion: process.env.WHATSAPP_API_VERSION || 'v26.0',
  metaBase: (process.env.WHATSAPP_API_BASE || 'https://graph.facebook.com').replace(/\/$/, ''),
};
const notifyReady = () => (NOTIFY.provider === 'log')
  || (NOTIFY.provider === 'callmebot' && NOTIFY.callmebotKey && NOTIFY.to)
  || (NOTIFY.provider === 'meta' && NOTIFY.metaToken && NOTIFY.metaPhoneId && NOTIFY.to);

function orderAlertText(o) {
  const lines = o.items.map((i) => `• ${i.name}${i.variant ? ` (${i.variant})` : ''} × ${i.qty} = ₹${(i.price * i.qty).toLocaleString('en-IN')}`);
  return [
    `🛍️ New order ${o.ref} — ₹${o.total.toLocaleString('en-IN')}`,
    ...lines,
    `Customer: ${o.name} · WhatsApp ${o.whatsapp}`,
    `Address: ${o.address}`,
    o.note ? `Note: ${o.note}` : '',
    `Open: ${BASE_URL}/order?id=${o.id}`,
  ].filter(Boolean).join('\n');
}

async function notifyOwner(o) {
  if (!notifyReady()) return { sent: false, reason: 'not configured' };
  const text = orderAlertText(o);
  try {
    if (NOTIFY.provider === 'log') {
      console.log(`[whatsapp alert → +${NOTIFY.to}]\n${text}`);
    } else if (NOTIFY.provider === 'callmebot') {
      const url = `https://api.callmebot.com/whatsapp.php?${new URLSearchParams({ phone: '+' + NOTIFY.to, text, apikey: NOTIFY.callmebotKey })}`;
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      const body = await r.text();
      if (!r.ok || /error|invalid|not/i.test(body.slice(0, 300)) && !/queued|sent/i.test(body)) throw new Error(`CallMeBot: ${r.status} ${body.replace(/<[^>]+>/g, ' ').trim().slice(0, 160)}`);
    } else if (NOTIFY.provider === 'meta') {
      // Template params go on one line; 'hello_world' (Meta's sample) takes no params.
      const oneLine = text.replace(/\s*\n\s*/g, ' · ').replace(/\s{2,}/g, ' ').slice(0, 1000);
      const message = NOTIFY.metaTemplate
        ? { type: 'template', template: { name: NOTIFY.metaTemplate, language: { code: NOTIFY.metaLang },
            ...(NOTIFY.metaTemplate === 'hello_world' ? {} : { components: [{ type: 'body', parameters: [{ type: 'text', text: oneLine }] }] }) } }
        : { type: 'text', text: { body: text } };
      const r = await fetch(`${NOTIFY.metaBase}/${NOTIFY.metaVersion}/${NOTIFY.metaPhoneId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${NOTIFY.metaToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '+' + NOTIFY.to, ...message }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error(`WhatsApp Cloud API: ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
    return { sent: true };
  } catch (err) {
    console.error(`WhatsApp alert for ${o.ref} failed:`, err.message);
    return { sent: false, reason: err.message };
  }
}

const orderLimit = [
  rateLimit('orders-hour', { max: 5, windowMs: 60 * 60_000, key: byUser, message: 'You have placed several orders recently — please wait a while, or message us on WhatsApp.' }),
  rateLimit('orders-day', { max: 15, windowMs: 24 * 60 * 60_000, key: byUser, message: 'Daily order limit reached — please message us on WhatsApp.' }),
];
app.post('/api/orders', requireUser, ...orderLimit, (req, res) => {
  const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const whatsapp = normaliseWhatsApp(req.body?.whatsapp);
  const address = String(req.body?.address || '').trim().slice(0, 600);
  const note = String(req.body?.note || '').trim().slice(0, 500);
  const errors = [];
  if (!name) errors.push('Enter your name');
  if (!whatsapp) errors.push('Enter a valid WhatsApp number');
  if (address.length < 10) errors.push('Enter your full address with PIN code');
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });

  const cart = cartFor(req.user.id);
  if (!cart.items.length) return res.status(400).json({ error: 'Your cart is empty' });
  const gone = cart.items.filter((i) => !i.available);
  if (gone.length) return res.status(409).json({ error: `Remove unavailable items first: ${gone.map((i) => i.name).join(', ')}` });

  const now = Date.now();
  const id = tx(() => {
    const { lastInsertRowid } = db.prepare('INSERT INTO orders (user_id, name, whatsapp, address, note, status, total, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.user.id, name, whatsapp, address, note, 'new', cart.subtotal, now, now);
    const add = db.prepare('INSERT INTO order_items (order_id, product_id, name, variant, variant_label, image, price, mrp, qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const i of cart.items) add.run(lastInsertRowid, i.productId, i.name, i.variant, i.variantLabel || '', i.image, i.price, i.mrp, i.qty);
    db.prepare('INSERT INTO order_events (order_id, status, at) VALUES (?, ?, ?)').run(lastInsertRowid, 'new', now);
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    return Number(lastInsertRowid);
  });
  const order = orderView(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
  notifyOwner(order); // fire-and-forget: the shopper never waits on WhatsApp
  const lines = order.items.map((i) => `• ${i.name}${i.variant ? ` (${i.variant})` : ''} × ${i.qty} — ₹${(i.price * i.qty).toLocaleString('en-IN')}`);
  const text = [`Hello Saraswathi Cloth, I placed order ${order.ref}:`, ...lines, `Total: ₹${order.total.toLocaleString('en-IN')}`, `Name: ${order.name}`, `Address: ${order.address}`].join('\n');
  res.status(201).json({ order, whatsappUrl: `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(text)}` });
});

// One order in full — its buyer or an admin.
app.get('/api/orders/:oid', requireUser, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(intId(req.params.oid));
  const admin = isAdmin(req.user);
  if (!o || (o.user_id !== req.user.id && !admin)) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: orderView(o, { forAdmin: admin }), isAdmin: admin });
});

app.get('/api/orders', requireUser, (req, res) => {
  res.json({ orders: db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.user.id).map(orderView) });
});

app.get('/api/admin/orders', requireUser, requireAdmin, (req, res) => {
  const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : null;
  const rows = status
    ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC LIMIT 200').all(status)
    : db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all();
  res.json({ orders: rows.map((o) => orderView(o, { forAdmin: true })) });
});

app.patch('/api/admin/orders/:oid', requireUser, requireAdmin, (req, res) => {
  const id = intId(req.params.oid);
  const status = req.body?.status;
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
  const cur = db.prepare('SELECT status FROM orders WHERE id = ?').get(id);
  if (!cur) return res.status(404).json({ error: 'Order not found' });
  if (cur.status !== status) {
    const now = Date.now();
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
    db.prepare('INSERT INTO order_events (order_id, status, at) VALUES (?, ?, ?)').run(id, status, now);
  }
  res.json({ order: orderView(db.prepare('SELECT * FROM orders WHERE id = ?').get(id), { forAdmin: true }) });
});

app.post('/api/admin/notify-test', requireUser, requireAdmin, async (_req, res) => {
  if (!notifyReady()) return res.status(400).json({ error: 'WhatsApp alerts are not set up yet' });
  const demo = { id: 0, ref: 'SCO-TEST', total: 1234, name: 'Test customer', whatsapp: '+910000000000', address: 'This is a test alert from your website', note: '', items: [{ name: 'Sample item', variant: '', qty: 1, price: 1234 }] };
  const r = await notifyOwner(demo);
  r.sent ? res.json({ ok: true }) : res.status(502).json({ error: r.reason });
});

// ---------- admin ----------
const GENDERS = ['Women', 'Men', 'Kids', 'Unisex'];
const IMAGE_RE = /^(\/(art|uploads)\/[\w.-]+(\?[\w=&%.-]*)?|https:\/\/[^\s"'<>()]+)$/;

function cleanList(v, { lower = false, max = 15, len = 30 } = {}) {
  const arr = Array.isArray(v) ? v : csv(v);
  const out = [];
  for (let s of arr) {
    s = String(s).trim().replace(/\s+/g, lower ? '-' : ' ').slice(0, len);
    if (lower) s = s.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (s && !out.includes(s)) out.push(s);
  }
  return out.slice(0, max);
}

const money = (v) => (v === '' || v === null || v === undefined ? NaN : Math.round(Number(v)));
const okMoney = (n) => Number.isFinite(n) && n >= 0 && n <= 10_000_000;

function validateProduct(b = {}) {
  const errors = [];
  const name = String(b.name || '').trim().slice(0, 120);
  const description = String(b.description || '').trim().slice(0, 2000);
  const category = String(b.category || '').trim().slice(0, 40);
  const genders = [...new Set([].concat(b.genders || []))].filter((g) => GENDERS.includes(g));
  const image = String(b.image || '').trim();
  const variantLabel = String(b.variantLabel || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!name) errors.push('Name is required');
  if (!category) errors.push('Category is required');
  if (!genders.length) errors.push('Choose who it is for');
  if (!IMAGE_RE.test(image)) errors.push('Add an image (upload, https URL or illustration)');

  const variants = [];
  for (const v of [].concat(b.variants || []).slice(0, 30)) {
    const vName = String(v?.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const vPrice = money(v?.price);
    const vMrp = money(v?.mrp);
    if (!vName && !Number.isFinite(vPrice) && !Number.isFinite(vMrp)) continue; // empty row
    if (!vName) { errors.push('Every variant needs a name'); continue; }
    if (variants.some((x) => x.name.toLowerCase() === vName.toLowerCase())) { errors.push(`Variant “${vName}” is listed twice`); continue; }
    if (!okMoney(vPrice) || !okMoney(vMrp)) { errors.push(`Variant “${vName}” needs both a selling price and an original price`); continue; }
    if (vMrp < vPrice) { errors.push(`Variant “${vName}”: original price can't be lower than the selling price`); continue; }
    variants.push({ name: vName, price: vPrice, mrp: vMrp });
  }

  let price = money(b.price);
  let mrp = money(b.mrp);
  if (variants.length) {
    const cheapest = variants.reduce((x, y) => (y.price < x.price ? y : x));
    price = cheapest.price;
    mrp = cheapest.mrp;
  } else {
    if (!okMoney(price) || !okMoney(mrp)) errors.push('Enter both the selling price and the original price');
    else if (mrp < price) errors.push("Original price can't be lower than the selling price");
  }
  if (variants.length && !variantLabel) errors.push('Name the variant type, e.g. Size or Thickness');

  return {
    errors,
    data: {
      name, description, price, mrp, category, genders, image, variantLabel: variants.length ? variantLabel : '', variants,
      inStock: b.inStock === undefined ? true : Boolean(b.inStock),
      tags: cleanList(b.tags, { lower: true, len: 24 }),
      colors: cleanList(b.colors, { len: 24 }),
    },
  };
}

// ---------- analytics ----------
const DAY_MS = 864e5;
const IST_MS = 5.5 * 3600_000;
const istStart = (day) => Date.parse(`${day}T00:00:00Z`) - IST_MS; // ms at IST midnight of YYYY-MM-DD
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

app.get('/api/admin/analytics', requireUser, requireAdmin, (req, res) => {
  const today = istDay();
  const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 0; // 0 = all time
  const firstOrder = db.prepare('SELECT MIN(created_at) AS t FROM orders').get().t;
  const firstStat = db.prepare('SELECT MIN(day) AS d FROM daily_stats').get().d;
  const earliest = [firstOrder ? istDay(firstOrder) : null, firstStat].filter(Boolean).sort()[0] || today;
  const from = days ? addDays(today, -(days - 1)) : earliest;
  const span = Math.round((Date.parse(today) - Date.parse(from)) / DAY_MS) + 1;
  const prevFrom = addDays(from, -span);
  const t0 = istStart(from);
  const tPrev = istStart(prevFrom);
  const tEnd = istStart(addDays(today, 1));

  const orders = db.prepare('SELECT id, status, total, created_at FROM orders WHERE created_at >= ? AND created_at < ?').all(tPrev, tEnd);
  const cur = orders.filter((o) => o.created_at >= t0);
  const prev = orders.filter((o) => o.created_at < t0);
  const items = db.prepare(`SELECT oi.order_id, oi.product_id, oi.name, oi.price, oi.qty, o.status, o.created_at, p.category, p.in_stock
    FROM order_items oi JOIN orders o ON o.id = oi.order_id LEFT JOIN products p ON p.id = oi.product_id
    WHERE o.created_at >= ? AND o.created_at < ?`).all(t0, tEnd);
  const counted = (o) => o.status !== 'cancelled';
  const stat = (metric, a, b) => db.prepare('SELECT COALESCE(SUM(n), 0) AS n FROM daily_stats WHERE metric = ? AND day >= ? AND day <= ?').get(metric, a, b).n;
  const newUsers = (a, b) => db.prepare('SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ?').get(a, b).n;
  const summary = (list, a, b, ta, tb) => {
    const ok = list.filter(counted);
    const revenue = ok.reduce((n, o) => n + o.total, 0);
    return { revenue, orders: ok.length, aov: ok.length ? Math.round(revenue / ok.length) : 0, cancelled: list.length - ok.length,
      visits: stat('pageview', a, b), productViews: stat('product_view', a, b), cartAdds: stat('cart_add', a, b), newShoppers: newUsers(ta, tb) };
  };
  const totals = summary(cur, from, today, t0, tEnd);
  totals.itemsSold = items.filter(counted).reduce((n, i) => n + i.qty, 0);
  const previous = summary(prev, prevFrom, addDays(from, -1), tPrev, t0);

  // daily series
  const byDay = new Map();
  for (let d = from; d <= today; d = addDays(d, 1)) byDay.set(d, { day: d, revenue: 0, orders: 0, visits: 0, productViews: 0 });
  for (const o of cur.filter(counted)) { const r = byDay.get(istDay(o.created_at)); if (r) { r.revenue += o.total; r.orders += 1; } }
  for (const r of db.prepare("SELECT day, metric, SUM(n) AS n FROM daily_stats WHERE day >= ? AND day <= ? AND metric IN ('pageview', 'product_view') GROUP BY day, metric").all(from, today)) {
    const row = byDay.get(r.day); if (row) row[r.metric === 'pageview' ? 'visits' : 'productViews'] = r.n;
  }

  const statusCounts = { new: 0, confirmed: 0, completed: 0, cancelled: 0 };
  for (const o of cur) statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;

  // per-product
  const views = new Map(db.prepare("SELECT ref, SUM(n) AS n FROM daily_stats WHERE metric = 'product_view' AND day >= ? AND day <= ? GROUP BY ref").all(from, today).map((r) => [r.ref, r.n]));
  const adds = new Map(db.prepare("SELECT ref, SUM(n) AS n FROM daily_stats WHERE metric = 'cart_add' AND day >= ? AND day <= ? GROUP BY ref").all(from, today).map((r) => [r.ref, r.n]));
  const saves = new Map(db.prepare('SELECT product_id, COUNT(*) AS n FROM saves GROUP BY product_id').all().map((r) => [r.product_id, r.n]));
  const inCarts = new Map(db.prepare('SELECT product_id, SUM(qty) AS n FROM cart_items GROUP BY product_id').all().map((r) => [r.product_id, r.n]));
  const products = db.prepare('SELECT id, name, category, image, in_stock FROM products').all();
  const sold = new Map();
  for (const i of items.filter(counted)) {
    const key = i.product_id ?? `x:${i.name}`;
    const r = sold.get(key) || { id: i.product_id, name: i.name, category: i.category || 'No longer in the shop', units: 0, revenue: 0 };
    r.units += i.qty; r.revenue += i.price * i.qty;
    sold.set(key, r);
  }
  const extra = (r) => ({ ...r, views: views.get(r.id) || 0, cartAdds: adds.get(r.id) || 0, saves: saves.get(r.id) || 0 });
  const topProducts = [...sold.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10).map(extra);

  const catMap = new Map();
  for (const r of sold.values()) { const c = catMap.get(r.category) || { category: r.category, units: 0, revenue: 0 }; c.units += r.units; c.revenue += r.revenue; catMap.set(r.category, c); }
  const categories = [...catMap.values()].sort((a, b) => b.revenue - a.revenue);

  const interest = products.filter((p) => !sold.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, inStock: p.in_stock === 1, views: views.get(p.id) || 0, saves: saves.get(p.id) || 0, cartAdds: adds.get(p.id) || 0, inCarts: inCarts.get(p.id) || 0 }))
    .filter((p) => p.views + p.saves + p.cartAdds + p.inCarts > 0)
    .sort((a, b) => (b.saves * 3 + b.cartAdds * 3 + b.inCarts * 2 + b.views) - (a.saves * 3 + a.cartAdds * 3 + a.inCarts * 2 + a.views)).slice(0, 8);
  const outOfStock = products.filter((p) => p.in_stock === 0)
    .map((p) => ({ id: p.id, name: p.name, views: views.get(p.id) || 0, saves: saves.get(p.id) || 0, inCarts: inCarts.get(p.id) || 0 }))
    .sort((a, b) => (b.saves + b.inCarts + b.views) - (a.saves + a.inCarts + a.views));

  const offerRows = db.prepare('SELECT * FROM offers ORDER BY position, id').all().map((o) => {
    const ids = new Set(db.prepare('SELECT product_id FROM offer_products WHERE offer_id = ?').all(o.id).map((r) => r.product_id));
    const its = items.filter((i) => counted(i) && ids.has(i.product_id));
    return { id: o.id, title: o.title, live: isLive(o), products: ids.size, units: its.reduce((n, i) => n + i.qty, 0), revenue: its.reduce((n, i) => n + i.price * i.qty, 0),
      orders: new Set(its.map((i) => i.order_id)).size, views: [...ids].reduce((n, id) => n + (views.get(id) || 0), 0) };
  });

  const weekdays = [0, 0, 0, 0, 0, 0, 0]; // Mon..Sun, IST
  for (const o of cur.filter(counted)) weekdays[(new Date(o.created_at + IST_MS).getUTCDay() + 6) % 7] += 1;

  res.json({ range: { from, to: today, days: span, prevFrom }, trackingSince: firstStat, totals, previous, series: [...byDay.values()],
    status: statusCounts, topProducts, categories, offers: offerRows, interest, outOfStock, weekdays });
});

app.get('/api/admin/stats', requireUser, requireAdmin, (_req, res) => {
  const n = (sql) => db.prepare(sql).get().n;
  res.json({
    products: n('SELECT COUNT(*) AS n FROM products'),
    users: n('SELECT COUNT(*) AS n FROM users'),
    outOfStock: n('SELECT COUNT(*) AS n FROM products WHERE in_stock = 0'),
    newOrders: n("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'"),
    liveOffers: db.prepare('SELECT * FROM offers').all().filter((o) => isLive(o)).length,
    whatsappAlerts: notifyReady() ? NOTIFY.provider : null,
    saves: n('SELECT COUNT(*) AS n FROM saves'),
    collections: n('SELECT COUNT(*) AS n FROM collections'),
    storageTemporary: STORAGE_TEMPORARY,
  });
});

app.post('/api/admin/products', requireUser, requireAdmin, (req, res) => {
  const { errors, data: d } = validateProduct(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });
  const now = Date.now();
  const { lastInsertRowid } = db.prepare(`INSERT INTO products (name, description, price, mrp, category, gender, genders, variant_label, variants, tags, colors, sizes, image, in_stock, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?)`).run(d.name, d.description, d.price, d.mrp, d.category, d.genders[0], JSON.stringify(d.genders), d.variantLabel, JSON.stringify(d.variants), JSON.stringify(d.tags), JSON.stringify(d.colors), d.image, d.inStock ? 1 : 0, now, now);
  res.status(201).json({ product: getProduct(Number(lastInsertRowid)) });
});

app.put('/api/admin/products/:id', requireUser, requireAdmin, requireProduct, (req, res) => {
  const { errors, data: d } = validateProduct(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });
  db.prepare(`UPDATE products SET name = ?, description = ?, price = ?, mrp = ?, category = ?, gender = ?, genders = ?, variant_label = ?, variants = ?, tags = ?, colors = ?, image = ?, in_stock = ?, updated_at = ? WHERE id = ?`)
    .run(d.name, d.description, d.price, d.mrp, d.category, d.genders[0], JSON.stringify(d.genders), d.variantLabel, JSON.stringify(d.variants), JSON.stringify(d.tags), JSON.stringify(d.colors), d.image, d.inStock ? 1 : 0, Date.now(), req.productId);
  res.json({ product: getProduct(req.productId) });
});

// Quick toggle from the admin table.
app.patch('/api/admin/products/:id/stock', requireUser, requireAdmin, requireProduct, (req, res) => {
  const inStock = Boolean(req.body?.inStock);
  db.prepare('UPDATE products SET in_stock = ?, updated_at = ? WHERE id = ?').run(inStock ? 1 : 0, Date.now(), req.productId);
  res.json({ product: getProduct(req.productId) });
});

app.delete('/api/admin/products/:id', requireUser, requireAdmin, requireProduct, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(req.productId);
  res.json({ ok: true });
});


// ---------- admin: offers ----------
function validateOffer(b = {}) {
  const errors = [];
  const title = String(b.title || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const label = String(b.label || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const badge = String(b.badge || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const description = String(b.description || '').trim().slice(0, 600);
  const image = String(b.image || '').trim();
  const startsAt = b.startDate ? dayStart(b.startDate) : null;
  const endsAt = b.endDate ? dayEnd(b.endDate) : null;
  if (!title) errors.push('Give the offer a title');
  if (image && !IMAGE_RE.test(image)) errors.push('Cover image must be an upload, an https link or an illustration');
  if (b.startDate && startsAt === null) errors.push('Start date is not valid');
  if (b.endDate && endsAt === null) errors.push('End date is not valid');
  if (startsAt && endsAt && endsAt < startsAt) errors.push('End date must be after the start date');
  const productIds = [...new Set([].concat(b.productIds || []).map(intId).filter(Boolean))].slice(0, 200);
  return { errors, data: { title, label, badge, description, image, startsAt, endsAt, active: b.active === undefined ? true : Boolean(b.active), productIds } };
}

function setOfferProducts(offerId, ids) {
  db.prepare('DELETE FROM offer_products WHERE offer_id = ?').run(offerId);
  const add = db.prepare('INSERT OR IGNORE INTO offer_products (offer_id, product_id, position) SELECT ?, id, ? FROM products WHERE id = ?');
  ids.forEach((pid, i) => add.run(offerId, i, pid));
}

function requireOffer(req, res, next) {
  const o = db.prepare('SELECT * FROM offers WHERE id = ?').get(intId(req.params.oid));
  if (!o) return res.status(404).json({ error: 'Offer not found' });
  req.offer = o;
  next();
}
const adminOffer = (id) => offerView(db.prepare('SELECT * FROM offers WHERE id = ?').get(id), { forAdmin: true });

app.get('/api/admin/offers', requireUser, requireAdmin, (_req, res) => {
  res.json({ offers: db.prepare('SELECT * FROM offers ORDER BY position, id').all().map((o) => offerView(o, { forAdmin: true })) });
});

app.post('/api/admin/offers', requireUser, requireAdmin, (req, res) => {
  const { errors, data: d } = validateOffer(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });
  const now = Date.now();
  const id = tx(() => {
    const pos = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM offers').get().n;
    const { lastInsertRowid } = db.prepare(`INSERT INTO offers (title, label, description, badge, image, active, position, starts_at, ends_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.title, d.label, d.description, d.badge, d.image, d.active ? 1 : 0, pos, d.startsAt, d.endsAt, now, now);
    setOfferProducts(Number(lastInsertRowid), d.productIds);
    return Number(lastInsertRowid);
  });
  res.status(201).json({ offer: adminOffer(id) });
});

app.put('/api/admin/offers/:oid', requireUser, requireAdmin, requireOffer, (req, res) => {
  const { errors, data: d } = validateOffer(req.body);
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });
  tx(() => {
    db.prepare(`UPDATE offers SET title = ?, label = ?, description = ?, badge = ?, image = ?, active = ?, starts_at = ?, ends_at = ?, updated_at = ? WHERE id = ?`)
      .run(d.title, d.label, d.description, d.badge, d.image, d.active ? 1 : 0, d.startsAt, d.endsAt, Date.now(), req.offer.id);
    setOfferProducts(req.offer.id, d.productIds);
  });
  res.json({ offer: adminOffer(req.offer.id) });
});

app.patch('/api/admin/offers/:oid', requireUser, requireAdmin, requireOffer, (req, res) => {
  if (req.body?.active !== undefined) db.prepare('UPDATE offers SET active = ?, updated_at = ? WHERE id = ?').run(req.body.active ? 1 : 0, Date.now(), req.offer.id);
  res.json({ offer: adminOffer(req.offer.id) });
});

// Add/remove products from the catalogue's bulk selection.
app.post('/api/admin/offers/:oid/products', requireUser, requireAdmin, requireOffer, (req, res) => {
  const add = [].concat(req.body?.add || []).map(intId).filter(Boolean);
  const remove = [].concat(req.body?.remove || []).map(intId).filter(Boolean);
  tx(() => {
    let pos = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM offer_products WHERE offer_id = ?').get(req.offer.id).n;
    const ins = db.prepare('INSERT OR IGNORE INTO offer_products (offer_id, product_id, position) SELECT ?, id, ? FROM products WHERE id = ?');
    for (const pid of add) ins.run(req.offer.id, pos++, pid);
    const del = db.prepare('DELETE FROM offer_products WHERE offer_id = ? AND product_id = ?');
    for (const pid of remove) del.run(req.offer.id, pid);
  });
  res.json({ offer: adminOffer(req.offer.id) });
});

app.post('/api/admin/offers-order', requireUser, requireAdmin, (req, res) => {
  const ids = [].concat(req.body?.ids || []).map(intId).filter(Boolean);
  tx(() => { const up = db.prepare('UPDATE offers SET position = ? WHERE id = ?'); ids.forEach((id, i) => up.run(i, id)); });
  res.json({ ok: true });
});

app.delete('/api/admin/offers/:oid', requireUser, requireAdmin, requireOffer, (req, res) => {
  db.prepare('DELETE FROM offers WHERE id = ?').run(req.offer.id);
  res.json({ ok: true });
});

const IMAGE_MAGIC = {
  png: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpeg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  gif: (b) => b.length > 6 && b.toString('ascii', 0, 4) === 'GIF8',
  webp: (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};
app.post(UPLOAD_PATH, requireUser, requireAdmin, rateLimit('upload', { max: 60, windowMs: 60 * 60_000, key: byUser }), express.json({ limit: '8mb' }), (req, res) => {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl || ''));
  if (!m) return res.status(400).json({ error: 'Upload a PNG, JPG, WEBP or GIF image' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) return res.status(400).json({ error: 'Image must be under 6 MB' });
  if (!IMAGE_MAGIC[m[1]](buf)) return res.status(400).json({ error: 'That file is not a valid image' });
  const file = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
  res.status(201).json({ url: `/uploads/${file}` });
});

// ---------- festive themes ----------
// Dates are compared in Indian time (the server may run in UTC).
const istDay = (t = Date.now()) => new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
const themeLive = (r, today = istDay()) => r.enabled === 1 && (!r.starts_on || r.starts_on <= today) && (!r.ends_on || r.ends_on >= today);
const themeView = (r) => ({ id: r.id, enabled: r.enabled === 1, startsOn: r.starts_on || '', endsOn: r.ends_on || '', message: r.message, effects: r.effects === 1, live: themeLive(r), updatedAt: r.updated_at });
function activeThemes() {
  return db.prepare('SELECT * FROM themes WHERE enabled = 1 ORDER BY updated_at DESC').all().filter((r) => themeLive(r))
    .map((r) => ({ id: r.id, message: r.message, effects: r.effects === 1 }));
}

app.get('/api/admin/themes', requireUser, requireAdmin, (_req, res) => {
  res.json({ themes: db.prepare('SELECT * FROM themes').all().filter((r) => THEME_IDS.has(r.id)).map(themeView), today: istDay() });
});

app.put('/api/admin/themes/:tid', requireUser, requireAdmin, (req, res) => {
  const id = req.params.tid;
  if (!THEME_IDS.has(id)) return res.status(404).json({ error: 'Unknown theme' });
  const b = req.body || {};
  const date = (v) => {
    if (v === '' || v == null) return null;
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Error('Dates must be valid (YYYY-MM-DD)');
    return v;
  };
  let startsOn, endsOn;
  try { startsOn = date(b.startsOn); endsOn = date(b.endsOn); } catch (e) { return res.status(400).json({ error: e.message }); }
  if (startsOn && endsOn && endsOn < startsOn) return res.status(400).json({ error: 'The end date is before the start date' });
  const message = String(b.message ?? '').trim().slice(0, 120);
  db.prepare(`INSERT INTO themes (id, enabled, starts_on, ends_on, message, effects, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled, starts_on = excluded.starts_on, ends_on = excluded.ends_on,
      message = excluded.message, effects = excluded.effects, updated_at = excluded.updated_at`)
    .run(id, b.enabled ? 1 : 0, startsOn, endsOn, message, b.effects === false ? 0 : 1, Date.now());
  res.json({ theme: themeView(db.prepare('SELECT * FROM themes WHERE id = ?').get(id)) });
});

// ---------- auth ----------
app.get('/api/me', (req, res) => {
  if (req.query.visit === '1') bumpStat(req, 'pageview');
  res.json({
    user: publicUser(req.user),
    isAdmin: isAdmin(req.user),
    savedCount: req.user ? savedCount(req.user.id) : 0,
    cartCount: req.user ? cartCount(req.user.id) : 0,
    googleEnabled: GOOGLE_ENABLED,
    devLogin: DEV_LOGIN,
    themes: activeThemes(),
  });
});

app.post('/api/logout', (req, res) => {
  const sid = parseCookies(req).sid;
  if (sid) db.prepare('DELETE FROM sessions WHERE token = ?').run(sha(sid));
  setCookie(res, 'sid', '', { maxAge: 0 });
  res.json({ ok: true });
});

app.get('/auth/google', (req, res) => {
  const next = safeNext(req.query.next);
  if (!GOOGLE_ENABLED) return res.redirect(DEV_LOGIN ? `/auth/dev?next=${encodeURIComponent(next)}` : '/?auth=unavailable');
  const state = crypto.randomBytes(16).toString('base64url');
  setCookie(res, 'oauth_state', JSON.stringify({ state, next }), { maxAge: 600 });
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

app.get('/auth/google/callback', async (req, res) => {
  let saved = null;
  try { saved = JSON.parse(parseCookies(req).oauth_state || ''); } catch { /* missing */ }
  setCookie(res, 'oauth_state', '', { maxAge: 0 });
  if (!GOOGLE_ENABLED || !saved?.state || saved.state !== req.query.state || !req.query.code) return res.redirect('/?auth=failed');
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    const tok = await tokenRes.json();
    if (!tokenRes.ok || !tok.access_token) throw new Error(tok.error_description || tok.error || 'token exchange failed');
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${tok.access_token}` } });
    const info = await infoRes.json();
    if (!infoRes.ok || !info.sub || !info.email || info.email_verified === false) throw new Error('could not read Google profile');
    const user = upsertUser({ sub: `google:${info.sub}`, email: info.email, name: info.name, avatar: info.picture });
    createSession(res, user.id);
    res.redirect(safeNext(saved.next));
  } catch (err) {
    console.error('Google sign-in failed:', err.message);
    res.redirect('/?auth=failed');
  }
});

// Development-only sign-in (no Google credentials needed).
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
app.get('/auth/dev', (req, res) => {
  if (!DEV_LOGIN) return res.status(404).send('Not found');
  const next = escHtml(safeNext(req.query.next));
  res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dev sign-in · Saraswathi Cloth</title><link rel="stylesheet" href="/css/style.css"></head>
<body class="dev-login"><main class="dev-card">
<h1>Developer sign-in</h1>
<p>Google sign-in isn't configured yet, so you can test with any email. <b>${escHtml(ADMIN_EMAILS[0] || 'an admin email')}</b> is treated as an admin.</p>
<form method="post" action="/auth/dev">
<input type="hidden" name="next" value="${next}">
<label>Name<input name="name" value="Guest Shopper" required maxlength="60"></label>
<label>Email<input name="email" type="email" value="shopper@example.com" required maxlength="120"></label>
<button class="btn btn-primary" type="submit">Continue</button>
</form>
<p class="muted">Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env to switch to real Google sign-in.</p>
</main></body></html>`);
});
app.post('/auth/dev', express.urlencoded({ extended: false }), (req, res) => {
  if (!DEV_LOGIN) return res.status(404).send('Not found');
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.redirect('/auth/dev');
  const user = upsertUser({ sub: `dev:${email}`, email, name: String(req.body.name || '').trim().slice(0, 60) || email.split('@')[0] });
  createSession(res, user.id);
  res.redirect(safeNext(req.body.next));
});

// ---------- health check (for the host) ----------
app.get('/healthz', (_req, res) => { db.prepare('SELECT 1').get(); res.type('text').send('ok'); });

// ---------- art + static ----------
app.get('/art/:file', (req, res) => {
  const kind = String(req.params.file).replace(/\.svg$/, '');
  if (!ART_KINDS.includes(kind)) return res.status(404).end();
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(garmentSvg(kind, req.query));
});
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  // Always revalidate code and pages so updates show up immediately (ETags keep this cheap).
  setHeaders: (res, file) => { if (/\.(html|js|css)$/.test(file)) res.set('Cache-Control', 'no-cache'); },
}));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((_req, res) => res.status(404).sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Something went wrong' });
});

// Close the database cleanly when the host restarts or redeploys the app.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { db.close(); } catch { /* already closed */ } process.exit(0); });

app.listen(PORT, () => {
  console.log(`WhatsApp order alerts: ${notifyReady() ? `${NOTIFY.provider} → +${NOTIFY.to}` : 'off (set WHATSAPP_NOTIFY in .env)'}`);
  console.log(`Saraswathi Cloth running at ${BASE_URL}`);
  console.log(GOOGLE_ENABLED ? `Google sign-in: enabled (redirect URI ${REDIRECT_URI})` : 'Google sign-in: NOT configured — set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env');
  if (DEV_LOGIN) console.log('Developer test sign-in is ON at /auth/dev (DEV_LOGIN=1)');
  console.log(`Admins: ${ADMIN_EMAILS.join(', ') || '(none — set ADMIN_EMAILS)'}`);
  console.log(`Data folder: ${DATA_DIR}`);
  if (STORAGE_TEMPORARY) console.warn('WARNING: no Railway volume is attached. Orders, carts, accounts and photos will be WIPED on every redeploy. Attach a volume to this service (any mount path works).');
});
