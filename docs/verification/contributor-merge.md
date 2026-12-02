# Contributor branch merge review

**Verdict: merged locally after fixing integration defects; verification passed.** Each contributor history is preserved. This review covers the contributor changes and the compatibility fixes needed to combine them with the existing application. It also records a second pass for `blessing-cart`, which was reviewed, merged and exercised in a browser after the first two branches landed. It does not claim that the frontend is connected to the live commerce workflows.

## Reviewed branches

| Branch                 | Reviewed tip | Contributor   | Scope                                                                   |
| ---------------------- | ------------ | ------------- | ----------------------------------------------------------------------- |
| `origin/zion`          | `21bef11`    | ZCodes17      | Alternate home, browse and book-detail layouts and preview interactions |
| `origin/pages-13-14`   | `f5f2f55`    | TOCHI         | Two static handover/tracking design variants                            |
| `origin/blessing-cart` | `6db0f14`    | Blessing Wobo | Cart, checkout and order-confirmation designs plus new cover art        |

The starting main commit was `15eabac`, and `blessing-cart` was merged on top of `f284eca`. `origin/Amaewhule_Chiburuoma` was already an ancestor of main and has no commits beyond it, so it was re-checked at the second merge and again had nothing to merge. There were no open pull requests at review time.

All three reviewed branches were fetched and merged in the local checkout before pushing. Git reported no textual conflicts. `pages-13-14` has an independent root commit, so its additive merge explicitly allowed unrelated histories; it did not replace or delete the application tree. No force push, rebase or contributor-history rewrite was used.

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

## `blessing-cart` integration (second pass)

`origin/blessing-cart` added 14 files at the repository root: `cart.*`, `checkout.*`, `order-confirmation.*` and five PNG assets. Git reported no textual conflicts when merging; every conflict was structural, because the branch duplicated the routes of pages that were already wired to the shared preview cart.

| Severity | Original location                                                     | Failure scenario and resolution                                                                                                                                                                                                                                                                                                                                |
| -------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | `blessing-cart:cart.html`, `checkout.html`, `order-confirmation.html` | Pages, stylesheets and modules sat outside the served directory. HTML moved to `client/`, CSS to `client/css/`, modules to `client/js/`; the new cover art moved to `client/assets/books/`.                                                                                                                                                                    |
| High     | `blessing-cart:cart.html`, `checkout.html`, `order-confirmation.html` | The designs reused the live route names and would have replaced the cart flow that `products.html`, `product.html`, `js/ui.js` and `js/cart-page.js` already use. They are served as `/cart-preview.html`, `/checkout-preview.html` and `/order-confirmation-preview.html` instead, and the existing cart pages are unchanged.                                 |
| High     | `blessing-cart:order-confirmation.html` (`div.bg2`)                   | A missing closing `</div>` left the footer wrapper open, implicitly closing `body`; the document did not parse under Prettier. Closed.                                                                                                                                                                                                                         |
| High     | `blessing-cart:checkout.html`                                         | The page had no `<h1>` at all, so the repository page check failed. The breadcrumb "Secure Peer Escrow Checkout" is now the page heading with a reset style.                                                                                                                                                                                                   |
| High     | `blessing-cart:order-confirmation.js` (state machine)                 | Eight seconds after "I have made the transfer" the page announced "Payment Confirmed", claimed lecturers had been notified and activated handover tokens, although no request of any kind was made. States now read `DEMO — VERIFYING` and `DEMO — SIMULATED`, state that nothing was paid, verified or notified, and describe the tokens as fictional values. |
| Medium   | `blessing-cart:cart.js` (static empty-state toggle)                   | The formatted markup leaves whitespace text nodes inside the button, so the script wrote the label into the wrong node and rendered "Toggle Empty State Demo" twice. A label helper now targets the visible node and removes duplicates.                                                                                                                       |
| Medium   | `blessing-cart:order-confirmation.js` (payment voucher)               | The voucher hardcoded two sub-orders, their amounts, a fixed "14:32 WAT" timestamp and an `8841` filename regardless of the cart. It is generated from the stored order and reference now, and marked as a demo.                                                                                                                                               |
| Medium   | `blessing-cart:cart.js` (`showStaticEmptyState`)                      | With the empty-state demo active the checkout link stayed enabled, so an empty cart could proceed to checkout. `aria-disabled` is now kept in sync with the empty state.                                                                                                                                                                                       |
| Medium   | `blessing-cart:cart.js` (catalogue fixtures)                          | Catalogue thumbnails used `client/assets/...` paths, which 404 from inside the served root. Prefix removed.                                                                                                                                                                                                                                                    |
| Low      | `blessing-cart:cart.html`, `checkout.html`, `order-confirmation.html` | Pages loaded Inter from Google Fonts. They now use the existing local `assets/fonts/inter.woff2` with a local `@font-face`.                                                                                                                                                                                                                                    |

