# Milestone 1 verification

Date: 23 November 2026. Scope: repository/database/shared UI foundation. This is not verification of the completed shop.

## Automated checks

- `npm install --no-fund` in `server/` installed dependencies and generated the lockfile; npm reported zero vulnerabilities during installation. Fresh checkouts use `npm --prefix server ci`.
- `npm test`: **12 passing tests** in two files. Real isolated PostgreSQL execution through PGlite with test-only Supabase-owned schemas.
- `npm run check`: JavaScript parses; linked local page assets exist; each HTML page has one H1; no frontend Tailwind/framework runtime or server secret-field names.
- `node scripts/smoke.js` with both local servers running: all 19 required pages returned HTML 200; nested missing page and server/env/reference paths returned 404; live API health 200; unapproved browser origin 403.
- Unconfigured `npm run db:migrate`: refused execution with no committed migration. `npm run db:seed`: refused execution because seeding is disabled. No live Supabase configuration or credentials were used.

## Database evidence

Migration and seed produced 13 RLS-protected business tables, one admin, two customers, six categories, 30 products and three orders with three payments. Tests reran migration and seed without duplicate orders or repeated stock deduction. Tests rejected negative stock, inconsistent totals, another user's address, duplicate gateway references, invalid percent coupons and direct role escalation. Auth trigger ignored metadata requesting admin status. RLS hid private data from guests, isolated customer order/payment reads, hid inactive products from guests, denied suspended customer order reads and allowed active admin reads.

These tests do not cover real Supabase Auth HTTP calls, Storage HTTP uploads, payment verification, email delivery, checkout concurrency, or purchase workflows. They are scheduled for later milestones.

## Browser evidence

The local app was opened in the in-app Chromium browser. Final home captures at 320, 768, 1024 and 1440 px were inspected in full. A 390 px view was also checked during implementation. In final captures all 11 images were loaded and no horizontal overflow was measured against the document's **client width**, excluding its scrollbar. Local font loading succeeded.

Checked search dialog open, labelled field, submission to the catalog scaffold, preview toast/dismiss, mobile navigation expanded state and Escape dismissal, storefront navigation, an admin scaffold, and a nested 404 with working shared styles. No JavaScript errors were recorded during the inspected navigation. Asset/link HTTP checks cover all page scaffolds; this is not a full browser click-through of all later workflows.

Contrast calculated from the retained flat tokens: secondary text on canvas **6.15:1**, primary body text on canvas **16.27:1**, white text on the forest-green primary button **11.93:1**. These support the foundation's text styles; this is not a full automated WCAG certification.

Screenshots: `home-preview.jpg`, `home-320.jpg`, `home-768.jpg`, `home-1024.jpg`, `home-1440.jpg`. Intermediate captures may predate the final verification. The source homepage has been intentionally limited to its first three sections for milestone 1.

## Visual finish review

Direction: supplied frozen Stitch art direction, no random direction/seed. Original hero/category/product imagery, Fraunces/Inter pairing, forest-green controls, warm surfaces and spacing are retained. Source shadows, corners, borders and labels have a documented reference purpose. Mobile category metadata is hidden as in the original; the product list reflows without clipping. Product sample names/prices follow the supplied home export.

The strongest completed view is the desktop hero. The largest remaining visual limitation is scope: later home sections and all full page bodies are intentionally unfinished. The static product cards omit future review/cart/wishlist controls, rather than implying working business behavior. All preview content and pending routes are explicitly labelled.

## Review boundary

Milestone 1 is ready for review. Feature milestones 2–8 remain unimplemented by instruction. Live database migration/seed still require the user's project configuration. No production deployment was made. Start `npm run serve:client` to reopen the preview, and `npm start` for API health.
