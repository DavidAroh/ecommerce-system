> Historical milestone 1 traceability. The current frontend redesign and scope are documented in [frontend-handoff.md](frontend-handoff.md). Backend requirements in this file are not newly implemented by the redesign.

# Requirement traceability

Status is milestone 1, not completion of the full specification. FR ranges are retained exactly because the brief defines grouped IDs rather than assigning a unique sentence to every ID. NFR IDs below are local labels for the six unnumbered NFR groups in the brief.

| Requirement | Foundation files | Remaining milestone / status |
| --- | --- | --- |
| FR-01–FR-05 Auth, verification, reset, profile, addresses | `server/db/migrations/001_initial_schema.sql`, `server/services/supabase.js`, `client/js/auth.js`, `client/login.html`, `client/register.html`, `client/forgot-password.html`, `client/account.html` | M2: endpoints, JWT verification, roles, guards and forms; not implemented |
| FR-06–FR-10 Catalog, search/filter/sort, wishlist | migration indexes, `server/db/seed/`, `client/index.html`, `client/products.html`, `client/product.html` | M3 catalog / M6 wishlist; static home preview only |
| FR-11–FR-15 Cart, totals, stock, persistence, coupons | cart/coupon tables, `client/js/cart.js`, `client/cart.html` | M4 business rules and endpoints; transport helpers only |
| FR-16–FR-21 Checkout, payments, atomic stock, emails | order/item/payment schema, unique gateway reference, raw webhook bytes in `server/app.js`, `server/.env.example`, `client/checkout.html`, `client/order-confirmation.html` | M5 transaction/payment verification; M8 email; not implemented |
| FR-22–FR-26 Orders, status timeline, cancellation, refund | order schema, `client/order-detail.html`, `client/account.html` | M5; transitions, stock restoration and requests not implemented |
| FR-27–FR-28 Reviews and moderation | reviews schema/constraints/index, RLS | M6 customer review eligibility / M7 moderation; not implemented |
| FR-29–FR-34 Admin dashboard, products/categories/images, orders, users, coupons, reports | seven `client/admin/*.html` shells, `client/css/admin.css`, public-read/server-write image bucket, audit schema | M7; no privileged data or actions exposed |
| NFR-PERF Performance | product/category/order indexes; local font/media assets; image dimensions/lazy loading; buildless modules | Pagination/search queries and measured targets pending M3/M8 |
| NFR-SEC Security | `server/app.js`, `server/config.js`, `server/middleware/{validate,error-handler}.js`, schema/RLS, TLS DB config, `client/js/{api,ui,auth}.js`, `.gitignore` | M1 boundary verified; auth/role verification pending M2, audit writes M7 |
| NFR-REL Reliability | migration transaction/checksums/advisory lock, seed transaction, nonnegative stock, unique gateway reference | Future checkout idempotency/transaction and recovery M5; not claimed complete |
| NFR-UX Usability | shared header/footer, navigation, toast/state/form helpers, explicit scaffold notices | Full purchase flow and destructive confirmation pending feature milestones |
| NFR-A11Y Accessibility | semantic HTML, labels, alt/dimensions, skip links, focus styles, native dialog, reduced motion | Foundation browser review; full controls audit pending M8 |
| NFR-COMPAT Browser compatibility | web-platform HTML/CSS/ES modules, no frontend dependencies, fallback fonts | Full latest-two-version browser matrix pending M8 |

Backend tests currently in `server/tests/health.test.js` and `server/tests/schema.test.js` cover the foundation. Cart totals, coupon-service, status-transition and checkout-transaction tests will be added alongside M4/M5 implementation.
