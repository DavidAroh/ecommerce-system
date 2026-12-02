# RSU Academic Book Marketplace

A plain HTML/CSS/JavaScript frontend with an Express, Supabase Auth, PostgreSQL and Supabase Storage backend.

The backend now implements the confirmed student, seller and administrator workflows. The agreed checkout model is **one seller per order**, **Paystack test payments** and **pay-on-collection**, with no escrow, commissions or automatic seller payouts. The existing 26 frontend pages remain a design preview; connecting their sample data/forms to the API is a separate frontend task.

See [the backend API contract](docs/backend-api.md) for endpoints, bodies, states, errors and integration guidance. [Backend verification](docs/verification/backend-completion.md) records what was tested and the external checks still needed.

Frontend teammates should start with the [beginner frontend-to-backend guide](docs/frontend-backend-guide.md). It explains local setup, existing helper gaps, authentication, catalogue reads, cart/checkout integration, seller/admin screens and troubleshooting with copyable examples.

The `zion`, `pages-13-14` (including its `feat/pages-13-14` second pass), `blessing-cart`, `derick-blaz12` and `Amaewhule_Chiburuoma` contributor work is integrated with corrected routes, assets and shared preview state. The `blessing-cart` cart, checkout and order-confirmation designs are served as `/cart-preview.html`, `/checkout-preview.html` and `/order-confirmation-preview.html`, so the existing cart and checkout routes keep their current behaviour. See the [merge review and verification](docs/verification/contributor-merge.md) for findings, route mapping and repeatable browser checks. Every additional layout remains a design preview: no escrow, payment, notification or handover service is provided. The `derick-blaz12` seller portal is served from `/seller/listings.html`, `/seller/orders.html` and `/seller/order-detail.html?id=...`, and is reachable from the main navigation as **Lecturer Portal**. The `hub-custodian.html` and `course_rep_notification.html` screens are custodian and course-representative terminals, linked from the footer as design previews; their escrow, SMS and telco figures are sample data and no such service runs.

## Run locally

Requires Node.js 22.21+ and npm.

```powershell
npm ci
npm --prefix server ci
Copy-Item server/.env.example server/.env
```

Fill in the server configuration below, then:

```powershell
npm run db:migrate
npm start
```

Serve the existing frontend in a second terminal:

```powershell
npm run serve:client
```