Every preview page loads `initContributorUI`, which shows the notice that the data is fictional and that no escrow, payment release, OTP or campus hub is provided. The preview flow keeps its own sample cart in `rsu.academic.cart.v1`; it is not connected to the shared `rsu.preview.cart.v1` used by the catalogue, so books added from `products.html` do not appear in it. The contributor breakpoints were kept, and a later responsive pass removed the horizontal overflow these pages had at narrow widths: all three now report no horizontal overflow at 320, 390, 478, 768, 1024, 1180, 1280 and 1440 px viewports.

## `feat/pages-13-14` v2 pass (third pass)

`origin/feat/pages-13-14` (`e494299`, TOCHI) is the renamed `pages-13-14` branch carrying a second design pass as six new files: `page13-v2.html`, `page14-v2.html` and their stylesheets and scripts. It was based directly on `main` and changed no existing file, so it merged without conflicts as `6a4c158`. The original `origin/pages-13-14` ref was deleted by the same push.

The second pass was a near-copy of the first, and it reintroduced the defects that the first pass had already needed repaired:

| Severity | Original location                                | Failure scenario and resolution                                                                                                                                                                                                                                            |
| -------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | `feat/pages-13-14:client/css/page14-v2.css`      | 224 length units were truncated to `20x`/`142x`, which browsers discard, and the file ended mid-rule inside its `max-width: 760px` block, losing the last four rules and its closing brace. Units restored to `px` and the missing rules rebuilt from the Page 13 variant. |
| High     | `feat/pages-13-14:client/page14-v2.html:442`     | One `</div>` had drifted to the end of the document, leaving the hub card's `.card-inner` unclosed; the page did not parse and Prettier reported an unexpected `</section>`. The divider was moved back into place.                                                        |
| Medium   | `client/page13-v2.html`, `client/page14-v2.html` | The new pages were not part of the preview navigation and did not load the shared notice, so the two links added for them (`4856734`) led to a dead end. They now load `css/contributor-integration.css`, `initContributorUI` and the shared placeholder icon.             |

Both pages nest correctly and parse under Prettier after the repair. They remain fictional design previews with no escrow, OTP or handover service.

## Resulting routes

| Route                                | Result                                                             |
| ------------------------------------ | ------------------------------------------------------------------ |
| `/index.html`                        | Existing primary home, with working catalogue links                |
| `/products.html`                     | Contributor catalogue design using the shared preview fixtures     |
| `/product.html?id=...`               | Contributor detail design, respecting the selected fixture ID      |
| `/browse.html?...`                   | Compatibility redirect to `/products.html`, retaining query/hash   |
| `/Home.html`                         | Contributor alternate home design preview                          |
| `/page13.html`, `/page14.html`       | Contributor tracking design variants, clearly non-operational      |
| `/page13-v2.html`, `/page14-v2.html` | Contributor second-pass tracking variants, clearly non-operational |
| `/seller/listings.html`              | `derick-blaz12` seller catalogue with in-memory book management     |
| `/seller/orders.html`                | `derick-blaz12` order list with simulated escrow and handover      |
| `/seller/order-detail.html?id=...`   | `derick-blaz12` order manifest sharing the list's orders/state     |
| `/hub-custodian.html`                | `Amaewhule_Chiburuoma` hub desk terminal, sample handover only     |
| `/course_rep_notification.html`      | `Amaewhule_Chiburuoma` course-rep SMS broadcast preview            |
| `/cart-preview.html`                 | `blessing-cart` cart design with its own sample quantities         |
| `/checkout-preview.html`             | `blessing-cart` checkout design reading that sample cart           |
| `/order-confirmation-preview.html`   | `blessing-cart` confirmation design with explicit demo states      |

