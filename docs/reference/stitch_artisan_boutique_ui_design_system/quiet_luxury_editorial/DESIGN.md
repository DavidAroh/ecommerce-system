---
name: Quiet Luxury Editorial
colors:
  surface: '#fbf9f5'
  surface-dim: '#dbdad6'
  surface-bright: '#fbf9f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3ef'
  surface-container: '#efeeea'
  surface-container-high: '#eae8e4'
  surface-container-highest: '#e4e2de'
  on-surface: '#1b1c1a'
  on-surface-variant: '#424843'
  inverse-surface: '#30312e'
  inverse-on-surface: '#f2f0ed'
  outline: '#727972'
  outline-variant: '#c2c8c1'
  surface-tint: '#466551'
  primary: '#082717'
  on-primary: '#ffffff'
  primary-container: '#1f3d2b'
  on-primary-container: '#87a890'
  inverse-primary: '#accfb6'
  secondary: '#615e57'
  on-secondary: '#ffffff'
  secondary-container: '#e4dfd6'
  on-secondary-container: '#65625b'
  tertiary: '#1c2320'
  on-tertiary: '#ffffff'
  tertiary-container: '#323935'
  on-tertiary-container: '#9ba29e'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c8ebd1'
  primary-fixed-dim: '#accfb6'
  on-primary-fixed: '#022111'
  on-primary-fixed-variant: '#2f4d3a'
  secondary-fixed: '#e7e2d9'
  secondary-fixed-dim: '#cbc6bd'
  on-secondary-fixed: '#1d1b16'
  on-secondary-fixed-variant: '#494740'
  tertiary-fixed: '#dde4df'
  tertiary-fixed-dim: '#c1c8c3'
  on-tertiary-fixed: '#161d1a'
  on-tertiary-fixed-variant: '#414845'
  background: '#fbf9f5'
  on-background: '#1b1c1a'
  surface-variant: '#e4e2de'
  primary-accent-hover: '#2c5640'
  sage-mist: '#e6eee8'
typography:
  headline-1:
    fontFamily: Fraunces
    fontSize: 60px
    fontWeight: '700'
    lineHeight: '1.05'
    letterSpacing: -0.02em
  headline-1-mobile:
    fontFamily: Fraunces
    fontSize: 38px
    fontWeight: '700'
    lineHeight: '1.05'
    letterSpacing: -0.02em
  headline-2:
    fontFamily: Fraunces
    fontSize: 40px
    fontWeight: '600'
    lineHeight: '1.15'
    letterSpacing: -0.01em
  headline-2-mobile:
    fontFamily: Fraunces
    fontSize: 30px
    fontWeight: '600'
    lineHeight: '1.15'
    letterSpacing: -0.01em
  headline-3:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: '1.3'
  headline-3-mobile:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.3'
  body-default:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-small:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-overline:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1.3'
    letterSpacing: 0.12em
  button:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '600'
    lineHeight: '1.4'
    letterSpacing: 0.01em
  price-card:
    fontFamily: Inter
    fontSize: 17px
    fontWeight: '600'
    lineHeight: '1.3'
  price-detail:
    fontFamily: Fraunces
    fontSize: 36px
    fontWeight: '600'
    lineHeight: '1.2'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 3rem
  margin-mobile: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system embodies quiet luxury, tactile minimalism, and refined editorial commerce. It communicates bespoke craftsmanship, measured confidence, and serene elegance without ostentation.

Targeted at an intentional, design-conscious audience, the interface creates an atmosphere reminiscent of an upscale concept store or an artful print monograph. Content is framed with generous whitespace, deliberate structural alignment, and subtle tonal distinctions. Interactions feel deliberate, effortless, and weightless, shifting the focus entirely onto the curation and presentation of physical objects.

## Colors
The palette balances an organic, architectural atmosphere with high legibility and rich botanical accents.

- **Canvas & Surface:**
  - Base canvas: `#fbf9f5` (Warm off-white linen tone).
  - Raised surfaces & product cards: `#ffffff` (Crisp bright white).
  - Structural dividers & boundaries: `#e4e2de` / `#eae8e4`.
- **Primary Expression:**
  - Primary accent: `#1f3d2b` (Deep forest green).
  - Interactive hover state: `#2c5640`.
  - Soft tint & highlights: `#e6eee8` (Tinted sage mist).
- **Text & Readability:**
  - Core headings & body copy: `#1b1c1a` (Soft charcoal black).
  - Secondary metadata & structural labels: `#424843` / `#615e57` (Muted olive stone).
  - Inactive / Disabled state: `#c2c8c1`.

## Typography
The typographic architecture pairs the high-contrast editorial serif `Fraunces` with the clean, modernist neutrality of `Inter`.

