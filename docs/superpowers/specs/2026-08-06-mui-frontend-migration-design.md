# GRC System — MUI Frontend Migration Design

**Date:** 2026-08-06
**Status:** Design approved by user in conversation; spec drafted — awaiting user review of this document before proceeding to `superpowers:writing-plans`.

## Purpose

The frontend currently runs entirely on `mdb-react-ui-kit` (v10, free tier) plus a custom navy (`#0b1f3a`) / gold (`#d4af37`) / serif-heading "corporate" theme (`theme.css`) built during the Admin Panel Redesign phase and carried through the MDB migration (`2026-08-05-mdb-frontend-migration`).

This phase replaces every `mdb-react-ui-kit` component usage with its MUI (`@mui/material`) equivalent across the entire frontend, then removes `mdb-react-ui-kit` (and the already-unused `lucide-react`) from the dependency tree. Unlike the MDB migration — which was a like-for-like re-skin that deliberately preserved the navy/gold/serif brand — **this migration retires the custom `theme.css` design system entirely**: full default MUI palette, MUI's own `Drawer`/`AppBar` layout primitives for the app shell, no re-skinning. This is a deliberate scope expansion beyond a pure component-library swap, confirmed explicitly with the user.

## Current State (as of design time)

- `frontend/package.json` dependencies: `mdb-react-ui-kit` (^10.0.0), `lucide-react` (^1.6.0, confirmed unused — zero imports anywhere in `frontend/src`), plus `@tailwindcss/vite`/`tailwindcss` (also unused by any component), `axios`, `sweetalert2`, `react-router-dom`.
- `frontend/src/theme.css` — CSS custom properties (`--grc-navy`, `--grc-navy-light`, `--grc-gold`, `--grc-gold-dark`, `--grc-content-bg`, `--grc-card-shadow`, `--grc-card-radius`, `--grc-font-serif`), MDB variable overrides (`--mdb-*`), and hand-written `.grc-*` layout/component classes (shell/sidebar/topbar/footer, dashboard stat/progress cards, user menu). Imported last in `main.tsx`, after `mdb-react-ui-kit/dist/css/mdb.min.css` and `index.css`.
- **14 files** confirmed by grep to import directly from `mdb-react-ui-kit`: `UserMenu.tsx`, `Login.tsx`, `ChangePassword.tsx`, `UserList.tsx`, `DepartmentList.tsx`, `BranchList.tsx`, `RolePermissions.tsx`, `PolicyList.tsx`, `PolicyForm.tsx`, `PolicyDetail.tsx`, `FindingList.tsx`, `FindingForm.tsx`, `FindingDetail.tsx`, `main.tsx`.
- **5 additional files** with no direct MDB import but built on the `.grc-*` CSS system this migration retires: `AppShell.tsx` (shell layout), `PageHeader.tsx`, `StatCard.tsx`, `ProgressCard.tsx`, `Dashboard.tsx`.
- Already-committed motion/animation work from the (now paused) `2026-08-06-frontend-visual-polish-redesign` plan: `useCountUp` (wired into `StatCard`/`ProgressCard`), `FadeIn` (wired into `Login`), `StaggerList` (wired into `Dashboard`). These stay wired through the MUI conversion — no new animation is added to the other ~13 pages in this phase.
- An in-progress task on that same paused plan (Task 8, `UserList.tsx` staggered rows + modal `FadeIn`) had an uncommitted diff — discarded during this design conversation since `UserList.tsx` is rewritten from scratch by this migration anyway.

## Decisions

| Question | Decision |
|---|---|
| Sequencing vs. in-progress visual-polish plan | Stopped where it was (Tasks 1–6 stay committed as-is); MUI migration runs next, as its own plan. |
| Motion/animation scope | Bare component swap — no new `FadeIn`/`StaggerList`/`useCountUp` added to pages that don't already have it. Already-shipped motion is preserved, rewired onto MUI components. |
| Visual direction | Full default MUI palette — no custom navy/gold/serif theme carried forward. |
| App shell | Rebuilt with MUI's own `Drawer` (permanent) + `AppBar`/`Toolbar`, replacing the hand-rolled `.grc-shell`/`.grc-sidebar`/`.grc-topbar` flexbox CSS. |
| Rollout scope | Whole app, one coordinated pass — not phased module-by-module (same approach as the MDB migration). |
| Component replacement | Full replacement per the mapping table below. |
| Cleanup | `mdb-react-ui-kit` and `lucide-react` (unused) removed from `package.json` once no file imports them. |