`Amaewhule_Chiburuoma` added the hub custodian and course-rep notification designs. Review found that `hub-custodian.html` had no `h1`, so the shared page check failed; both pages also presented escrow release, fund disbursement and live SMS/telco delivery as working services, which the release scope excludes. The merged version adds a real `h1`, a visible design-preview notice on each page (with the course-rep counts, logs and telco telemetry labelled as sample data), the corrected six-digit OTP that now matches its printed key, a locker badge that no longer overlaps the bay number, the stylesheet utilities the course-rep markup relies on, and Prettier formatting. Both routes are linked from the footer's Marketplace column as previews.

`derick-blaz12` (PR #2) added a seller portal under `/seller/`, linked from the main navigation as **Lecturer Portal**. All three pages read one fixture dataset and a session-scoped progress store, so an order accepted on the list opens with the same state on its manifest; escrow, SMS and token verification remain frontend simulations. The branch's first commit imported `loadProgress`, `saveProgress` and `clearProgress` from a store that never exported them, which failed at module link time and left both order pages as static chrome; the merge includes a repair that adds the store and drops the duplicate two-order fixture the manifest read from.

The existing `/cart.html`, `/checkout.html` and `/order-confirmation.html` routes keep their previous preview behaviour, so the catalogue's add-to-cart flow is untouched. The existing real backend endpoints, role checks, order/payment logic and live Supabase schema remain unchanged. Frontend API integration remains the team's work described in [the beginner guide](../frontend-backend-guide.md).

## Verification

- `npm run check`: JavaScript syntax, page headings, HTML asset references, CSS asset references, relative frontend module imports and frontend dependency/secret-field checks passed. CSS and module reference checks were added to catch the missing assets observed in these branches.
- `npm run format:check` and `git diff --check`: passed.
- `npm test`: all 65 tests passed across 9 files.
- `API_BASE_URL=http://localhost:3001/api node scripts/smoke.js`: all 23 HTML routes served, nested missing/private paths returned 404, API health passed and an unapproved CORS origin was rejected. In PowerShell, set the environment variable separately as shown below.
- All 49 browser assertions passed. Browser checks exercised pagination, search/empty/reset states, department filtering, multiple academic levels across reload, the browse redirect/query, shared-cart additions, quantity controls, selected/invalid detail IDs, keyboard tabs and truthful tracker action feedback.
- The five contributor-backed layouts were visited at 1440, 768 and 320 pixels. Page width, image loading, browser exceptions and failed local requests were checked. Desktop/mobile screenshots were visually inspected locally; generated browser output stays out of Git.

The `blessing-cart` second pass was verified separately, on top of the above:

- `npm run check` and `npm run format:check` passed again with the new pages and modules included.
- All three preview pages returned `200` from the static server together with every referenced stylesheet, module, cover image and the local font. The existing `cart.html` and `checkout.html` still returned `200`.
- A Chromium click-through covered quantity controls, the empty-state toggle, restore and item removal, cart-to-checkout navigation, contact edit/save, fulfilment pricing, step navigation, the review modal, order placement, the redirect and the rendered confirmation (two sub-orders carrying the edited quantities), with no console errors on any page.
- The simulated transfer was driven through both the verifying and simulated-confirmation states to confirm the demo wording and that no real payment, notification or handover token is claimed.
- Not covered: the voucher download (it writes a file through the browser), the WhatsApp and `mailto:` support actions, and narrow-viewport layout, which still overflows as noted above.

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
