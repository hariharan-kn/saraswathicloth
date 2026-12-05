import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Where the database and uploaded photos live. On Railway, use the attached volume wherever it is
// mounted (Railway sets RAILWAY_VOLUME_MOUNT_PATH), so a different mount path can't silently lose data.
const RAILWAY_VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH || '';
export const DATA_DIR = RAILWAY_VOLUME || process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
// On Railway without a volume, everything is wiped on each redeploy.
export const STORAGE_TEMPORARY = Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) && !RAILWAY_VOLUME;
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'store.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  avatar TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL,
  category TEXT NOT NULL,
  gender TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  sizes TEXT NOT NULL DEFAULT '[]',
  image TEXT NOT NULL,
  in_stock INTEGER NOT NULL DEFAULT 1,
  genders TEXT NOT NULL DEFAULT '[]',
  mrp INTEGER NOT NULL DEFAULT 0,
  variant_label TEXT NOT NULL DEFAULT '',
  variants TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);


CREATE TABLE IF NOT EXISTS saves (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL DEFAULT 1,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product_id, variant)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  address TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  total INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT '',
  variant_label TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL,
  mrp INTEGER NOT NULL,
  qty INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS order_events (
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  starts_at INTEGER,
  ends_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS offer_products (
  offer_id INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (offer_id, product_id)
);

CREATE TABLE IF NOT EXISTS themes (
  id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  starts_on TEXT,
  ends_on TEXT,
  message TEXT NOT NULL DEFAULT '',
  effects INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_stats (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  ref INTEGER NOT NULL DEFAULT 0,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric, ref)
);

CREATE TABLE IF NOT EXISTS collection_items (
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (collection_id, product_id)
);
`);

// Migrations for databases created by earlier versions.
const productCols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
if (!productCols.includes('in_stock')) db.exec('ALTER TABLE products ADD COLUMN in_stock INTEGER NOT NULL DEFAULT 1');
db.exec('DROP TABLE IF EXISTS likes');
const orderItemCols = db.prepare('PRAGMA table_info(order_items)').all().map((c) => c.name);
if (orderItemCols.length && !orderItemCols.includes('variant_label')) db.exec("ALTER TABLE order_items ADD COLUMN variant_label TEXT NOT NULL DEFAULT ''");
for (const [col, def] of [['genders', "TEXT NOT NULL DEFAULT '[]'"], ['mrp', 'INTEGER NOT NULL DEFAULT 0'], ['variant_label', "TEXT NOT NULL DEFAULT ''"], ['variants', "TEXT NOT NULL DEFAULT '[]'"]]) {
  if (!productCols.includes(col)) db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
}

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const art = (kind, c) => `/art/${kind}.svg?` + new URLSearchParams(c).toString();

const SEED = [
  ['Kanchipuram Pure Silk Saree', 'Women', 'Sarees', 18500, ['silk', 'kanchipuram', 'wedding', 'zari', 'festive'], ['Maroon', 'Gold'], ['Free size'],
    'A heirloom-weight Kanchipuram silk in deep maroon, with a contrast temple border and a rich zari pallu. Made for weddings and the photographs that outlive them.',
    art('saree', { bg: 'f3e2cf', body: '8e1f2f', border: 'd2a23a', zari: 'f1d27a' })],
  ['Kerala Kasavu Saree', 'Women', 'Sarees', 3200, ['kasavu', 'cotton', 'onam', 'handloom', 'kerala'], ['Off-white', 'Gold'], ['Free size'],
    'The classic Kerala kasavu — soft off-white handloom cotton finished with a gleaming golden border. Light, breathable and made for Onam mornings.',
    art('kasavu', { bg: 'efe6d4', body: 'faf3e3', border: 'caa23c', zari: 'a97b1f' })],
  ['Chettinad Cotton Saree', 'Women', 'Sarees', 1850, ['cotton', 'chettinad', 'daily-wear', 'handloom'], ['Mustard', 'Indigo'], ['Free size'],
    'Crisp Chettinad cotton in warm mustard with a bold indigo border. Holds its drape all day and only gets softer with every wash.',
    art('saree', { bg: 'f1e4cf', body: 'd8892f', border: '2f3e6b', zari: 'f4e5c6' })],
  ['Madurai Sungudi Saree', 'Women', 'Sarees', 1450, ['cotton', 'sungudi', 'madurai', 'daily-wear'], ['Teal', 'Red'], ['Free size'],
    'Hand tie-dyed sungudi dots from Madurai on a cool teal cotton, edged in temple red. An everyday saree with a lot of heart.',
    art('saree', { bg: 'e9e6da', body: '2e6f6a', border: 'b8322f', zari: 'f6e7c8' })],
  ['Set Mundu — Mundum Neriyathum', 'Women', 'Sarees', 2600, ['kasavu', 'onam', 'kerala', 'festive', 'handloom'], ['Cream', 'Gold'], ['Free size'],
    'The traditional two-piece set mundu in cream handloom with a fine kasavu stripe. Pair with a green or red blouse for a timeless festive look.',
    art('kasavu', { bg: 'f2e9d6', body: 'f7efdc', border: 'b98d2c', zari: '8a6417' })],
  ['Kasavu Veshti', 'Men', 'Veshti & Mundu', 950, ['kasavu', 'kerala', 'onam', 'cotton'], ['White', 'Gold'], ['2 m', '4 m'],
    'A clean white mundu with a golden kasavu border — the easiest way to look your best at Onam sadya or a temple visit.',
    art('veshti', { bg: 'ece4d2', body: 'fdf9ef', border: 'c9a227', zari: 'a07a1c' })],
  ['Pattu Veshti with Jari Border', 'Men', 'Veshti & Mundu', 2400, ['silk', 'zari', 'wedding', 'festive', 'pongal'], ['Ivory', 'Gold'], ['2 m', '4 m'],
    'Silk veshti in ivory with a broad jari border. Pairs with a silk shirt and angavastram for weddings and Pongal celebrations.',
    art('veshti', { bg: 'f0e3cc', body: 'f6ecd6', border: 'b8862b', zari: 'f3d98b' })],
  ['Handloom Cotton Veshti', 'Men', 'Veshti & Mundu', 650, ['cotton', 'daily-wear', 'handloom'], ['White', 'Green'], ['2 m', '4 m'],
    'Everyday handloom veshti in soft cotton with a slim leaf-green border. Cool on the hottest afternoons.',
    art('veshti', { bg: 'e6e8da', body: 'ffffff', border: '3d5a3a', zari: 'a9bf93' })],
  ['Linen Kurta — Turmeric', 'Men', 'Kurtas', 1650, ['linen', 'festive', 'pongal'], ['Turmeric'], ['S', 'M', 'L', 'XL'],
    'A sunny turmeric linen kurta with a mandarin collar and hand-embroidered placket. Festive without trying too hard.',
    art('kurta', { bg: 'f2e3c8', body: 'e0a43a', border: '7a3b1d', zari: 'f6dc9c' })],
  ['Silk Jubba — Ivory', 'Men', 'Kurtas', 2800, ['silk', 'wedding', 'festive'], ['Ivory', 'Gold'], ['M', 'L', 'XL', 'XXL'],
    'Tussar-finish silk jubba in ivory with gold-thread detailing at the collar and hem. Made to be worn with a pattu veshti.',
    art('kurta', { bg: 'efe5d3', body: 'f2e8d2', border: 'c9a227', zari: '8a6417' })],
  ['Block-print Cotton Kurti', 'Women', 'Kurtas', 1100, ['cotton', 'block-print', 'daily-wear'], ['Indigo', 'Cream'], ['S', 'M', 'L', 'XL'],
    'Hand block-printed indigo cotton kurti with a cream placket. Throw it on over leggings or jeans for an easy, cool day.',
    art('kurta', { bg: 'e4e3dc', body: '3b5f8a', border: 'f0d9a8', zari: 'c9a227' })],
  ['Handloom Linen Shirt — Sage', 'Men', 'Shirts', 1450, ['linen', 'handloom', 'daily-wear'], ['Sage'], ['S', 'M', 'L', 'XL', 'XXL'],
    'A relaxed handloom linen shirt in soft sage. Breathes beautifully in the coastal humidity.',
    art('shirt', { bg: 'e7e6d8', body: 'a9b99a', border: '5c6f4f', zari: 'efe6cf' })],
  ['Kerala Cotton Shirt — Off-white', 'Men', 'Shirts', 990, ['cotton', 'kerala', 'onam', 'daily-wear'], ['Off-white', 'Gold'], ['S', 'M', 'L', 'XL'],
    'Off-white cotton shirt with a fine golden piping on the pocket — made to match your kasavu mundu.',
    art('shirt', { bg: 'efe6d2', body: 'f6efdf', border: 'c9a227', zari: 'c9a227' })],
  ['Pattu Pavadai — Girls', 'Kids', 'Kids', 2200, ['silk', 'festive', 'pongal', 'onam', 'zari'], ['Green', 'Red'], ['2–3 y', '4–5 y', '6–7 y', '8–9 y'],
    'A bright silk pattu pavadai in parrot green with a red and gold border. Twirl-ready for Pongal, Onam and every family function.',
    art('pavadai', { bg: 'f2e4cf', body: '2f7d4f', border: 'b8322f', zari: 'd9b04a' })],
  ['Kids Kasavu Pavadai', 'Kids', 'Kids', 1400, ['kasavu', 'onam', 'kerala', 'cotton'], ['Cream', 'Gold'], ['2–3 y', '4–5 y', '6–7 y'],
    'Mini kasavu pavadai and blouse in soft cream cotton with a golden hem — a little Onam classic.',
    art('pavadai', { bg: 'efe6d4', body: 'f8f1e0', border: 'c9a227', zari: '9b7420' })],
  ['Kalamkari Dupatta', 'Women', 'Dupattas', 890, ['kalamkari', 'cotton', 'block-print'], ['Rust', 'Gold'], ['Free size'],
    'Hand-painted kalamkari on soft cotton in earthy rust tones. Lifts a plain kurta instantly.',
    art('dupatta', { bg: 'efe2d0', body: '8a3a2c', border: 'd9a441', zari: 'f3d79a' })],
  ['Kanjivaram Silk Dupatta', 'Women', 'Dupattas', 2100, ['silk', 'kanchipuram', 'zari', 'wedding'], ['Magenta', 'Gold'], ['Free size'],
    'A jewel-toned silk dupatta in magenta with a woven zari border and buttas. Wedding-season ready.',
    art('dupatta', { bg: 'f1e1d6', body: 'a3245a', border: 'd4a636', zari: 'f3d98b' })],
  ['Boys Silk Shirt & Veshti Set', 'Kids', 'Kids', 1600, ['silk', 'festive', 'pongal', 'wedding'], ['Cream', 'Gold'], ['2–3 y', '4–5 y', '6–7 y', '8–9 y'],
    'A matching silk shirt and veshti set for little ones, in cream with gold piping. Comes with a velcro waist for easy wear.',
    art('shirt', { bg: 'f2e6cf', body: 'f2e6c9', border: 'c9a227', zari: 'c9a227' })],
];

// ---- pricing helpers for sample data ----
const up50 = (n) => Math.ceil(n / 50) * 50;
const mrpFor = (price) => up50(price * 1.2);

// Sizes on the sample data become priced variants (e.g. a 4 m veshti costs more than a 2 m one).
function sampleVariants(price, sizes) {
  if (!sizes.length || (sizes.length === 1 && /free/i.test(sizes[0]))) return { label: '', variants: [] };
  const isMetres = sizes.every((x) => /\bm$/.test(x));
  const isAge = sizes.every((x) => /y$/.test(x));
  const variants = sizes.map((name, i) => {
    let p = price;
    if (isMetres) p = i === 0 ? price : up50(price * 1.8);
    else if (isAge) p = price + i * 100;
    else if (/^XXL$/i.test(name)) p = price + 100;
    return { name, price: p, mrp: mrpFor(p) };
  });
  return { label: isMetres ? 'Length' : isAge ? 'Age' : 'Size', variants };
}

function migrateVariants() {
  const bySeedName = new Map(SEED.map((p) => [p[0], p]));
  const rows = db.prepare('SELECT id, name, gender, price, sizes FROM products').all();
  const upd = db.prepare('UPDATE products SET genders = ?, mrp = ?, variant_label = ?, variants = ?, price = ? WHERE id = ?');
  tx(() => {
    for (const r of rows) {
      const sizes = JSON.parse(r.sizes || '[]');
      const seed = bySeedName.get(r.name);
      let label = '', variants = [], price = r.price, mrp = r.price; // your own products: no strike-through until you set one
      if (seed) {
        ({ label, variants } = sampleVariants(r.price, sizes));
        mrp = mrpFor(r.price);
      } else if (sizes.length && !(sizes.length === 1 && /free/i.test(sizes[0]))) {
        label = 'Size';
        variants = sizes.map((name) => ({ name, price: r.price, mrp: r.price }));
      }
      if (variants.length) { const min = variants.reduce((a, b) => (b.price < a.price ? b : a)); price = min.price; mrp = min.mrp; }
      upd.run(JSON.stringify([r.gender]), mrp, label, JSON.stringify(variants), price, r.id);
    }
  });
  console.log(`Migrated ${rows.length} products to variants + original price.`);
}

// Import the exported catalogue (scripts/export-catalogue.mjs) into an empty database.
function importCatalogue(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const cols = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  const insertAll = (table, rows) => {
    if (!rows?.length) return;
    const known = cols(table);
    for (const row of rows) {
      const keys = Object.keys(row).filter((k) => known.includes(k));
      db.prepare(`INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => row[k]));
    }
  };
  tx(() => {
    insertAll('products', data.products);
    insertAll('offers', data.offers);
    insertAll('offer_products', data.offerProducts);
  });
  console.log(`Imported catalogue: ${data.products?.length || 0} products, ${data.offers?.length || 0} offers.`);
}

export function seedIfEmpty() {
  const catalogue = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seed', 'catalogue.json');
  if (db.prepare("SELECT 1 FROM products WHERE genders = '[]' LIMIT 1").get()) migrateVariants();
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM products').get();
  if (n > 0) return;
  if (fs.existsSync(catalogue)) return importCatalogue(catalogue);
  const insert = db.prepare(`INSERT INTO products (name, gender, genders, category, price, mrp, variant_label, variants, tags, colors, sizes, description, image, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const now = Date.now();
  tx(() => {
    // Insert oldest first so ids roughly follow time; spread items ~3 days apart.
    SEED.slice().reverse().forEach((p, i) => {
      const t = now - (SEED.length - i) * 3 * 864e5;
      const [name, gender, category, price, tags, colors, sizes, description, image] = p;
      const { label, variants } = sampleVariants(price, sizes);
      const genders = name.startsWith('Silk Jubba') ? ['Men', 'Kids'] : [gender];
      insert.run(name, gender, JSON.stringify(genders), category, price, mrpFor(price), label, JSON.stringify(variants), JSON.stringify(tags), JSON.stringify(colors), '[]', description, image, t, t);
    });
  });
  console.log(`Seeded ${SEED.length} products.`);
}
