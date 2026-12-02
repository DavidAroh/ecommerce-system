# STORE_NAME — Design System & Engineering Documentation

## 1. Design Tokens & CSS Variables
```css
:root {
  /* Color Palette */
  --bg-0: #FAF8F4;
  --bg-1: #FFFFFF;
  --bg-2: #F3F0EA;
  --bg-3: #EAE6DE;
  --glass: rgba(255, 255, 255, 0.72);
  --border: #E4E0D8;
  --border-strong: #CFC9BD;
  --text-1: #1A1A18;
  --text-2: #5E5B54;
  --text-3: #8A867D;
  --accent: #1F3D2B;
  --accent-hover: #2C5640;
  --accent-ink: #FFFFFF;
  --accent-soft: #E6EEE8;
  --highlight: #D99A2B;
  --success: #2E7D4F;
  --warning: #B7791F;
  --danger: #C0392B;
  --info: #2563A8;
  --overlay: rgba(26, 26, 24, 0.45);

  /* Shadows */
  --shadow-1: 0 2px 8px rgba(26, 26, 24, 0.06);
  --shadow-2: 0 12px 32px rgba(26, 26, 24, 0.10);

  /* Radii */
  --radius-sm: 8px;
  --radius-md: 16px;
  --radius-lg: 24px;
  --radius-full: 999px;

  /* Typography */
  --font-display: 'Playfair Display', Georgia, serif;
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;

  /* Easing & Motion */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
}
```

## 2. Component Inventory
- **Navigation & Chrome**: `.site-header`, `.site-footer`, `.admin-sidebar`, `.admin-topbar`, `.breadcrumbs`
- **Actions**: `.btn` (`.btn--primary`, `.btn--secondary`, `.btn--ghost`, `.btn--danger`, `.btn--sm`, `.btn--lg`)
- **Product Display**: `.product-card`, `.product-grid`, `.rating`, `.price-block`, `.qty-stepper`
- **Feedback & Badges**: `.badge` (`.badge--success`, `.badge--warning`, `.badge--danger`, `.badge--neutral`, `.badge--order-*`), `.toast`, `.modal`, `.skeleton`
- **Forms & Inputs**: `.input`, `.select`, `.textarea`, `.checkbox`, `.radio`, `.search-bar`, `.filter-panel`
- **Data & Tables**: `.data-table`, `.stat-card`, `.order-timeline`, `.stepper`, `.tabs`, `.dropdown`, `.empty-state`

## 3. Deviations
- None. Functional scope strictly follows the frozen specification. Currency symbol is ₦ (Nigerian Naira) throughout.
