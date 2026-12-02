# Backend API contract

Current implementation: 2 December 2026. Base URL: `/api`. Express also serves the connected frontend at the same origin (`http://localhost:3001` locally). All private routes require `Authorization: Bearer <Supabase access token>`. Registration role requests do not grant privileges. The server loads current roles and account status from PostgreSQL and checks Supabase identity/email verification on each private request.

Buyer and administrator order detail responses include `payment_reference` when a gateway reference exists, otherwise null. Seller responses omit it. The admin refund UI uses this verified reference; a browser return URL is never accepted as proof of payment. See [the frontend guide](frontend-backend-guide.md) for the current session, upload and checkout integration.

## Common conventions

Responses normally contain `{ "data": ... }`; paginated lists add `{ "pagination": { "page", "limit", "total", "pages" } }`. JSON errors contain `error.code`, `error.message`, `error.request_id` and optional validation details. A 204 response has no body. Unknown input fields are rejected. Pagination defaults to page 1/limit 20, capped at page 1000/limit 50.

IDs are database UUIDs, not the frontend fixture slugs. Money in read responses is a Naira decimal string; quantities are positive integers. Write prices are numeric JSON values with at most two decimal places. Order totals, prices, roles and payment results are never accepted from the browser.

| Status | Meaning |
| --- | --- |
| 400 | Invalid or unsupported request fields, missing UUID idempotency key |
| 401 | Missing/invalid/revoked authentication or invalid webhook signature |
| 403 | Unverified/suspended account, missing role, ineligible review |
| 404 | Missing or inaccessible owner-scoped resource; hidden books also use 404 |
| 409 | Insufficient stock, state/revision/idempotency conflict or duplicate record |
| 413 / 415 | Oversized upload / unsupported image |
| 422 | Record or monetary constraints |
| 429 | Authentication rate limit |
| 503 | Missing configuration/migrations or unavailable external integration |

## Public discovery

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness and non-secret configuration indicators |
| GET | `/ready` | Database schema readiness; 503 when not ready |
| GET | `/capabilities` | Enabled payment/collection choices and the single-seller model |
| GET | `/departments` | Active academic collections |
| GET | `/courses` | Active courses; filter `department`, `department_id`, `level`, `code` |
| GET | `/books` | Published books from approved active sellers |
| GET | `/books/:id` | Public book metadata, active course references and available collection option IDs/types/titles |
| GET | `/sellers` | Approved public profiles, paginated |
| GET | `/sellers/:id` | One approved public seller |
| GET | `/books/:bookId/reviews` | Published verified-purchase reviews |

Book filters: `search`, department slug/UUID, `seller_id`, `course`, `level`, `format`, `condition`, `min_price`, `max_price`, `in_stock`, `sort`, `page`, `limit`. Course codes accept `ENG201` or `ENG 201`. Sort is `newest`, `price_asc`, `price_desc` or `title`. Formats are `paperback`, `hardcover`, `spiral_bound`; conditions are `new`, `like_new`, `very_good`, `good`, `fair`.

Search matches title, author, edition, ISBN, public seller name and department, plus normalized exact course codes. Wildcards/SQL syntax are literal input. Public projections exclude seller application evidence, legal contact details and internal moderation notes. Collection location/instructions are recorded in the buyer's private order snapshot, not the public option listing.

## Group batches

