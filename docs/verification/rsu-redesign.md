# RSU redesign verification — 26 November 2026

Scope: update the 19 existing frontend routes only. No new HTML page, backend endpoint, database migration, role grant or external deployment was introduced.

## Executed checks

- **PASS — Source:** `npm run check` verified JavaScript syntax, local HTML assets, exactly one H1 per page, and forbidden client runtime/secret fields.
- **PASS — Automated tests:** `npm test`: 3 files, 16 tests. Existing API/configuration/schema/RLS/seed tests pass; four new cases verify course-code search, combined filters, numeric sorting, cart normalization/stock bounds and fixture-derived totals.
- **PASS — HTTP:** `node scripts/smoke.js`: all 19 routes return HTML, missing/private paths return 404, API liveness succeeds and an unapproved CORS origin is rejected.
- **PASS — Responsive:** browser checks visited all 19 pages at 320×800, 768×1000 and 1440×1000 (57 page/viewport combinations). Each had one H1, no document-level horizontal overflow, no completed broken images and all preview forms initialized. Tables and tab strips scroll internally where needed.
- **PASS — Runtime:** no browser error log entries were observed during the checks.

## Interaction checks

Course search `eng201` returned two sample matches. Low-to-high sorting returned ₦6,500 then ₦7,200. Pagination displayed items 7–11. Selecting Medical Sciences produced the designed zero-results state; reset restored 11 records.

Book navigation loaded Applied Fluid Mechanics. Gallery selection and accessible tab selection are implemented. ArrowRight moved from Edition & Condition to Collection Information with the selected state updated. Adding two sample copies, decreasing cart quantity, and rendering checkout produced matching ₦29,000 totals. The preview submission generated an `RSU-DEMO-…` reference with payment explicitly not started. No contact fields were stored or submitted.

Removing both sample cart lines displayed the empty cart state. Opening checkout then displayed its no-books recovery state. Sample entries were added again through the homepage controls after testing. Mobile navigation opened and closed with Escape; the mobile filter panel opened and filtering/reset worked.

Admin low-stock filtering showed three fixture listings and an unmatched query produced its table empty state. Registration displayed a password mismatch, then accepted matching input and truthfully reported that seller registration and access were not connected. The selected seller request never became an authenticated or verified account.

## Design delivery checks

- **PASS — Source and scope:** updated Stitch hierarchy, image assets and RSU metadata are applied to the existing routes. Route inventory comparison found no new HTML files. New role portals remain deferred in the handoff.
- **PASS — Truthful states:** all identities/inventory are samples; account, payment, seller verification, campus hubs and administrative mutations are clearly preview/pending/concept states. No bank account, verified-payment claim, operational hub schedule or valid pickup token is published.
- **PASS — Visual purpose and identity:** `docs/design.md` records palette, typography, spacing, component roles, restrained motion and reference-driven hero treatment. Academic departments and course/edition metadata provide the information hierarchy.
- **PASS — Craft and interaction:** the source check, 16 tests, 19-route smoke check and 57 responsive visits pass. Shared controls have native semantics, labels and focus styles; tabs and the mobile menu support keyboard interaction. These are targeted local checks, not a formal WCAG certification or complete browser compatibility audit.

## Captured evidence

- [Desktop home](rsu-home-desktop.jpg)
- [Desktop catalogue](rsu-catalog-desktop.jpg)
- [Mobile home](rsu-home-mobile.jpg)

Client: http://localhost:5500. API foundation: http://localhost:3000/api/health. No Supabase credentials were provided or used, and no live migration or seed was executed. The unchanged backend still contains the original boutique foundation; the frontend handoff calls out the required future academic migrations and service integrations.
