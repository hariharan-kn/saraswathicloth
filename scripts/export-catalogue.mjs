// Export products + offers (no shoppers, orders or sessions) to seed/catalogue.json.
// A fresh deployment imports this file on first start instead of the sample products.
// Usage: node scripts/export-catalogue.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = process.env.DATA_DIR || path.join(root, 'data');
const db = new DatabaseSync(path.join(dataDir, 'store.db'), { readOnly: true });

const products = db.prepare('SELECT * FROM products ORDER BY id').all().map((r) => ({ ...r }));
const offers = db.prepare('SELECT * FROM offers ORDER BY position, id').all().map((r) => ({ ...r }));
const offerProducts = db.prepare('SELECT * FROM offer_products ORDER BY offer_id, position').all().map((r) => ({ ...r }));

const uploads = products.map((p) => p.image).concat(offers.map((o) => o.image)).filter((u) => u && u.startsWith('/uploads/'));
const out = path.join(root, 'seed', 'catalogue.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ exportedAt: new Date().toISOString(), products, offers, offerProducts }, null, 2) + '\n');
console.log(`Wrote ${path.relative(root, out)}: ${products.length} products, ${offers.length} offers.`);
if (uploads.length) console.warn(`Note: ${uploads.length} item(s) use uploaded photos (/uploads/...). Copy data/uploads to the server's volume, or re-upload them there.`);
