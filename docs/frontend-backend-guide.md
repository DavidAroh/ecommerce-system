# Connecting the frontend to the backend

A practical guide for the RSU Academic Book Marketplace frontend team. Written for developers who are new to working with an API. Updated 30 November 2026.

Read this guide while working in the repository. Use [backend-api.md](backend-api.md) for the complete endpoint and field reference. The code blocks below are implementation examples to apply in your own frontend changes; adding this guide does not connect the existing preview pages automatically.

## Contents

1. [Understand how the application connects](#1-understand-how-the-application-connects)
2. [Start both servers](#2-start-both-servers)
3. [Know which existing files to change](#3-know-which-existing-files-to-change)
4. [Make your first request](#4-make-your-first-request)
5. [Load books and departments](#5-load-books-and-departments)
6. [Connect registration, login and logout](#6-connect-registration-login-and-logout)
7. [Handle expired sessions and password recovery](#7-handle-expired-sessions-and-password-recovery)
8. [Connect the cart and wishlist](#8-connect-the-cart-and-wishlist)
9. [Create an order at checkout](#9-create-an-order-at-checkout)
10. [Handle Paystack test payments](#10-handle-paystack-test-payments)
11. [Connect order history, reviews and notifications](#11-connect-order-history-reviews-and-notifications)
12. [Connect seller and administrator screens](#12-connect-seller-and-administrator-screens)
13. [Handle loading, errors and empty results](#13-handle-loading-errors-and-empty-results)
14. [Debug common problems](#14-debug-common-problems)
15. [Follow an integration and testing order](#15-follow-an-integration-and-testing-order)

## 1. Understand how the application connects

The browser calls our Express backend. The backend talks to Supabase and the payment/email providers.

```text
HTML forms and JavaScript in the browser
                 |
                 | HTTP requests to /api/...
                 v
Express backend in server/
                 |
                 +-- Supabase Auth: accounts and identity
                 +-- Supabase PostgreSQL: books, carts, orders and other records
                 +-- Supabase Storage: book images
                 +-- Paystack: test checkout and verified payment status
                 +-- Resend: configured transactional email jobs
```

For this integration, use our `/api` endpoints. You do not need to install the Supabase JavaScript SDK in the frontend or query database tables directly. Our backend applies ownership checks, calculates prices, validates stock and verifies payments.

Terms used throughout this guide:

| Term          | Meaning                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| Frontend      | The pages and JavaScript the browser runs, in `client/`                       |
| Backend       | The Express service, in `server/`                                             |
| Endpoint      | A URL plus a method, for example `GET /api/books`                             |
| GET           | Read information                                                              |
| POST          | Submit an action or create a record                                           |
| PATCH         | Change selected fields on an existing record                                  |
| PUT           | Set a resource as specified by that endpoint, such as saving a wishlist entry |
| DELETE        | Remove, clear or deactivate, according to the endpoint                        |
| JSON          | The structured data sent between the browser and backend                      |
| UUID          | A database identifier, such as `550e8400-e29b-41d4-a716-446655440000`         |
| Access token  | A user's temporary sign-in credential, sent in an Authorization header        |
| Refresh token | A separate credential used to obtain a renewed session                        |
| Origin        | Protocol, hostname and port together, such as `http://localhost:5500`         |

### Current project state

Supabase is connected locally. All four database migrations have been applied, and the database-backed readiness check passes. The database currently has no sample books or departments. An empty list is therefore an expected successful response until authorized users add data.

The existing frontend pages still use preview fixtures. `previewMode: true` is currently present in `client/js/config.js`. Changing that flag to `false` by itself does not replace fixture imports, attach API handlers or enable authentication.

The confirmed ordering model is:

- One seller per order. A cart may contain several sellers, but checkout must select one seller at a time.
- Pay-on-collection is enabled by default.
- Paystack uses test payments only and is disabled until its server configuration is supplied.
- Campus pickup is disabled until operating arrangements are configured.
- There is no escrow, automatic seller payout, commission or coupon workflow to connect.

### What belongs in the browser

The public API base URL and the signed-in user's session belong in frontend configuration/state. Database passwords, Supabase service keys, Paystack secret keys and Resend keys stay in the backend's ignored `server/.env`. Do not import that file into browser code, copy it into `client/` or commit it.

An administrator or seller button only controls what a person sees. The backend still decides whether their account can perform the action. Editing a local role value must never grant access.

## 2. Start both servers

### Install dependencies once per checkout

Open a terminal at the repository root, where the main `package.json` is located. For the current Windows checkout:

```powershell
cd "C:\Users\ghost\Downloads\e-commerce system"
npm ci
npm --prefix server ci
```

Node.js 22.21 or newer is required. The frontend uses native HTML, CSS and JavaScript modules; there is no frontend build step.

### Backend environment

This computer already has `server/.env`. Preserve it. Another team member cloning the repository will not receive it, because Git ignores it. They should create their own file from `server/.env.example` and arrange server credentials with the backend maintainer through the team's private channel.

For a new checkout only:

```powershell
if (!(Test-Path server/.env)) {
  Copy-Item server/.env.example server/.env
}
```

Important settings:

```dotenv
PORT=3001
FRONTEND_ORIGIN=http://localhost:5500
DATABASE_SSL=true
```

Supabase values and the verified database CA path are configured separately in that private file. A teammate needs a valid certificate file on their own computer; someone else's absolute `DATABASE_SSL_CA_PATH` will not work on theirs. See the setup section in [README.md](../README.md) and the [connection verification notes](verification/backend-completion.md#supabase-connection-verification).

The example environment file defaults to port 3000. This checkout currently uses **3001**. If a teammate chooses a different port, their backend `PORT` and frontend `apiBaseURL` must agree.

For a newly configured database, the backend maintainer runs pending migrations from the repository root:

```powershell
npm run db:migrate
```

Do not edit already-applied SQL migrations. Do not seed a shared database just to fix an empty frontend. Coordinate test data with the backend maintainer. Development seed instructions are in the README; fixture `.test` accounts are not accounts for testing real email delivery.

### Run the API and frontend in separate terminals

Terminal 1, repository root:

```powershell
npm start
```

Terminal 2, repository root:

```powershell
npm run serve:client
```

Use these addresses for the current checkout:

| Address                            | Purpose                                              |
| ---------------------------------- | ---------------------------------------------------- |
| `http://localhost:5500`            | Open the frontend here                               |
| `http://localhost:3001/api/health` | Check that the backend process is running            |
| `http://localhost:3001/api/ready`  | Check that the backend can use the migrated database |
| `http://localhost:3001/api/books`  | Read public books; an empty array is valid           |

Do not open the HTML files with `file://`. Use the static server so JavaScript modules, URLs and browser origins behave correctly.

### Match frontend configuration

Check `client/js/config.js`:

```js
apiBaseURL: "http://localhost:3001/api",
```

The example `client/js/config.example.js` still shows port 3000; copying it must not silently undo your chosen port. Use `localhost:5500` consistently when opening the frontend. `127.0.0.1:5500`, a different port, and an editor's Live Server address are different origins. Changing the frontend origin requires changing `FRONTEND_ORIGIN` and restarting the backend.

Stopping port 3000 did not move this backend automatically. It remains on 3001 until the configuration and running process are changed.

## 3. Know which existing files to change

| File                                                      | What it does now                                      | Integration work                                     |
| --------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| `client/js/config.js`                                     | Public settings and API base URL                      | Match your running backend                           |
| `client/js/api.js`                                        | JSON HTTP wrapper and bearer-token attachment         | Reuse for most requests                              |
| `client/js/auth.js`                                       | Access-token storage and browser guards               | Connect login/logout and plan refresh handling       |
| `client/js/catalog-data.js`                               | Fictional books/departments                           | Replace fixture reads page by page                   |
| `client/js/preview-state.js`                              | Local sample cart/order summary                       | Replace with server cart and order reads             |
| `client/js/marketplace.js`                                | Shared preview cart clicks and preview forms          | Remove/replace preview handlers on integrated pages  |
| `client/js/book-components.js`                            | Cards expect fixture fields and local image filenames | Adapt rendering to the API shape                     |
| `client/js/index.js`, `products.js`, `product.js`         | Home, listing and book detail                         | Load public catalogue endpoints                      |
| `client/js/login.js`, `register.js`, `forgot-password.js` | Preview authentication behaviour                      | Submit real auth requests                            |
| `client/js/cart.js`, `cart-page.js`                       | Old transport helper and preview cart page            | Correct the helper contract, then render server cart |
| `client/js/checkout.js`                                   | Creates a browser-only sample summary                 | Submit `/checkout` and handle its result type        |
| `client/js/order-confirmation.js`, `order-detail.js`      | Sample order views                                    | Verify payment or fetch an owned order               |
| `client/js/account.js`                                    | Preview account views                                 | Read `/me`, `/orders`, `/wishlist`                   |
| `client/js/admin*.js`                                     | Public preview admin screens                          | Add authenticated requests and role-aware UI         |

Each HTML page already imports its page module using `<script type="module">`. Put imports and page logic in that module. Paths such as `./api.js` in this guide assume the file you are editing is inside `client/js/`.

Replace the existing preview submit handler instead of adding a second one. Removing `data-preview-form` prevents `initMarketplace()` from attaching its generic preview submit listener. Integrated forms should become interactive only after their real handler is attached: `form.inert = false`.

For integrated pages, consider initializing shared layout with `initUI()` from `ui.js` and replacing preview cart count/click behaviour explicitly. Calling `initMarketplace()` still registers fixture-based add-to-cart behaviour; setting `previewMode` does not bypass it.

## 4. Make your first request

### Read the raw response once

Open the frontend, press F12, select the browser Console, and run:

```js
const response = await fetch("http://localhost:3001/api/ready");
const body = await response.json();
console.log(response.status, body);
```

Expected response when the database is ready:

```json
{
  "data": {
    "status": "ready",
    "database_verified": true
  }
}
```

`/health` reports process liveness and configuration indicators. Its `database_verified: false` is intentional: that route does not query the database. Use `/ready` for the actual database check.

### Reuse the existing JSON helper

In a page module:

```js
import { api } from "./api.js";

const capabilities = await api("/capabilities");
console.log(capabilities.payment_methods);
```

`api()` already adds the `/api` base configured in `config.js`. Pass `/books`, not `/api/books` or a full URL. GET is the default method.

For a JSON write:

```js
await api("/me", {
  method: "PATCH",
  body: { full_name: "Your chosen display name" },
});
```

The helper converts the object to JSON and adds the saved user's access token. Do not manually call `JSON.stringify()` on `body` when using `api()`. Do not add a second Authorization header; the helper manages it.

### Understand the return value

A raw list response is an envelope:

```json
{
  "data": [],
  "pagination": { "page": 1, "limit": 20, "total": 0, "pages": 0 }
}
```

The existing helper returns `payload.data`, so `await api("/books")` returns the array itself. Do not then read `.data` again. It also drops the outer pagination metadata. Section 5 shows a public catalogue request that keeps it. For private paginated screens, agree on an explicit envelope-return option in the shared helper before implementing pagination; do not infer totals from one page's array length.

The helper throws `ApiError` for HTTP/network errors. Available properties are `message`, `status`, `code` and `details`. On a 401, its default behaviour clears the local session and redirects to login. Use `redirect401: false` for login and recovery-related requests where the page needs to show the error itself.

## 5. Load books and departments

### Load departments for a select

Replace a fixture-based department loop with API values:

```js
import { api } from "./api.js";

const select = document.querySelector('[name="department"]');
const departments = await api("/departments?limit=50");
select.replaceChildren(new Option("All departments", ""));
for (const department of departments) {
  select.add(new Option(department.name, department.id));
}
```

This example reads the first 50 departments. Load further pages if needed. Because the option value is a UUID, send it as `department_id`. The `department` query parameter instead accepts a slug such as `engineering`.

### Keep pagination while loading books

This example uses native `fetch` for a **public** endpoint and keeps the full response envelope:

```js
import { config } from "./config.js";

async function loadBooks({ search = "", departmentId = "", page = 1 } = {}) {
  const query = new URLSearchParams({
    page: String(page),
    limit: "12",
    sort: "newest",
  });
  if (search.trim()) query.set("search", search.trim());
  if (departmentId) query.set("department_id", departmentId);

  const response = await fetch(`${config.apiBaseURL}/books?${query}`, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || "Could not load books.");
  }
  return result;
}

const result = await loadBooks();
console.log(result.data); // Books for this page.
console.log(result.pagination); // Total, page count and page size.
```

Display `result.pagination.total` in the result count. Disable Next when there are no results or the current page reaches `pages`. Reset to page 1 when changing a filter. If you search while typing, debounce requests and abort or ignore older responses so a slow old search cannot overwrite the latest results.

### Map preview filters to supported query parameters

| Current preview value               | API requirement                                                                  |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| Department fixture ID               | Use a database UUID with `department_id`, or a real slug with `department`       |
| `maxPrice`                          | Send `max_price`                                                                 |
| `level`                             | Send `level`, such as `200`                                                      |
| `relevance` sort                    | Not supported; choose `newest`, `price_asc`, `price_desc` or `title`             |
| Title-cased format/condition labels | Send enum values such as `paperback`, `like_new`                                 |
| Several condition checkboxes        | API accepts one `condition`; use a single select or agree on a backend extension |
| Empty filter values                 | Omit them from the query                                                         |

Unknown query fields are rejected. Do not forward the entire form's `FormData` directly to the URL. Construct the allowed query fields explicitly.

### Render the API fields

| Preview field             | API field                                                          |
| ------------------------- | ------------------------------------------------------------------ |
| `id` fixture slug         | `id` database UUID                                                 |
| `title`                   | `title`                                                            |
| `stock`                   | `stock_qty`                                                        |
| `image` filename          | `image_url`, a URL that can also be null                           |
| `department` display text | `department.name`; keep `department.id` for requests               |
| `level`                   | `academic_level`                                                   |
| `course` string           | `courses`, an array; display `courses.map(c => c.code).join(", ")` |
| `seller` string           | `seller.display_name`; keep `seller.id` for grouping               |
| `sellerType`              | No equivalent official job-title field; do not invent one          |
| `price` number            | `price` decimal string, for example `"4500.00"`                    |

`book-components.js` currently builds a local `assets/books/...` image path. Do not pass a Storage URL through that function unchanged. Update the image renderer to use `book.image_url` directly, with an existing local fallback when it is null. Also remove preview-only sample labels when the content is real.

For a simple safe title/link renderer:

```js
function renderBookLink(book) {
  const link = document.createElement("a");
  link.href = `product.html?id=${encodeURIComponent(book.id)}`;
  link.textContent = book.title;
  return link;
}
```

Use `textContent` or the existing escaping utility for server-provided text. Do not interpolate names, reviews or descriptions into unescaped HTML. Use `Number(book.price)` for display formatting only. The backend calculates payable totals.

### Load one book

```js
const id = new URLSearchParams(location.search).get("id");
if (!id) throw new Error("No book was selected.");
const book = await api(`/books/${encodeURIComponent(id)}`);
```

A preview slug such as a sample book name will fail UUID validation. Links must use IDs returned by the API. A hidden, unpublished or inaccessible book returns 404. Render an unavailable state instead of substituting a sample book.

Book detail includes `fulfilment_options`. These are the seller's available collection choices. Their `id` is needed at checkout; the public list exposes the title and type, while private order snapshots include location/instructions.

## 6. Connect registration, login and logout

### Registration

The existing registration form has UI fields that do not match the backend JSON directly. Map them deliberately:

```js
const registration = {
  email: form.elements.email.value.trim(),
  password: form.elements.password.value,
  full_name: form.elements["full-name"].value.trim(),
  account_type:
    form.elements.role.value === "seller" ? "seller_request" : "student",
};
const result = await api("/auth/register", {
  method: "POST",
  body: registration,
  redirect401: false,
});
```

Check that password confirmation matches before sending. Update the existing minimum length and hint from 8 to **12**; the backend accepts 12–128 characters. Do not trim passwords. Send neither `confirm-password` nor a `role` field. The optional department text in the preview form is not a registration field; a real department UUID can be saved later with `PATCH /me`.

With email confirmation enabled, successful registration normally returns `verification_required: true` with HTTP 202. Display its message and ask the person to check their email. Do not call `saveSession()` on that result; it contains no access token. If a response actually contains a session, save it with the normal session helper.

Use controlled real email addresses for email testing. Selecting seller registration requests an account type; it does not approve the person as a seller.

### Login example for the existing page

In `login.html`, replace `data-preview-form="..."` on the form with `data-login-form`. Replace preview-only helper text with the real form status. Then replace the preview-only page script with a handler like this in `client/js/login.js`:

```js
import { api } from "./api.js";
import { saveSession } from "./auth.js";
import { initUI, toast } from "./ui.js";

initUI();
const form = document.querySelector("[data-login-form]");
const button = form.querySelector('button[type="submit"], button:not([type])');

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled || !form.reportValidity()) return;
  button.disabled = true;
  try {
    const session = await api("/auth/login", {
      method: "POST",
      body: {
        email: form.elements.email.value.trim(),
        password: form.elements.password.value,
      },
      redirect401: false,
    });
    saveSession(session);
    window.dispatchEvent(new CustomEvent("auth:changed"));
    location.assign("account.html");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    button.disabled = false;
  }
});

form.inert = false;
```

The backend returns `access_token`, `refresh_token`, `expires_at` and `user`. `expires_at` is Unix time in **seconds**, not milliseconds. The existing `saveSession()` stores the access token, expiry and user in local storage; `api()` then attaches that access token to private requests.

The example redirects to a known local page. If you implement the `next` URL from `redirectToLogin()`, validate that it resolves to an allowed same-origin frontend route before using it.

### Read the real account

```js
import { api } from "./api.js";
import { requireAuth } from "./auth.js";

if (requireAuth()) {
  const me = await api("/me");
  console.log(me.full_name, me.role);
}
```

The browser guard helps navigation. The backend validates identity, current account status and permissions independently. Use `/me` for current profile information rather than assuming a saved local role is still current.

### Logout must call the backend

The existing `logout()` in `auth.js` only clears browser state. Replace that action in the integrated frontend with a backend request followed by local cleanup:

```js
import { api } from "./api.js";
import { clearSession } from "./auth.js";

async function signOut() {
  try {
    await api("/auth/logout", { method: "POST", redirect401: false });
  } finally {
    clearSession();
    window.dispatchEvent(new CustomEvent("auth:changed"));
  }
}
```

On success, navigate to the home/login page. If the request fails, local cleanup still happens, but the UI must not claim that server revocation succeeded. Catch that error in the click handler and explain the result. Clear any refresh token held by your new session code too.

## 7. Handle expired sessions and password recovery

### Start with explicit re-login

The current frontend does **not** automatically refresh tokens. `getAccessToken()` stops returning an expired session. For the first integration, a clear sign-in-again flow is valid: handle 401, clear local state and return to login without repeatedly retrying the same failing request.

The existing `saveSession()` also discards `refresh_token`. Do not write refresh code that expects `getUser().refresh_token` to exist.

### Adding refresh later

If the team implements refresh, it must deliberately retain the refresh token from the login/verify response according to its chosen session-storage design. Never log it or put it into a URL. The current local-storage access-token design is a starting point, not an implemented HttpOnly-cookie session system.

The request itself is:

```js
const renewed = await api("/auth/refresh", {
  method: "POST",
  body: { refresh_token: currentRefreshToken },
  redirect401: false,
});
saveSession(renewed);
currentRefreshToken = renewed.refresh_token;
```

`currentRefreshToken` above must come from your session manager; it is not an existing global. Store each newly returned token when rotating sessions. Use one shared in-flight refresh promise so several API calls do not all refresh simultaneously. Retry the original request at most once. Do not automatically replay a checkout with a new idempotency key after refreshing.

### Verification and password recovery need a callback handler

Request a reset email:

```js
const result = await api("/auth/recover", {
  method: "POST",
  body: { email: emailInput.value.trim() },
  redirect401: false,
});
```

Display the generic returned message. It intentionally does not reveal whether the address has an account.

Our backend accepts an email-token verification request with `token_hash` and `type` (`signup` or `recovery`):

```js
const verifiedSession = await api("/auth/verify", {
  method: "POST",
  body: { token_hash: tokenHashFromLink, type: "recovery" },
  redirect401: false,
});
saveSession(verifiedSession);
```

Coordinate the Supabase email template and allowed redirect URLs with the backend maintainer. The configured email link must match the callback format your frontend handles. Do not assume the existing preview login/forgot-password pages already process `token_hash`, a provider URL fragment or an authorization code. `/auth/verify` accepts `token_hash`, not an arbitrary `code` parameter. Remove sensitive callback parameters/fragments from the address bar with `history.replaceState()` after reading them; do not send them to analytics or logs.

For a recovery flow, retain the matching refresh token from that verified session while the person enters their new password. Then submit:

```js
await api("/auth/password", {
  method: "POST",
  body: {
    password: newPasswordInput.value,
    refresh_token: verifiedSession.refresh_token,
  },
  redirect401: false,
});
clearSession();
```

The password route requires both the authenticated access token and its matching refresh session. After success, the backend revokes that session; clear retained refresh state and ask the person to log in again. Do not send a reset email and immediately assume the person is authorized to set a password.

## 8. Connect the cart and wishlist

### Fix the old cart transport helper before reusing it

`client/js/cart.js` predates the academic API. Its existing `addItem()` sends `product_id`, and `updateItem()` uses PUT. The current backend requires **`book_id`** and **PATCH**.

When integrating, replace those two exports with:

```js
export const addItem = (bookId, quantity = 1) =>
  mutate("/cart/items", "POST", { book_id: bookId, quantity });

export const updateItem = (cartItemId, quantity) =>
  mutate(`/cart/items/${encodeURIComponent(cartItemId)}`, "PATCH", {
    quantity,
  });
```

The existing `mutate()` and `getCart()` can then reload the server cart and publish its count event. The preview cart page still needs to switch from `preview-state.js` to those helpers.

Direct request equivalents:

```js
const cart = await api("/cart");
await api("/cart/items", {
  method: "POST",
  body: { book_id: selectedBook.id, quantity: 1 },
});
await api(`/cart/items/${encodeURIComponent(cartItem.id)}`, {
  method: "PATCH",
  body: { quantity: 2 },
});
await api(`/cart/items/${encodeURIComponent(cartItem.id)}`, {
  method: "DELETE",
});
```

Adding an existing book increments its quantity. Do not silently repeat an Add request after a network timeout: it may already have succeeded. Reload the cart to determine the result.

The three identifiers are different:

| Identifier                                | Use it for                                 |
| ----------------------------------------- | ------------------------------------------ |
| Public book `id` / cart `book_id`         | Add to cart, wishlist, checkout and review |
| Cart item `id`                            | Update/remove that cart row                |
| Order `id` / checkout response `order_id` | Read/cancel an actual order                |

Cart responses include `items`, `subtotal`, `tax`, `shipping_fee`, `total`, `currency`, `count` and `can_checkout`. Each item includes `available` and `quantity_available`. Disable ordering for unavailable items and explain why.

Use server totals for the summary. A cart read does not reserve stock, so checkout can still reject a quantity if another person buys it first. `can_checkout` indicates item availability; separately group/select items by `seller_id` to enforce one seller per checkout.

The existing anonymous preview cart is separate from an authenticated server cart. Do not silently send sample IDs or merge its contents. Decide what signed-out users see, such as a sign-in prompt, then render the authenticated cart after login.

### Wishlist

```js
const savedBooks = await api("/wishlist");
await api(`/wishlist/${encodeURIComponent(book.id)}`, { method: "PUT" });
await api(`/wishlist/${encodeURIComponent(book.id)}`, { method: "DELETE" });
```

These endpoints act on the signed-in person's wishlist. Do not pass a user ID in the body. Saving/removing is idempotent: repeating the same desired state does not create duplicates.

## 9. Create an order at checkout

### Build the form from backend data

Before enabling submit:

1. Require a signed-in account.
2. Read `/capabilities` and `/cart`.
3. Select a group of available cart items with the same `seller_id`.
4. Load book detail to obtain that seller's available `fulfilment_options`.
5. Let the buyer choose one option and enter contact name, email and phone.
6. Offer only methods present in `capabilities.payment_methods`.

If there are no active collection options, show an explanation rather than creating a fake option ID. The backend checks ownership, stock, method and option availability again.

Construct the allowed payload explicitly:

```js
const payload = {
  items: selectedItems.map((item) => ({
    book_id: item.book_id,
    quantity: Number(item.quantity),
  })),
  fulfilment_option_id: selectedOption.id,
  contact: {
    name: contactName.value.trim(),
    email: contactEmail.value.trim(),
    phone: contactPhone.value.trim(),
  },
  payment_method: "pay_on_collection",
};
```

Do not include `total`, `price`, `seller_id`, a user role, a cart row ID or a browser-generated order ID. The server resolves those values. Quantity is an integer, not the raw string from an input. The endpoint allows 1–100 copies per item and at most 50 distinct book entries, subject to actual stock.

### Understand idempotency before wiring the button

`POST /checkout` requires an `Idempotency-Key` header containing a UUID. This identifies one checkout attempt. If the connection fails after the server commits, retrying the exact same request with the exact same key returns the same result instead of creating another order.

Generate a key once per attempt, not inside every retry. Keep it across reloads until that attempt has been resolved. A changed payload with the same key returns 409. A new key represents a new purchase attempt and can create another order.

The following example stores only a fingerprint, idempotency key and returned result in session storage. It does not store the contact fields themselves. Keep it in a shared checkout module, and call it from one submit handler with the button disabled while it runs:

```js
import { api } from "./api.js";

import { getUser } from "./auth.js";

const attemptStorageKey = "rsu.checkout.attempt.v1";

async function submitCheckout(payload) {
  const user = getUser();
  if (!user) throw new Error("Sign in before checking out.");
  const userStorageKey = `${attemptStorageKey}:${user.id}`;
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const fingerprint = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  let attempt = JSON.parse(sessionStorage.getItem(userStorageKey) || "null");
  if (attempt && attempt.fingerprint !== fingerprint) {
    throw new Error(
      "Resolve the previous checkout before changing this attempt.",
    );
  }
  if (!attempt) {
    attempt = { key: crypto.randomUUID(), fingerprint };
    sessionStorage.setItem(userStorageKey, JSON.stringify(attempt));
  }
  if (attempt.result) return attempt.result;

  const result = await api("/checkout", {
    method: "POST",
    headers: { "Idempotency-Key": attempt.key },
    body: payload,
  });
  attempt.result = result;
  sessionStorage.setItem(userStorageKey, JSON.stringify(attempt));
  return result;
}
```

The saved attempt is scoped to the signed-in user. Construct payload fields/items consistently when retrying; the example fingerprints their JSON representation. Handle unavailable/corrupt browser storage visibly rather than silently generating a replacement key. If saving the result fails after the API succeeds, the previously saved key can still recover the response on retry.

Keep the saved attempt on an uncertain network failure. Do not clear it in a `finally` block. Read an existing checkout/order to resolve its status. Clear it only after a resolved attempt and an explicit new-checkout action. If the original payload is no longer available after a reload and the result is unknown, inspect order history instead of inventing another key. Coordinate unresolved online reservations with the backend maintainer when necessary.

### Handle the result by type

```js
const result = await submitCheckout(payload);

if (result.type === "order") {
  location.assign(
    `order-detail.html?id=${encodeURIComponent(result.order_id)}`,
  );
} else if (result.type === "checkout") {
  // Continue the online reservation flow described in section 10.
}
```

Pay-on-collection returns `type: "order"`, `order_id` and initially `payment_status: "not_started"`. That is a real order, but it is not paid. Fetch `/orders/:id` for its current details and status instead of rendering the sample confirmation.

Refresh the cart after successful checkout. The server removes only purchased quantities and leaves other sellers' items intact. Do not clear the entire server cart from the browser unless the buyer requested that action.

## 10. Handle Paystack test payments

Only show Paystack when `/capabilities` includes `paystack`. It is currently disabled until test gateway credentials are configured. The frontend does not initialize a transaction directly with a secret key or calculate the gateway amount.

### Starting a test payment

Use the same checkout payload and idempotency handling, with `payment_method: "paystack"`. The backend returns `type: "checkout"`, `checkout_id`, `reference`, `status`, `initialization_state`, `authorization_url`, `expires_at` and the server total.

This is a stock reservation. It is **not an order or a paid receipt**. Save the returned checkout ID/reference for the current attempt. If an authorization URL is returned, redirect to that URL. The backend validates it as the hosted Paystack checkout.

If the URL is absent or the request reports initialization uncertainty, show a pending/recovery state. Read `/checkouts/:id`. Do not repeatedly initialize new transactions or generate replacement payment references. `POST /payments/initialize` accepts `{ checkout_id }` for the existing reservation; its server state decides whether initialization is allowed.

### Returning from the provider

The provider callback leads to `order-confirmation.html`. Treat a reference in its query string as untrusted input until the backend verifies it. With the buyer signed in:

```js
const reference = new URLSearchParams(location.search).get("reference");
if (!reference) throw new Error("No payment reference was supplied.");

const payment = await api(`/payments/${encodeURIComponent(reference)}/verify`);

if (payment.status === "paid" && payment.order_id) {
  const order = await api(`/orders/${encodeURIComponent(payment.order_id)}`);
  // Render this verified order's current data.
}
```

Never display payment success based only on `?status=success`, a redirect, an alert, a client-side event or the existence of an authorization URL. The verification endpoint is owner-scoped; another account cannot claim the reference. If login interrupts the callback, preserve only the validated local return route/reference needed to resume it.

Handle all returned checkout states:

| State                   | Frontend behaviour                                                               |
| ----------------------- | -------------------------------------------------------------------------------- |
| `pending`               | Payment is unconfirmed; show pending and allow a deliberate bounded status check |
| `paid` with `order_id`  | Fetch and display that actual order                                              |
| `expired` / `cancelled` | Explain that the reservation ended; do not show success                          |
| `refund_required`       | Explain that payment needs refund review; no fulfillable order was created       |
| `refunded`              | Show the completed refund state                                                  |

Some verification responses also include `provider_status`. A declined/abandoned provider attempt is not a paid order. Avoid infinite polling; stop when navigating away and provide a retry action.

The browser must not call `/payments/webhook`. That route is for signed provider requests. The backend's worker processes verified events and reservation expiry. A refund request is also not a completed refund; display the actual returned refund/payment state.

## 11. Connect order history, reviews and notifications

### Order list and detail

```js
const orders = await api("/orders?page=1&limit=20");
const order = await api(`/orders/${encodeURIComponent(orderId)}`);
```

The list helper returns the array; remember the pagination-envelope limitation from section 4. Detail includes immutable `items[].book_snapshot`, `fulfilment_snapshot`, `events`, totals and contact information appropriate to that caller.

Use the saved order snapshots for purchased titles and unit prices. Do not rebuild a historical order from today's book catalogue or browser preview cart. Render `events` as the status timeline.

Keep payment and collection states separate:

```text
fulfilment_status: requested -> accepted -> ready -> collected
payment_status:   not_started, paid, refund_pending, refunded, etc.
```

A ready cash order can still be unpaid. Buyers cannot mark orders paid or collected. The seller/admin records collection and cash payment.

Buyer cancellation:

```js
await api(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
```

Reload the order and cart afterward. The backend enforces allowed transitions and stock restoration. Do not update stock yourself or immediately label a cancelled paid order refunded.

### Reviews and issues

```js
await api(`/books/${encodeURIComponent(bookId)}/reviews`, {
  method: "POST",
  body: { rating: 4, comment: "The edition matched the listing." },
});

await api(`/orders/${encodeURIComponent(orderId)}/issues`, {
  method: "POST",
  body: {
    reason: "missing_pages",
    description: "Describe the missing section.",
  },
});
```

Reviews require a paid **and collected** purchase and are limited to one review per purchaser/book. Display eligibility errors rather than bypassing them. Issue reasons are `wrong_book`, `damaged`, `missing_pages`, `collection` and `other`. Reporting an issue does not automatically approve a refund.

### Notifications and profile

```js
const notifications = await api("/notifications");
await api(`/notifications/${encodeURIComponent(notificationId)}/read`, {
  method: "PATCH",
});
await api("/me", {
  method: "PATCH",
  body: { department_id: selectedDepartmentId, academic_level: 200 },
});
```

Fetch only the signed-in person's own data. The profile endpoint cannot change roles or verification status. For addresses and other account actions, use the complete API contract.

## 12. Connect seller and administrator screens

### Seller approval sequence

1. Register, verify email and sign in.
2. Submit `POST /seller/applications` with `display_name`, `bio`, a real `department_id`, `affiliation` and `evidence_note`.
3. Read `GET /seller/application` to show pending/approved/rejected state and the review note.
4. An administrator reviews the application. Seller order and listing tools require actual active approval.
5. An approved seller creates a draft book, uploads its image, creates an active collection option and submits the listing for review.
6. An administrator publishes the listing. Only then can eligible buyers see it in the public catalogue.

Do not create a role-selection control that claims to grant seller/admin access. An administrator test account must be provisioned by the trusted backend/project maintainer. Seller and buyer should be different accounts when testing purchases; sellers cannot buy their own listings.

### Create a seller draft

```js
const draft = await api("/seller/books", {
  method: "POST",
  body: {
    title: titleInput.value.trim(),
    author: authorInput.value.trim(),
    edition: editionInput.value.trim(),
    department_id: selectedDepartmentId,
    academic_level: 200,
    format: "paperback",
    condition: "good",
    price: Number(priceInput.value),
    stock_qty: Number(stockInput.value),
    course_ids: selectedCourseIds,
  },
});
```

The variables above come from your form and API-loaded selects. Price is a JSON number with at most two decimal places; stock is an integer. Public book detail has `title`; seller detail can expose database field names such as `name`. Inspect that endpoint's actual response rather than passing a public-card adapter to every screen.

### Upload a book image

This endpoint expects the file's **raw bytes**, not JSON or multipart `FormData`. The current `api()` helper JSON-encodes non-FormData bodies, so use a dedicated raw upload request:

```js
import { config } from "./config.js";
import { getAccessToken } from "./auth.js";

async function uploadBookImage(bookId, file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Select a JPEG, PNG or WebP image.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("The image must be no larger than 5 MB.");
  }
  const token = getAccessToken();
  if (!token) throw new Error("Sign in before uploading.");

  const response = await fetch(
    `${config.apiBaseURL}/seller/books/${encodeURIComponent(bookId)}/image`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": file.type,
        Accept: "application/json",
      },
      body: file,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    },
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || "Upload failed.");
  }
  return result.data;
}
```

Client checks help feedback; the backend checks actual file contents, ownership and permission again. Upload the image before submitting the draft for publication. Image/content edits on a published or pending listing withdraw it to draft for review.

### Submit, collection options and inventory edits

```js
await api(`/seller/books/${encodeURIComponent(bookId)}/status`, {
  method: "POST",
  body: { status: "pending_review" },
});

await api("/seller/fulfilment-options", {
  method: "POST",
  body: {
    kind: "seller_pickup",
    title: "Seller collection",
    location: locationInput.value.trim(),
    instructions: instructionsInput.value.trim(),
    is_active: true,
  },
});
```

For stock on a previously published book, first fetch current seller detail, then send its `revision`:

```js
const current = await api(`/seller/books/${encodeURIComponent(bookId)}`);
await api(`/seller/books/${encodeURIComponent(bookId)}`, {
  method: "PATCH",
  body: { stock_qty: 5, expected_revision: current.revision },
});
```

A 409 revision conflict means checkout or another edit changed the record. Reload and let the seller review the current quantity. Do not automatically retry an absolute stock replacement with a fresh revision, which could erase a concurrent sale. Other metadata edits should send only fields the seller actually changed.

### Seller order progress

Read `/seller/orders` and `/seller/orders/:id`. To accept/ready an order, PATCH its `/status` with `{ status: "accepted" }` or `{ status: "ready" }`. To collect:

```js
await api(`/seller/orders/${encodeURIComponent(orderId)}/collect`, {
  method: "POST",
  body: { payment_received: true },
});
```

For pay-on-collection, set `payment_received: true` only after the seller explicitly confirms receiving the full cash payment. Do not send it automatically on page load or when merely opening an order. Seller responses intentionally omit private buyer email/phone; do not try to restore those fields from another endpoint.

### Administrator pages

Use an active administrator session, a browser guard for navigation, and the matching `/admin/...` endpoint. Useful existing-page mappings:

| Existing admin page | Endpoints                                                             |
| ------------------- | --------------------------------------------------------------------- |
| Dashboard           | `GET /admin/dashboard`                                                |
| Products            | `/admin/books`, listing `/review`, stock/version-aware edits          |
| Categories          | `/admin/departments`, `/admin/courses`                                |
| Users               | `/admin/users`, `/admin/seller-applications` and its `/review` action |
| Orders              | `/admin/orders`, status/collection, issues and refunds                |
| Reports             | `/admin/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&period=day`             |
| Coupons             | No active coupon workflow; retain the explicit unavailable state      |

Application review uses `{ decision: "approved" | "rejected", note }`. Book review uses `{ decision: "published" | "rejected", note }`. Those decisions are different enums. Administrator creation of a book also needs an approved `seller_id`.

Reports use UTC date boundaries. Gross paid book total is not platform commission revenue. A provider refund can be submitting/processing before it is completed. A cash-refund record documents money already returned manually; it does not transfer money.

The complete contract lists all admin routes. Do not connect a preview button to the nearest-looking endpoint without checking the method, ID, body and permitted states.

## 13. Handle loading, errors and empty results

Every integrated screen needs these states:

| State                 | What to show                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Loading               | A clear loading indicator; disable the action being submitted                              |
| Success               | Current server data and an appropriate confirmation                                        |
| Empty                 | An explanation and useful next action, not sample records                                  |
| Validation error      | Field feedback, preserving the person's input                                              |
| No permission         | Explain sign-in/approval requirements without leaking private records                      |
| Network/service error | An honest retry/recovery action; do not claim the write failed for certain after a timeout |

Example error handling:

```js
try {
  await api("/me", { method: "PATCH", body: changes });
} catch (error) {
  for (const issue of error.details || []) {
    console.log(issue.field, issue.message);
    // Map fields such as body.full_name to your visible form errors.
  }
  messageElement.textContent = error.message;
}
```

This diagnostic logs validation field names/messages only. Never log passwords, tokens, request headers or whole authentication responses. Raw backend errors contain a `request_id`; the current `ApiError` wrapper does not preserve that property. Find it in the Network response when reporting an issue to the backend maintainer.

Strict validation means the backend rejects extra fields. Always construct a specific request object. Do not spread a whole book/profile response back into PATCH: read responses include IDs, timestamps, role and other fields the write endpoint does not accept.

## 14. Debug common problems

Open browser DevTools → Network. Perform the action and select its request. Check the URL, method, HTTP status, request fields and response body. An OPTIONS request before a cross-origin write is the browser's normal preflight.

| Symptom                                | Likely cause and action                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Browser cannot reach API               | Start `npm start`; confirm the actual logged port and `apiBaseURL`                                           |
| Request goes to port 3000              | This checkout uses 3001; check configuration and reload the page                                             |
| `/api/api/books`                       | You passed `/api/books` into the helper; pass `/books`                                                       |
| CORS rejection                         | Frontend origin differs from `FRONTEND_ORIGIN`; align it and restart backend                                 |
| 200 with `data: []`                    | Valid empty collection; add approved data through the agreed team process                                    |
| Books missing after seller creation    | Draft/pending/rejected/paused books are not public; check seller approval, active department and publication |
| 400 `VALIDATION_ERROR`                 | Inspect `error.details`; check UUIDs, enum spelling, numeric types and unexpected fields                     |
| Cart add rejects `product_id`          | Use `book_id`                                                                                                |
| Cart quantity change returns 404       | Use PATCH and a cart item ID, not PUT or the book ID                                                         |
| Login error immediately redirects      | Use `redirect401: false` for the login request                                                               |
| Login works but a later request is 401 | Session expired/revoked or was not saved; sign in again or implement the agreed refresh manager              |
| 403                                    | Account is unverified/suspended or lacks approval/role; changing localStorage is not a fix                   |
| 404 for someone's order                | Wrong ID or ownership; only the appropriate buyer/seller/admin scope can read it                             |
| 409 `MIXED_SELLERS`                    | Select a single seller group for this checkout                                                               |
| 409 stock/revision conflict            | Reload current data and let the user review; do not overwrite blindly                                        |
| Missing `pagination`                   | `api()` returned only `.data`; keep the envelope explicitly for paginated screens                            |
| Broken book cover                      | Renderer prepended a local assets path to `image_url`, or no image exists                                    |
| Image upload is rejected               | Send raw supported image bytes with matching Content-Type, not JSON/multipart                                |
| 503 `PAYMENTS_DISABLED`                | Paystack test credentials/capability are not enabled; show available methods                                 |
| 503 readiness/database error           | Backend configuration or migrations need attention; contact the backend maintainer                           |
| 429                                    | Slow down requests; auth endpoints/provider apply limits; avoid automatic loops                              |
| Clicking still shows preview messages  | Old event handlers/fixture imports remain; remove them on the integrated page                                |
| Payment returned but no order appears  | Verify reference through backend; handle pending, expiry and refund-review states                            |

For a useful bug report, include the page/action, request path/method, status, non-sensitive error code/request ID and the expected result. Redact credentials, Authorization headers and personal contact data from screenshots or copied requests.

## 15. Follow an integration and testing order

Work one page/flow at a time:

1. Confirm both servers and `/ready`, then load capabilities.
2. Connect departments, book list, filtering and book detail.
3. Connect registration, email verification, login, `/me` and backend logout.
4. Connect the authenticated cart and wishlist; remove sample cart dependencies there.
5. Connect pay-on-collection checkout with stable idempotency and real order detail/history.
6. Connect seller application/listing/collection tools and the corresponding admin approvals.
7. Connect paid-and-collected reviews, issues, notifications and profile editing.
8. Connect test online checkout/callback verification only after the backend maintainer enables it.
9. Finish agreed refresh/recovery handling, pagination and error/loading states before calling a flow complete.

For a full local purchase exercise, coordinate an administrator, an approved seller, an active department, a published stocked book and an active collection option. Use a separate verified buyer. Public lists are empty until those prerequisites exist. Do not modify the shared database directly to simulate a successful payment or collection.

Before handing over an integrated flow, verify:

- A real request appears in Network and the page renders its response.
- Empty data and a stopped backend produce understandable states.
- Signed-out/private access and wrong-role actions are handled correctly.
- Form fields map to the correct names and enum/numeric types.
- Buttons do not issue duplicate submissions while busy.
- Cart/order displays use server totals, IDs and state rather than browser fixture values.
- Checkout retries preserve their attempt key, and provider redirects do not create fake success.
- Historical orders keep their snapshots after listings change.
- Integrated pages have no leftover preview submit/cart handlers.
- No service secret, database password or token has been committed or logged.

Run the repository checks from the root:

```powershell
npm run format:check
npm run check
npm test
```

These checks complement your browser testing. The HTTP smoke script defaults to API port 3000 and supports a configurable base URL. With both local servers running on this checkout's ports:

```powershell
$env:API_BASE_URL = "http://localhost:3001/api"
node scripts/smoke.js
```

Contributor integration keeps `products.html` as the catalogue and `product.html?id=...` as book detail. `browse.html` redirects to the catalogue while preserving its query. Their updated designs still use the shared fictional catalogue and preview cart; connect real API data using the steps in this guide. `Home.html`, `page13.html` and `page14.html` are additional design previews. The tracking designs do not implement OTP verification, escrow, desk notifications or seller payouts.

Use [backend-api.md](backend-api.md) when adding endpoints not demonstrated here. Use [backend-completion.md](verification/backend-completion.md) to distinguish automated/local connection checks from provider transactions and external end-to-end checks that still need controlled testing.