Open batches use a published book and an active pickup option owned by the same approved seller. The public response includes the current listing price, pickup title, status, capacity and member count. It excludes the participant roster. Joining a batch records membership only. Buy copies through normal checkout at the current listing price.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/group-batches` | Paginated public list of open batches, including full batches |
| GET | `/group-batches/:id` | Public detail while the underlying book, seller and pickup option are visible |
| GET | `/me/group-batches` | Paginated list of the signed-in account’s memberships, including closed batches |
| GET | `/group-batches/:id/membership` | Whether the signed-in account has joined |
| PUT | `/group-batches/:id/membership` | Join once. Returns 409 when full or closed |
| DELETE | `/group-batches/:id/membership` | Leave the batch. Repeating this returns 204 |
| GET | `/seller/group-batches` | Paginated list of the signed-in seller’s batches |
| POST | `/seller/group-batches` | Open a batch with `book_id`, `fulfilment_option_id` and integer `capacity` between 2 and 500 |
| POST | `/seller/group-batches/:id/close` | Close a seller-owned batch to new members |

Only one batch per book can be open at a time. Leaving and closing a batch never change book stock or individual orders.

## Authentication and account

| Method | Route | Body / behaviour |
| --- | --- | --- |
| POST | `/auth/register` | `email`, `password` (12–128), `full_name`, optional `phone`, `account_type`: `student` or `seller_request` |
| POST | `/auth/login` | `email`, `password` |
| POST | `/auth/refresh` | `refresh_token` |
| POST | `/auth/recover` | `email`; generic 202 response |
| POST | `/auth/verify` | `token_hash`, `type`: `signup` or `recovery` |
| POST | `/auth/password` | Authenticated token plus `password` and matching `refresh_token`; current session is revoked after update |
| POST | `/auth/logout` | Authenticated, no body; revokes the backend session and asks Supabase to revoke its refresh session |
| GET / PATCH | `/me` | Own profile; patch only `full_name`, `phone`, `department_id`, `academic_level` |
| GET / POST | `/me/addresses` | Own saved addresses |
| PUT / DELETE | `/me/addresses/:id` | Own address; referenced historical addresses cannot be edited/deleted |
| GET | `/notifications` | Own notifications; pagination |
| PATCH | `/notifications/:id/read` | Mark an owned notification read |

Successful authenticated sessions return `access_token`, `refresh_token`, `expires_at` and the current profile/email. Unverified signup returns 202 with `verification_required`; it does not return administrative/seller privileges. Supabase handles password storage and verification/recovery delivery. Configure confirmation and redirect URLs in the Supabase project.

Address body: `street`, `city`, `state`, optional `country` (default Nigeria), `postal_code`, `is_default`. Pickup checkout never requires a saved street address.

Backend logout revocation also blocks refreshed JWTs with the same verified session ID. Direct Supabase access tokens retain Supabase's own expiry behaviour; see [Supabase sign-out semantics](https://supabase.com/docs/reference/javascript/auth-signout). The frontend should call the backend logout route, discard local tokens and handle 401/403 responses.

## Seller workflow

Students can submit a seller request. Publishing/order tools require an active approved seller. Approval means marketplace administrative approval; it does not invent an official RSU verification authority.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/seller/applications` | `display_name`, `bio`, `department_id`, `affiliation`, `evidence_note` |
| GET | `/seller/application` | Own request, evidence and review result |
| GET / PATCH | `/seller/profile` | Own seller profile; patch `display_name`, `bio` |
| GET | `/seller/dashboard` | Own listing/order counts |
| GET / POST | `/seller/books` | Own listings / create draft |
| GET / PATCH / DELETE | `/seller/books/:id` | Own detail / edit / archive |
| POST | `/seller/books/:id/status` | `status`: `draft`, `pending_review`, `paused`, `archived`, subject to the state machine |
| POST | `/seller/books/:id/image` | Raw JPEG/PNG/WebP body with matching Content-Type, maximum 5 MB |
| GET / POST | `/seller/fulfilment-options` | Own options / create |
| PATCH | `/seller/fulfilment-options/:id` | Edit owned option |
| GET | `/seller/orders` | Own academic orders; optional fulfilment status filter |
| GET | `/seller/orders/:id` | Minimal buyer name, books, total, payment/collection states and timeline |
| PATCH | `/seller/orders/:id/status` | Accepted/ready/cancelled/rejected/collected as allowed |
| POST | `/seller/orders/:id/collect` | Explicit `payment_received` boolean; true is required for cash collection |

Book create body: `title`, `author`, `edition`, `department_id`, `academic_level`, `format`, `condition`, `price`, `stock_qty`; optional `description`, `isbn`, `condition_notes`, `course_ids` (up to 20 distinct active course UUIDs). Patch supports these fields plus `expected_revision`. Read the current seller book's `revision` and include it when changing stock on a previously published listing. A stale revision is rejected rather than overwriting checkout/cancellation inventory changes.

Metadata/image changes on a published/pending book return it to draft; stock-only edits retain publication. `draft → pending_review → published/rejected`; a seller may pause/archive, but cannot publish directly. Archived books are retained for order history. New images are stored in Supabase Storage with content/type checks, unique owner/book paths and queued cleanup for replaced objects.

Fulfilment fields: `kind` (`seller_pickup` or `campus_pickup`), `title`, `location`, `instructions`, `is_active`. Campus options are rejected while the capability is disabled. Snapshot fields remain stable if a seller later changes an option.

Seller order responses omit the buyer's contact email, phone and internal user ID. Other sellers' orders/listings return 404.

## Cart, saved books and reviews

