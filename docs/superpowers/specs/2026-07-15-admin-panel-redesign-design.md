# GRC System — Admin Panel Redesign & Dashboard Design

**Date:** 2026-07-15
**Status:** Design approved by user in conversation; spec drafted — awaiting user review of this document before proceeding to `superpowers:writing-plans`.

## Purpose

Phase A (Foundation & Identity) shipped a functionally complete but visually plain admin panel: a fixed dark sidebar, a bare topbar (name + logout button, no dropdown), and unstyled react-bootstrap tables/modals for Users, Departments, Branches, and Roles & Permissions. There is no dashboard/landing page, no footer, and no UI for the already-existing `POST /api/auth/change-password` backend endpoint.

This phase gives the admin panel a premium, professional visual identity fitting a bank's internal GRC tool, adds a Dashboard landing page, and closes the Change Password UI gap — without touching any backend logic or existing CRUD behavior (Phase A's backend is complete and out of scope here).

## Current State (as of design time)

- Frontend: React 18 + TypeScript + Vite, react-bootstrap (Bootstrap 5) for all components, established in Phase A (`docs/superpowers/specs/2026-07-14-foundation-identity-design.md`).
- `frontend/src/layouts/AppShell.tsx` — fixed 220px dark sidebar (`bg-dark`), permission-gated nav (Users/Departments/Branches/Roles & Permissions), plain-Bootstrap topbar showing `{user.fullName} ({user.role.name})` + a bare logout button. No footer.
- `frontend/src/pages/{users,departments,branches}/*List.tsx` — react-bootstrap `Table` + `Modal` CRUD screens, default Bootstrap styling, no shared header component (each duplicates its own `<div className="d-flex justify-content-between">` header block).
- `frontend/src/pages/roles/RolePermissions.tsx` — a checkbox matrix, default Bootstrap `Table` styling.
- No dashboard/landing page — `App.tsx`'s `index` route redirects to `/users`.
- Backend already exposes `POST /api/auth/change-password` (Phase A, Task 4) — no frontend page consumes it yet.
- No design tokens, custom theme, or shared presentational components exist yet.

## Decisions

| Question | Decision |
|---|---|
| Visual direction | Corporate/banking: deep navy (`#0b1f3a`) sidebar + gold (`#d4af37`) accent, serif headings (Georgia), light content area. Confirmed via visual mockup ("Option A — Deep Navy Sidebar, Gold Accent"). |
| Redesign scope | Everything — the shell (sidebar/topbar/footer) AND all existing CRUD pages get restyled, not just the shell. |
| Implementation approach | Small shared component layer (`PageHeader`, `StatCard`, `ProgressCard`, `UserMenu`) + a global theme stylesheet, rather than a one-off per-page CSS reskin — so Phase B onward reuses these components instead of re-deriving the look. |
| Dashboard progress-bar data | Placeholder/mock values for now (`Compliance Rate`, `Findings Resolved`, `Policy Coverage`, `Branch Audit Progress`) — real data doesn't exist yet (Policies/Findings are later phases). Clearly a placeholder to be wired to real data once those phases land. |
| Dashboard layout | Card grid: 4 `ProgressCard`s (metric name, %, colored bar) + 3 `StatCard`s below (Total Users, Branches, Roles — **real** counts from existing `GET /api/users`/`/departments`/`/branches`). Confirmed via visual mockup ("Option 2 — Card Grid"). |
| Dashboard access | No new permission gate — visible to any authenticated user. Stat tiles backed by existing permission-gated endpoints degrade gracefully (empty/zero) for a role lacking `users.manage`/`branches.manage`, same pattern as the `UserList` graceful-degradation fix from the Phase A review. |
| User dropdown | Replaces the plain name+logout topbar element. Shows avatar-initials + name/role, opens to reveal "Change Password" and "Logout". |
| Change Password | New frontend page wired to the existing `POST /api/auth/change-password` endpoint — closes a Phase A backend/frontend gap. Reachable only via the `UserMenu` dropdown, not the sidebar. |
| Footer | Copyright (`© 2026 RBT Bank — GRC System`) + a hardcoded version string (`v0.1.0` — not wired to `package.json`, not worth the build plumbing for a footer string) + a "Support" link (placeholder `#`/`mailto:`, no help-desk system exists yet). |
| `StatCard` vs `ProgressCard` | Kept as two separate components (not merged into one generic `MetricCard`) — confirmed by user. |

## Component Architecture

New files under `frontend/src/components/`:

