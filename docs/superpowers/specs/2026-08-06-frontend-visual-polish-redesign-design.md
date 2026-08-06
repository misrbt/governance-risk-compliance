# Frontend Visual Polish & Micro-Interaction Redesign — Design Spec

**Goal:** Elevate the existing `mdb-react-ui-kit`-based frontend (all 13 pages + shared shell, just finished migrating from `react-bootstrap` in a prior phase) into a more professional, polished, "designed" experience — deeper visual hierarchy, subtle motion, consistent micro-interactions — without changing the navy/gold/serif brand identity, without adding new dependencies, and without touching any data flow, routing, or permission logic. Presentational only.

## Context

- Prior phase (`docs/superpowers/plans/2026-08-05-mdb-frontend-migration.md`, 17 tasks) converted every page from `react-bootstrap` to `mdb-react-ui-kit` and removed the old library entirely. That work is complete, committed, and pushed to `origin/develop`.
- During that work, a separate, unrelated Login-page redesign was started using Tailwind CSS + `lucide-react` + custom animations (uncommitted: `frontend/src/pages/Login.tsx`, `frontend/vite.config.ts`, `frontend/src/index.css`, plus root `package.json` devDependency additions for `ts-node`/`typescript`). **Decision: discard this WIP.** The new Login design (Section 4 below) is built fresh on `mdb-react-ui-kit`, not on Tailwind. Discarding these files is the first step of the implementation plan, not part of this design.
- `frontend/src/theme.css` currently defines one shadow value, one border-radius, and instant (non-transitioned) hover states almost everywhere. This is the file most of Section 1 below extends.

## Decisions (from brainstorming)

1. **MDB stays the component foundation.** No second component-library migration. Polish is layered on top of `mdb-react-ui-kit` via `theme.css` and a small custom motion layer — not a Tailwind rewrite.
2. **Brand identity (navy `#0b1f3a`/gold `#d4af37`/serif headings) is unchanged.** This is an execution-quality pass, not a rebrand.
3. **One full implementation pass across all pages**, not phased with checkpoints — same execution model as the prior MDB migration (one task per page/concern, each independently reviewed).
4. **Animation level: subtle micro-interactions.** Hover/focus feedback, button press feedback, modal/dropdown transition timing, staggered list/card entrance on load, animated dashboard stat counters. Explicitly NOT: route-level page transitions, decorative background motion, loading skeletons, or a full animation library.
5. **No new npm dependencies.** The motion layer (Section 2) is hand-rolled React hooks + CSS — consistent with the discipline the MDB migration itself established (that plan explicitly forbade new dependencies until removing the old library at the end).

## Section 1: Visual foundation (`frontend/src/theme.css`)

Additive only — nothing existing is removed or renamed, so no consumer of the current `--grc-*`/`--mdb-*` variables breaks.

