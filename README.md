# Saraswathi Cloth

Landing site for a South Indian clothing store. Shoppers browse the catalogue, sign in with Google, save pieces with the heart and sort them into Instagram-style collections. No payments — it's a "browse online, buy in store" site. Admins add and edit clothes from `/admin`.

## Run it

Requires Node 22.13+ (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env   # optional for local testing
npm run dev            # http://localhost:3000
```

Sign-in is **Google only**. Until `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are set, the Sign in button shows “Google sign-in isn't set up yet”. (For local development without Google you can set `DEV_LOGIN=1` to get a test sign-in at `/auth/dev`; it never works with `NODE_ENV=production`.)

## Google sign-in

1. Open https://console.cloud.google.com, create (or pick) a project.
2. **Google Auth Platform → Branding**: app name “Saraswathi Cloth”, support email, developer contact email.
3. **Audience**: User type **External**, then **Publish app** (only name/email/profile are requested, so Google doesn't require verification for this).
4. **Clients → Create client** → *Web application* → **Authorised redirect URIs**: `http://localhost:3000/auth/google/callback` (add `https://your-domain/auth/google/callback` when you go live) → **Create**.
5. Copy the **Client ID** and **Client secret** immediately — Google shows the full secret only once.
6. Put them in `.env` with `ADMIN_EMAILS=<your Gmail>` and restart. Redirect URI changes can take from 5 minutes to a few hours to apply.

## WhatsApp alerts for new orders

Every new order can send a WhatsApp message to the owner (`OWNER_WHATSAPP`, default 94464 37399) with the items, total, customer's WhatsApp number, address and a link to the order. Choose a provider in `.env` (see `.env.example`):

- **CallMeBot** (free, personal use): get the activation number from [their setup page](https://www.callmebot.com/blog/free-api-whatsapp-messages/) (hidden while the bot is full), send it *“I allow callmebot to send me messages”* from the number that should receive alerts, put the API key it replies with in `CALLMEBOT_APIKEY`, and set `WHATSAPP_NOTIFY=callmebot`.
- **WhatsApp Business Cloud API** (official): set `WHATSAPP_NOTIFY=meta`, `WHATSAPP_PHONE_NUMBER_ID`, a permanent `WHATSAPP_TOKEN` (system user with `business_management`, `whatsapp_business_messaging`, `whatsapp_business_management`), and an approved **Utility** template in `WHATSAPP_TEMPLATE` whose body has one variable, e.g. `New order on Saraswathi Cloth: {{1}}` — the whole order summary is sent as that variable. Free-form text only arrives within 24 hours of the owner messaging the business number, so the template is what makes alerts reliable. `hello_world` / `en_US` works for a first connection test.
- `WHATSAPP_NOTIFY=log` just prints the alert in the server console (for testing).

Restart the server after editing `.env`. Admin → Orders shows whether alerts are on and has a **Send test alert** button. A failed alert never blocks the order — it's logged in the server console.

## Pages

| Path | What |
|------|------|
| `/` | Hero, shop-by-weave, filterable collection (search, category, for, price range, tags, in-stock only, sort newest/oldest/price/most saved), story, how it works |
| `/saved` | Profile, Collections grid (2×2 covers), All saved; open a collection to rename/delete or remove items |
| `/cart` | Cart (quantities, savings), purchase with name + WhatsApp number + address, past orders |
| `/order?id=…` | Full order: items, variants, prices, discount, status tracker, delivery details; admins also get status controls, customer chat link and history |
| Offers | Admin → **Offers**: create an offer (title, label, badge, description, optional dates, cover photo or automatic product collage), pick its products, reorder, show/hide. Or tick products in **Catalogue** and use **Add to offer**. Live offers (plus an automatic “New arrivals” slide) make up the home page carousel; clicking one shows its products (`/?offer=ID`). |
| `/admin` | Stats, product table, create/edit drawer (photo upload, image link or generated illustration), one-click In stock / Out of stock toggle, delete |

## Notes

- Data lives in `data/store.db` (SQLite) and uploaded photos in `data/uploads/`. Delete `data/` to reset; 18 sample products are seeded on first run.
- Sample product images are generated SVG illustrations (`/art/*.svg`). Replace them with real photos from the admin page.
- Store contact details live in the footer of `public/index.html` and in `STORE` in `public/js/common.js`.

## Deploying to Railway (free plan)

The site runs as one Docker container with a persistent volume for the database and photos.

**Before pushing:** run `node scripts/export-catalogue.mjs` to refresh `seed/catalogue.json` (products + offers only — no shoppers, orders or secrets). A fresh deployment imports it on first start. Admin photo uploads are resized in the browser (≤1600 px, ~300 KB) so the 0.5 GB free volume holds well over 1,000 photos.

1. Push this repo to a **private** GitHub repository (`.env` and `data/` are git-ignored).
2. railway.com → **New Project → Deploy from GitHub repo** → pick the repo. Railway builds the `Dockerfile`.
3. On the service: **Volumes → Add volume**, mount path **`/app/data`**.
4. **Variables** — add:
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `ADMIN_EMAILS` (comma-separated Gmail addresses)
   - `NODE_ENV=production`
   - optional WhatsApp alert settings (see `.env.example`)
5. **Settings → Networking → Generate Domain** (e.g. `saraswathi-cloth.up.railway.app`). `BASE_URL` is picked up automatically from Railway; set it yourself only for a custom domain.
6. Google Cloud → Google Auth Platform → **Clients** → your client → add redirect URI `https://<your-domain>/auth/google/callback`.
7. Open the site and sign in with an admin Gmail. Health check: `https://<your-domain>/healthz`.

Free-plan notes: the app sleeps after ~5–10 idle minutes (first visit then takes a few seconds), the volume is 0.5 GB, and there's a brief pause on each redeploy. Hobby ($5/month) keeps it awake and allows a custom domain.

## Security notes

- Google sign-in only (OAuth state check); session tokens are random and stored hashed; cookies are HttpOnly, SameSite=Lax and Secure on https.
- State-changing API calls require a custom header and same-origin `Origin` (CSRF protection).
- All user/admin text is escaped before rendering; strict Content-Security-Policy (`script-src 'self'`), `frame-ancestors 'none'`, HSTS on https, `Cache-Control: no-store` on API/auth responses.
- Request bodies are limited to 100 KB, except admin photo uploads (8 MB, parsed only after the admin check). Uploads must really be PNG/JPEG/WEBP/GIF (checked by file signature).
- Rate limits (per server instance, in memory): 120 writes/min per IP, 30 sign-in requests/10 min per IP, 5 orders/hour and 15/day per shopper, 60 photo uploads/hour per admin.
- Secrets live only in `.env` / host variables — never commit them. If a key is ever shared, rotate it.

## Festive themes

Admin → **Themes** lists 28 festivals, sports seasons, special days and seasons (search, filter by type, sort by "coming up").
Switching one on shows a small greeting in the bottom-left corner of every shop page, plus an optional light animation
in the home page banner. Each theme can have its own message and optional *Show from / Until* dates, so it turns itself
on and off. Several themes can be on at once; shoppers see them in turn. Preview any theme with `/?theme=<id>`
(for example `/?theme=onam`). Themes live in `public/js/theme-catalogue.js`.

## Analytics

Admin → **Analytics** (`/analytics`) shows revenue, orders, average order value, visits, new shoppers, a daily chart,
order status, revenue by category, best sellers, offers, busiest weekdays, popular-but-not-ordered pieces and
out-of-stock pieces people still want. Visits, product views and add-to-cart counts are anonymous daily totals
(no personal data, admins not counted), recorded from the day this feature was deployed.