- **`PageHeader.tsx`** — `{ title: string; subtitle?: string; action?: ReactNode }`. Replaces the duplicated header markup in every CRUD list page.
- **`StatCard.tsx`** — `{ value: number | string; label: string }`. The navy stat tiles (big number + label) — used for Total Users/Branches/Roles on the dashboard.
- **`ProgressCard.tsx`** — `{ label: string; percent: number; color?: string }`. A card with a label, percentage, and colored progress bar — used for the 4 dashboard metrics; reusable later for any future "% complete" display (e.g. a real Findings-resolution rate in a later phase).
- **`UserMenu.tsx`** — extracted from `AppShell`'s topbar: avatar-initials circle, name/role, dropdown with "Change Password" (navigates to `/change-password`) and "Logout" (calls `useAuth().logout()`).

`AppShell.tsx` is restyled in place (not replaced) — it already owns the shell layout; it gains the navy/gold theme, a new "Dashboard" nav item, the `UserMenu` component in its topbar, and a new `<footer>`.

A global stylesheet (`frontend/src/theme.css`, imported once in `main.tsx` alongside the existing Bootstrap import) carries the navy/gold palette as CSS custom properties, Bootstrap variable overrides (or targeted class overrides — implementer's call based on what's cleanest against `bootstrap.min.css`), the serif heading font, card shadow/border-radius tokens, and the active-nav-link gold accent border. This is what makes the CRUD pages' tables/modals pick up the new look without per-page logic changes.

## Pages

- **New `frontend/src/pages/dashboard/Dashboard.tsx`** — route `/dashboard`. Fetches `GET /api/users`, `/api/departments`, `/api/branches` (reusing the existing endpoints, no backend changes) for the 3 `StatCard`s; renders the 4 `ProgressCard`s from hardcoded placeholder data defined in the component. Uses `PageHeader`.
- **New `frontend/src/pages/ChangePassword.tsx`** — route `/change-password`. Form: current password, new password, confirm new password (client-side match check before submit). Calls `POST /api/auth/change-password`. Success/error feedback via inline alert, matching the existing CRUD pages' error-handling convention (reuse `getApiErrorMessage` from the Phase A review fix, `frontend/src/lib/getApiErrorMessage.ts`).
- **`App.tsx`** — `index` route redirect changes from `/users` to `/dashboard`; add `dashboard` and `change-password` routes inside the existing `ProtectedRoute`-wrapped layout route.
- **Existing `UserList.tsx`, `DepartmentList.tsx`, `BranchList.tsx`, `RolePermissions.tsx`** — header markup replaced with `<PageHeader>`; no other logic changes. Visual restyle of tables/modals comes for free from the global theme stylesheet, not per-page edits.

## Out of Scope

- Any backend changes — this phase is frontend-only, layered on top of Phase A's already-complete and already-fixed API.
- Real data for the dashboard's progress bars (Compliance Rate, Findings Resolved, Policy Coverage, Branch Audit Progress) — these stay hardcoded placeholders until the phases that produce that data (Policy Database, Findings Management) exist.
- A working Support/Help Desk destination for the footer link — placeholder only.
- Dark mode / theme switching — single fixed theme (Deep Navy + Gold) for now.

## Verification

Same convention established in Phase A (no automated test framework in this project):

1. Backend: unaffected — no changes, but a sanity `npx tsc --noEmit` from `backend/` should still pass (nothing here should touch it).
2. Frontend: `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` must all stay clean throughout.
3. Manual browser smoke pass: log in → land on `/dashboard` (not `/users`) → confirm the 3 stat tiles show real counts and the 4 progress cards render with placeholder data → sidebar nav (including the new Dashboard item) works and highlights the active page with the gold accent → click the user avatar/name in the topbar → dropdown shows Change Password + Logout → Change Password screen successfully changes the seeded admin's password against the real backend endpoint (then change it back, or note the new password) → Logout → footer renders on every page with copyright/version/Support link.

## Note for whoever executes this

Once this spec is reviewed and approved, generate a task-by-task implementation plan via `superpowers:writing-plans`, following the same granular, checkbox-driven style as the Phase A plan (`C:\Users\Mis Assistant2\.claude\plans\project-overview-develop-a-merry-yeti.md`) and its already-executed structure (see `docs/superpowers/plans/2026-07-14-project-scaffold.md` for the exact format convention: Global Constraints section, per-task Files/Interfaces/Steps, checkbox syntax, one commit per task). Suggested task order: (1) theme stylesheet + shared components (`PageHeader`, `StatCard`, `ProgressCard`, `UserMenu`) in isolation, (2) `AppShell` redesign consuming them, (3) `Dashboard` page, (4) `ChangePassword` page + routing, (5) restyle the 4 existing CRUD pages to use `PageHeader`, (6) full verification pass.
