# GRC System — Navigation Bar Redesign Design

**Date:** 2026-08-10
**Status:** Design approved by user in conversation (visual mockups reviewed via the brainstorming visual companion); spec drafted, user has directed proceeding straight to implementation.

## Purpose

Since the MUI frontend migration (`2026-08-06-mui-frontend-migration`) deliberately left the app on MUI's bare default theme (`createTheme()` with no overrides — plain blue primary, undecorated `Drawer`/`AppBar`), the app shell currently looks like generic MUI scaffolding rather than a finished product. This phase gives the navigation chrome (sidebar, top bar, footer) — and, as a direct consequence of the palette decision below, the app's global color identity — a professional, premium visual treatment.

## Current State (as of design time)

- `frontend/src/theme.ts`: `export const theme = createTheme()` — zero customization, MUI's stock blue (`#1976d2`) primary.
- `frontend/src/layouts/AppShell.tsx`: `Drawer variant="permanent"` fixed at `DRAWER_WIDTH = 240`, plain text nav links (no icons), `AppBar color="default" elevation={1}` holding only `UserMenu`, plain two-line footer. No collapse/expand behavior.
- `frontend/src/components/UserMenu.tsx`: `Avatar` with no explicit color (falls back to MUI's default neutral grey fill).
- `frontend/src/theme.css`: only motion tokens (`--grc-ease`, `--grc-duration-base`, `@keyframes grc-stagger-in`) survive from the pre-MUI brand system — no color tokens remain.

## Decisions

| Question | Decision |
|---|---|
| Scope | Whole `AppShell` chrome: sidebar, top bar, footer. |
| Visual direction | "Executive Navy" — deep navy (`#0b1f3a`) sidebar with a gold (`#c9a227`) accent, chosen from 3 mocked-up directions (vs. a light indigo SaaS style and a dark-slate/teal fintech style). |
| Palette scope | **Global brand theme.** Navy/gold become `theme.palette.primary`/`secondary` in `theme.ts` — every `Button`, link, focused `TextField`, and `color="primary"`/`"secondary"` `Chip` app-wide picks it up, not just the shell. This is a deliberate, explicitly-confirmed side effect: e.g. every "Save"/"Sign in"/"Add User" contained button switches from MUI blue to navy. |
| Semantic status colors | **Untouched.** `success`/`error`/`warning`/`info` stay MUI defaults — every existing status `Chip` (Active/Inactive, finding status, review verdict, etc.) keeps its current recognizable color. Only `primary`/`secondary` are rebranded. |
| Sidebar behavior | Collapsible: full width (labels + icons) ⇄ icon-only rail. Toggle button lives in the top bar, left-aligned. |
| Collapse persistence | **Not persisted.** Always starts expanded on page load/login; collapse is a per-session convenience only (no `localStorage`). |
| Top bar content | Stays minimal: collapse toggle (left) + `UserMenu` (right). No breadcrumb/section-title — `PageHeader` already shows the page title in the content area, so repeating it in the top bar would be redundant clutter. |
| Top bar background *(revised after Task 2 shipped)* | **Full navy**, matching the sidebar exactly (`linear-gradient(90deg, #0b1f3a, #0d2445)`), with a 2px gold (`#c9a227`) bottom border as the seam against the light content area — not the flat white/hairline bar originally shipped in Task 2. Chosen from two mocked-up options (full navy vs. white bar with a gold underline only) after the user asked for the top bar to carry the brand treatment too. Cascades into `UserMenu.tsx`: the avatar flips to gold-fill/navy-text (from navy-fill/gold-text) and the name/role text becomes white/light-blue-grey, since the original navy-on-white avatar and default dark text would have low contrast on a navy bar. |
| Nav icons | One `@mui/icons-material` outlined icon per nav item (mapping below) — the app currently has zero icon usage outside dialog close buttons, so this is new but uses the already-installed dependency. |
| Footer | Structure/content unchanged (copyright + version, no "Support" link per the prior session's edit); only minor style unification (still built from theme tokens like `divider`/`text.secondary`, which shift automatically with the palette change — no bespoke footer redesign was scoped or mocked up). |

## Palette (`theme.ts`)

```ts
palette: {
  primary: { main: '#0b1f3a' },   // navy — buttons, links, focus states, app-wide
  secondary: { main: '#c9a227' }, // gold — accents, secondary CTAs
}
```

Left at MUI's auto-derived `light`/`dark`/`contrastText` shades (no manual overrides) — the brand only needs two anchor colors; MUI's tonal-offset generation is sufficient and keeps `theme.ts` minimal, consistent with how it was deliberately left minimal by the MUI migration.

Sidebar-specific art direction (background gradient, muted nav-item grey `#9fb2cf`, gold icon tint `#e8c765`, gold-tinted active background) is **not** added to the global theme — it's bespoke chrome styling applied via `sx` directly in `AppShell.tsx`/`UserMenu.tsx`, the same way `AppShell.tsx` already used local `sx` for its Task 4 MUI rebuild. Keeping it local avoids polluting the global palette with narrow decorative tokens that only the shell needs.

## Component Architecture

**`AppShell.tsx`:**
- `NAV_ITEMS` gains an `icon: ReactNode` field (or a component reference rendered inline), one outlined icon per item (mapping below).
- New local state: `const [collapsed, setCollapsed] = useState(false)`. No persistence (per decision above).
- `Drawer` width becomes a constant pair — `EXPANDED_WIDTH = 240`, `COLLAPSED_WIDTH = 72` — with the drawer's paper `width` driven by `collapsed`, transitioning smoothly (MUI's `theme.transitions` on `width`). Because the drawer is `variant="permanent"` inside a flex row, the sibling content `Box` reflows automatically as the width animates — no manual margin math needed.
- Brand area: a small rounded navy swatch containing a gold `ShieldOutlined` icon, plus a "GRC System" wordmark with a smaller "RBT Bank" sub-label underneath (echoing the login page's branding) — wordmark and sub-label hidden when collapsed, icon swatch stays centered.
- Nav items: icon + label row; active item gets a 3px gold left-edge bar (`::before` via `sx`) and a soft gold-tinted background over the navy; inactive items are muted blue-grey, brightening on hover. When collapsed, labels are hidden, icons center, and each item is wrapped in an MUI `Tooltip` (`placement="right"`) so the label is still available (accessibility — an icon-only rail with no label anywhere would be a regression for anyone unfamiliar with the icon set).
- Top bar: `AppBar` switches from `elevation={1}` to `elevation={0}` with an explicit `borderBottom: 1, borderColor: 'divider'` — a flat hairline seam reads more premium than a drop shadow. Gains an `IconButton` (`ChevronLeftOutlined`/`ChevronRightOutlined` depending on `collapsed`) at the left edge that toggles the new state; `UserMenu` stays right-aligned.
- Footer: unchanged structurally.

**`UserMenu.tsx`:**
- `Avatar` gets explicit brand styling (`bgcolor: 'primary.main'`, a light-gold text color, thin gold-tinted border) instead of MUI's default neutral fill, so it reads as intentional on the now-white/hairline-bordered top bar rather than leftover default styling.

**`theme.ts`:**
- Adds the two-color `palette` block above. No other theme sections (`typography`, `components`, `shape`) are touched — out of scope, see below.

## Icon Mapping

| Nav item | Icon (`@mui/icons-material`, outlined) |
|---|---|
| Dashboard | `DashboardOutlined` |
| Policies | `DescriptionOutlined` |
| Findings | `ReportProblemOutlined` |
| Users | `PeopleAltOutlined` |
| Departments | `ApartmentOutlined` |
| Branches | `AccountBalanceOutlined` (bank-column glyph — fits "branches" of a bank literally) |
| Roles & Permissions | `AdminPanelSettingsOutlined` |
| Brand mark | `ShieldOutlined` |
| Collapse toggle | `ChevronLeftOutlined` (expanded → collapse) / `ChevronRightOutlined` (collapsed → expand) |

## Testing

Same convention as every prior UI phase in this repo (no test framework): `npx tsc --noEmit`, `npx eslint .`, `npm run build` from `frontend/`, plus a manual browser pass — log in as `admin@grc.local`/`Admin@12345`, confirm: sidebar renders navy/gold with all 7 icons + labels, active item highlights correctly per route, collapse toggle shrinks to icon rail with working tooltips and back, top bar hairline + toggle + user menu render correctly, buttons/chips elsewhere in the app (e.g. Dashboard, a form's Save button) now render navy instead of MUI blue while status chips (Active/Inactive, finding status) are unchanged, no console errors, no page-level horizontal overflow.

## Out of Scope

- Any change to `typography`, `shape` (border radius), or `components` (style overrides) in `theme.ts` — only `palette.primary`/`palette.secondary`.
- Persisting collapse state (`localStorage`) — explicitly deferred per decision above.
- A functional search bar or notifications bell in the top bar — would be decorative-only UI with no backing feature; not added.
- Breadcrumb/section-title in the top bar — explicitly decided against (redundant with `PageHeader`).
- Footer redesign beyond automatic token-driven color shifts — no bespoke footer treatment was mocked up or scoped.
- Dark mode / theme switching.
- Any non-AppShell/UserMenu page content (tables, forms, dialogs) beyond the passive recoloring that follows from the global `primary`/`secondary` palette change.
