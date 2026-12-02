# RSU frontend redesign

Sources: the updated [Stitch project](https://stitch.google.com/projects/9428015375373372035) and `RSU_Academic_Book_Marketplace_Product_Definition_UIUX_Redesign_Specification.docx` supplied by the user. The document is product/design evidence, not separate authorization to implement every proposed workflow.

## Authorized scope

Update the 19 existing HTML pages. Preserve their URLs and the plain HTML/CSS/ES module stack. The user's later clarification leaves new seller, course-representative and hub screens to the frontend team. No new HTML routes, backend endpoints, role permissions, migrations or seed changes are introduced.

## Visual system

- Navy `#17365D` establishes academic identity and primary actions; teal `#006A65` / `#168C86` marks course references, information and focus.
- Cool canvas `#F7F9FF`, white panels, pale blue `#EDF4FF`, border `#DCE3EA`, text `#182230`, secondary text `#5D6B7A`.
- Inter throughout. H1 30 px, hero 36 px, mobile hero 29 px; section titles 22 px; card titles 13–17 px. Price numerals are tabular.
- 1280 px content boundary with 32/24/16 px gutters; 80 px shared navigation; 24–32 px gaps and panel padding.
- Rounded 8–12 px panels and restrained borders follow Stitch. The hero's cool gradient and soft glows retain its explicit reference treatment and distinguish the search-led discovery area.
- Department cards represent comparable academic collections. Book cards expose course, edition, physical condition, format, price and seller. Inline subject/navigation symbols communicate those fields; initials clearly represent sample identities.
- Desktop catalogue uses a filter sidebar plus three columns; tablet two columns; mobile one column with a collapsible filter panel. Tables scroll inside their own containers.
- Energy 1 / Rhythm 2 / Motion 1. Motion is limited to short hover changes; reduced-motion preferences disable transitions. No additional animation system is introduced.

## Source reconciliation

The reference has named bank details, escrow claims, official hub staffing, lecturer verification, old session dates and institutional policy claims. The product document marks those operational decisions unresolved. The implementation preserves their layout roles while displaying honest pending/concept states. It does not publish bank details, claim official RSU affiliation, invent a live refund guarantee, or generate a valid collection token.

Original Stitch book imagery is stored locally with provenance in `client/assets/books/sources.json`. It is generated sample imagery, not actual inventory evidence. All catalogue data and seller identities are explicitly fictional.

## Implementation boundaries

`products.html` retains the previous catalogue URL while matching Stitch's browse design. `product.html` retains the previous detail URL while matching its book design. `order-detail.html` incorporates the progress layout without adding `track-order.html`. Auth, account and existing admin routes adopt the new academic structure and shared components where an exact updated Stitch counterpart was unavailable.

See [frontend-handoff.md](frontend-handoff.md) for the route map, modules, data fields and integration work. Original boutique exports and milestone evidence remain archival references.
