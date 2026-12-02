# RSU Academic Book Marketplace

An HTML/CSS/JavaScript frontend and Express backend using Supabase Auth, PostgreSQL and Storage. Student, seller and administrator pages use the real API and database. One service serves both the frontend and `/api`.

The release supports **one seller per order**, **pay-on-collection**, and optional **Paystack test payments**. It excludes escrow, commissions, automatic seller payouts, courier tracking and cohort SMS broadcasts.

## Start locally

Requires Node.js 22.21+ and npm. From the repository root:

```powershell
npm ci
npm --prefix server ci
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

Configure Supabase in the ignored `server/.env`. Preserve an existing configured file.

```dotenv
PORT=3001
FRONTEND_ORIGIN=http://localhost:3001
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_PUBLISHABLE_KEY=
DATABASE_URL=
DATABASE_SSL=true
DATABASE_SSL_CA_PATH=certs/supabase-ca.crt
```

Use a direct/session-pooler PostgreSQL URL without SSL query parameters; verified TLS is configured separately. The bundled public CA is documented in [server/certs/README.md](server/certs/README.md).

```powershell
npm run db:migrate
npm start
```

Open [localhost:3001](http://localhost:3001). [Readiness](http://localhost:3001/api/ready) should return 200 and `database_verified: true`. A second frontend server is unnecessary. `npm run dev` watches backend source; refresh after frontend edits and restart after environment changes.

For split development, `npm run serve:client` serves port 5500. Set `FRONTEND_ORIGIN=http://localhost:5500` and restart the API. That frontend targets port 3001; hosted pages use their own origin automatically.

## Tester accounts

The tester database has fictional accounts and inventory. Ask the owner privately for the password for your assigned role.

- `admin@rsu.example.test`
- `seller.one@rsu.example.test`, `seller.two@rsu.example.test`
- `student.one@rsu.example.test`, `student.two@rsu.example.test`

Follow [the tester guide](docs/TESTING.md). Use separate browser sessions for roles and coordinate shared fixture accounts. Reserved `.test` identities are preconfirmed and cannot receive real mail.

For another development project, seeding requires `NODE_ENV=development`, `SEED_ENABLED=true` and a privately chosen `SEED_PASSWORD` of at least 16 characters:

```powershell
npm run db:seed
```

Production refuses seeding. Repeat runs refuse non-fixture identities and preserve consumed stock. Migrations 001 and 002 remain immutable; the runner verifies checksums and applies pending SQL transactionally.

## Connected workflows

- Registration, verified login, token refresh, backend logout, email callbacks and recovery/change.
- Public discovery, course/department filters, book details, seller storefronts and verified-purchase reviews.
- Persistent cart, wishlist, profile, addresses, notifications and private order history.
- Atomic checkout, stable retry keys, order snapshots, cancellation and stock restoration.
- Seller applications/approval, inventory CRUD, cover uploads, publication review and collection settings.
- Seller-managed group batches for published books. Members reserve a place in a batch and buy copies separately through regular checkout.
- Seller/admin acceptance, ready state and explicit collection/payment confirmation.
- Admin user status, taxonomy, moderation, issues, reporting, audit, full refunds and jobs.

Published stock edits require `expected_revision`. Published content changes return to draft for review. The backend controls permissions, prices, stock and payment status independently of the browser.

## Shared tester URL

Open the [RSU Academic Book Marketplace](https://rsu-academic-marketplace.onrender.com). The frontend and API run together on a free Render web service defined in [render.yaml](render.yaml). Follow the [tester guide](docs/TESTING.md) and use the account assigned to you.

Render's external URL supplies the frontend origin. See [hosting setup](docs/HOSTING.md) for runtime secrets, database readiness and Supabase Auth redirects.

## Optional providers

Pay-on-collection is enabled by default. Paystack appears only with `PAYSTACK_ENABLED=true` and a valid test secret. Only `sk_test_...` keys are accepted. A provider redirect alone cannot create a paid order.

Supabase sends confirmation/recovery emails. Resend sends transactional mail only when `EMAIL_ENABLED=true` and its key/sender are configured. Queueing is not proof of inbox delivery. Verify delivery and hosted redirects with controlled accounts; preconfirmed testers do not need mail delivery.

Jobs run every 15 seconds when enabled/configured. An external scheduler can instead disable `JOBS_ENABLED` and invoke `npm run jobs`. Online payments need expiration/reconciliation jobs. Cash-refund records do not transfer money; test-provider refunds require independent reconciliation.

## Verification and references

```powershell
npm run format:check
npm run check
npm test
$env:CLIENT_BASE_URL = "http://localhost:3001"
$env:API_BASE_URL = "http://localhost:3001/api"
node scripts/smoke.js
```

Automated SQL tests use isolated PGlite and injected provider transports. Additional browser checks exercise the configured Supabase project with fictional accounts. No live financial transaction belongs in a test.

- [Tester guide](docs/TESTING.md)
- [Hosting setup](docs/HOSTING.md)
- [Frontend/backend guide](docs/frontend-backend-guide.md)
- [API contract](docs/backend-api.md)
- [Backend verification](docs/verification/backend-completion.md)
- [Earlier merge review](docs/verification/contributor-merge.md)

Main routes: `products.html`, `product.html?id=...`, `cart.html`, `checkout.html`, `account.html`, `seller/listings.html`, `seller/orders.html` and `admin/dashboard.html`. Collection uses seller/admin permissions. The former cohort page shows private notifications. Earlier preview URLs lead into connected flows; they do not simulate OTP verification or money movement.
