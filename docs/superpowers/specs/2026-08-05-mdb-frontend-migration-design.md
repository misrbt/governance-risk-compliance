# GRC System — MDB (Material Design for Bootstrap) Frontend Migration Design

**Date:** 2026-08-05
**Status:** Design approved by user in conversation; spec drafted — awaiting user review of this document before proceeding to `superpowers:writing-plans`.

## Purpose

The frontend currently runs entirely on `react-bootstrap` plus a custom navy/gold/serif "corporate" theme (`theme.css`, from the Admin Panel Redesign phase) layered on top via CSS custom-property overrides. `mdb-react-ui-kit` (v10, the free MDB React UI Kit) and `lucide-react` are already listed in `frontend/package.json` but are completely unused anywhere in the codebase — no file imports either package.

This phase replaces every `react-bootstrap` component usage with its `mdb-react-ui-kit` equivalent across the entire frontend, re-skinned to preserve the existing navy (`#0b1f3a`) / gold (`#d4af37`) / serif-headings brand identity, then removes `react-bootstrap` and `bootstrap` from the dependency tree. This is a like-for-like component-library migration — no new pages, features, or backend/API changes.

## Current State (as of design time)

- `frontend/package.json` dependencies: `bootstrap` (^5.3.8), `react-bootstrap` (^2.10.10), `mdb-react-ui-kit` (^10.0.0, unused), `lucide-react` (^1.6.0, unused), plus `@tailwindcss/vite`/`tailwindcss` (also currently unused by any component), `axios`, `sweetalert2`, `react-router-dom`.
- `frontend/src/theme.css` — CSS custom properties (`--grc-navy`, `--grc-navy-light`, `--grc-gold`, `--grc-gold-dark`, `--grc-content-bg`, `--grc-card-shadow`, `--grc-card-radius`, `--grc-font-serif`) plus Bootstrap variable overrides (`--bs-primary`, `--bs-link-color`, `--bs-border-radius`) and hand-written `.grc-*` layout classes for the shell/sidebar/topbar/footer/dashboard cards. Imported once in `main.tsx` after `bootstrap/dist/css/bootstrap.min.css` and `index.css`.
- Every existing page imports directly from `react-bootstrap`: `Table`, `Modal`, `Form`/`Form.Group`/`Form.Control`/`Form.Select`/`Form.Check`, `Badge`, `Button`, `Alert`, `Card`, `ListGroup`, `Nav`.
- `mdb-react-ui-kit@10.0.0` is the free/community edition (`types/index-free.d.ts`), peer-compatible with React 17–19, built on Bootstrap 5 CSS classes internally, and ships its own dependencies (`clsx`, `react-popper`, `@popperjs/core`, `framer-motion`) already resolved in `node_modules`.
- Pages/components currently on `react-bootstrap` (13 total): `AppShell`, `PageHeader`, `StatCard`, `ProgressCard`, `UserMenu` (shell/shared); `Login`, `Dashboard`, `ChangePassword`, `UserList`, `DepartmentList`, `BranchList`, `RolePermissions`, `PolicyList`, `PolicyForm`, `PolicyDetail`, `FindingList`, `FindingForm`, `FindingDetail` (pages).

## Decisions

