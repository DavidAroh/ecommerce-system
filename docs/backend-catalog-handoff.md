> 30 November 2026: the user expanded the scope to finish the backend. The earlier teammate split/catalogue-only limits below are historical. See [the current API contract](backend-api.md) for the implemented workflows; frontend preview data is still not connected.

# Backend handoff: public academic catalogue

Implemented on 26 November 2026 as a deliberately limited backend slice. The agreed split leaves **authentication, orders and payments** to the teammate. This work adds public discovery reads only; it does not connect the frontend preview, create seller workflows, accept orders or move money.

## Endpoints

All routes use the existing `/api` prefix and JSON error envelope.

| Method/path | Purpose | Query parameters |
| --- | --- | --- |
| `GET /api/departments` | Active academic departments | `page`, `limit` |
| `GET /api/courses` | Active courses in active departments | `page`, `limit`, `department` (slug), `department_id`, `level`, `code` |
| `GET /api/books` | Public academic book catalogue | `page`, `limit`, `department`, `department_id`, `search`, `course`, `seller_id`, `level`, `format`, `condition`, `min_price`, `max_price`, `in_stock`, `sort` |
| `GET /api/books/:id` | One publicly visible book | UUID path parameter; no query fields |

Pagination defaults to page 1, limit 20; limit is capped at 50 and page at 1000. Unknown fields, repeated scalar fields, invalid IDs, unsupported levels, malformed course codes and reversed price ranges return `400 VALIDATION_ERROR`. A valid filter with no matches returns an empty list, including accurate totals on an out-of-range page.

Course filters accept `ENG201` or `ENG 201` and normalize them to the stored `ENG 201` code. Search is a literal substring across title, author, edition, ISBN, public seller name and department, plus normalized exact course-code matching. SQL and LIKE metacharacters are treated as text, not query instructions.

- Levels: 100, 200, 300, 400, 500, 600, 700.
- Formats: `paperback`, `hardcover`, `spiral_bound`.
- Conditions: `new`, `like_new`, `very_good`, `good`, `fair`.
- Sort: `newest` (default), `price_asc`, `price_desc`, `title`. Each includes an ID tie-breaker.
- `in_stock=true` means positive stock; `in_stock=false` means zero stock. With no filter, both may appear.
- Prices are Naira decimal strings such as `"8500.00"`, consistently in list and detail responses. Sort and range comparisons remain numeric in PostgreSQL.

Example request:

```powershell
Invoke-RestMethod 'http://localhost:3000/api/books?department=engineering&course=ENG201&sort=price_asc&limit=6'
```

List response shape:

```json
{
  "data": [],
  "pagination": { "page": 1, "limit": 6, "total": 0, "pages": 0 }
}
```

Each returned book includes `id`, `title`, `description`, `author`, `edition`, `isbn`, `academic_level`, `format`, `condition`, `condition_notes`, `price`, `stock_qty`, `image_url`, `created_at`, `updated_at`, a department object, a seller object, and an array of active course references. Detail returns `{ "data": { ...book } }`. Public seller fields are limited to `id`, `display_name` and `verification_status`.

## Publication and privacy boundary

The catalogue returns only active products with `moderation_status='published'`, active book/seller departments, and an approved seller profile whose user is an active seller. Legacy boutique stock, drafts, pending/rejected/paused/archived listings, inactive departments, unapproved sellers and suspended sellers are hidden. Hidden and unknown book IDs both return `404 BOOK_NOT_FOUND`.

Private legal names, phone numbers, emails, application evidence, affiliation and review notes are not selected. Active course associations are returned only when their departments are also active. There are no account-dependent preview exceptions in these public routes, even if a caller supplies an Authorization header.

Database connections can bypass RLS, so every catalogue read applies explicit publication and visibility predicates. Dynamic values are bound SQL parameters; column names and ordering come from fixed mappings. The existing RLS migration is retained as a separate layer. See the [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security) for the distinction between database policies and privileged server access.

## Setup and existing work

This checkout already contained an uncommitted academic migration (`002_academic_marketplace.sql`) and authentication/configuration work before this slice began. Those files were preserved without edits. The academic migration is included in the catalogue commit as a shared schema prerequisite; unfinished authentication modules and unrelated drafts remain local. Including schema definitions does not enable their future workflows. This implementation uses the draft's existing `departments`, `courses`, `seller_profiles`, `book_courses` and academic product columns instead of introducing a competing schema.

Review the existing migration with the teammate before applying it: it also contains role/order structures outside this slice. The original `001_initial_schema.sql` remains unchanged. No live migrations or seeds were executed here.

For local reads, configure `DATABASE_URL` and the existing TLS settings in `server/.env`, apply the reviewed migrations using `npm run db:migrate`, then run `npm start`. Keep credentials server-side. The original seed remains legacy boutique data and is intentionally not returned as academic inventory. No academic inventory, seller approval or operating policy is silently fabricated by these endpoints.

Without `DATABASE_URL`, reads return `503 DATABASE_NOT_CONFIGURED`. Missing academic relations/columns return `503 CATALOG_NOT_READY`. Recognized connection failures return `503 CATALOG_UNAVAILABLE`. Setup failures never fall back to the frontend's fictional sample books.

## Code ownership and next steps

This slice owns:

- `server/schemas/catalog.js`: strict request validation.
- `server/services/catalog.js`: public projections, parameterized SQL, filtering and pagination.
- `server/routes/catalog.js`: four read routes.
- Small integration changes in `server/app.js`, `server/routes/index.js` and `server/index.js`; the lazy catalogue pool closes on shutdown.
- `server/tests/catalog.test.js`: isolated PostgreSQL/API integration tests.

The teammate owns auth/session/roles, seller approval and listing writes/moderation, stock-changing cart/order transactions, payment verification/settlement, order history/status, uploads and notifications. None of those routes are wired by this slice. Existing uncommitted auth files are not proof that those services are complete.

The frontend team can replace fixture imports with these GET endpoints later. Map current preview fields (`stock`, `image`, `level`, `course`, title-cased format/condition labels) to `stock_qty`, `image_url`, `academic_level`, `courses[]` and API enum labels. The browser's current string fixture IDs are not database UUIDs. Keep its sample cart separate until the teammate supplies authenticated write endpoints and authoritative server pricing.

`createApp(config, { catalogDatabase })` accepts an injected query-capable database for tests. `app.locals.catalog.close()` closes only a pool created by the catalogue, never an injected database owned by the caller.

## Verification

Latest run: **28 tests passed across four test files**, and the source check passed.

`npm run check` and `npm test` cover source validity, the existing backend constraints and the catalogue integration scenarios. Tests execute the actual migrations and SQL against isolated PostgreSQL (PGlite), with fictional test records only. Four pre-existing expectations were aligned with the already-present migration/configuration draft: RLS table count, default student role, exclusion of legacy public inventory and the production configuration fixture.

The new cases cover active taxonomy, normalized course search, combined filters, private-field exclusion, hidden listing states, literal SQL/LIKE characters, numeric sorting, pagination, stock filtering, input bounds, unavailable setup, read-only routing and injected database lifecycle. The live local process was also checked: health responds 200, unconfigured catalogue routes respond 503, and invalid catalogue queries respond 400.
