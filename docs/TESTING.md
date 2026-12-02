# Tester guide

Updated 2 December 2026. Open the [shared tester site](https://rsu-academic-marketplace.onrender.com). Both the hosted site and `http://localhost:3001` use the configured Supabase database.

## Accounts and setup

Ask the project owner privately for the password for your assigned role. Keep administrator access with the owner or the designated admin tester. Redact credentials and tokens from reports and screenshots.

| Account | Purpose |
| --- | --- |
| `student.one@rsu.example.test` | Primary buyer |
| `student.two@rsu.example.test` | Second buyer for ownership/isolation checks |
| `seller.one@rsu.example.test` | Approved seller with sample listings |
| `seller.two@rsu.example.test` | Another approved seller |
| `admin@rsu.example.test` | Administrator |

Use a dedicated browser profile/incognito session for each role. Default sessions are stored per tab; Remember me uses persistent browser storage. Coordinate fixture accounts so two people do not unintentionally edit the same cart or inventory.

All accounts and sample inventory are fictional. Do not transfer real money, contact actual campus staff or enter real card details. Online payments appear only when test mode is configured. There are no operating official pickup hubs, escrow vaults or automatic payouts.

## 1. Sign in and browse

1. Open `/login.html` and sign in as the primary buyer.
2. Confirm the account page shows the correct person's name and current role.
3. Browse `/products.html`. Search a title, author or course code and combine department, level, format and condition filters.
4. Verify price sorting, result counts, Next/Previous, empty results and Clear all.
5. Open a book and confirm its title, price, stock, cover, edition and seller match the listing. Invalid IDs should show an unavailable state.

Inventory changes as other testers use it. Do not expect a hard-coded count or position for a book.

## 2. Cart and checkout

1. Add an available book from a seller other than the signed-in account.
2. Open `/cart.html`. Change quantity, reload and confirm the server cart persists. Remove an item and verify totals/count update.
3. Add items from both sellers, then open checkout. Choose one seller: only that seller's items should be included in this order.
4. Enter fictional contact details, including a phone number of at least seven characters. Select an actual active collection option and pay-on-collection.
5. Submit once. Detail should show `requested` collection and `not_started` payment. Stock is deducted and only purchased cart quantities are removed.
6. Reload or reopen the order. Contents and unit prices must stay stable even if the listing changes later.

If checkout times out, retry the same attempt with the same selections/contact details. Check account order history first when its result is uncertain. Do not invent another retry key or edit storage to force payment success.

## 3. Seller collection

1. In a separate seller session, open `/seller/orders.html` and find the order.
2. Accept it, then mark it ready. Check the buyer's timeline after each step.
3. Try collection without confirming payment for the cash order. It must not become paid.
4. For this fictional test, explicitly tick full-payment confirmation and confirm collection.
5. The order should become `collected` and `paid`. Buyers cannot perform that seller action.
6. `/hub-custodian.html` must show only authorized seller orders. Administrators can operate across sellers; ordinary buyers cannot access the desk.

The desk uses order UUIDs and server permissions. It does not validate a fabricated six-digit token or release escrow.

## 4. Cancellation and refunds

For a separate uncollected order, record stock, create an order and cancel as its buyer. Stock must return once. Repeating cancellation must not add stock again. Collected/cancelled/rejected orders cannot be reopened through ordinary status actions.

As admin, open Orders and choose a paid order. Record a full cash refund with a reason only after the fictional test payment is considered returned. Select returned books only when copies should be restored. The payment state must become refunded. This records a manual cash refund; it does not send money.

Paystack test refunds have separate submitting/processing/completed states. A request is not a completed refund.

## 5. Inventory and publication

1. As an approved seller, open `/seller/listings.html`.
2. Create a clearly named `Tester ...` draft with department, title, author, edition, format, condition, numeric price and integer stock.
3. Optionally select course references and upload a JPEG, PNG or WebP cover no larger than 5 MB.
4. Save/reload. The draft and cover should persist in PostgreSQL/Storage.
5. Submit for review. It must not appear publicly yet.
6. As admin, review with a meaningful note and publish. It should become public.
7. Change stock only as seller. Publication should stay intact; stale revisions must request a reload.
8. Change metadata or the cover. It should return to draft for review.
9. Pause/archive. Historical order snapshots must remain intact.
10. Add a seller collection option with fictional instructions, then activate/deactivate it and check checkout availability.

Seller CSV export must contain actual own inventory, not another seller's private records.

## 6. Account features

- Edit profile name, phone, department or level and verify persistence. Profile fields must not grant roles.
- Add/remove saved addresses. Historical referenced addresses cannot be removed through a bypass.
- Save a published book to the wishlist, then remove it from the account page.
- Paid-and-collected purchasers can submit one review per book. Reject ineligible accounts and duplicates.
- Report an issue from an owned order. Admin can resolve it with a note visible to the buyer.
- Mark a notification read. Only the account's actual updates should appear.
- Sign out through the UI. Old backend session credentials must stop authorizing private requests.

`/course_rep_notification.html` shows private in-app notifications. Cohort broadcasts/SMS are outside this release.

## 7. Administrator checks

- Dashboard figures come from stored records. Gross paid book value is not commission revenue.
- Review seller requests as a different admin. Applicants cannot approve themselves.
- Suspend/reactivate a non-admin fixture and check access changes. Do not disable the acting/last active admin.
- Create/edit/deactivate a tester department/course and check active public discovery.
- Moderate reviews, resolve issues and check audit history.
- Read reports using UTC boundaries and inspect job counts.
- Promotions clearly state that coupons are not enabled; there must be no fake coupon success.

## 8. Optional online payment tests

Paystack needs a test secret, public HTTPS webhook and running worker. The frontend reads available methods from `/api/capabilities`. Paystack rejects `.test` emails, so the server sends an `example.com` alias for the seeded accounts during test checkout. Your marketplace sign-in and order contact stay the same.

An online checkout creates a reservation, not a paid order. On return, the backend must verify the reference before producing a paid order. Test pending/failed/cancelled/expired states; query-string flags cannot mark orders paid. Never call the webhook from the browser to simulate success.

No live transaction belongs in the default test round. Provider sandbox testing needs configured test credentials.

## 9. Registration and recovery

Use a controlled real address after the owner verifies Supabase email delivery and allows the current login/recovery redirects. Reserved fixture `.test` addresses cannot receive mail.

Registration requires a 12–128 character password and email confirmation. Choosing seller requests access; it does not approve it. Recovery must establish a verified recovery session before saving a password, then require sign-in again.

The frontend handles Supabase URL fragments and `token_hash` callbacks. A success message alone does not prove email delivery or hosted redirect configuration.

## 10. Group batches

From the seller portal, open **Group batches** and select one published book in stock, one active pickup option, and a capacity of at least two. Open the batch. In a separate buyer session, open **Group orders**, join the batch, and reload to confirm that the count and your membership persist. Buy a copy at its listing price through the usual cart and checkout, and select the batch’s pickup option. Joining alone does not hold stock or create an order.

Leave the batch from **My groups** and check that the count falls by one. Close the batch as the owning seller, then confirm that the public list no longer shows it and another buyer cannot join. Public pages show counts only. Use the private tester database for these checks.

## Bug reports

Include route, action, role, approximate time, expected/actual result, HTTP status and non-sensitive error code/request ID from DevTools Network. Redact credentials, contact details and connection strings.

For example: `As buyer, quantity 3 on /cart.html returned 409 INSUFFICIENT_STOCK, while the reloaded page still showed 4 copies.` State whether another tester changed the same inventory. Do not delete orders, reset stock in SQL or promote yourself to make a test pass.
