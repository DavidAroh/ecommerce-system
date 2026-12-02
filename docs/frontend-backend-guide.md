# Working with the connected frontend and backend

Updated 2 December 2026. The existing buyer, seller, administrator, collection desk and notification pages now use the backend. Read the working modules before changing them; old preview stores are historical fixtures.

## 1. Start the project

Use Node 22.21.0 or later. Open a terminal in the repository folder:

```sh
npm ci
npm --prefix server ci
npm start
```

Open `http://localhost:3001`. One process serves HTML and `/api`. Keep its terminal running. `npm run dev` restarts the backend when source changes. Do not open HTML through `file://`.

The owner configures `server/.env` from `server/.env.example`. Ask for development access privately. Each developer needs an ignored environment file; Git intentionally does not distribute credentials. Never put database URLs, passwords or Supabase service keys in frontend files, Git, screenshots or logs.

`GET /api/health` confirms the process is running. `GET /api/ready` must report `database_verified: true`; liveness alone does not prove database readiness. Apply pending migrations using `npm run db:migrate` with an appropriate owner-capable connection. Never edit applied migrations or run seeds on a shared database without coordination.

Live Server on port 5500 remains optional. `client/js/config.js` directs that frontend to port 3001; the exact frontend origin must be allowed by the backend. The single-server setup above is simpler.

## 2. How requests work

```text
HTML + ES modules in client/
        | fetch /api/... with the user's access token
        v
Express in server/ (validation, permissions, prices, transactions)
        |-- Supabase Auth: identity and sessions
        |-- PostgreSQL: marketplace records
        |-- Supabase Storage: book covers
        |-- optional Paystack test gateway and email worker
```

Use our API rather than querying Supabase tables from the browser. The server checks current identity, role, suspension, seller approval and record ownership. Hiding an admin button does not secure a route.

An endpoint is a method plus path. GET reads; POST creates or performs an action; PATCH changes selected fields; PUT sets the specified resource; DELETE removes or deactivates according to its contract. IDs are database UUIDs, never preview slugs or array positions.

Read [backend-api.md](backend-api.md) for exact fields. Unknown fields are rejected. Send only the accepted input; do not send displayed totals, roles or payment results back as authority.

## 3. Where to work

| Responsibility | Module under `client/js/` |
| --- | --- |
| API origin and HTTP/error wrapper | `config.js`, `api.js` |
| Session persistence and refresh | `auth.js` |
| Current-user guard and forms | `live-ui.js` |
| Catalogue model mapping/pagination | `live-data.js` |
| Browse and detail | `products.js`, `product.js` |
| Login, registration, recovery | `login.js`, `register.js`, `forgot-password.js`, `auth-callback.js` |
| Cart and checkout | `cart-page.js`, `cart.js`, `checkout.js` |
| Profile, wishlist, notifications, addresses | `account.js` |
| Order actions, issues, collection, refunds | `order-view.js` |
| Seller shell, inventory, orders | `seller-shell.js`, `seller-listings.js`, `seller-orders.js`, `seller-order-detail.js` |
| Admin screens | `admin.js` |
| Team desk and notification screens | `hub_custodian.js`, `course_rep_notification.js` |

Load scripts with `type="module"`. An admin HTML page is a folder deeper, so its source starts `../js/`. Module imports use paths relative to the importing module. Shared `href()` resolves page links from nested routes.

## 4. Make an API request

```js
import { api } from "./api.js";

const book = await api(`/books/${bookId}`);
const result = await api("/books?page=1&limit=20", { envelope: true });
console.log(result.data, result.pagination);

await api("/cart/items", {
  method: "POST",
  body: { book_id: book.id, quantity: 1 },
});
```

`api()` adds `/api`, serializes JSON, attaches a valid access token, refreshes an expiring session, sets a timeout and throws `ApiError` on failure. Pass a path beginning with one slash, never an external URL. Do not add an Authorization header manually. Normally it returns `data`; `envelope: true` retains pagination. A successful 204 returns null.

Read money values are Naira decimal strings; write prices are numbers with at most two decimal places. `money()` in `ui.js` displays kobo. The server calculates authoritative totals.

Use `textContent` for text. Escape API values with shared `e`/`escapeHTML` before inserting HTML or attribute values. Titles, descriptions, contacts and error messages are untrusted text.

## 5. Guard a page and submit a form

```js
import { api } from "./api.js";
import { setupLiveUI, signedIn, handle, toast } from "./live-ui.js";

setupLiveUI();
const me = await signedIn();
if (me) {
  const form = document.querySelector("[data-profile-form]");
  handle(form, async (data) => {
    await api("/me", {
      method: "PATCH",
      body: { full_name: String(data.get("full_name")).trim() },
    });
    toast("Profile saved.");
  });
}
```

`signedIn()` validates through `/me`; `signedIn(["admin"])` also guards role. Seller screens use the seller shell to check the approved profile. A role cached in storage never grants server permission.

`handle()` prevents duplicate submissions, preserves native validation, disables submission during the request, maps field errors and shows failures. Give inputs visible labels, correct types and matching constraints. Keep loading, empty, success and retry states visible. After a mutation, use its returned record or refetch; do not assume the server accepted a state transition.

