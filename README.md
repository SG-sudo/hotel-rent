# StayFinder

Static storefront (`public/`) + Vercel serverless API (`api/`) + Redis.

```
├── api/                    Serverless functions (one file = one endpoint)
│   ├── availability.js     GET   /api/availability   blocked nights per stay
│   ├── bookings.js         POST  /api/bookings       reservation request
│   ├── enquiries.js        POST  /api/enquiries      concierge enquiry
│   ├── content.js          GET   /api/content        public: site content saved from the admin (hidden stays excluded)
│   ├── auth.js             GET/POST /api/auth        admin sign-in, sign-out, change password, forgot password
│   ├── admin.js            GET/PATCH/PUT/DELETE /api/admin   bookings + enquiries, and editing the site content (signed-in admin only)
│   └── health.js           GET   /api/health         config / Redis check
├── lib/                    Shared server code (redis, validation, content sanitiser, pricing, availability)
├── public/                 Your frontend (index.html, css/, js/) + admin/ (login + dashboard), privacy, terms
├── scripts/                sync-properties.js (build step) and test.js
├── vercel.json
└── .env.example
```

## Deploy (GitHub → Vercel)

1. Push this folder's **contents** to a GitHub repo (the repo root must contain `api/`, `public/`, `vercel.json`).
2. In Vercel: **Add New → Project →** import the repo. Leave all build settings as they are (`vercel.json` sets them).
3. **Add Redis** — either:
   - **Vercel → your project → Storage → Create → Upstash Redis** (or Marketplace → Redis). Connecting it adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically. **or**
   - Any standard Redis: add an env var `REDIS_URL` (`rediss://default:password@host:port`).
4. **Settings → Environment Variables:** add `ADMIN_ID`, `ADMIN_PASSWORD` and `ADMIN_SECRET` (see *Admin sign-in* below). Optional: `RESEND_API_KEY`, `NOTIFY_EMAIL`, `NOTIFY_FROM` for email alerts.
5. **Deploy** (or redeploy after adding variables — env vars only apply to new deployments).
6. Open `https://<your-site>/api/health`. You want `"ok": true, "redisReachable": true`.
7. Open `https://<your-site>/admin`, sign in with your admin ID and password. You land on the dashboard (`/admin/dashboard`).

## How it works

| Frontend action | Backend |
|---|---|
| Page load | `GET /api/availability` replaces the seeded blocked dates with live ones |
| **Reserve Stay** → request form | `POST /api/bookings` validates, re-prices on the server, locks every night atomically (`SET … NX`) so two guests can never take the same night, then stores the booking as `pending` |
| Concierge enquiry form | `POST /api/enquiries` stores the lead as `new` |
| `/admin` → Bookings / Enquiries | Lists everything; change status. Cancelling a booking frees its dates |
| `/admin` → Stays, Categories, Site content, Legal pages | Edits what the website shows (see below) |
| Page load | `GET /api/content` overrides the built-in content with whatever was published from the admin |

Redis keys: `sf:bookings`, `sf:enquiries`, `sf:content` (hashes)  · `sf:night:<stay>:<date>` (date locks) · `sf:booked:<stay>` (sets) · `sf:rl:*` (rate limits).

## Admin sign-in
`/admin` is the sign-in page; after signing in you go to `/admin/dashboard`. Visiting `/admin` while already signed in skips straight to the dashboard.

| Vercel variable | What it is |
|---|---|
| `ADMIN_ID` | Your admin login name |
| `ADMIN_PASSWORD` | Your starting password |
| `ADMIN_SECRET` | A long random string (16+ characters) stored on Vercel: the key that signs session cookies and the recovery key for password resets. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

- **Show/hide icon** on every password field.
- **Change password:** dashboard → Account → Password. The new password is stored in Redis as a salted scrypt hash and replaces `ADMIN_PASSWORD`. Every other signed-in device is signed out.
- **Forgot password:** link on the sign-in page. It asks for the admin ID and admin secret, then lets you set a new password. Whoever holds the secret can reset the password, so keep it private.
- **Changing `ADMIN_PASSWORD` or `ADMIN_SECRET` in Vercel** (then redeploying) always replaces a password set from the dashboard and signs everyone out. That is your emergency reset.
- Sessions last 8 hours (HttpOnly, SameSite=Strict, Secure cookie). Sign-in is limited to 8 attempts per 15 minutes per IP; recovery to 5 per hour.
- The old `ADMIN_TOKEN` is no longer used and can be deleted.

## Editing the website from `/admin`
Sign in at `/admin`. The content sections edit a draft; **Save & publish** validates it on the server and stores it in Redis (`sf:content`). Visitors see it within ~10 seconds.

| Section | What you can edit |
|---|---|
| **Stays** | Add / edit / duplicate / reorder / hide / delete stays: title, location, category, price, capacity, rating, host, description, amenities, image links, blocked dates |
| **Categories** | The filter ribbon: label, id, Phosphor icon, order |
| **Site content** | Brand name, page title & Google description, header/search/footer text, WhatsApp number & message, social links (empty = hidden), concierge pop-up text/delay/budget choices, filter chips & price slider, cleaning/service fee %, booking note |
| **Legal pages** | Privacy policy and Terms text (`## Heading` + paragraphs) |

Notes
- Until the first publish, the site uses the content in `public/js/data.js` (the admin pre-fills from it). After the first publish, **the admin is the source of truth** — editing `data.js` no longer changes the live site. **Reset website to built-in content** (Site content → Reset) goes back to `data.js`.
- Images are links (https://…). Host photos on your CDN, Cloudinary, Unsplash, etc.
- A stay with active bookings can't be deleted — hide it, or cancel its bookings first.
- New stays start **hidden** so half-finished listings never go live.
- Prices/fees are always recalculated on the server from the published content, so a guest's total can't be tampered with.

## Built-in content (`public/js/data.js`)
`data.js` holds the starter content/defaults. `scripts/sync-properties.js` runs on every Vercel build and copies prices, capacity and seeded blocked dates into `lib/properties.json`, which the server uses until something is published from the admin. Locally run `npm run sync` after editing.

## Local development
```bash
npm install
npm test            # 31 API tests against a mock Redis
npx vercel dev      # runs site + API; uses in-memory storage if no Redis vars are set
```
Without Redis variables, local dev stores data in memory (lost on restart). In production, missing Redis returns a clear 503 instead of silently losing bookings.

## Before launch
- Set real social links and the WhatsApp number (`index.html`, `js/data.js`).
- Replace the starter text in `public/privacy.html` and `public/terms.html` after legal review.
- No payments are taken: a booking request is `pending` until you confirm it in `/admin`.
- Your frontend loads Tailwind from its CDN (fine for launch; for best performance later, compile it).
