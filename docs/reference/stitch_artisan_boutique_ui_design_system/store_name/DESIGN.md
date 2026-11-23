---
name: STORE_NAME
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
  tertiary-container: '#313935'
  on-tertiary-container: '#9aa29d'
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
  tertiary-fixed: '#dce4df'
  tertiary-fixed-dim: '#c0c8c3'
  on-tertiary-fixed: '#161d1a'
  on-tertiary-fixed-variant: '#414944'
  background: '#fbf9f5'
  on-background: '#1b1c1a'
  surface-variant: '#e4e2de'
typography:
  display-hero:
    fontFamily: Playfair Display
    fontSize: 56px
    fontWeight: '600'
    lineHeight: 64px
    letterSpacing: -0.02em
  display-hero-mobile:
    fontFamily: Playfair Display
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Playfair Display
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 48px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: 0em
  headline-md:
    fontFamily: Playfair Display
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: 0em
  headline-sm:
    fontFamily: Playfair Display
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: 0em
  price-lg:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: 0em
  price-md:
    fontFamily: Playfair Display
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.08em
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
This design system embodies quiet luxury, tactile minimalism, and refined editorial commerce. It communicates bespoke craftsmanship, measured confidence, and serene elegance without ostentation. 

Targeted at an intentional, design-conscious audience, the interface creates an atmosphere reminiscent of an upscale concept store or an artful print monograph. Content is framed with generous whitespace, deliberate structural alignment, and subtle tonal distinctions. Interactions should feel deliberate, effortless, and weightless, shifting the focus entirely onto the curation and presentation of physical objects.

## Colors
The palette balances an organic, architectural atmosphere with high legibility and rich botanical accents.

- **Canvas & Surface:**
  - Base canvas: `#FAF8F4` (Warm off-white linen tone).
  - Raised surfaces & product cards: `#FFFFFF` (Crisp bright white).
  - Subtle architectural dividers & boundaries: `#E4E0D8`.
- **Primary Brand Expression:**
  - Primary accent: `#1F3D2B` (Deep forest green).
  - Interactive hover state: `#2C5640`.
  - Soft tint & highlights: `#E6EEE8` (Tinted sage mist).
- **Typography & Readability:**
  - Core copy & headings: `#1A1A18` (Soft charcoal black).
  - Secondary metadata & structural labels: `#5E5B54` (Muted olive stone).
  - Inactive / Disabled state: `#A39E93`.

## Typography
The typographic architecture pairs the editorial elegance of Playfair Display with the structural, modern neutrality of Inter.

- **Editorial Headings & Numeric Values:** All display titles, section headings, collection names, and commercial prices must be typeset in Playfair Display. When rendering prices with the `₦` (Naira) currency symbol, keep the symbol and digits unified within Playfair Display to reinforce an authentic luxury boutique ledger aesthetic.
- **Micro-Copy & Navigation:** Functional labels, interactive controls, tags, and small categories use Inter with elevated tracking (`0.08em`) and uppercase styling where appropriate (`label-caps`).
- **Body & Product Descriptions:** Inter provides unobtrusive clarity across long-form descriptions and specifications, maintaining ample line heights for a relaxed reading cadence.

## Layout & Spacing
The layout follows a fluid-responsive grid system designed to simulate generous editorial spreads and unhurried exhibition spaces.

- **Desktop (1024px+):** 12-column grid, max-width `1440px`, centered. Standard page margins are `margin` (`3rem`), gutters are `gutter` (`1.5rem`).
- **Tablet (768px - 1023px):** 8-column grid with `2rem` margins and `1.25rem` gutters.
- **Mobile (< 768px):** 4-column grid with `margin-mobile` (`1.25rem`) and `gutter-mobile` (`1rem`).
- **Rhythm & Breathing Room:** Collections and editorial lookbooks favor intentional vertical rhythm, pairing asymmetric object placements with consistent spacing multiples. Elements inside cards and panels adhere strictly to internal spacing from `space-sm` (`8px`) to `space-xl` (`40px`).

## Elevation & Depth
Depth in this design system is understated and organic, avoiding artificial drop shadows or high-contrast structural seams.

- **Surfaces & Tonal Separation:** Primary depth is produced through color contrast between the `#FAF8F4` canvas and `#FFFFFF` cards, bound by crisp hairline borders (`#E4E0D8`, 1px).
- **Warm Soft Shadows:** Floating elements (such as quick-add panels, floating navbars, dropdowns, and flyout carts) use ambient, warm-tinted shadows:
  - *Resting Card Elevation:* `0 4px 20px -2px rgba(94, 91, 84, 0.05)`
  - *Interactive / Lifted Elevation:* `0 12px 32px -4px rgba(31, 61, 43, 0.08)`
  - *Overlays & Drawers:* `0 24px 48px -8px rgba(26, 26, 24, 0.12)`

## Shapes
Shapes balance architectural restraint with refined softness.

- **Buttons & Form Inputs:** Set explicitly to `8px` (`0.5rem`) corner radius, maintaining a tailored, clean profile.
- **Product & Content Cards:** Set to `16px` (`1rem`), providing a tactile framing that complements imagery.
- **Hero Banners & Feature Modules:** Large containers and hero media use `24px` (`1.5rem`) corner rounding.
- **Badges, Tags, & Pills:** Fully circular / pill-shaped (`9999px`) to soften typographic details.

## Components

### Buttons
- **Primary:** Filled in `#1F3D2B`, label in `#FFFFFF` (Inter 500), `8px` corner radius, `0 4px 12px rgba(31,61,43,0.15)` resting shadow. Transitions to `#2C5640` on hover.
- **Secondary / Outline:** Transparent fill, `1px solid #1F3D2B`, text in `#1F3D2B`. On hover, fills with `#E6EEE8`.
- **Tertiary / Text:** No border, text in `#1F3D2B` with an underline offset of 4px.

### Cards
- **Product Cards:** Crisp `#FFFFFF` surface with `16px` radius, `1px solid #E4E0D8`. Image container retains upper `16px` radius or nests flush with an `8px` inner margin.
- **Editorial Tiles:** Can feature full-bleed imagery with bottom overlay badges using `#FAF8F4` backdrops and `8px` radii.

### Input Fields & Controls
- **Text Inputs:** `#FFFFFF` background, `8px` radius, `1px solid #E4E0D8`, text in `#1A1A18`. Active/Focus state utilizes a clean `1px solid #1F3D2B` outline accompanied by an outer `0 0 0 3px #E6EEE8` focus ring.
- **Checkboxes & Radios:** `1px solid #E4E0D8` frame, switching to `#1F3D2B` fill with `#FFFFFF` checkmark when selected.

### Chips & Badges
- **Status / Collection Chips:** Background `#E6EEE8`, text `#1F3D2B`, fully pill-rounded, typography `label-caps`.
- **Neutral Tags:** Background `#FAF8F4`, border `1px solid #E4E0D8`, text `#5E5B54`.

### Lists & Cart Rows
- Unbroken horizontal dividers using `#E4E0D8`. Currency items rendered prominently with `price-md` in Playfair Display (e.g., `₦45,000`).

### Additional Components
- **Floating Mini-Cart / Drawer:** Slides from viewport edge with soft backdrop blur (`backdrop-filter: blur(8px)` with `rgba(250, 248, 244, 0.7)`), containing pure white item rows and prominent primary checkout triggers.
- **Lookbook Hotspot:** Circular `#FFFFFF` pin with subtle pulsing `#1F3D2B` halo, revealing an elevated `16px` preview card on interaction.