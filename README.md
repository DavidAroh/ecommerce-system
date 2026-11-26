# RSU Academic Book Marketplace

A group project following the Waterfall methodology. The existing frontend now follows the updated [Stitch design](https://stitch.google.com/projects/9428015375373372035) and the supplied RSU product definition.

**Current scope: redesign the existing 19 pages only.** New seller, course-representative and hub screens are reserved for the frontend team. The frontend redesign retains the original backend foundation. A subsequent limited backend slice now adds public academic catalogue reads; see [the backend handoff](docs/backend-catalog-handoff.md). The frontend catalogue, cart and checkout operate on clearly marked fictional fixtures; authentication, payments and database-backed commerce are not connected.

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

Open [the client](http://localhost:5500) and [API health](http://localhost:3000/api/health). The API starts without external credentials and truthfully reports that Supabase has not been configured. Public catalogue endpoints return `503 DATABASE_NOT_CONFIGURED` until the database is configured; they never return the frontend fixtures. The health endpoint is process liveness, not a database connectivity check. It always reports `database_verified: false` at this milestone.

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

The initial migration contains all 13 original business tables (including wishlist), constraints, foreign keys, indexes, RLS, an Auth-to-profile/cart trigger, and the public-read `product-images` Storage bucket (5 MB; JPEG, PNG, WebP). Writes are denied to `anon`/`authenticated` at the table privilege layer. All writes must use validated server endpoints. RLS additionally limits permitted reads to the caller's own data or active admins. The service role bypasses RLS, so later controllers must enforce ownership and role checks on every service-role operation. JWT and backend role middleware are milestone 2; they are not present yet. See the [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).

### Development seed

The existing seed is an **archival boutique fixture set** for backend foundation tests. It has not been rewritten to academic inventory or applied to a live database in this redesign. Do not treat it as the new marketplace catalogue.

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

The redesign updates the existing URLs, without adding HTML pages. `products.html` maps to Stitch's browse screen, `product.html` to its book detail screen, and `order-detail.html` carries the order progress layout. Account/auth/admin pages follow the RSU product structure and shared visual system where no new Stitch counterpart exists.

- `client/css/base.css`, `layout.css`, `components.css`, `pages.css`, `admin.css`: navy/teal tokens, Inter, responsive layouts and shared components.
- `client/js/ui.js`: header, footer, mobile navigation, inline SVG icons, focus-friendly controls, messages and escaping.
- `catalog-data.js`: fictional academic books, departments and metadata. Replace fixtures with API responses when implementing live catalogue services.
- `book-components.js`: shared book cards, seller rows, quantity controls and totals.
- `preview-state.js`: browser-only sample cart and temporary order summary. Contact details and passwords are never persisted or sent by preview forms.
- Existing per-page JavaScript files own catalogue filtering, book tabs/gallery, preview cart and form behaviour.
- `api.js`, `auth.js`, `cart.js`: retained transport/session primitives; the redesign does not introduce backend endpoints or grant roles.
- `client/assets/books/sources.json`: provenance for locally saved new Stitch book images. Original boutique references remain archival in `docs/reference/`.

See [the frontend handoff](docs/frontend-handoff.md) for route mappings, integration boundaries and deferred screens. See [the design specification](docs/design.md) for visual tokens and source decisions.


## Verification

```powershell
npm run check
npm test
```

The checks cover JavaScript syntax, client asset links, headings, forbidden frontend runtime/secret fields, API liveness, input rejection, CORS, HTTPS configuration, complete schema execution, fixture counts, seed/migration idempotency, monetary/stock/ownership constraints, customer read isolation and role-escalation denial. Schema tests use in-memory PostgreSQL via PGlite and small test-only Auth/Storage bootstrap tables, not a fake in-memory application backend.

The required cart-total, coupon-service, status-transition and checkout-transaction test suites belong to milestones 4 and 5, when those implementations exist. The milestone 1 constraint tests do **not** claim to verify the future checkout transaction.

## Backend foundation roadmap

The original milestone 1 Express/Supabase foundation is retained. Public `GET /api/departments`, `/api/courses`, `/api/books` and `/api/books/:id` now provide academic catalogue discovery against the existing academic migration draft. Authentication, JWT/role enforcement, server cart, transactional checkout, payment verification, seller workflows, private order history, moderation, reports and notifications still require implementation. The agreed teammate split reserves authentication, orders and payments for them.

The frontend redesign does not claim those services are complete, and its fixtures have not yet been replaced with the catalogue API. Its local catalogue search, sample cart totals and session summary are preview interactions. See [the current handoff](docs/frontend-handoff.md) and [RSU redesign verification](docs/verification/rsu-redesign.md). The earlier [milestone 1 verification](docs/verification/milestone-1.md) and [traceability](docs/traceability.md) remain historical backend evidence.

## Current assumptions and boundaries

1. The user authorized updates to the existing 19 frontend pages only. New role-specific pages are left for the team.
2. The new RSU Stitch design and product definition supersede the previous boutique frontend identity. Inter, navy, teal and academic metadata now define the UI.
3. All visible books, prices, stock, identities and order examples are fictional and marked as samples. Image provenance is included locally.
4. NGN is the display currency. Existing server money constraints remain intact. The older seed's tax/shipping values are archival development assumptions, not confirmed marketplace pricing rules.
5. Seller verification, multi-seller order splitting, payment/settlement, fees, pickup locations/hours, cancellation/refund and material eligibility remain product decisions.
6. The frontend redesign introduced no permissions, database writes, transactions, emails or live logins. The subsequent backend slice adds only public catalogue GET endpoints. The academic migration is included as a shared schema prerequisite; unfinished auth drafts remain local. No live database was migrated or seeded.
7. No live performance target or full cross-browser compatibility claim is made. Responsive checks cover the widths recorded in the verification notes.

## Team

_To be added._
