# Backend implementation verification

Verified locally on 30 November 2026. See [the API contract](../backend-api.md) for request bodies, permissions, state transitions and frontend integration.

## Implemented scope

The backend covers verified accounts and session revocation, private profiles and addresses, seller applications and moderation, academic inventory and images, public discovery, cart and wishlist, orders and collection, payment verification and refunds, reviews and issues, notifications and receipt queues, administration, reporting and audit history.

The confirmed checkout policy is one seller per order, Paystack **test** payments and pay-on-collection, without escrow, commissions or automatic seller payouts. Online checkout reserves stock and creates an order only after server-side payment verification. Cash checkout creates a pending order; the seller or administrator explicitly records collection payment. Cancellations restore stock once. Published inventory edits require the current revision.

The existing 19 frontend pages remain a design preview. Connecting their forms and fixtures to these endpoints is frontend work. Conditional group-buy/course-representative concepts, coupons, live payments and courier tracking are outside the agreed implementation.

## Automated checks

| Check                   | Observed result                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `npm run format:check`  | Passed                                                                                     |
| `npm run check`         | Passed source syntax, page assets/headings and frontend dependency/secret-field checks     |
| `npm test`              | 65 tests passed across 9 files                                                             |
| `node scripts/smoke.js` | 19 pages served; nested 404/private-path checks, live API health and CORS rejection passed |
| `git diff --check`      | Passed                                                                                     |

Tests run actual migration and business SQL in isolated PGlite databases. They cover authentication and ownership, role escalation rejection, seller moderation, private projections and RLS grants, cart isolation, revision conflicts, checkout rollback and idempotency, stock restoration, order transitions, verified reviews, signed webhooks, payment mismatches and late payments, refund reconciliation, retryable jobs, and repeatable academic fixtures. Supabase Auth/Storage, Paystack and Resend use injected test-only transports. Runtime services do not substitute in-memory fixtures for unavailable infrastructure.

PGlite's test adapter serializes transactions. Competing-checkout tests verify state and transaction boundaries in that environment; they do not establish real multi-connection PostgreSQL lock scheduling or deadlock behaviour.

## Local HTTP checks

The API was started with external integrations disabled and no database or Supabase credentials. It returned:

| Request                               | Result                                  |
| ------------------------------------- | --------------------------------------- |
| `GET /api/health`                     | 200, service `rsu-academic-marketplace` |
| `GET /api/ready`                      | 503, `DATABASE_NOT_CONFIGURED`          |
| `GET /api/books`                      | 503, `DATABASE_NOT_CONFIGURED`          |
| Unauthenticated `POST /api/checkout`  | 401, `AUTH_REQUIRED`                    |
| Empty `POST /api/auth/register`       | 400, `VALIDATION_ERROR`                 |
| Unsigned `POST /api/payments/webhook` | 401, `INVALID_WEBHOOK_SIGNATURE`        |

No live database migration, seed, payment, refund or external email was performed during verification.

## Migration integrity

Historical migrations match their committed Git blob hashes byte-for-byte:

| File                           | Git blob hash                              |
| ------------------------------ | ------------------------------------------ |
| `001_initial_schema.sql`       | `f565ddd7a94a36b0f9e671bc226b00bbb3da3c9b` |
| `002_academic_marketplace.sql` | `a3af6c45c527807d012d6a201b1a80dad76c4c50` |

New migrations `003_backend_core.sql` and `004_checkout_payments.sql` were exercised in isolated tests. Apply them with the checksummed migration runner against the intended configured database; do not edit applied migrations.

## Supabase connection verification

Later on 30 November 2026, the user configured the local environment and authorized connecting the project. The following checks then passed against that configured Supabase project:

- Public Auth settings and privileged Auth access accepted their respective keys; email confirmation is enabled.
- The database and Auth project references match. The PostgreSQL connection verifies both TLS certificate trust and hostname using Supabase's public CA.
- All four migrations applied successfully to the previously empty application schema. All 28 public business tables have RLS enabled.
- The `product-images` Storage bucket is accessible with its configured public read setting and 5 MB upload limit.
- The running API returns database readiness and successful database-backed book/department responses. Those collections are empty; no development fixtures or test accounts were seeded.

Port 3000 was occupied by another application. This checkout uses port 3001 in its ignored `server/.env` and frontend API configuration. Its readiness URL is `http://localhost:3001/api/ready`. The frontend remains in preview mode.

The public CA was downloaded over verified HTTPS from the URL published in [Supabase's dashboard source](https://github.com/supabase/supabase/blob/master/apps/studio/hooks/custom-content/custom-content.json). Its local path is configured in the ignored environment file; no credentials are committed. See [Supabase's TLS guidance](https://supabase.com/docs/guides/platform/ssl-enforcement). This connection check did not create accounts, upload images, send emails or perform payment/refund transactions.

## Configured-service verification before deployment

Use controlled accounts and a dedicated sandbox to verify Supabase confirmation/recovery delivery, Auth redirects, Storage upload permissions, Paystack test initialization/verification and webhook delivery, provider refund reconciliation, and Resend delivery. Exercise competing checkouts and worker claims against a real multi-connection PostgreSQL deployment. Verify the selected reverse-proxy, TLS and scheduler configuration there. These external end-to-end checks were not performed locally.