- **Fraunces Loading & Configuration:** Load Fraunces strictly with `font-optical-sizing: auto` and weights 600 and 700. This ensures high-contrast display cuts for hero and major headings. Fallback: `Georgia, serif`.
- **Inter Loading & Configuration:** Load Inter across weights 400, 500, and 600. Fallback: `system-ui, sans-serif`.
- **Editorial Headings & Immersion:** Major section anchors and collection titles rely on Fraunces (`headline-1` and `headline-2`) with snug line heights and tightened letter spacing.
- **Section Headers & Product Titles:** Subordinate headings (`headline-3`) shift to Inter 600 for sharp legibility within compact digital grids.
- **Micro-Copy & Navigation:** `label-overline` requires uppercase transformation and `0.12em` tracking. Buttons use Inter 600 at 15px with slight positive letter spacing (`0.01em`).
- **Commercial Pricing Hierarchy:**
  - Card & listing-level prices utilize `price-card` (Inter 600, 17px) to maintain structured tabular precision in catalogs.
  - Detail page focal prices utilize `price-detail` (Fraunces 600, 36px) to echo print lookbook craftsmanship.

## Layout & Spacing
The layout follows a fluid-responsive grid system designed to simulate generous editorial spreads and unhurried exhibition spaces.

- **Desktop (1024px+):** 12-column grid, max-width `1440px`, centered. Standard outer margin is `3rem` (`margin`), column gutters are `1.5rem` (`gutter`).
- **Tablet (768px – 1023px):** 8-column grid with `2rem` outer margins and `1.25rem` gutters.
- **Mobile (< 768px):** 4-column grid with `1.25rem` outer margins (`margin-mobile`) and `1rem` gutters (`gutter-mobile`).
- **Rhythm & Breathing Room:** Collections and lookbook displays favor intentional vertical rhythm, pairing asymmetric object placements with consistent spacing multiples. Elements inside cards and panels adhere strictly to internal spacing from `space-sm` (`0.5rem`) to `space-xl` (`2.5rem`).

## Elevation & Depth
Depth is understated and organic, avoiding artificial drop shadows or high-contrast structural seams.

- **Surfaces & Tonal Separation:** Primary depth is produced through subtle color contrast between the `#fbf9f5` canvas and `#ffffff` surfaces, bound by crisp hairline borders (`#e4e2de`, 1px).
- **Warm Ambient Shadows:** Floating elements (such as quick-add panels, floating navbars, dropdowns, and flyout carts) use ambient, warm-tinted shadows:
  - Resting Card Elevation: `0 4px 20px -2px rgba(97, 94, 87, 0.05)`
  - Interactive / Lifted Elevation: `0 12px 32px -4px rgba(31, 61, 43, 0.08)`
  - Overlays & Drawers: `0 24px 48px -8px rgba(27, 28, 26, 0.12)`

## Shapes
Shapes balance architectural restraint with refined softness.

- **Buttons & Form Inputs:** Set explicitly to `0.5rem` (8px) corner radius, maintaining a tailored, clean profile.
- **Product & Content Cards:** Set to `1rem` (16px, `rounded-lg`), providing a tactile framing that complements product imagery.
- **Hero Banners & Feature Modules:** Large containers and hero media use `1.5rem` (24px, `rounded-xl`) corner rounding.
- **Badges, Tags, & Pills:** Fully circular / pill-shaped (`9999px`) to soften dense typographic details.

## Components

### Buttons
- **Primary:** Filled in `#1f3d2b`, label in `#ffffff` (`button` role, Inter 600, 15px), `0.5rem` radius, subtle `0 4px 12px rgba(31, 61, 43, 0.15)` resting shadow. Transitions to `#2c5640` on hover.
- **Secondary / Outline:** Transparent fill, `1px solid #1f3d2b`, text in `#1f3d2b` (`button` role). On hover, fills with `#e6eee8`.
- **Tertiary / Text:** No border, text in `#1f3d2b` with a 4px underline offset.

### Cards
- **Product Cards:** Surface `#ffffff` with `1rem` radius, bordered with `1px solid #e4e2de`. Pricing rendered via `price-card` (Inter 600, 17px). Image container retains upper `1rem` radius or nests flush with an `0.5rem` inner margin.
- **Editorial Tiles:** Full-bleed imagery with lower overlay badges using `#fbf9f5` backdrops and `0.5rem` inner radii.

### Input Fields & Controls
- **Text Inputs:** `#ffffff` background, `0.5rem` radius, `1px solid #c2c8c1`, text in `#1b1c1a` (`body-default`). Active/Focus state utilizes a `1px solid #1f3d2b` border accompanied by an outer `0 0 0 3px #e6eee8` focus ring.
- **Checkboxes & Radios:** `1px solid #c2c8c1` frame, transitioning to `#1f3d2b` fill with `#ffffff` indicator glyph when selected.

### Chips & Badges
- **Status / Collection Chips:** Background `#e6eee8`, text `#1f3d2b`, fully pill-rounded, typeset in `label-overline` (uppercase, letter-spacing `0.12em`).
- **Neutral Tags:** Background `#fbf9f5`, border `1px solid #e4e2de`, text `#424843`.

### Lists & Cart Rows
- Divided by hairline borders using `#e4e2de`. Item row pricing set with `price-card` (Inter 600, 17px).

### Additional Components
- **Detail Price Display:** Key PDP purchasing sections display value in `price-detail` (Fraunces 600, 36px).
- **Floating Mini-Cart / Drawer:** Slides from viewport edge with soft backdrop blur (`backdrop-filter: blur(8px)` with `rgba(251, 249, 245, 0.8)`), containing `#ffffff` item rows and full-width primary checkout CTA.