# E-Commerce System

A group project to design and build an e-commerce system using the **Waterfall** methodology: requirements, system design, implementation, testing, deployment, and maintenance. The current storefront uses the Artisan Boutique design reference.

Phase 3 implementation of the frozen specification, using the supplied [Stitch project](https://stitch.google.com/projects/9428015375373372035).

**Current delivery: milestone 1 only.** The Express foundation, complete initial schema, development seed, shared frontend helpers, design tokens, page skeletons, and a recognizable home preview are ready for review. Authentication, live catalog, cart, checkout, payments, reviews, wishlist, administrative workflows, and email are not implemented yet. Do not deploy this milestone as a working shop.

## Run locally

Requires Node.js 22.21+ and npm. No frontend framework, build step, or frontend npm dependencies.

From the repository root:

```powershell
npm --prefix server ci
Copy-Item server/.env.example server/.env
npm start
```

In a second terminal:

```powershell
npm run serve:client
```

Open [the client](http://localhost:5500) and [API health](http://localhost:3000/api/health). The API starts without external credentials and truthfully reports that Supabase has not been configured. The health endpoint is process liveness, not a database connectivity check. It always reports `database_verified: false` at this milestone.

Alternatively serve **the `client/` directory** with any static server, including VS Code Live Server or `npx serve client`. Use the origin printed by that server in `FRONTEND_ORIGIN`, and set `client/js/config.js` to the actual API URL. Do not open the HTML with `file://`; browser ES modules require HTTP(S). The included development server binds only to loopback, exposes only `client/`, and does not serve secrets or the original export.

`npm run dev` starts the API with Node's file watcher. `CLIENT_PORT=...` changes the preview port; on PowerShell set `$env:CLIENT_PORT = '5501'` before `npm run serve:client`.

## Supabase setup

Use a dedicated development Supabase project. In `server/.env`, set:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | HTTPS project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service-role key |
| `DATABASE_URL` | Postgres direct connection or session-pooler connection for migrations/seed |
| `DATABASE_SSL` | `true` for Supabase; `false` is only for a local development database |
| `DATABASE_SSL_CA_PATH` | Optional absolute path to the database CA certificate if the host needs it |
| `FRONTEND_ORIGIN` | Exact allowed browser origin, default `http://localhost:5500` |
| `HOST`, `PORT` | API bind address and port, default `127.0.0.1:3000` |
| `TRUST_PROXY` | `0` by default; `1` only behind one trusted reverse proxy |

Remove SSL query parameters from `DATABASE_URL`; configure TLS through the separate variables above. Certificate verification stays enabled. Use the Supabase session pooler on networks that cannot reach the direct IPv6 connection. Never use the transaction pooler for the migration runner's session-oriented work.

Apply the migration:

```powershell
npm run db:migrate
```

The runner applies pending files in order inside a transaction, records checksums, rejects changes to applied migrations, and serializes concurrent migration runs with an advisory lock. It requires the Supabase database owner connection, because the migration installs an Auth trigger and creates a Storage bucket. It does not reset an existing database.

The schema contains all 13 requested business tables (including wishlist), constraints, foreign keys, indexes, RLS, an Auth-to-profile/cart trigger, and the public-read `product-images` Storage bucket (5 MB; JPEG, PNG, WebP). Writes are denied to `anon`/`authenticated` at the table privilege layer. All writes must use validated server endpoints. RLS additionally limits permitted reads to the caller's own data or active admins. The service role bypasses RLS, so later controllers must enforce ownership and role checks on every service-role operation. JWT and backend role middleware are milestone 2; they are not present yet. See the [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).

### Development seed

Set `NODE_ENV=development`, `SEED_ENABLED=true`, and a **new development-only `SEED_PASSWORD` of at least 16 characters** in `server/.env`, then run:

```powershell
npm run db:seed
```

Creates:

- `admin@atelier.example.test` (admin).
- `customer.one@atelier.example.test` and `customer.two@atelier.example.test` (customers).
- Six categories, 30 sample products, two addresses, three sample orders/items/payments and one `ATELIER10` coupon.

These identities are email-confirmed fixtures created through Supabase Admin Auth. Password hashing belongs to Supabase Auth; the app never writes passwords into profile tables. They cannot receive real email. The seed refuses to adopt an existing non-fixture identity at the same email and never prints the password. The same password applies to the three new fixture identities. Changing it later does not reset existing identities. All fixture names, prices and orders are development data.

Catalog/order inserts run in one database transaction and can be rerun without duplicating orders or deducting stock twice. Supabase Auth creation happens before that transaction and cannot be rolled back by Postgres; a failed seed retains those marked fixture identities for a safe retry. Set `SEED_ENABLED=false` after seeding. Production mode refuses seed execution.

**This session did not apply migrations or seed to a live Supabase project because no credentials were supplied.** An isolated PostgreSQL test executed the migration and seed and verified constraints and RLS. The real Auth HTTP API and Supabase Storage service still need a live-project smoke test.

## Frontend and design reference

`client/index.html` reproduces the reference hero, six-category strip, and a four-card product preview using the original supplied image URLs downloaded locally. This is the start of the replica, not the complete home page or complete site. All other required pages exist as clearly labelled skeletons; their full Stitch layouts are implemented in subsequent milestones.

- `client/css/base.css`: reset, frozen colors, spacing, Fraunces/Inter typography, focus and reduced-motion defaults.
- `layout.css`, `components.css`, `pages.css`, `admin.css`: shared storefront, reusable controls, home layout and admin skeleton.
- `client/js/ui.js`: single header/footer implementation, mobile navigation, native search dialog, toasts, loading/empty/error rendering, safe escaping and inline field messages.
- `api.js`: fetch wrapper, timeout, bearer token, JSON errors, 401 redirect and API-origin checks.
- `auth.js`: local session/guard primitives, ready for milestone 2. A client-side role check is only for UX and is never authorization. Logout currently clears the local session only; server token handling belongs to milestone 2.
- `cart.js`: server-cart transport helpers and header count event; not connected to a cart endpoint until milestone 4. The header shows no fabricated cart quantity.
- `client/js/config.js`: public configuration, with `config.example.js` as its template. The placeholder brand lives here once; shared UI reads it. The example intentionally mirrors it. Only a Paystack **public** key may be added.
- `docs/reference/`: untouched local Stitch export, including HTML and screenshots, retained as reference only. Its Tailwind scripts and demo logic are not application code.
- `client/assets/images/sources.json`: original image provenance. These are generated sample images from the supplied design, not photos of an actual inventory.

The reference introduced extra features outside the frozen requirements (for example concierge services, live dispatch telemetry, currency conversion, VIP tiers and invoice downloads). They are not implemented. Editorial/about/policy/support controls retain their visual positions where useful and display an explicit preview notice when clicked. Currency is fixed to NGN. Do not interpret sample merchandising claims as verified business claims.

The asset import script is optional: `node scripts/import-reference-assets.js`. Assets are already included, so running the app needs no network. Font licenses accompany the local fonts.

## Verification

```powershell
npm run check
npm test
```

The checks cover JavaScript syntax, client asset links, headings, forbidden frontend runtime/secret fields, API liveness, input rejection, CORS, HTTPS configuration, complete schema execution, fixture counts, seed/migration idempotency, monetary/stock/ownership constraints, customer read isolation and role-escalation denial. Schema tests use in-memory PostgreSQL via PGlite and small test-only Auth/Storage bootstrap tables, not a fake in-memory application backend.

The required cart-total, coupon-service, status-transition and checkout-transaction test suites belong to milestones 4 and 5, when those implementations exist. The milestone 1 constraint tests do **not** claim to verify the future checkout transaction.

## Milestones

1. **Review now:** repository, environment, schema/seed, shared styling/helpers and visual foundation.
2. Auth endpoints, verification/reset flows, JWT/role middleware, page guards, profile/addresses.
3. Catalog endpoints, search/filter/sort/pagination and full catalog screens.
4. Server cart, totals, stock checks and coupons.
5. Four-step checkout, verified test payments, transactional/idempotent order creation, order history/status/cancel/refund.
6. Verified-purchase reviews and wishlist.
7. Full admin workflows, image upload, reports and audit writes.
8. Emails, full UI verification and final documentation.

See [traceability](docs/traceability.md), [design contract](docs/design.md), and [milestone verification](docs/verification/milestone-1.md).

## Assumptions

1. The instruction to stop after milestone 1 governs this delivery. Page skeletons are route placeholders and intentionally contain no private data, forms or business actions. They become guarded pages during the relevant milestone.
2. The later Fraunces/Inter update in Stitch supersedes its older Playfair design notes. Keep the latest warm canvas `#FBF9F5`, forest-green `#1F3D2B` actions and responsive type scale. Legacy aliases are retained where helpful for future components.
3. `STORE_NAME` stays a placeholder. No logo or business identity is invented. The six homepage categories determine the six fixture categories; other reference screens use different sample category names.
4. NGN is the sole currency. Amounts are stored in Naira as `numeric(10,2)`; future gateway requests convert to integer kobo on the server. The `0.075` tax and shipping environment defaults are **development assumptions**, not a statement of applicable tax law or a confirmed commercial policy. Seed tax is additive. Actual business values require confirmation before checkout implementation.
5. Seed products not explicitly present in the reference are clearly labelled development fixtures. Their stock, prices and sample histories are not production inventory. Placeholder images are used for seed records; the home preview uses the original reference photography.
6. Order prices/totals are immutable purchase snapshots as required. Referenced addresses should be versioned by inserting a new row on edit once used by an order, so order delivery history stays intact. User deletion with retained order history requires a retention/anonymization decision in milestone 7.
7. HTTPS is mandatory in production; loopback HTTP is allowed for local development. A trusted reverse proxy terminates TLS. Restrict direct access to the backend when enabling proxy trust.
8. No live performance target or cross-browser compatibility claim is made at this foundation stage. These need measurements against the completed functionality.

## Not implemented in this delivery

All feature milestones 2–8 listed above are intentionally deferred for the requested milestone 1 review. There are no Paystack transactions, real emails, live logins, administrative mutations or production deployments in this delivery. Paystack test keys and Resend variables are reserved in `.env.example`; no payment or email SDK is loaded prematurely.

## Team

_To be added._