| Question | Decision |
|---|---|
| Visual direction | Re-skin MDB's own components to the existing navy/gold/serif palette via MDB's CSS variable set — not MDB's default Material Design blue/teal look. |
| Rollout scope | Whole app, one coordinated pass — not phased module-by-module. |
| Component replacement | Full replacement: every `react-bootstrap` import (`Table`→`MDBTable`, `Modal`→`MDBModal`, `Form.*`→`MDBInput`/`MDBValidation`/`MDBCheckbox`/`MDBRadio`/`MDBSelect`, `Badge`→`MDBBadge`, `Button`→`MDBBtn`, `Alert`→`MDBAlert` (or MDB's toast/notification pattern), `Card`/`ListGroup`→`MDBCard`/`MDBListGroup`, `Nav`→MDB's navigation components). |
| Sequencing | Starts only after the in-flight Findings Monitoring branch merges to `develop` — avoids converting the three Findings pages twice and avoids a large diff colliding with an in-flight feature branch. |
| Cleanup | `react-bootstrap` and `bootstrap` removed from `package.json` (and `bootstrap.min.css`'s import in `main.tsx` removed) once no file imports them. |

## Theming Approach

`theme.css` is rewritten against MDB's variable set instead of Bootstrap's. MDB React UI Kit's CSS (imported from `mdb-react-ui-kit/dist/css/mdb.min.css`) exposes its own custom-property/SCSS-variable surface per component family (primary color, card radius/shadow/elevation, link color, ripple color, etc.). The same navy/gold/serif values already established carry forward:

- Primary/accent color → navy (`#0b1f3a`), matching the current `--bs-primary` override.
- Gold (`#d4af37`) stays the accent for active nav state, progress bars, and highlighted badges — same role it plays today.
- Serif headings (`Georgia, 'Times New Roman', serif`) carry forward unchanged — this is a plain CSS rule on `h1`–`h6`, independent of which component library is active.
- MDB's elevation/shadow classes (`shadow-1` through `shadow-5`) replace the hand-rolled `--grc-card-shadow`; pick the shadow level closest to the current `0 2px 8px rgba(11, 31, 58, 0.08)` look during implementation.
- `lucide-react` (already installed, unused) is the icon source for anywhere MDB expects an icon slot (e.g. `MDBIcon`-style usage, form validation icons) — MDB's own icon font is a paid-tier feature, so `lucide-react` substitutes for the free tier.

## Component Architecture

No new shared components are introduced structurally — `PageHeader`, `StatCard`, `ProgressCard`, and `UserMenu` keep their existing external prop interfaces (`{ title, subtitle?, action? }`, `{ value, label }`, `{ label, percent, color? }`, no props) so every consumer page needs zero prop-level changes; only these four components' internals swap from `react-bootstrap`/plain-`div` markup to MDB primitives (e.g. `StatCard`/`ProgressCard` rebuilt on `MDBCard`/`MDBCardBody`).

`AppShell.tsx`'s sidebar/topbar/footer layout structure is preserved; only its `Nav`/`Nav.Link` usage converts to MDB's navigation components (or stays as semantic markup styled via `theme.css`, implementer's call based on what MDB's nav primitives offer for a fixed sidebar pattern).

## File-by-File Conversion List

Each becomes its own implementation-plan task (mirroring the "one file, one task, one review" granularity used for Findings Monitoring):

**Shell/shared (5):** `AppShell.tsx`, `PageHeader.tsx`, `StatCard.tsx`, `ProgressCard.tsx`, `UserMenu.tsx`
**Auth/utility pages (2):** `Login.tsx`, `ChangePassword.tsx`
**Dashboard (1):** `Dashboard.tsx`
**Admin CRUD pages (4):** `UserList.tsx` (+ its create/edit modal), `DepartmentList.tsx` (+ modal), `BranchList.tsx` (+ modal), `RolePermissions.tsx`
**Policy module (3):** `PolicyList.tsx`, `PolicyForm.tsx`, `PolicyDetail.tsx`
**Findings module (3):** `FindingList.tsx`, `FindingForm.tsx`, `FindingDetail.tsx`
**Theme (1):** `theme.css` rewrite, plus `main.tsx`'s CSS import swap (`bootstrap.min.css` → `mdb-react-ui-kit/dist/css/mdb.min.css`)
**Cleanup (1):** remove `react-bootstrap`/`bootstrap` from `package.json` once the above are all converted and verified.

## Out of Scope

- Any new page, feature, or user-facing functionality — this is a visual/component-library migration only.
- Any backend, API contract, database, or routing change.
- Dark mode / theme switching — single fixed navy/gold theme, matching the current app's scope.
- Adopting `tailwindcss`/`@tailwindcss/vite` (already installed, currently unused) — out of scope for this phase; MDB's own CSS is sufficient and mixing three styling systems (MDB + Tailwind + hand-written CSS) would work against the "one coordinated, consistent library" goal this phase is trying to achieve.
- Upgrading to MDB's paid Pro tier for additional components/icons — free tier (`mdb-react-ui-kit`, already installed) covers everything this app currently uses from react-bootstrap.

## Verification

Same convention as every prior phase (no automated test framework in this project):

1. Backend: unaffected — no changes; a sanity `npx tsc --noEmit` from `backend/` should still pass.
2. Frontend: `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` must stay clean after every task.
3. Manual browser pass per converted page: log in as the seeded admin, confirm the navy/gold/serif look is preserved (not MDB's default Material blue), confirm no functional regression (tables still sort/filter, modals still open/close/submit, forms still validate and submit, badges still show correct status colors, the Findings reply/review action panels still gate correctly by role).
4. Final whole-branch review pass (per `superpowers:subagent-driven-development`) before merge, same as Findings Monitoring.

## Note for whoever executes this

This phase's plan should NOT be created or started until the Findings Monitoring branch (`worktree-findings-monitoring`) has merged into `develop` — Findings' three pages (`FindingList`/`FindingForm`/`FindingDetail`) must exist on `develop` before they can be included in this migration's file list. Once merged, generate a task-by-task implementation plan via `superpowers:writing-plans`, following the same granular, checkbox-driven style as prior phases (Global Constraints section, per-task Files/Interfaces/Steps, checkbox syntax, one commit per task, subagent-driven execution with fresh implementer + reviewer per task). Suggested task order: (1) `theme.css` rewrite + `main.tsx` CSS import swap in isolation first (establishes the MDB variable overrides every other task's visual check depends on), (2) shell/shared components, (3) auth/utility pages, (4) Dashboard, (5) admin CRUD pages, (6) Policy module, (7) Findings module, (8) dependency cleanup, (9) full verification pass.