| Method | Route | Purpose |
| --- | --- | --- |
| GET / DELETE | `/cart` | Read server totals / clear own cart |
| POST | `/cart/items` | `{ "book_id": "UUID", "quantity": 1 }` |
| PATCH | `/cart/items/:id` | `{ "quantity": 2 }`; path is a cart item UUID |
| DELETE | `/cart/items/:id` | Remove own item |
| GET | `/wishlist` | Own saved books, paginated |
| PUT / DELETE | `/wishlist/:bookId` | Idempotent save/remove |
| POST | `/books/:bookId/reviews` | `rating` 1–5, `comment`; one review per verified purchaser/book |

Cart quantities are bounded by current availability and 100 copies per item. Unavailable/unpublished items remain identifiable as unavailable without exposing their private metadata. The cart may contain more than one seller, but each checkout must select only one seller. Orders remove only purchased quantities, leaving unrelated seller items intact. Paid **and collected** purchases are required for reviews; comments are not accepted as proof of purchase.

## Checkout, payment and collection

`POST /checkout` (also `POST /orders`) requires authentication and a UUID `Idempotency-Key` header. Keep that key stable while retrying the same request. Use a new key when changing contents or contact/collection choices.

```json
{
  "items": [{ "book_id": "DATABASE-UUID", "quantity": 1 }],
  "fulfilment_option_id": "DATABASE-UUID",
  "contact": {
    "name": "Buyer name",
    "email": "buyer@example.com",
    "phone": "08000000000"
  },
  "payment_method": "pay_on_collection"
}
```

For pay-on-collection the 201 response contains `data.type="order"`, `order_id` and `payment_status="not_started"`. Order/items/payment record, stock deduction, selective cart clearing and receipt queue entries commit atomically. Replaying the key does not reserve twice or create another order. A modified payload with the same key returns 409.

For `payment_method="paystack"` the response contains `data.type="checkout"`, `checkout_id`, `reference`, `authorization_url`, `expires_at`, `status` and total/currency. This is a reservation, **not an order or successful payment**. Redirect to the validated hosted URL; never collect card data in this application.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/checkouts/:id` | Own reservation/initialization state |
| POST | `/checkouts/:id/cancel` | Release a pending reservation |
| POST | `/payments/initialize` | Own `{ "checkout_id": "UUID" }`; does not blindly repeat an uncertain initialization |
| GET | `/payments/:reference/verify` | Own server-side verification; creates an order only after confirmed success |
| POST | `/payments/webhook` | Signed provider-only event inbox; no bearer token |
| GET | `/orders` | Own order history |
| GET | `/orders/:id` | Own snapshots, payment/collection state and timeline |
| POST | `/orders/:id/cancel` | Cancel an uncollected order, restoring stock exactly once |
| GET / POST | `/orders/:id/issues` | Own issue history / report `reason`, `description` |

The server verifies reference, exact kobo amount, NGN currency and **test** domain with Paystack, independently of callback/browser/event claims. Pending/failed payments never create successful orders. Reservations expire after the configured window. A verified payment whose reservation was already released goes to `refund_required`, with no unfulfillable order.

Webhook handling preserves raw bytes. Current `Paystack-Signature` uses configured current/previous signing secrets and a 300-second timestamp window; legacy `x-paystack-signature` is accepted only when no current signing secret is configured. Valid supported events are durably queued before acknowledgment; workers re-verify them with the provider. Replayed events cannot create duplicate orders/payments. Card details/raw provider authorization payloads are not persisted. See [Paystack webhooks](https://paystack.com/docs/payments/webhooks/) and [transaction verification](https://paystack.com/docs/api/transaction/).

An uncertain initialization is not retried with a new payment reference automatically. Read/verify/cancel the existing reservation before starting again. A provider outage can leave money requiring refund review if the reservation later expires; the API reports that state explicitly.

Order collection states: `requested → accepted → ready → collected`. Requested/accepted/ready orders may be cancelled; requested may be rejected. Collected/cancelled/rejected states cannot be reopened through ordinary status edits. Pay-on-collection becomes paid only when an authorized seller/admin explicitly confirms the full payment at collection. Buyers cannot mark themselves paid or collected.

## Administrator operations

All routes below require an active administrator. Administrative account creation remains a trusted provisioning operation; signup/profile JSON cannot promote users.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/admin/dashboard` | Counts, low stock and gross paid book total, not platform revenue |
| GET | `/admin/users` | Filtered/paginated accounts |
| PATCH | `/admin/users/:id/status` | Active/suspended; cannot deactivate the acting/last active admin |
| DELETE | `/admin/users/:id` | Account deactivation, preserving referenced history |
| GET | `/admin/seller-applications` | Review queue, optional `status` |
| POST | `/admin/seller-applications/:id/review` | `decision`: approved/rejected, required `note` |
| GET / POST | `/admin/books` | Listing queue / create draft with approved `seller_id` plus book fields |
| GET / PATCH / DELETE | `/admin/books/:id` | Inspect / edit with stock revision checks / archive |
| POST | `/admin/books/:id/status` | Administrative pause/archive/submission with audit |
| POST | `/admin/books/:id/review` | Pending listing decision: published/rejected plus `note` |
| GET / POST | `/admin/departments`, `/admin/courses` | List/create taxonomy |
| PATCH / DELETE | `/admin/departments/:id`, `/admin/courses/:id` | Edit/deactivate taxonomy |
| GET | `/admin/orders` | Academic orders, optional fulfilment `status` |
| GET | `/admin/orders/:id` | Authorized order overview |
| PATCH | `/admin/orders/:id/status` | Validated administrative transition |
| POST | `/admin/orders/:id/collect` | Collection/payment confirmation |
| GET | `/admin/issues` | Issue review queue |
| POST | `/admin/issues/:id/resolve` | `status`: resolved/closed and `resolution` |
| GET | `/admin/reviews` | Reviews including hidden records |
| PATCH | `/admin/reviews/:id` | Published/hidden moderation state and note |
| GET | `/admin/reports` | `from`, `to` ISO dates; `period`: day/week/month; UTC boundaries |
| GET | `/admin/audit-log` | Paginated audit history |
| GET | `/admin/refunds` | Recent test refund records |
| POST | `/admin/payments/:reference/refund` | Full test refund request: `reason`, optional `return_received` |
| POST | `/admin/refunds/:id/sync` | Independently reconcile provider status |
| POST | `/admin/refunds/:id/retry` | Reconcile uncertainty first, then safely reuse the original refund reference if no provider refund exists |
| POST | `/admin/orders/:id/cash-refund` | Record a cash refund already performed: `reason`, `return_received` |
| GET | `/admin/jobs` | Pending/failed queue counts |
| POST | `/admin/jobs/run` | Run a bounded job batch |
| POST | `/admin/jobs/:kind/:id/retry` | Requeue a failed `email` or `payment` job with audit |

