> Historical design handoff. On 2 December 2026 the existing contributor pages were connected to the live backend. The preview-only state and earlier scope restrictions below describe the previous delivery. Use the [current frontend guide](frontend-backend-guide.md), [API contract](backend-api.md) and [tester instructions](TESTING.md) for the working application.

> Subsequent backend update: public catalogue GET endpoints are now implemented against the existing academic migration draft. See [backend-catalog-handoff.md](backend-catalog-handoff.md) for the contract and teammate split. This frontend handoff otherwise records the earlier preview delivery; fixtures are not yet connected to the API.

# Frontend team handoff: RSU redesign

The update is limited to the **19 HTML pages already in the repository**, following the user's clarified request on 26 November 2026. No new seller, rep, hub, directory or tracking routes were added. The supplied product definition informs the academic metadata and information architecture; proposed operations in that document are not implemented as live services.

## Existing page map

| Existing URL                                          | Updated purpose / reference                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `index.html`                                          | RSU home: search hero, departments, journey, featured academic books, lecturer section, FAQs |
| `products.html`                                       | Stitch browse catalogue, using existing URL                                                  |
| `product.html?id=…`                                   | Stitch book detail, using existing URL; default sample is Applied Fluid Mechanics            |
| `cart.html`                                           | Seller-grouped academic cart and summary                                                     |
| `checkout.html`                                       | Contact, collection concept, payment-pending and order review                                |
| `order-confirmation.html`                             | Sample reference, payment-not-started state and book manifest                                |
| `order-detail.html`                                   | Existing order route with separate payment/fulfilment states and progress                    |
| `login.html`, `register.html`, `forgot-password.html` | Academic account form layouts; no authentication requests                                    |
| `account.html`                                        | Student overview, orders, profile and saved-book sections                                    |
| `404.html`                                            | Academic marketplace recovery links                                                          |
| `admin/dashboard.html`                                | Marketplace overview and pending operating decisions                                         |
| `admin/products.html`                                 | Book/course listing table; local sample search and filters                                   |
| `admin/categories.html`                               | Department collections and course taxonomy                                                   |
| `admin/orders.html`                                   | Sample book order oversight                                                                  |
| `admin/users.html`                                    | Fictional student profiles and seller requests, no access grants                             |
| `admin/coupons.html`                                  | Existing route retained with explicit unconfigured state                                     |
| `admin/reports.html`                                  | Fixture-derived catalogue counts, no invented live revenue                                   |

## Shared implementation

There is no frontend framework, npm runtime dependency or build step. Each existing HTML file imports its per-page ES module. The five existing CSS files retain their roles: reset/tokens, layout, controls, page patterns and administration.

- `ui.js`: shared header/footer, mobile navigation, safe text escaping, icons, field errors and messages.
- `marketplace.js`: shared preview initialization and add-to-cart behaviour.
- `catalog-data.js`: 11 fictional book records and six department collections. Book fields include `id`, `title`, `author`, `edition`, `isbn`, `course`, `department`, `level`, `format`, `condition`, `seller`, `sellerType`, `price`, `stock`, `image`, optional `gallery` and `modules`.
- `book-components.js`: reusable cards, seller rows, quantity control, manifest and price summary.
- `preview-state.js`: sample cart normalization, totals and session-only sample order summary.
- Existing page modules implement the gallery, keyboard-accessible tabs, catalogue URL filters/pagination, cart quantity/remove controls and form feedback.
- `admin.js`: existing admin sidebar and fictional tables, taxonomy and fixture-derived counts. These public previews deliberately load no private administrative data.

## What works locally

Search matches title, course code (with or without spaces), author, seller and department. Filters combine department, academic level, physical format, condition and maximum price. Numeric price sorting and pagination work. Unmatched searches and invalid book IDs have recovery states.

The sample cart starts with two fictional entries on a fresh browser. Quantities are bounded by sample availability, totals use fixture prices, and duplicate/invalid stored rows are normalized. Cart storage key: `rsu.preview.cart.v1`. The temporary summary uses session storage key `rsu.preview.order.v1` and a `RSU-DEMO-…` reference. It stores only sample item IDs, quantities, the collection concept and timestamp. Contact fields and credentials never enter these stores.

Auth, recovery, profile and checkout forms remain inert until their handlers load. Validation and feedback work; no sign-in, registration, email, role approval, payment or seller notification is performed. Checkout explicitly previews a summary instead of submitting a real order. Payment remains `not_started`, and fulfilment remains unscheduled.

## Team integration work

Replace fixture imports and preview state with the existing `api.js`, `auth.js` and `cart.js` boundaries when authenticated endpoints are implemented. Treat browser totals and roles as untrusted; stock, prices, ownership and authorization must be enforced by the server. Add role guards only alongside backend authorization.

The original backend schema and development seed are unchanged and still describe the earlier boutique milestone. Plan additive migrations for academic fields, seller ownership/verification, courses and pickup-friendly orders before connecting this frontend to live data. Do not modify an already-applied migration or treat the archival boutique seed as academic inventory.

The team owns new seller dashboards/listings/add-edit/order screens, lecturer directory/storefront, course-representative concepts, hub terminal, notifications and any additional routes. They were intentionally left out of this change.

Confirm these product decisions before wiring them: verification authority/evidence, multi-seller checkout, gateway/manual transfer policy, settlement, commissions, collection locations/staff/hours, cancellations/refunds, used-book and digital-material permissions. No escrow, bank account, official pickup hub or university endorsement is assumed.

## Local review

Run `npm run serve:client` and open http://localhost:5500. Run `npm start` separately for the unchanged API foundation. `npm run check`, `npm test` and `node scripts/smoke.js` check source, fixture behaviour, existing backend constraints and served routes. Latest browser evidence is recorded in `docs/verification/rsu-redesign.md`.