Frontend: [localhost:5500](http://localhost:5500). API liveness: [localhost:3000/api/health](http://localhost:3000/api/health). Database readiness: [localhost:3000/api/ready](http://localhost:3000/api/ready).

The API can start without credentials. It reports missing configuration with 503 responses; it never substitutes the frontend fixtures for database data. Health is process liveness, while readiness checks the academic schema. The static server exposes only `client/` and binds to loopback.

## Service configuration

Keep every secret in `server/.env`; never copy server credentials into `client/`.

| Setting                        | Purpose                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `SUPABASE_URL`                 | Supabase project HTTPS URL                                                        |
| `SUPABASE_SERVICE_ROLE_KEY`    | Server-only Auth/Storage administration                                           |
| `SUPABASE_PUBLISHABLE_KEY`     | Supabase public Auth key; `SUPABASE_ANON_KEY` is a legacy alias                   |
| `DATABASE_URL`                 | PostgreSQL direct or session-pooler server connection                             |
| `DATABASE_SSL`                 | `true` for Supabase and production; local development Postgres can use `false`    |
| `DATABASE_SSL_CA_PATH`         | Optional database CA certificate path; verification stays enabled                 |
| `FRONTEND_ORIGIN`              | Exact browser origin, default `http://localhost:5500`                             |
| `PAYSTACK_ENABLED`             | Enables test checkout; default `false`                                            |
| `PAYSTACK_SECRET_KEY`          | Only `sk_test_…` keys are accepted                                                |
| `PAYSTACK_WEBHOOK_SECRET`      | Current `whsec_…` webhook signing secret; optional previous key supports rotation |
| `PAY_ON_COLLECTION_ENABLED`    | Default `true`; collection payment is explicitly recorded by the seller/admin     |
| `ORDER_REQUESTS_ENABLED`       | Enables ordering; default `true`                                                  |
| `CHECKOUT_EXPIRY_MINUTES`      | Stock reservation lifetime, default 30, allowed 5–60                              |
| `CAMPUS_PICKUP_ENABLED`        | Default `false`; enable only for confirmed operating arrangements                 |
| `JOBS_ENABLED`                 | Runs queue and expiration jobs every 15 seconds; default `true`                   |
| `EMAIL_ENABLED`                | Enables Resend receipts/status notices; default `false`                           |
| `RESEND_API_KEY`, `EMAIL_FROM` | Verified Resend sending configuration                                             |

Enable email confirmation and configure SMTP and allowed redirects in Supabase Auth. Allow the frontend login and password recovery URLs. Supabase sends verification/recovery messages; Resend sends transactional order/status messages. Passwords are managed by Supabase Auth, never stored in profile tables.

Use a dedicated **test** Paystack integration. Configure its webhook URL as `https://YOUR_API/api/payments/webhook`. Current timestamped signing is supported; without a configured signing secret the legacy `x-paystack-signature` is checked using the test secret key. The provider response must confirm the expected reference, test domain, currency and exact amount before an online order is created.

Do not place SSL parameters such as `sslmode` in `DATABASE_URL`; use the dedicated TLS settings. The migration runner requires an owner-capable connection and a direct/session pooler, not a transaction pooler. Production requires HTTPS and TLS. Set `TRUST_PROXY=1` only behind one trusted reverse proxy.

## Database and development fixtures

Four additive migrations create the original tables, academic taxonomy/roles, marketplace workflows and payment reservations. The runner records checksums, applies pending files transactionally and serializes migration runs. **Do not edit already-applied migrations.** Migrations `001` and `002` were preserved byte-for-byte in this implementation.

For sample inventory, set `NODE_ENV=development`, `SEED_ENABLED=true`, and your own `SEED_PASSWORD` of at least 16 characters, then:

```powershell
npm run db:seed
```

This creates explicitly fictional fixture identities:

- `admin@rsu.example.test`
- `seller.one@rsu.example.test`, `seller.two@rsu.example.test`
- `student.one@rsu.example.test`, `student.two@rsu.example.test`

It also creates six academic collections, 11 sample books, course references and two fictional seller collection options. There are no official campus hubs, real lecturer approvals, live payments or seeded transaction histories. The reserved `.test` identities cannot receive real confirmation mail. Use controlled real test accounts for external email/gateway checks.

The seed refuses non-fixture Auth identities, runs catalogue writes in a transaction and preserves consumed stock when repeated. The earlier boutique seed data module remains only for regression tests. Disable seeding after use; production refuses seed execution. Bootstrap a real administrator through trusted project administration, never by passing `role` in a signup request.

## Workflows

- Verified accounts, registration, login, refresh, logout, password recovery/change, profile and private addresses.
- Seller applications with administrator decisions; own book CRUD, image upload, publication moderation, fulfilment settings and seller dashboard.
- Public department/course/book/seller discovery, persistent cart, wishlist and verified-purchase reviews.
- Atomic, idempotent checkout with immutable order snapshots, stock reservation, status history, collection confirmation, cancellation and stock restoration.
- Test payment verification, signed webhook inbox, full administrator-approved test refunds and explicit cash-refund records.
- Private notifications, retryable receipt emails, issue reporting/resolution, moderation, user deactivation, reports, audit history and background job management.

Published stock edits require the latest `expected_revision` to prevent stale forms overwriting checkout inventory changes. Modifying published content returns it to draft for review. Administrative mutations are audited.

Course-representative group-buy concepts, live payment processing, courier/GPS tracking, commissions, coupon funding rules, escrow and seller payouts remain outside the confirmed release scope. No routes pretend these services are operational.

## Jobs and testing

The API runs background work when configured. An external scheduler can instead disable `JOBS_ENABLED` and invoke:

```powershell
npm run jobs
```

Queues use database leases, bounded retries and stable provider idempotency keys. Administrators can inspect failed work and explicitly retry it. A verified payment arriving after stock was released is flagged for refund review; it is never turned into an unfulfillable successful order.

```powershell
npm run format:check
npm run check
npm test
node scripts/smoke.js
```

The smoke script expects both local servers. Tests use actual PostgreSQL SQL in isolated PGlite databases, with test-only Supabase/Paystack/Resend transports. No external credentials are needed. PGlite serializes test transactions; a real multi-connection Postgres and provider sandbox smoke test is still required before deployment.

Formatting: `npm run format`. Prettier is a development tool only; there is no frontend build step. Historical migrations, dependencies, generated assets and imported Stitch references are excluded from formatting. Internal audits remain excluded from Git.

## References

The frontend follows the supplied [Stitch project](https://stitch.google.com/projects/9428015375373372035) and RSU product definition. See [design decisions](docs/design.md), [frontend handoff](docs/frontend-handoff.md), and [historical catalogue handoff](docs/backend-catalog-handoff.md).