New custom properties on `:root`:
- `--grc-shadow-sm` (`0 1px 3px rgba(11,31,58,0.06)`), `--grc-shadow-md` (= today's `--grc-card-shadow`, `0 2px 8px rgba(11,31,58,0.08)`, kept as the default resting shadow), `--grc-shadow-lg` (`0 8px 24px rgba(11,31,58,0.14)`) — navy-tinted, same family as the existing shadow, just three depths instead of one.
- `--grc-ease: cubic-bezier(0.4, 0, 0.2, 1)` (standard ease-out), `--grc-duration-fast: 150ms`, `--grc-duration-base: 250ms` — every transition/animation added anywhere in this redesign references these two durations and one curve, so motion feels like one system.

New rules (additive, alongside the existing `.btn-primary`/`.card`/`.grc-sidebar__link` etc. rules already in the file):
- `.card:hover`, `.grc-progress-card:hover`, `.grc-stat-card:hover`: `transform: translateY(-2px)` + shadow-sm→shadow-md transition, using the new duration/ease tokens.
- Buttons (`.btn:active`): subtle `scale(0.97)` press feedback.
- `.grc-sidebar__link`: the existing `border-left-color` snap on `.active` becomes a transitioned width/opacity change on the gold indicator.
- `.modal.fade`, `.dropdown-menu`: timing tuned to `--grc-duration-fast`/`--grc-ease` (Bootstrap/MDB already provide the fade mechanics; this only retunes timing, doesn't rebuild it).

No spacing-scale invention — existing Bootstrap/MDB spacing utility classes (`.mb-3` etc.) are reused as today; only visibly inconsistent gaps get manual fixes during page work.

## Section 2: Shared motion layer (`frontend/src/lib/motion/`, new directory)

Four small, reusable primitives — zero new dependencies, plain React + CSS:

- **`useCountUp(target: number, duration?: number): number`** — animates from the previous rendered value to `target` via `requestAnimationFrame`, returns the current interpolated number for the caller to render. Used by `StatCard` (only when `value` is a `number`; string values render unchanged) and `ProgressCard`'s percent.
- **`useInView<T extends HTMLElement>(): [RefObject<T>, boolean]`** — thin `IntersectionObserver` wrapper. Used only where content is meaningfully below the fold (the Findings timeline on `FindingDetail`).
- **`<FadeIn>`** (`children`, optional `delayMs`) — fades + translates children up ~8px on mount using `--grc-duration-base`/`--grc-ease`. Used for page-level content wrappers, modal bodies, and Login's card.
- **`<StaggerList>`** (`children: ReactNode[]`, optional `maxStaggerItems` default 8) — assigns each child an incremental `animation-delay` (capped at `maxStaggerItems` so long tables/lists don't take visibly long to finish entrance). Used for table rows, dashboard tiles, and timeline entries.

Each is independently usable and testable — a consumer only needs to know the prop signature above, not the CSS/RAF mechanics inside.

## Section 3: Page-by-page scope

No page's data flow, API calls, routing, or permission-gating logic changes — every change below is in the render/JSX layer only, same discipline as the MDB migration.

| Page(s) | Change |
|---|---|
| `Login.tsx` | Full redesign, built fresh on `mdb-react-ui-kit` (not the discarded Tailwind WIP). Split layout using the existing navy gradient, `FadeIn` on the card, staggered entrance on the two fields, polished focus states. |
| `Dashboard.tsx` | `StatCard`/`ProgressCard` values driven by `useCountUp`; both grids wrapped in `StaggerList`. |
| `layouts/AppShell.tsx`, `components/UserMenu.tsx` | Sidebar active-indicator transition (Section 1), topbar/dropdown timing tuned. No structural change. |
| `UserList.tsx`, `DepartmentList.tsx`, `BranchList.tsx`, `PolicyList.tsx`, `FindingList.tsx` | Table rows in `StaggerList`, row hover-lift, Add/Edit modal bodies in `FadeIn`, status-badge transition on state change. |
| `PolicyForm.tsx`, `FindingForm.tsx`, `ChangePassword.tsx` | Form card in `FadeIn`, validation errors slide down instead of popping in, button press feedback on submit. |
| `PolicyDetail.tsx`, `FindingDetail.tsx` | Header/badges `FadeIn`; timeline entries in `StaggerList` + `useInView` (the one place `useInView` is used — these lists can run long); reply/review panels fade in when they become available. |
| `RolePermissions.tsx` | Row hover-highlight, smooth checkbox-toggle transition. No stagger (4 roles × ~20 permissions would feel slow). |
| `StatCard.tsx`, `ProgressCard.tsx`, `PageHeader.tsx` | `StatCard`/`ProgressCard` gain `useCountUp` internally — **external prop interfaces unchanged** (`{ value, label }` / `{ label, percent, color? }`), so no consumer page needs a prop-level edit. `PageHeader` unchanged unless a page's implementation needs a `FadeIn` wrapper placed around it (decided per-page during implementation, not a `PageHeader` API change). |

## Global Constraints

- **No new npm dependencies.** Everything in Section 2 is hand-rolled.
- **Presentational-only.** No task in the implementation plan touches API calls, routing, `useAuth`/permission checks, or business logic — only JSX/CSS.
- **Existing prop interfaces on shared components do not change** (`PageHeader`, `StatCard`, `ProgressCard` keep their exact external signatures, per Section 3's table).
- **Brand values (`--grc-navy`, `--grc-navy-light`, `--grc-gold`, `--grc-gold-dark`, `--grc-font-serif`) are read, never redefined.**
- **First implementation task discards the uncommitted Tailwind Login WIP** (`git checkout -- frontend/src/pages/Login.tsx frontend/vite.config.ts frontend/src/index.css`) and the root `package.json` `ts-node`/`typescript` devDependency addition, before any new Login work begins.
- **No test framework in this project** (confirmed project-wide) — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build`, plus a manual browser check per page (same pattern the MDB migration used), logging in as seeded admin `admin@grc.local` / `Admin@12345`.
- **Commit-per-task**, following the `Task N: <summary>` convention already established in this repo's history.

## Testing / Verification

Identical methodology to the prior MDB migration phase (no test framework exists in this project): `tsc --noEmit`, `eslint`, `npm run build` per task, plus a full manual browser walkthrough at the end covering every page, confirming animations feel subtle (not janky/slow), no layout shift regressions, and the navy/gold/serif brand reads consistently everywhere.
