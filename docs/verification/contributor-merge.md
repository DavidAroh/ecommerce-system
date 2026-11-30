# Contributor branch merge review

**Verdict: merged locally after fixing integration defects; verification passed.** Both original contributor histories are preserved. This review covers the contributor changes and the compatibility fixes needed to combine them with the existing application. It does not claim that the frontend is connected to the live commerce workflows.

## Reviewed branches

| Branch               | Reviewed tip | Contributor | Scope                                                                   |
| -------------------- | ------------ | ----------- | ----------------------------------------------------------------------- |
| `origin/zion`        | `21bef11`    | ZCodes17    | Alternate home, browse and book-detail layouts and preview interactions |
| `origin/pages-13-14` | `f5f2f55`    | TOCHI       | Two static handover/tracking design variants                            |

The starting main commit was `15eabac`. `origin/Amaewhule_Chiburuoma` was already an ancestor of main and had no additional contribution to merge. There were no open pull requests at review time.

Both reviewed branches were fetched and merged in the local checkout before pushing. Git reported no textual conflicts. `pages-13-14` has an independent root commit, so its additive merge explicitly allowed unrelated histories; it did not replace or delete the application tree. No force push, rebase or contributor-history rewrite was used.

The combined changes exceeded 10,000 added lines. Review concentrated on executable JavaScript, navigation and route compatibility, asset loading, shared state, responsive styles and truthful handling of unsupported financial actions. Backend implementation files, database migrations and credentials were preserved.

## Confirmed defects fixed

Line references below identify the original branch versions, before relocation and formatting.

| Severity | Original location                                             | Failure scenario and resolution                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | `zion:client/products.html:1`, `zion:client/js/products.js:1` | Existing catalogue links opened a hard-coded detail page because the catalogue route and module were replaced. The contributor's browse design now serves `products.html`; its detail design serves `product.html?id=...`, with shared fixture selection and an unavailable-ID state. |
| High     | `zion:client/browse.html:10`, `zion:client/products.html:349` | `/client/...` references failed because the static server already serves `client/` as its root; `js/book.js` did not exist, leaving interactions unwired. Local paths and module references were corrected; duplicate inline state/quantity handlers were removed.                    |
| High     | `zion:client/js/products.js:3`, `zion:client/js/browse.js:4`  | Adds used `rsuAcademicBookCart`, while the existing cart/checkout read `rsu.preview.cart.v1`. Added books disappeared on navigation. Contributor pages now use the shared fixture IDs, cart normalization, quantity limits and count events.                                          |
| High     | `pages-13-14:page13.html:7`, `pages-13-14:page14.html:7`      | Pages and their CSS/JS were outside the served directory; the referenced QR and font assets were absent. HTML moved to `client/`, CSS to `client/css/`, and modules to `client/js/`. Fonts use the existing local Inter asset; the QR is explicitly an inactive visual placeholder.   |
| High     | `pages-13-14:page14.html:442`, `pages-13-14:page14.css:614`   | Malformed closing tags, 224 invalid `x` length units and a truncated final media query broke parsing and layout. Tags, `px` units and the missing responsive rules were repaired while retaining the variant's map/content.                                                           |
| High     | `pages-13-14:page13.js:125`, `pages-13-14:page14.js:125`      | Receipt/desk actions displayed success despite making no request or transfer. Messages now explicitly state that no receipt, notification or payout occurred. A visible notice identifies fictional data and unsupported OTP/escrow/hub services.                                     |
| Medium   | `zion:client/js/browse.js:79`                                 | Academic-level controls and displayed pagination did not actually filter/page the data, and static result counts disagreed with visible cards. Shared fixtures now drive filters, real preview pagination, URL state, empty/loading states and counts.                                |
| Medium   | `zion:client/Home.html`                                       | Four image sources were empty. The alternate home now uses existing cover assets and the same preview cart for featured books.                                                                                                                                                        |

Public book content from the contributor designs remains fictional preview data. Claims of live verification, guaranteed refunds, official campus operation or real money movement are not activated by merging a static design. No new payment, escrow, OTP or notification endpoint was introduced.

## Resulting routes

| Route                          | Result                                                           |
| ------------------------------ | ---------------------------------------------------------------- |
| `/index.html`                  | Existing primary home, with working catalogue links              |
| `/products.html`               | Contributor catalogue design using the shared preview fixtures   |
| `/product.html?id=...`         | Contributor detail design, respecting the selected fixture ID    |
| `/browse.html?...`             | Compatibility redirect to `/products.html`, retaining query/hash |
| `/Home.html`                   | Contributor alternate home design preview                        |
| `/page13.html`, `/page14.html` | Contributor tracking design variants, clearly non-operational    |

The existing real backend endpoints, role checks, order/payment logic and live Supabase schema remain unchanged. Frontend API integration remains the team's work described in [the beginner guide](../frontend-backend-guide.md).

## Verification

- `npm run check`: JavaScript syntax, page headings, HTML asset references, CSS asset references, relative frontend module imports and frontend dependency/secret-field checks passed. CSS and module reference checks were added to catch the missing assets observed in these branches.
- `npm run format:check` and `git diff --check`: passed.
- `npm test`: all 65 tests passed across 9 files.
- `API_BASE_URL=http://localhost:3001/api node scripts/smoke.js`: all 23 HTML routes served, nested missing/private paths returned 404, API health passed and an unapproved CORS origin was rejected. In PowerShell, set the environment variable separately as shown below.
- All 49 browser assertions passed. Browser checks exercised pagination, search/empty/reset states, department filtering, multiple academic levels across reload, the browse redirect/query, shared-cart additions, quantity controls, selected/invalid detail IDs, keyboard tabs and truthful tracker action feedback.
- The five contributor-backed layouts were visited at 1440, 768 and 320 pixels. Page width, image loading, browser exceptions and failed local requests were checked. Desktop/mobile screenshots were visually inspected locally; generated browser output stays out of Git.

To repeat the browser regression checks, with the frontend running on port 5500 and Playwright CLI already installed:

```powershell
playwright-cli -s=merge-review open http://localhost:5500/products.html
playwright-cli -s=merge-review run-code --filename=scripts/check-contributor-pages.js
playwright-cli -s=merge-review close
```

That script changes only fictional preview storage in its dedicated browser session. It does not sign in, submit orders or contact payment/email providers. It is a callback for Playwright CLI, not a standalone `node` script or a frontend dependency.

To repeat the HTTP smoke check with both servers running:

```powershell
$env:API_BASE_URL = "http://localhost:3001/api"
node scripts/smoke.js
```

Supabase transaction/provider end-to-end checks were not repeated for this frontend merge. No external message, live payment, refund or database migration was performed as part of the merge verification.