Seller requests cannot be self-reviewed. Listing publication requires an approved active seller and active department. Deactivated records remain referentially intact. Report confirmed totals exclude pending payments and refund-pending/refunded orders.

A refund request is not a completed refund. `submitting/unknown/processing` become `completed` only after a matching independently fetched provider result. Full refunds use a unique stable reference; retry reconciliation avoids duplicate submissions when the original response was lost. Failed provider refunds require operator review. Collected stock is restored only when the administrator explicitly records `return_received=true`. Cash-refund recording does not electronically transfer money. No endpoint assumes a guaranteed refund policy or automatically approves a damaged-book claim.

## Jobs, deployment and frontend handoff

The worker processes signed payment events, expiration, refund reconciliation, replaced-image cleanup and Resend receipt/status notices. It uses bounded retries, database leases and `SKIP LOCKED`; failed items remain inspectable and can be requeued. Email writes join the order transaction. Provider email acceptance is recorded as sent, not claimed as delivery to an inbox. The stable email idempotency key follows [Resend's 24-hour deduplication contract](https://resend.com/docs/dashboard/emails/idempotency-keys).

Use `JOBS_ENABLED=true` in the API, or schedule `npm run jobs` externally. Do not enable online payments without a running expiration/reconciliation worker. Set `EMAIL_ENABLED=true` only after setting a verified sender and key. Supabase Storage uploads require the service key and the migrated image bucket. Production uses HTTPS and verified PostgreSQL TLS.

The frontend uses API UUIDs for records and maps catalogue responses through `client/js/live-data.js`. Preserve refresh tokens appropriately, call backend logout, handle 401/403, and verify authorization and payment status on the server.

Start with `/capabilities`, public discovery, `/auth/login`, `/me`, then seller/student/admin private endpoints. For payment callbacks, verify the reference through the authenticated endpoint before displaying success and use the returned `order_id`. The server response discriminates reservations from actual orders.

Group batches support seller pickup coordination with separate individual orders. Course-representative broadcasts, coupon funding, escrow, live settlement and official campus hubs require separate product rules.
