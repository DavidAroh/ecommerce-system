# Frozen design contract

Source: user-supplied Stitch project `9428015375373372035` and the matching local export in `docs/reference/`. Scope: milestone 1 visual foundation only.

## Design read

Quiet boutique commerce with an editorial serif, warm surfaces, forest-green actions, generous spacing, and tactile object photography. Energy 1 / Rhythm 2 / Motion 1. The identity comes from original art direction and object imagery rather than added ornament. Fraunces headings/wordmark and Inter UI follow the later explicit typography update in the reference. No random design direction is introduced.

## Values retained

- Canvas `#FBF9F5`; surfaces white, `#F3F0EA`; text `#1B1C1A` and `#615E57`.
- Primary button `#1F3D2B`, hover `#2C5640`, tint `#E6EEE8`.
- H1 60/38 px, H2 40/30 px, optical sizing enabled. H3 Inter 22/20 px; body 16 px; controls 15 px.
- 72 px header; centered content with 48 px desktop and 20 px mobile margins; two-column desktop hero, image ratio 4:5, max media width 560 px.
- 8 px controls, 16 px cards, 24 px hero frame. Subtle warm shadows, a sparing glass header/caption, and tracked labels are retained because they are explicit features of the frozen reference.
- Six category tiles at desktop, three at tablet, two at mobile. Product preview uses four, two, one columns respectively. These repeated cards represent comparable merchandise, not generic feature marketing.
- Original hero/category/product images are retained locally. The supplied sample claims remain visibly marked as sample merchandising in the preview.

## Scope and verification

The home preview implements the first three reference sections to make shared CSS reviewable. Full home sections and page bodies remain for their milestones. No mini-cart drawer, live chat, dark mode, currency conversion or extra business feature is inferred from reference artifacts. Buttons beyond the current milestone have an explicit notice or point to a labelled scaffold. Keyboard focus, a skip link, native dialog dismissal, mobile navigation, reduced motion and readable text contrast are part of the shared foundation.

Antislop mode selected by user: **after implementation**. Audit only the delivered milestone; do not treat deliberately deferred feature pages as completed UI.