## Component Mapping

| MDB | MUI |
|---|---|
| `MDBTable`/`MDBTableHead`/`MDBTableBody` | `Table`/`TableHead`/`TableBody`/`TableRow`/`TableCell` (in `TableContainer`) |
| `MDBModal` + `MDBModalDialog`/`Content`/`Header`/`Title`/`Body`/`Footer` (5-part nesting) | `Dialog`/`DialogTitle`/`DialogContent`/`DialogActions` |
| `MDBInput` | `TextField` |
| plain `<select className="form-select">` (MDB free tier had no `Select`) | `Select` + `MenuItem` (native MUI component now available — improvement over the MDB-era fallback) |
| `MDBBtn` | `Button` |
| `MDBBadge` (status pills: Active/Inactive, role badges) | `Chip` (closer semantic fit than MUI's `Badge`, which is a notification-dot overlay, not a status pill) |
| `MDBCard`/`MDBCardBody`/`MDBCardTitle`/`MDBCardText` | `Card`/`CardContent` |
| `MDBDropdown`/`MDBDropdownToggle`/`MDBDropdownMenu`/`MDBDropdownItem` (`UserMenu.tsx`) | `Menu`/`MenuItem` + `IconButton`/`Avatar`, controlled via `anchorEl` state |
| plain `<div className="alert alert-danger">` (MDB free tier had no `Alert`) | `Alert` (native MUI component, `severity="error"`/`"success"`) |
| `.grc-shell`/`.grc-sidebar`/`.grc-topbar`/`.grc-footer` (`AppShell.tsx`) | `Drawer` (permanent variant) + `AppBar`/`Toolbar` + `Box` |
| `.grc-stat-card`/`.grc-progress-card` (`StatCard.tsx`/`ProgressCard.tsx`) | `Card` + `Typography` + `LinearProgress` |
| `MDBCheckbox`/`MDBRadio` (confirmed used in `RolePermissions.tsx`, `PolicyForm.tsx`, `FindingForm.tsx`, `FindingDetail.tsx`) | `Checkbox`/`Radio` + `FormControlLabel` |

`lucide-react` (unused, dead dependency) is not adopted for icons; `@mui/icons-material` is added instead, scoped narrowly to the few affordances MUI conventionally needs (dialog close button, dropdown/select chevrons) — the app currently has no other icon usage to migrate.

## Theming Approach

`theme.css` is retired down to whatever plain, non-brand CSS remains (if any — most of its content is either MDB-variable overrides or `.grc-*` classes tied to components/layout this migration rebuilds on MUI primitives, both removed). `main.tsx` swaps `mdb-react-ui-kit/dist/css/mdb.min.css` for MUI's `<CssBaseline />` (rendered inside a `<ThemeProvider theme={theme}>`, `theme` from `createTheme()` with no custom palette — MUI defaults). Serif headings, navy/gold accents, and all other Admin Panel Redesign–era branding are not carried forward, per the explicit decision above.

## Component Architecture

`PageHeader`, `StatCard`, `ProgressCard`, and `UserMenu` keep their existing external prop interfaces (`{ title, subtitle?, action? }`, `{ value, label }`, `{ label, percent, color? }`, no props) — every consumer page needs zero prop-level changes; only these components' internals move from `.grc-*`/MDB markup to MUI primitives. `StatCard`/`ProgressCard` keep their `useCountUp` wiring; `UserMenu` rebuilds its dropdown as MUI `Menu`.

`AppShell.tsx` is restructured onto MUI `Drawer` (permanent, for the sidebar) + `AppBar`/`Toolbar` (for the topbar) + `Box` (main content/footer regions), replacing its current plain-`div`-plus-`.grc-*`-class structure. `Dashboard.tsx` keeps its `StaggerList`-wrapped grids, restyled with MUI `Grid`/`Box` instead of `.grc-stat-grid`/`.grc-progress-grid`.

## File-by-File Conversion List

Each becomes its own implementation-plan task (one file, one task, one review — same granularity as the MDB migration):

**Foundation (1):** `theme.css` retirement + `main.tsx` `ThemeProvider`/`CssBaseline` swap.
**Shell/shared (5):** `AppShell.tsx`, `PageHeader.tsx`, `StatCard.tsx`, `ProgressCard.tsx`, `UserMenu.tsx`.
**Auth/utility pages (2):** `Login.tsx`, `ChangePassword.tsx`.
**Dashboard (1):** `Dashboard.tsx`.
**Admin CRUD pages (4):** `UserList.tsx` (+ modal), `DepartmentList.tsx` (+ modal), `BranchList.tsx` (+ modal), `RolePermissions.tsx`.
**Policy module (3):** `PolicyList.tsx`, `PolicyForm.tsx`, `PolicyDetail.tsx`.
**Findings module (3):** `FindingList.tsx`, `FindingForm.tsx`, `FindingDetail.tsx`.
**Cleanup (1):** remove `mdb-react-ui-kit`/`lucide-react` from `package.json` once all above are converted and verified.

## Out of Scope

- Any new page, feature, or user-facing functionality — this is a component-library migration only.
- Any backend, API contract, database, or routing change.
- Dark mode / theme switching.
- Adding new animation to the ~13 pages that don't already have `FadeIn`/`StaggerList`/`useCountUp` — deferred to a future phase; only already-shipped motion is preserved.
- `@mui/x-data-grid` or other MUI X/Pro components — plain `Table` covers every current use case (no sorting/filtering/pagination requirements beyond what's already hand-rolled, if any).
- Re-adopting `tailwindcss`/`@tailwindcss/vite` (already installed, unused) — out of scope; mixing Tailwind with MUI's own styling (emotion/`sx`) would work against a single coherent system.

## Verification

Same convention as every prior phase (no automated test framework in this project):

1. Backend: unaffected — no changes; a sanity `npx tsc --noEmit` from `backend/` should still pass.
2. Frontend: `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` must stay clean after every task.
3. Manual browser pass per converted page: log in as the seeded admin (`admin@grc.local` / `Admin@12345`), confirm no functional regression — tables still sort/filter as before, modals/dialogs still open/close/submit, forms still validate and submit, status chips still show correct colors, the Findings reply/review action panels still gate correctly by role, sidebar nav still permission-gates correctly.
4. Final whole-branch review pass (per `superpowers:subagent-driven-development`) before merge, same as prior phases.

## Note for whoever executes this

Generate a task-by-task implementation plan via `superpowers:writing-plans`, following the same granular, checkbox-driven style as the MDB migration plan (`docs/superpowers/plans/2026-08-05-mdb-frontend-migration.md`): Global Constraints section, per-task Files/Interfaces/Steps, checkbox syntax, one commit per task, subagent-driven execution with fresh implementer + reviewer per task. Suggested task order: (1) `theme.css`/`main.tsx` foundation first (establishes `ThemeProvider`/`CssBaseline` every later task's visual check depends on), (2) shell/shared components, (3) auth/utility pages, (4) Dashboard, (5) admin CRUD pages, (6) Policy module, (7) Findings module, (8) dependency cleanup, (9) full verification pass. Before writing the plan, actually install `@mui/material`/`@emotion/react`/`@emotion/styled`/`@mui/icons-material` and read each component family's real TypeScript declarations under `frontend/node_modules/@mui/material/**` rather than guessing prop shapes from memory — the MDB migration plan's Global Constraints section documented several cases where the real `.d.ts` shape differed from initial assumptions (e.g. `MDBModal`'s `open`/`onClose` vs. the expected `show`/`onHide`); expect similar surprises with MUI's `Dialog`, `Select`, and `TextField` APIs.