## 6. Authentication

Login sessions use `saveSession()`. Default storage is the current tab's session storage; Remember me uses local storage. Both are sensitive: never log sessions or add untrusted scripts. Single-flight refresh saves rotated refresh tokens. Temporary 503 failures preserve the session; a rejected refresh clears it. Ordinary page code uses the API wrapper instead of managing tokens.

Registration requests a buyer account or seller application. Choosing Seller does not approve the application. Passwords must match and have 12–128 characters. A confirmation response is not a signed-in session. Email verification remains required.

Supabase confirmation/recovery links return to `login.html` or `forgot-password.html`. `auth-callback.js` consumes supported session fragments or `token_hash` links and removes credentials from the address bar. Arbitrary PKCE `code` callbacks are not implemented. Configure the actual origin, allow-list and matching templates as explained in [HOSTING.md](HOSTING.md).

Recovery verifies the link before changing the password with a matching refresh token. Logout attempts server revocation and always clears local state. If server revocation fails the UI reports that uncertainty.

## 7. Catalogue, cart and wishlist

Lists are paginated: use `pagination.total` and `pagination.pages`, not the length of one page or a fixed fixture count. `readAll()` traverses pages for complete selectors. `bookModel()` maps raw records into the existing card model. Search and academic/seller filters use actual published inventory.

Adding a cart item uses its book UUID. Updating or removing an existing row uses the different cart item UUID. Refetch after changes to show server prices, availability, stock limits and totals. Wishlist entries also persist in the API. Browser storage is not the source of truth for cart, orders, reviews or notifications.

## 8. Checkout and orders

One order contains one seller's books; other sellers remain in the cart. Select a real active fulfilment option, contact fields and a method advertised by `/capabilities`.

`POST /checkout` requires a UUID `Idempotency-Key`. Retry an uncertain request with the same key and identical payload because it might already have succeeded. `checkout.js` keeps a per-user attempt and hashed fingerprint. Do not create a new key per click or silently change an unresolved payload. Inspect the existing order/reservation first.

Pay-on-collection creates an unpaid order. The approved seller accepts, marks ready, then explicitly confirms cash receipt when collecting. Payment and collection are recorded together by the server. Reservations alone are not payment. Buyer cancellation uses the API, which restores stock exactly once when allowed.

With Paystack test configuration, checkout returns a hosted URL or pending reservation. Redirect to the server-provided URL. The gateway return URL is not proof of payment: `order-confirmation.js` asks the backend to verify. Webhooks and reconciliation handle delayed results. The account page can verify or cancel pending reservations. Never set payment state using browser success flags.

Issues belong to the buyer's order. Reviews require completed-purchase eligibility. Administrator refunds require a reason and an explicit returned-inventory decision. No escrow, commission or automatic seller payout exists.

## 9. Seller and admin changes

Inventory writes send the latest `expected_revision`. On 409, reload before editing again; never overwrite repeatedly with stale revisions. Metadata changes may need review. A stock-only update retains publication. Normalize numeric values and course ID arrays when detecting changed fields.

Cover upload sends raw JPEG, PNG or WebP bytes with the appropriate content type, up to 5 MB. It is not JSON or multipart. Retry against the existing draft ID after an upload failure to avoid duplicate drafts.

Sellers manage real collection options. Do not invent official campus hubs. Admin approval, suspension, moderation, refunds, audits and jobs call real endpoints. Coupons, cohort SMS, escrow and payouts are outside implemented policy; do not simulate successful operations.

## 10. Debug problems

| Result | Check |
| --- | --- |
| Network failure | API terminal, port 3001, configured origin |
| 400 | Exact fields, UUIDs, enums, matching checkout retry payload |
| 401 | Session/refresh; sign in again without logging tokens |
| 403 | Verified email, suspension, current role, seller approval |
| 404 private record | Correct UUID and owning account; inaccessible records deliberately look missing |
| 409 | Stock, order state, revision or idempotency conflict |
| 413 / 415 | Image size and supported content type |
| 429 | Authentication rate limit; stop repeated attempts |
| 503 | Environment configuration, provider availability, migrations |
| Empty catalogue | No published records match filters; do not substitute fake data |
| Broken email redirect | Supabase Site URL, allow-list, callback template |

DevTools → Network shows method, path, status and response. Include the backend `request_id` when asking for help. Redact credentials, contact details and environment values from logs/screenshots. Errors must be visible to the user, not just the console.

## 11. Verify before sharing

```sh
npm run format
npm run check
npm run format:check
npm test
node scripts/smoke.js
```

The smoke check needs the running app. Override its host using `CLIENT_BASE_URL` and `API_BASE_URL`. `scripts/check-contributor-pages.js` is a Playwright CLI public-page and signed-out guard check; run it in a separate empty browser session.

Follow [TESTING.md](TESTING.md) for buyer → seller → admin workflows. The owner shares tester credentials privately. Automated backend tests use their isolated database; interactive tests change actual records in the configured Supabase project. Use fictional details and coordinated test stock.

Check narrow/wide layouts, keyboard navigation, duplicate clicks, empty/error states, refresh and deep links. Confirm another account cannot access an order. Record actual results and provider limits. A hosting configuration file alone does not mean the service is deployed.
