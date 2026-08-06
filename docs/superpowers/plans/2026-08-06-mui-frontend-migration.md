# MUI Frontend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every `mdb-react-ui-kit` component usage with its `@mui/material` (v9.3.0) equivalent across the entire frontend, retiring the custom `theme.css` design system in favor of MUI's own default palette and layout primitives, then remove `mdb-react-ui-kit`/`lucide-react` from the dependency tree.

**Architecture:** A new `frontend/src/theme.ts` exports `createTheme()` with no palette overrides (full default MUI look). `main.tsx` wraps `<App />` in `<ThemeProvider theme={theme}><CssBaseline /></ThemeProvider>`, replacing the `mdb-react-ui-kit/dist/css/mdb.min.css` import. `theme.css` is gutted (not deleted — see Global Constraints) to only the motion tokens the already-shipped `FadeIn`/`StaggerList` primitives depend on. Every page then swaps its `mdb-react-ui-kit` imports and Bootstrap-class markup for `@mui/material` components one file at a time, in dependency order (shared components before the pages that consume them).

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0`, `@emotion/react`, `@emotion/styled`, `@mui/icons-material@9.3.0` (newly installed — confirmed present in `frontend/node_modules`). React Router 7 (existing). `mdb-react-ui-kit`/`lucide-react` removed at the end.

## Global Constraints

Real facts confirmed via `mcp__mui-mcp__fetchDocs` against the installed `@mui/material@9.3.0` docs and `frontend/node_modules/@mui/material/**` — not assumed from older MUI versions:

- **Grid uses the v9 `size` API, not the old `item`/`xs`/`sm` props.** Confirmed via `api/grid.md`: there is no `item` prop. A `Grid` is a container when `container` is set; a child cell takes a `size` prop (`size={3}` or `size={{ xs: 12, sm: 6, md: 3 }}`). `container`/`spacing` are unchanged. Do not write `<Grid item xs={12}>` — it will not lay out correctly (no compile error, since `item`/`xs` aren't typed props but `sx`/native-attribute passthrough silently swallows them).
- **`TextField`'s `select` boolean prop collapses `FormControl`+`InputLabel`+`Select` into one component** (confirmed via `api/text-field.md`, `select` renders a `Select` internally with the `TextField`'s `label` prop passed through). Every plain `<select className="form-select">` conversion in this plan uses `<TextField select label="...">…children are `MenuItem`…</TextField>` instead of composing `Select`/`FormControl`/`InputLabel` by hand — this mirrors MDBInput's single-component ergonomics and is less code.
- **MUI's `Select` (and `TextField select`) compares `value` via strict equality, unlike a native `<select>` which string-coerces every `option value` for comparison.** Confirmed via `api/select.md`'s `value` prop description ("If the value is not an object, the string representation must match"). Every `MenuItem` backed by a numeric `.id` (department, branch, role, policy, personnel, officer pickers) MUST use `value={String(id)}` to match this codebase's string-typed form state (e.g. `departmentId: ''` then `String(department.id)`) — otherwise the field silently renders blank/unselected when editing a record that already has that id set, with no compile or runtime error. String-literal selects (policy type, status filters, `'ALL'` sentinels) are already strings and need no wrapping.
- **`type="date"` `TextField`s need `slotProps={{ inputLabel: { shrink: true } }}`.** A native `<input type="date">` always shows content (there's no empty/placeholder state), so MUI's floating label would otherwise overlap the rendered date instead of shrinking above it. Applied to every date field in this plan (`FindingForm`'s Deadline, `FindingDetail`'s edit-deadline and reply-target-date fields).
- **`Dialog`/`Drawer`/`Menu` use `open`/`onClose`** (confirmed via `api/dialog.md`, `api/drawer.md`, `api/menu.md`) — same prop names MDB's `MDBModal` coincidentally already used, so no rename churn versus the current code, but `onClose`'s signature is `(event, reason)`, not a bare event; every `onClose={() => setShow(false)}` in this plan ignores both params, which is valid (extra unused callback params are fine in TS/JS).
- **`AppBar` defaults to `position="fixed"`** (confirmed via `api/app-bar.md`), which takes it out of document flow and overlaps whatever is beneath it — appropriate for a full-viewport-width top bar, wrong here since `AppShell`'s topbar lives inside a flex column *beside* the sidebar, not spanning the full viewport. Every `AppBar` in this plan sets `position="static"` explicitly.
- **`theme.css` is gutted, not deleted.** The design spec anticipated "whatever plain, non-brand CSS remains (if any)" — there is exactly one such block: `FadeIn` (`frontend/src/lib/motion/FadeIn.tsx`) inline-styles a `transition` referencing the CSS custom properties `var(--grc-duration-base)`/`var(--grc-ease)`, and `StaggerList` (`frontend/src/lib/motion/StaggerList.tsx`) inline-styles an `animation` referencing both those same variables AND the `@keyframes grc-stagger-in` rule — both currently defined in `theme.css`. The design's explicit decision keeps this already-shipped motion wired through the MUI conversion. Deleting `theme.css` entirely would not cause a build error (unresolved CSS custom properties are simply invalid, not a compile failure) — it would silently turn the already-shipped fade-in and staggered-row animations into an instant snap with no transition, a regression a `tsc`/`eslint`/`build` pass would never catch. Task 1 keeps the file, reduced to only the motion-token `:root` block and the one `@keyframes` rule; every `--grc-*` brand variable, every `--mdb-*` override, and every `.grc-*`/`.btn-*`/`.form-control`/`.card`/`.table`/`.modal` rule is deleted.
- **No MUI `Chip` color maps to Bootstrap/MDB's neutral gray "secondary" badge.** MUI's `Chip` `color` values are `'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'` (confirmed via `api/chip.md`) — `'secondary'` is a distinct theme hue (purple-ish in the default palette), not a gray. Every former `MDBBadge color="secondary"`/`color="dark"`/`color="light"` (DRAFT/ARCHIVED policy status, INACTIVE user/department/branch status, category/owner-team informational tags) maps to `color="default"` (status chips) or `variant="outlined"` (purely informational tags), never `color="secondary"`.
- **Cancel/secondary-action buttons use a plain `<Button onClick={...}>` with no `color` prop**, not `color="secondary"` (which would render a bold purple button, not a neutral one — this repo has no custom secondary palette anymore). This matches MUI's own documented Dialog-actions pattern (plain-text Cancel next to a `variant="contained"` primary action) and is applied consistently to every Cancel/Back button in this plan.
- **`lucide-react` is confirmed unused** (zero imports anywhere in `frontend/src`, verified by grep before this plan was written) and is not adopted for icons. `@mui/icons-material` is added instead, used narrowly for the handful of icon affordances MUI conventionally needs (the `CloseIcon` on every `Dialog`'s close button) — no other icon usage exists in the app to migrate.
- **Commit-per-task.** Each task ends with its own commit covering only that task's files, after its verification steps pass, following the `Task N: <summary>` convention (see `git log`), same as every prior phase.
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports a prop-type error against code given in a task, open the real `.d.ts` under `frontend/node_modules/@mui/material/**` for that component and correct the prop to match reality — never loosen a type, add `as any`, or silently drop a prop. If a component's real API differs from this plan in a way that changes behavior, stop and report BLOCKED with the `.d.ts` contents rather than guessing further.
- **Existing prop interfaces on shared components do not change.** `PageHeader({ title, subtitle?, action? })`, `StatCard({ value, label })`, `ProgressCard({ label, percent, color? })`, `UserMenu()` (no props) keep their exact external signatures — only their internals move from `.grc-*`/MDB markup to MUI primitives — so no consumer page needs a prop-level edit when these convert.
- **Already-shipped motion is preserved, not extended.** `StatCard`/`ProgressCard` keep their `useCountUp` wiring, `Login` keeps its `FadeIn` wrapper, `Dashboard` keeps its `StaggerList` wrapper — all rewired onto MUI components in place. No other file in this plan gains new `FadeIn`/`StaggerList`/`useCountUp` usage (bare swap only, per the design's explicit decision).

## File Structure

Modified files, in task order (19 source files + `package.json`; `theme.ts` is new):

- `frontend/src/theme.ts` (new), `frontend/src/theme.css`, `frontend/src/main.tsx` — Task 1
- `frontend/src/components/PageHeader.tsx` — Task 2
- `frontend/src/components/UserMenu.tsx` — Task 3
- `frontend/src/layouts/AppShell.tsx` — Task 4
- `frontend/src/components/StatCard.tsx` — Task 5
- `frontend/src/components/ProgressCard.tsx` — Task 6
- `frontend/src/pages/Login.tsx` — Task 7
- `frontend/src/pages/ChangePassword.tsx` — Task 8
- `frontend/src/pages/dashboard/Dashboard.tsx` — Task 9
- `frontend/src/pages/users/UserList.tsx` — Task 10
- `frontend/src/pages/departments/DepartmentList.tsx` — Task 11
- `frontend/src/pages/branches/BranchList.tsx` — Task 12
- `frontend/src/pages/roles/RolePermissions.tsx` — Task 13
- `frontend/src/pages/policies/PolicyList.tsx` — Task 14
- `frontend/src/pages/policies/PolicyForm.tsx` — Task 15
- `frontend/src/pages/policies/PolicyDetail.tsx` — Task 16
- `frontend/src/pages/findings/FindingList.tsx` — Task 17
- `frontend/src/pages/findings/FindingForm.tsx` — Task 18
- `frontend/src/pages/findings/FindingDetail.tsx` — Task 19
- `frontend/package.json` (remove `mdb-react-ui-kit`, `lucide-react`) — Task 20
- Verification only, no files — Task 21

---

### Task 1: Theme foundation — `theme.ts`, gutted `theme.css`, `main.tsx` `ThemeProvider`/`CssBaseline` swap

**Files:**
- Create: `frontend/src/theme.ts`
- Modify: `frontend/src/theme.css`
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks (this is the foundation every later task's `ThemeProvider` context and motion-token CSS depends on).
- Produces: `theme` (default export-free named export `theme` from `frontend/src/theme.ts`, an MUI `Theme` from `createTheme()`) — consumed only by `main.tsx` in this plan. `theme.css`'s `--grc-duration-base`/`--grc-ease` custom properties and `@keyframes grc-stagger-in` — consumed by `frontend/src/lib/motion/FadeIn.tsx` and `frontend/src/lib/motion/StaggerList.tsx` (both unmodified by this plan).

- [ ] **Step 1: Create `frontend/src/theme.ts`**

```ts
import { createTheme } from '@mui/material/styles'

export const theme = createTheme()
```

- [ ] **Step 2: Replace `frontend/src/theme.css` in full**

```css
:root {
  --grc-ease: cubic-bezier(0.4, 0, 0.2, 1);
  --grc-duration-base: 250ms;
}

@keyframes grc-stagger-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

Every other rule in the previous file (`--grc-navy`/`--grc-gold`/etc., every `--mdb-*` override, `.btn-primary`/`.btn-outline-primary`, `.form-control:focus`/`.form-check-input`, `.card`/`.table`/`.modal-content`, `.grc-shell`/`.grc-sidebar`/`.grc-topbar`/`.grc-footer`, `.grc-stat-card`/`.grc-progress-card`, `.grc-user-menu-*`) is deleted — see Global Constraints for why `--grc-duration-base`/`--grc-ease`/`@keyframes grc-stagger-in` are the one exception kept.

- [ ] **Step 3: Replace `frontend/src/main.tsx` in full**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, ThemeProvider } from '@mui/material'
import './index.css'
import './theme.css'
import { theme } from './theme'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </StrictMode>,
)
```

`theme.css` stays imported after `index.css` (unchanged order) — it now only supplies the motion tokens, so cascade order versus `CssBaseline` (applied via the React tree, not an import) doesn't matter.

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. This step doesn't touch any page's JSX yet, so every `mdb-react-ui-kit` import elsewhere in the app still resolves and compiles — the app will look broken/unstyled in the browser check below (MDB's CSS is gone, MUI's components aren't wired in yet), that's expected at this stage.

- [ ] **Step 5: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open the app. Confirm it still renders without a white-screen crash (React itself boots fine) — visual styling will look wrong/unstyled until later tasks land, that's expected. Stop the dev server (Ctrl+C).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/theme.ts frontend/src/theme.css frontend/src/main.tsx
git commit -m "Task 1: MUI theme foundation and CSS import swap"
```

---

### Task 2: PageHeader.tsx conversion

**Files:**
- Modify: `frontend/src/components/PageHeader.tsx`

**Interfaces:**
- Consumes: nothing (leaf component).
- Produces: `PageHeader({ title, subtitle?, action? })`, unchanged external signature — consumed by every page task in this plan (Tasks 7–19).

- [ ] **Step 1: Replace `frontend/src/components/PageHeader.tsx` in full**

```tsx
import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'

interface PageHeaderProps {
  title: string
  subtitle?: string
  action?: ReactNode
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
      <Box>
        <Typography variant="h5" component="h1">
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
      {action && <Box>{action}</Box>}
    </Box>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open any page (e.g. Dashboard). Confirm the page title/subtitle/action row renders (title bold and larger, subtitle gray beneath it, any action button right-aligned) — the rest of the page will still look unstyled until later tasks. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/PageHeader.tsx
git commit -m "Task 2: PageHeader MUI conversion"
```

---

### Task 3: UserMenu.tsx — dropdown conversion

**Files:**
- Modify: `frontend/src/components/UserMenu.tsx`

**Interfaces:**
- Consumes: `useAuth()`, `useNavigate()` (unchanged).
- Produces: `UserMenu()`, unchanged external usage (no props) — consumed by `AppShell.tsx` (Task 4).

- [ ] **Step 1: Replace `frontend/src/components/UserMenu.tsx` in full**

```tsx
import { useState, type MouseEvent } from 'react'
import { Avatar, Box, ButtonBase, Menu, MenuItem, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  if (!user) {
    return null
  }

  async function handleLogout(): Promise<void> {
    setAnchorEl(null)
    await logout()
    navigate('/login', { replace: true })
  }

  function handleChangePassword(): void {
    setAnchorEl(null)
    navigate('/change-password')
  }

  return (
    <Box>
      <ButtonBase
        onClick={(e: MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)}
        sx={{ display: 'flex', alignItems: 'center', gap: 1, borderRadius: 1, px: 1, py: 0.5 }}
      >
        <Avatar sx={{ width: 36, height: 36, fontSize: '0.85rem' }}>{getInitials(user.fullName)}</Avatar>
        <Box sx={{ textAlign: 'left' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
            {user.fullName}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2, display: 'block' }}>
            {user.role.name}
          </Typography>
        </Box>
      </ButtonBase>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem onClick={handleChangePassword}>Change Password</MenuItem>
        <MenuItem onClick={() => void handleLogout()}>Logout</MenuItem>
      </Menu>
    </Box>
  )
}
```

`ButtonBase` (not `IconButton`) is used for the trigger because the clickable area contains composite content (avatar + name + role), not a single small icon — `ButtonBase` is MUI's primitive for exactly this "custom clickable region with ripple" case, with no default padding/circular-shape assumptions to fight. The `Menu` is controlled via `anchorEl` (`null` = closed, an `HTMLElement` = open, positioned relative to it) per the real `Menu` API confirmed in Global Constraints — this replaces `MDBDropdown`'s implicit open/close state with an explicit one, but the external behavior (click avatar to open, click an item or elsewhere to close) is unchanged.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in, click the avatar/name in the topbar. Confirm: the menu opens showing "Change Password" and "Logout", both are clickable and navigate/act correctly, the menu is right-aligned under the toggle, clicking outside or selecting an item closes it. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/UserMenu.tsx
git commit -m "Task 3: UserMenu MUI dropdown conversion"
```

---

### Task 4: AppShell.tsx — Drawer/AppBar rebuild

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`

**Interfaces:**
- Consumes: `UserMenu` (Task 3, unchanged usage), `useAuth()`, React Router's `NavLink`/`Outlet` (unchanged).
- Produces: `AppShell()`, unchanged external usage (routed as a layout element in `App.tsx`, not modified here).

- [ ] **Step 1: Replace `frontend/src/layouts/AppShell.tsx` in full**

```tsx
import { AppBar, Box, Drawer, Toolbar } from '@mui/material'
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

const DRAWER_WIDTH = 240

interface NavItem {
  to: string
  label: string
  permission?: string | string[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/policies', label: 'Policies', permission: 'policies.view' },
  {
    to: '/findings',
    label: 'Findings',
    permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'],
  },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

function hasNavPermission(item: NavItem, permissions: string[]): boolean {
  if (!item.permission) return true
  const required = Array.isArray(item.permission) ? item.permission : [item.permission]
  return required.some((key) => permissions.includes(key))
}

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        <Toolbar sx={{ fontWeight: 700, fontSize: '1.25rem' }}>GRC System</Toolbar>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, px: 1 }}>
          {visibleItems.map((item) => (
            <Box
              key={item.to}
              component={NavLink}
              to={item.to}
              sx={{
                display: 'block',
                px: 2,
                py: 1,
                borderRadius: 1,
                color: 'text.primary',
                textDecoration: 'none',
                '&.active': { bgcolor: 'action.selected', fontWeight: 600 },
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              {item.label}
            </Box>
          ))}
        </Box>
      </Drawer>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar position="static" color="default" elevation={1}>
          <Toolbar sx={{ justifyContent: 'flex-end' }}>
            <UserMenu />
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: 3 }}>
          <Outlet />
        </Box>
        <Box
          component="footer"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            px: 3,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
            fontSize: '0.85rem',
            color: 'text.secondary',
          }}
        >
          <span>© 2026 RBT Bank — GRC System</span>
          <span>v0.1.0</span>
          <Box component="a" href="mailto:support@rbtbank.com" sx={{ color: 'primary.main' }}>
            Support
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
```

`Drawer variant="permanent"` needs no `open`/`onClose` (it's always visible, per the real `Drawer` API — those props only matter for `variant="temporary"`). `Box component={NavLink} to={item.to}` is MUI's documented polymorphic-component pattern: extra props (`to`) forward straight to the rendered component (`NavLink`). React Router's `NavLink` still injects the literal class `active` onto the rendered `<a>` when its route matches (unchanged from before), which the `'&.active'` `sx` selector targets — same active-state mechanism as the pre-migration code, just re-expressed as `sx` instead of a `theme.css` class. `AppBar position="static"` is required per Global Constraints (the default `"fixed"` would overlap the content below it, since this topbar lives inside a flex column, not spanning the full viewport).

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in. Confirm: a fixed-width left sidebar lists nav items, the current page's link shows a highlighted/bold active state, clicking a link navigates and updates which link is highlighted, the nav item list still respects permission-gating (the admin sees all 7 items), the topbar shows the user menu at its right edge, the footer shows copyright/version/support link at the bottom. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/layouts/AppShell.tsx
git commit -m "Task 4: AppShell Drawer/AppBar rebuild"
```

---

### Task 5: StatCard.tsx conversion

**Files:**
- Modify: `frontend/src/components/StatCard.tsx`

**Interfaces:**
- Consumes: `useCountUp` (`frontend/src/lib/motion/useCountUp.ts`, unchanged, unmodified by this plan).
- Produces: `StatCard({ value, label })`, unchanged external signature — consumed by `Dashboard.tsx` (Task 9).

- [ ] **Step 1: Replace `frontend/src/components/StatCard.tsx` in full**

```tsx
import { Card, CardContent, Typography } from '@mui/material'
import { useCountUp } from '../lib/motion/useCountUp'

interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  const animated = useCountUp(typeof value === 'number' ? value : 0)
  const display = typeof value === 'number' ? animated : value

  return (
    <Card>
      <CardContent>
        <Typography variant="h4" component="div" sx={{ fontWeight: 700 }}>
          {display}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
      </CardContent>
    </Card>
  )
}
```

The `useCountUp` wiring is unchanged — only the markup around it moves from `.grc-stat-card` to `Card`/`CardContent`/`Typography`.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/StatCard.tsx
git commit -m "Task 5: StatCard MUI conversion"
```

No manual browser check for this task alone — `StatCard` isn't mounted anywhere until `Dashboard.tsx` converts in Task 9; verified there instead.

---

### Task 6: ProgressCard.tsx conversion

**Files:**
- Modify: `frontend/src/components/ProgressCard.tsx`

**Interfaces:**
- Consumes: `useCountUp` (unchanged).
- Produces: `ProgressCard({ label, percent, color? })`, unchanged external signature — consumed by `Dashboard.tsx` (Task 9).

- [ ] **Step 1: Replace `frontend/src/components/ProgressCard.tsx` in full**

```tsx
import { Box, Card, CardContent, LinearProgress, Typography } from '@mui/material'
import { useCountUp } from '../lib/motion/useCountUp'

interface ProgressCardProps {
  label: string
  percent: number
  color?: string
}

export function ProgressCard({ label, percent, color }: ProgressCardProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  const animated = useCountUp(clamped)

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {animated}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={clamped}
          sx={color ? { '& .MuiLinearProgress-bar': { backgroundColor: color } } : undefined}
        />
      </CardContent>
    </Card>
  )
}
```

The `color?: string` prop keeps its external signature (design requirement) but no longer defaults to the brand navy `#0b1f3a` — when a caller doesn't pass `color`, the bar renders MUI's default primary color instead. `Dashboard.tsx` (Task 9) stops passing `color` at all, per the full-default-palette decision.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ProgressCard.tsx
git commit -m "Task 6: ProgressCard MUI conversion"
```

No manual browser check for this task alone — verified together with `Dashboard.tsx` in Task 9.

---

### Task 7: Login.tsx conversion (keeps `FadeIn`)

**Files:**
- Modify: `frontend/src/pages/Login.tsx`

**Interfaces:**
- Consumes: `useAuth()`, `useNavigate()` (unchanged). `FadeIn` (`frontend/src/lib/motion/FadeIn.tsx`, unchanged, unmodified by this plan).
- Produces: `Login()`, unchanged external usage (routed in `App.tsx`, not modified here).

- [ ] **Step 1: Replace `frontend/src/pages/Login.tsx` in full**

```tsx
import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, TextField, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'
import { FadeIn } from '../lib/motion/FadeIn'

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch {
      setError('Invalid email or password')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Box
        sx={{
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          justifyContent: 'center',
          flexGrow: 1,
          p: 5,
          color: '#ffffff',
          bgcolor: 'primary.dark',
        }}
      >
        <Typography variant="h3" sx={{ maxWidth: 480, mb: 2 }}>
          Governance, Risk &amp; Compliance System
        </Typography>
        <Typography sx={{ maxWidth: 440, color: 'rgba(255,255,255,0.75)' }}>
          Securely manage governance, risk, compliance, audits, and internal controls from one centralized platform.
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1, p: 4, bgcolor: '#ffffff' }}>
        <FadeIn delayMs={80}>
          <Card sx={{ width: 380, maxWidth: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 0.5 }}>
                Welcome back
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Sign in to access your account
              </Typography>
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}
              <Box component="form" onSubmit={handleSubmit}>
                <FadeIn delayMs={140}>
                  <TextField
                    fullWidth
                    sx={{ mb: 2 }}
                    type="email"
                    label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FadeIn>
                <FadeIn delayMs={200}>
                  <TextField
                    fullWidth
                    sx={{ mb: 2 }}
                    type="password"
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </FadeIn>
                <Button type="submit" fullWidth variant="contained" disabled={submitting}>
                  {submitting ? 'Signing in…' : 'Sign in'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </FadeIn>
      </Box>
    </Box>
  )
}
```

The outer `FadeIn`'s previous `className="w-100"` is dropped — that class came from Bootstrap's utility CSS (now gone entirely), and `FadeIn`'s wrapper is a plain `<div>`, which is block-level and already fills its container's width without needing an explicit `width: 100%` class. `fullWidth` on `Button`/`TextField` is MUI's direct equivalent of MDB's `className="w-100"` on those specific components.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log out if logged in, visit `/login`. Confirm: the left panel (large viewport) shows the heading/description, the card fades/slides in on load (and its two fields stagger in slightly after), submitting with wrong credentials shows a red error alert, submitting with `admin@grc.local` / `Admin@12345` logs in and redirects to `/dashboard`. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/Login.tsx
git commit -m "Task 7: Login page MUI conversion"
```

---

### Task 8: ChangePassword.tsx conversion

**Files:**
- Modify: `frontend/src/pages/ChangePassword.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage` (unchanged).
- Produces: `ChangePassword()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/ChangePassword.tsx` in full**

```tsx
import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, TextField } from '@mui/material'
import { PageHeader } from '../components/PageHeader'
import { api } from '../lib/api'
import { getApiErrorMessage } from '../lib/getApiErrorMessage'

export function ChangePassword() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }

    setSubmitting(true)
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword })
      setSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to change password'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box>
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <Card sx={{ maxWidth: 480 }}>
        <CardContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Password changed successfully.
            </Alert>
          )}
          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change password'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in, navigate to Change Password via the user menu. Confirm: the three password fields render, submitting mismatched new/confirm passwords shows a red error alert, submitting the seeded admin's current password (`Admin@12345`) with a matching new/confirm pair shows a green success alert. Change it back to `Admin@12345` afterward so later tasks' manual checks still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ChangePassword.tsx
git commit -m "Task 8: ChangePassword page MUI conversion"
```

---

### Task 9: Dashboard.tsx conversion (Grid v9 `size` API, keeps `StaggerList`)

**Files:**
- Modify: `frontend/src/pages/dashboard/Dashboard.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `StatCard` (Task 5), `ProgressCard` (Task 6), `api` (unchanged). `StaggerList` (`frontend/src/lib/motion/StaggerList.tsx`, unchanged, unmodified by this plan).
- Produces: `Dashboard()`, unchanged external usage (routed in `App.tsx`, not modified here).

- [ ] **Step 1: Replace `frontend/src/pages/dashboard/Dashboard.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import { Grid } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/StatCard'
import { ProgressCard } from '../../components/ProgressCard'
import { api } from '../../lib/api'
import { StaggerList } from '../../lib/motion/StaggerList'

interface DashboardStats {
  users: number
  branches: number
  roles: number
}

interface PlaceholderMetric {
  label: string
  percent: number
}

const PLACEHOLDER_METRICS: PlaceholderMetric[] = [
  { label: 'Compliance Rate', percent: 78 },
  { label: 'Findings Resolved', percent: 62 },
  { label: 'Policy Coverage', percent: 85 },
  { label: 'Branch Audit Progress', percent: 54 },
]

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({ users: 0, branches: 0, roles: 0 })

  useEffect(() => {
    async function loadStats(): Promise<void> {
      const [usersRes, branchesRes, rolesRes] = await Promise.allSettled([
        api.get('/api/users'),
        api.get('/api/branches'),
        api.get('/api/roles'),
      ])
      setStats({
        users: usersRes.status === 'fulfilled' ? usersRes.value.data.length : 0,
        branches: branchesRes.status === 'fulfilled' ? branchesRes.value.data.length : 0,
        roles: rolesRes.status === 'fulfilled' ? rolesRes.value.data.length : 0,
      })
    }
    void loadStats()
  }, [])

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your GRC system" />
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <StaggerList>
          {PLACEHOLDER_METRICS.map((metric) => (
            <Grid key={metric.label} size={{ xs: 12, sm: 6, md: 3 }}>
              <ProgressCard label={metric.label} percent={metric.percent} />
            </Grid>
          ))}
        </StaggerList>
      </Grid>
      <Grid container spacing={2}>
        <StaggerList>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.users} label="Total Users" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.branches} label="Branches" />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <StatCard value={stats.roles} label="Roles" />
          </Grid>
        </StaggerList>
      </Grid>
    </div>
  )
}
```

`PLACEHOLDER_METRICS` drops its `color` field (previously alternating `--grc-gold`/`--grc-navy`) since `Dashboard` no longer passes `color` to `ProgressCard` — full default palette, per Global Constraints. `StaggerList` clones each direct child and merges an `animation`/`animationDelay` into its `style` prop (unchanged internals, not modified by this plan); `Grid` is a styled MUI component that forwards unrecognized native props like `style` straight to its root DOM node, so this cloning still works with `Grid` children exactly as it did with the previous plain `div`/`StatCard`/`ProgressCard` children.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `Grid`'s `size` prop doesn't type-check as written, open `frontend/node_modules/@mui/material/Grid/Grid.d.ts` and correct against the real shape — do not fall back to the old `item`/`xs` API.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Dashboard. Confirm: the four progress cards and three stat cards render in a responsive grid, their values/percentages count up from 0 on load (staggered slightly per card), resizing the browser narrower reflows the grid to fewer columns. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/dashboard/Dashboard.tsx
git commit -m "Task 9: Dashboard MUI Grid conversion"
```

---

### Task 10: UserList.tsx conversion (first `Dialog` conversion — read carefully)

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage` (unchanged).
- Produces: `UserList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/users/UserList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'

interface UserRow {
  id: number
  fullName: string
  email: string
  position: string
  status: 'ACTIVE' | 'INACTIVE'
  department: { id: number; name: string }
  branch: { id: number; branchName: string } | null
  role: { id: number; name: string }
}

interface NamedOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  id: 0,
  fullName: '',
  email: '',
  password: '',
  position: '',
  departmentId: '',
  branchId: '',
  roleId: '',
}

export function UserList() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [departments, setDepartments] = useState<NamedOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [roles, setRoles] = useState<NamedOption[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  async function loadAll(): Promise<void> {
    const [usersRes, deptRes, branchRes, rolesRes] = await Promise.allSettled([
      api.get('/api/users'),
      api.get('/api/departments'),
      api.get('/api/branches'),
      api.get('/api/roles'),
    ])
    setUsers(usersRes.status === 'fulfilled' ? usersRes.value.data : [])
    setDepartments(deptRes.status === 'fulfilled' ? deptRes.value.data : [])
    setBranches(branchRes.status === 'fulfilled' ? branchRes.value.data : [])
    setRoles(rolesRes.status === 'fulfilled' ? rolesRes.value.data : [])
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside loadAll(), not synchronously in the effect body.
    void loadAll()
  }, [])

  function openCreate(): void {
    setForm(emptyForm)
    setEditing(false)
    setError(null)
    setShow(true)
  }

  function openEdit(user: UserRow): void {
    setForm({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      password: '',
      position: user.position,
      departmentId: String(user.department.id),
      branchId: user.branch ? String(user.branch.id) : '',
      roleId: String(user.role.id),
    })
    setEditing(true)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    const payload: Record<string, unknown> = {
      fullName: form.fullName,
      email: form.email,
      position: form.position,
      departmentId: Number(form.departmentId),
      roleId: Number(form.roleId),
      branchId: form.branchId ? Number(form.branchId) : undefined,
    }
    if (form.password) {
      payload.password = form.password
    }

    try {
      if (editing) {
        await api.patch(`/api/users/${form.id}`, payload)
      } else {
        await api.post('/api/users', payload)
      }
      setShow(false)
      await loadAll()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(user: UserRow): Promise<void> {
    const nextStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/users/${user.id}/status`, { status: nextStatus })
    await loadAll()
  }

  return (
    <div>
      <PageHeader
        title="Users"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add User
          </Button>
        }
      />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Position</TableCell>
              <TableCell>Department</TableCell>
              <TableCell>Branch</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} hover>
                <TableCell>{user.fullName}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.position}</TableCell>
                <TableCell>{user.department.name}</TableCell>
                <TableCell>{user.branch?.branchName ?? '—'}</TableCell>
                <TableCell>{user.role.name}</TableCell>
                <TableCell>
                  <Chip label={user.status} color={user.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(user)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(user)}>
                    {user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit User' : 'Add User'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            sx={{ mb: 2, mt: 1 }}
            label="Full name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="email"
            label="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="password"
            label={editing ? 'New password (leave blank to keep current)' : 'Password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Position"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
          />
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Department"
            value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={String(d.id)}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Role"
            value={form.roleId}
            onChange={(e) => setForm({ ...form, roleId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {roles.map((r) => (
              <MenuItem key={r.id} value={String(r.id)}>
                {r.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            label="Branch (required for Users role)"
            value={form.branchId}
            onChange={(e) => setForm({ ...form, branchId: e.target.value })}
          >
            <MenuItem value="">None</MenuItem>
            {branches.map((b) => (
              <MenuItem key={b.id} value={String(b.id)}>
                {b.branchName}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

Notes on this conversion (apply the same reasoning to every later Table/Dialog/Chip/Button conversion task without re-explaining):
- `Table`/`TableContainer`/`TableHead`/`TableBody`/`TableRow`/`TableCell` replace `MDBTable`/`MDBTableHead`/`MDBTableBody`/`<tr>`/`<td>`/`<th>` — `hover` is a boolean prop directly on `TableRow` (not the table), unlike MDB's `hover` on the whole `MDBTable`.
- `Chip`'s `color` prop is `color`, values `'success'`/`'default'` per Global Constraints (no `'secondary'` for the gray/inactive state).
- `Button`'s `variant="outlined"` + `color="error"` replaces `MDBBtn color="danger" outline`; a plain `<Button variant="contained">` (no `color`) replaces a plain primary `<MDBBtn>`.
- `Dialog`/`DialogTitle`/`DialogContent`/`DialogActions` replace the 5-part `MDBModal` nesting — controlled via `open`/`onClose` (same names as before, see Global Constraints for the signature difference). The close (×) button is an `IconButton`+`CloseIcon` positioned absolute top-right inside `DialogTitle` — MUI's own documented pattern for a dialog close affordance, since there's no `closeButton` prop.
- Every `<select>`→`TextField select` conversion whose options come from a numeric `.id` uses `value={String(id)}` on each `MenuItem` — see Global Constraints for why (MUI's `Select` doesn't string-coerce like a native `<select>` does).
- The inline `{error && <Alert severity="error">{error}</Alert>}` replaces the previous plain Bootstrap-class `alert-danger` div.
- The `eslint-disable-next-line react-hooks/set-state-in-effect` comment on `loadAll`'s fetch-on-mount effect is kept unchanged from the pre-migration file — this file's `loadAll` uses `Promise.allSettled([...])` followed by four separate `setState` calls, a shape ESLint's rule flags regardless of which UI library is in use; this is unrelated to the MUI conversion.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `Dialog`'s `open`/`onClose` or `TextField select`'s `MenuItem` children don't type-check as written, check `frontend/node_modules/@mui/material/Dialog/Dialog.d.ts` / `frontend/node_modules/@mui/material/Select/Select.d.ts` and correct against the real shape — do not loosen types.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Users. Confirm: the table renders with hover highlighting, status chips show green (Active) or gray (Inactive), clicking "Add User" opens the dialog, all fields (including the three dropdowns) work, submitting creates a user and closes the dialog, clicking "Edit" on an existing row pre-fills the dialog correctly **including the three dropdowns showing the right pre-selected value** (this is the specific behavior the `value={String(id)}` fix in Global Constraints protects — if a dropdown shows blank on Edit, that's the bug it's guarding against), the × close button and "Cancel" both close the dialog without saving. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 10: UserList page MUI conversion"
```

---

### Task 11: DepartmentList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage` (unchanged).
- Produces: `DepartmentList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/departments/DepartmentList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'

interface DepartmentRow {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
}

export function DepartmentList() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState<DepartmentRow | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function load(): Promise<void> {
    const { data } = await api.get('/api/departments')
    setDepartments(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditing(null)
    setName('')
    setError(null)
    setShow(true)
  }

  function openEdit(department: DepartmentRow): void {
    setEditing(department)
    setName(department.name)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editing) {
        await api.patch(`/api/departments/${editing.id}`, { name })
      } else {
        await api.post('/api/departments', { name })
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(department: DepartmentRow): Promise<void> {
    const nextStatus = department.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/departments/${department.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <PageHeader
        title="Departments"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Department
          </Button>
        }
      />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Status</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {departments.map((department) => (
              <TableRow key={department.id} hover>
                <TableCell>{department.name}</TableCell>
                <TableCell>
                  <Chip
                    label={department.status}
                    color={department.status === 'ACTIVE' ? 'success' : 'default'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(department)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(department)}>
                    {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit Department' : 'Add Department'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField fullWidth sx={{ mt: 1 }} label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Departments. Confirm the same behaviors verified in Task 10 (table styling, chip colors, dialog open/edit/create/close, save). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 11: DepartmentList page MUI conversion"
```

---

### Task 12: BranchList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage` (unchanged).
- Produces: `BranchList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/branches/BranchList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'

interface BranchRow {
  id: number
  branchName: string
  branchCode: string
  address: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

const emptyForm = { branchName: '', branchCode: '', address: '' }

export function BranchList() {
  const [branches, setBranches] = useState<BranchRow[]>([])
  const [show, setShow] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  async function load(): Promise<void> {
    const { data } = await api.get('/api/branches')
    setBranches(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditingId(null)
    setForm(emptyForm)
    setError(null)
    setShow(true)
  }

  function openEdit(branch: BranchRow): void {
    setEditingId(branch.id)
    setForm({ branchName: branch.branchName, branchCode: branch.branchCode, address: branch.address ?? '' })
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editingId !== null) {
        await api.patch(`/api/branches/${editingId}`, form)
      } else {
        await api.post('/api/branches', form)
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(branch: BranchRow): Promise<void> {
    const nextStatus = branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/branches/${branch.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <PageHeader
        title="Branches"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Branch
          </Button>
        }
      />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Address</TableCell>
              <TableCell>Status</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {branches.map((branch) => (
              <TableRow key={branch.id} hover>
                <TableCell>{branch.branchName}</TableCell>
                <TableCell>{branch.branchCode}</TableCell>
                <TableCell>{branch.address ?? '—'}</TableCell>
                <TableCell>
                  <Chip label={branch.status} color={branch.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(branch)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(branch)}>
                    {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editingId !== null ? 'Edit Branch' : 'Add Branch'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            sx={{ mb: 2, mt: 1 }}
            label="Branch name"
            value={form.branchName}
            onChange={(e) => setForm({ ...form, branchName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Branch code"
            value={form.branchCode}
            onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
          />
          <TextField
            fullWidth
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Branches. Confirm the same behaviors verified in Tasks 10–11. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 12: BranchList page MUI conversion"
```

---

### Task 13: RolePermissions.tsx conversion

**Files:**
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api` (unchanged).
- Produces: `RolePermissions()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/roles/RolePermissions.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import { Box, Button, Checkbox, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'

interface Permission {
  id: number
  key: string
  description: string | null
}

interface RolePermissionRow {
  permission: Permission
}

interface RoleRow {
  id: number
  name: string
  rolePermissions: RolePermissionRow[]
}

export function RolePermissions() {
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selected, setSelected] = useState<Record<number, Set<number>>>({})
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null)

  async function load(): Promise<void> {
    const [rolesRes, permsRes] = await Promise.all([api.get('/api/roles'), api.get('/api/permissions')])
    const rolesData: RoleRow[] = rolesRes.data
    setRoles(rolesData)
    setPermissions(permsRes.data)
    const nextSelected: Record<number, Set<number>> = {}
    for (const role of rolesData) {
      nextSelected[role.id] = new Set(role.rolePermissions.map((rp) => rp.permission.id))
    }
    setSelected(nextSelected)
  }

  useEffect(() => {
    void load()
  }, [])

  function toggle(roleId: number, permissionId: number): void {
    setSelected((prev) => {
      const next = new Set(prev[roleId])
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return { ...prev, [roleId]: next }
    })
  }

  async function save(roleId: number): Promise<void> {
    setSavingRoleId(roleId)
    try {
      await api.patch(`/api/roles/${roleId}/permissions`, {
        permissionIds: Array.from(selected[roleId] ?? []),
      })
      await load()
    } finally {
      setSavingRoleId(null)
    }
  }

  return (
    <div>
      <PageHeader title="Roles & Permissions" />
      <TableContainer sx={{ mb: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Permission</TableCell>
              {roles.map((role) => (
                <TableCell key={role.id} align="center">
                  {role.name}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {permissions.map((permission) => (
              <TableRow key={permission.id}>
                <TableCell>{permission.key}</TableCell>
                {roles.map((role) => (
                  <TableCell key={role.id} align="center">
                    <Checkbox
                      checked={selected[role.id]?.has(permission.id) ?? false}
                      onChange={() => toggle(role.id, permission.id)}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {roles.map((role) => (
          <Button
            key={role.id}
            size="small"
            variant="contained"
            disabled={savingRoleId === role.id}
            onClick={() => void save(role.id)}
          >
            Save {role.name}
          </Button>
        ))}
      </Box>
    </div>
  )
}
```

`Table size="small"` replaces `MDBTable bordered responsive` (per Global Constraints' `Table` API — `size` takes the string `'small'`, there's no separate `bordered`/`responsive` prop; `TableContainer` provides horizontal scroll on overflow by default, covering `responsive`'s role).

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Roles & Permissions. Confirm: the matrix table renders with a checkbox per role/permission cell, toggling a checkbox updates its checked state, clicking "Save &lt;Role&gt;" persists the change (reload the page to confirm it stuck). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/roles/RolePermissions.tsx
git commit -m "Task 13: RolePermissions page MUI conversion"
```

---

### Task 14: PolicyList.tsx conversion (first `component={Link}` conversion — read carefully)

**Files:**
- Modify: `frontend/src/pages/policies/PolicyList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `useAuth()`, `Policy`/`PolicyStatus`/`PolicyType` types (all unchanged).
- Produces: `PolicyList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyList.tsx` in full**

```tsx
import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  FormControlLabel,
  MenuItem,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<PolicyStatus, ChipColor> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  ARCHIVED: 'default',
}

export function PolicyList() {
  const { permissions } = useAuth()
  const [policies, setPolicies] = useState<Policy[]>([])
  const [typeFilter, setTypeFilter] = useState<PolicyType | 'ALL'>('ALL')
  const [statusFilter, setStatusFilter] = useState<PolicyStatus | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [needsAckOnly, setNeedsAckOnly] = useState(false)

  async function load(): Promise<void> {
    const { data } = await api.get<Policy[]>('/api/policies')
    setPolicies(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return policies.filter((policy) => {
      if (typeFilter !== 'ALL' && policy.type !== typeFilter) return false
      if (statusFilter !== 'ALL' && policy.status !== statusFilter) return false
      if (needsAckOnly && !policy.needsMyAcknowledgement) return false
      if (term && !policy.title.toLowerCase().includes(term) && !(policy.category ?? '').toLowerCase().includes(term)) {
        return false
      }
      return true
    })
  }, [policies, typeFilter, statusFilter, needsAckOnly, search])

  return (
    <div>
      <PageHeader
        title="Policies"
        subtitle="Policy, memorandum, and circular repository"
        action={
          permissions.includes('policies.create') ? (
            <Button variant="contained" component={Link} to="/policies/new">
              New Policy
            </Button>
          ) : undefined
        }
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          select
          label="Type"
          sx={{ minWidth: 160 }}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as PolicyType | 'ALL')}
        >
          <MenuItem value="ALL">All types</MenuItem>
          <MenuItem value="POLICY">Policy</MenuItem>
          <MenuItem value="MEMORANDUM">Memorandum</MenuItem>
          <MenuItem value="CIRCULAR">Circular</MenuItem>
        </TextField>
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PolicyStatus | 'ALL')}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="DRAFT">Draft</MenuItem>
          <MenuItem value="PUBLISHED">Published</MenuItem>
          <MenuItem value="ARCHIVED">Archived</MenuItem>
        </TextField>
        <TextField
          sx={{ minWidth: 220 }}
          label="Search"
          placeholder="Title or category"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FormControlLabel
          control={<Switch checked={needsAckOnly} onChange={(e) => setNeedsAckOnly(e.target.checked)} />}
          label="Needs my acknowledgement"
        />
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Version</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Published</TableCell>
              <TableCell>My acknowledgement</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((policy) => (
              <TableRow key={policy.id} hover>
                <TableCell>{policy.title}</TableCell>
                <TableCell>{policy.type}</TableCell>
                <TableCell>v{policy.version}</TableCell>
                <TableCell>
                  <Chip label={policy.status} color={STATUS_COLOR[policy.status]} size="small" />
                </TableCell>
                <TableCell>{policy.category ?? '—'}</TableCell>
                <TableCell>{policy.publishedAt ? new Date(policy.publishedAt).toLocaleDateString() : '—'}</TableCell>
                <TableCell>
                  {policy.status !== 'PUBLISHED' ? (
                    '—'
                  ) : policy.myAcknowledgedAt ? (
                    <Chip label="Acknowledged" color="success" size="small" />
                  ) : policy.needsMyAcknowledgement ? (
                    <Chip label="Pending" color="warning" size="small" />
                  ) : (
                    '—'
                  )}
                </TableCell>
                <TableCell>
                  <Button component={Link} to={`/policies/${policy.id}`} size="small" variant="outlined">
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography color="text.secondary">No policies match the current filters.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  )
}
```

`Button component={Link} to="..."` is MUI's documented pattern for "render this button as a router link" — the same polymorphic `component` prop used for `AppShell`'s nav links (Task 4), applied here to `Button` instead of `Box`. `Switch`+`FormControlLabel` replaces `MDBSwitch`'s single-component `label`/`checked`/`onChange` API — MUI splits the toggle (`Switch`) from its clickable label (`FormControlLabel`, whose `control` prop takes the `Switch` element).

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `Button`'s `component={Link}` combined with a `to` prop doesn't type-check cleanly, open `frontend/node_modules/@mui/material/Button/Button.d.ts` — MUI's polymorphic component typing should already accept this without adjustment.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Policies. Confirm: type/status filters and the search box work, the "Needs my acknowledgement" switch toggles and filters the list, "New Policy" navigates via client-side routing (no full page reload), each row's "View" button navigates to that policy's detail page, status/acknowledgement chips show correct colors. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyList.tsx
git commit -m "Task 14: PolicyList page MUI conversion"
```

---

### Task 15: PolicyForm.tsx conversion

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage`, `Policy`/`PolicyTargetScope`/`PolicyType` types (all unchanged).
- Produces: `PolicyForm()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyForm.tsx` in full**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Policy, PolicyTargetScope, PolicyType } from './types'

interface DepartmentOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  title: '',
  description: '',
  type: 'POLICY' as PolicyType,
  category: '',
  targetScope: 'ALL' as PolicyTargetScope,
  targetDepartmentIds: [] as number[],
  targetBranchIds: [] as number[],
}

export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditing = id !== undefined

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(isEditing)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [departmentsRes, branchesRes] = await Promise.all([
        api.get<DepartmentOption[]>('/api/departments'),
        api.get<BranchOption[]>('/api/branches'),
      ])
      setDepartments(departmentsRes.data)
      setBranches(branchesRes.data)

      if (isEditing) {
        const { data } = await api.get<Policy>(`/api/policies/${id}`)
        setForm({
          title: data.title,
          description: data.description,
          type: data.type,
          category: data.category ?? '',
          targetScope: data.targetScope,
          targetDepartmentIds: data.targets.filter((t) => t.department).map((t) => t.department!.id),
          targetBranchIds: data.targets.filter((t) => t.branch).map((t) => t.branch!.id),
        })
        setLoading(false)
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
    void loadReferenceData()
  }, [id, isEditing])

  function toggleDepartment(departmentId: number): void {
    setForm((prev) => ({
      ...prev,
      targetDepartmentIds: prev.targetDepartmentIds.includes(departmentId)
        ? prev.targetDepartmentIds.filter((d) => d !== departmentId)
        : [...prev.targetDepartmentIds, departmentId],
    }))
  }

  function toggleBranch(branchId: number): void {
    setForm((prev) => ({
      ...prev,
      targetBranchIds: prev.targetBranchIds.includes(branchId)
        ? prev.targetBranchIds.filter((b) => b !== branchId)
        : [...prev.targetBranchIds, branchId],
    }))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      title: form.title,
      description: form.description,
      type: form.type,
      category: form.category || undefined,
      targetScope: form.targetScope,
      targetDepartmentIds: form.targetScope === 'SPECIFIC' ? form.targetDepartmentIds : undefined,
      targetBranchIds: form.targetScope === 'SPECIFIC' ? form.targetBranchIds : undefined,
    }

    try {
      if (isEditing) {
        await api.patch(`/api/policies/${id}`, payload)
        navigate(`/policies/${id}`)
      } else {
        const { data } = await api.post<Policy>('/api/policies', payload)
        navigate(`/policies/${data.id}`)
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  return (
    <div>
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <Card sx={{ maxWidth: 720 }}>
        <CardContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
            >
              <MenuItem value="POLICY">Policy</MenuItem>
              <MenuItem value="MEMORANDUM">Memorandum</MenuItem>
              <MenuItem value="CIRCULAR">Circular</MenuItem>
            </TextField>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Category (optional)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <TextField
              fullWidth
              multiline
              rows={5}
              sx={{ mb: 2 }}
              label="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
              Target audience
            </Typography>
            <RadioGroup
              row
              sx={{ mb: 2 }}
              value={form.targetScope}
              onChange={(e) => setForm({ ...form, targetScope: e.target.value as PolicyTargetScope })}
            >
              <FormControlLabel value="ALL" control={<Radio />} label="Whole organization" />
              <FormControlLabel value="SPECIFIC" control={<Radio />} label="Specific departments/branches" />
            </RadioGroup>

            {form.targetScope === 'SPECIFIC' && (
              <Box sx={{ display: 'flex', gap: 4, mb: 2 }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Departments
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto' }}>
                    {departments.map((department) => (
                      <FormControlLabel
                        key={department.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetDepartmentIds.includes(department.id)}
                            onChange={() => toggleDepartment(department.id)}
                          />
                        }
                        label={department.name}
                      />
                    ))}
                  </Box>
                </Box>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Branches
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto' }}>
                    {branches.map((branch) => (
                      <FormControlLabel
                        key={branch.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetBranchIds.includes(branch.id)}
                            onChange={() => toggleBranch(branch.id)}
                          />
                        }
                        label={branch.branchName}
                      />
                    ))}
                  </Box>
                </Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
            {!isEditing && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                You can attach documents and publish once the draft is saved.
              </Typography>
            )}
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
```

`TextField multiline rows={5}` replaces `MDBTextArea rows={5}` — MUI has no separate textarea component, `multiline` on `TextField` renders one. `RadioGroup`+`Radio`+`FormControlLabel` replaces `MDBRadio inline` — `RadioGroup row` lays radios out horizontally (equivalent to MDB's `inline`), and `RadioGroup`'s own `value`/`onChange` control every `Radio` inside it at once, so there's no need to give each `Radio` its own `checked`/`onChange` (unlike `MDBRadio`, which required that per-instance).

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Policies → New Policy. Confirm: all fields render and accept input, switching "Target audience" to "Specific departments/branches" reveals the two checkbox lists, checking department/branch boxes updates selection, submitting creates a draft policy and navigates to its detail page. Then open an existing draft policy's Edit link and confirm the form pre-fills correctly (including re-checking the right department/branch boxes if it was scoped). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyForm.tsx
git commit -m "Task 15: PolicyForm page MUI conversion"
```

---

### Task 16: PolicyDetail.tsx conversion

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage`, `useAuth()`, `Policy`/`PolicyStatus` types (all unchanged).
- Produces: `PolicyDetail()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyDetail.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  List,
  ListItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<PolicyStatus, ChipColor> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  ARCHIVED: 'default',
}

interface AcknowledgementRow {
  id: number
  fullName: string
  email: string
  department: { name: string } | null
  branch: { branchName: string } | null
  acknowledgedAt: string | null
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { permissions } = useAuth()

  const [policy, setPolicy] = useState<Policy | null>(null)
  const [versions, setVersions] = useState<Policy[]>([])
  const [ackStatus, setAckStatus] = useState<AcknowledgementRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)

  const isOfficer = permissions.includes('policies.publish') || permissions.includes('policies.create')

  async function load(): Promise<void> {
    const { data } = await api.get<Policy>(`/api/policies/${id}`)
    setPolicy(data)

    const { data: all } = await api.get<Policy[]>('/api/policies')
    setVersions(all.filter((p) => p.groupId === data.groupId).sort((a, b) => b.version - a.version))

    if (isOfficer) {
      const { data: status } = await api.get<AcknowledgementRow[]>(`/api/policies/${id}/acknowledgements`)
      setAckStatus(status)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside load(), not synchronously in the effect body.
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handlePublish(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/policies/${policy.id}/publish`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to publish'))
    } finally {
      setBusy(false)
    }
  }

  async function handleNewVersion(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post<Policy>(`/api/policies/${policy.id}/new-version`)
      navigate(`/policies/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to start a new version'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!policy) return
    if (!window.confirm('Delete this draft policy? This cannot be undone.')) return
    setBusy(true)
    setError(null)
    try {
      await api.delete(`/api/policies/${policy.id}`)
      navigate('/policies')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to delete'))
      setBusy(false)
    }
  }

  async function handleAcknowledge(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/policies/${policy.id}/acknowledge`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to acknowledge'))
    } finally {
      setBusy(false)
    }
  }

  async function handleUpload(): Promise<void> {
    if (!policy || !selectedFile) return
    setUploading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', selectedFile)
      await api.post(`/api/policies/${policy.id}/attachments`, form)
      setSelectedFile(null)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to upload attachment'))
    } finally {
      setUploading(false)
    }
  }

  async function handleRemoveAttachment(attachmentId: number): Promise<void> {
    if (!policy) return
    if (!window.confirm('Remove this attachment?')) return
    setError(null)
    try {
      await api.delete(`/api/policies/${policy.id}/attachments/${attachmentId}`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to remove attachment'))
    }
  }

  function downloadUrl(attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/policies/${id}/attachments/${attachmentId}/download`
  }

  if (!policy) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const canEdit = policy.status === 'DRAFT' && permissions.includes('policies.edit')
  const canPublish = policy.status === 'DRAFT' && permissions.includes('policies.publish')
  const canDelete = policy.status === 'DRAFT' && permissions.includes('policies.delete')
  const canNewVersion = policy.status !== 'DRAFT' && permissions.includes('policies.edit')
  const canUpload = policy.status === 'DRAFT' && permissions.includes('policies.upload_document')
  const canAcknowledge = policy.needsMyAcknowledgement && permissions.includes('policies.acknowledge')

  return (
    <div>
      <PageHeader
        title={policy.title}
        subtitle={`${policy.type} · v${policy.version}`}
        action={
          <Box sx={{ display: 'flex', gap: 1 }}>
            {canEdit && (
              <Button component={Link} to={`/policies/${policy.id}/edit`} variant="outlined">
                Edit
              </Button>
            )}
            {canPublish && (
              <Button variant="contained" onClick={() => void handlePublish()} disabled={busy}>
                Publish
              </Button>
            )}
            {canNewVersion && (
              <Button variant="outlined" onClick={() => void handleNewVersion()} disabled={busy}>
                Start New Version
              </Button>
            )}
            {canDelete && (
              <Button variant="outlined" color="error" onClick={() => void handleDelete()} disabled={busy}>
                Delete
              </Button>
            )}
            {canAcknowledge && (
              <Button variant="contained" color="success" onClick={() => void handleAcknowledge()} disabled={busy}>
                Acknowledge
              </Button>
            )}
          </Box>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
        <Chip label={policy.status} color={STATUS_COLOR[policy.status]} size="small" />
        {policy.category && <Chip label={policy.category} variant="outlined" size="small" />}
        {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && (
          <Chip label="You acknowledged this" color="success" size="small" />
        )}
      </Box>

      <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>

      <Box sx={{ my: 2 }}>
        <Typography component="span" sx={{ fontWeight: 700 }}>
          Target audience:{' '}
        </Typography>
        {policy.targetScope === 'ALL' ? (
          'Whole organization'
        ) : policy.targets.length === 0 ? (
          '—'
        ) : (
          policy.targets
            .map((t) => t.department?.name ?? t.branch?.branchName ?? '')
            .filter(Boolean)
            .join(', ')
        )}
      </Box>

      <Typography variant="h6" sx={{ mt: 3 }}>
        Attachments
      </Typography>
      <List sx={{ mb: 1 }}>
        {policy.attachments.map((attachment) => (
          <ListItem
            key={attachment.id}
            sx={{ display: 'flex', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider' }}
          >
            <Box component="a" href={downloadUrl(attachment.id)}>
              {attachment.fileName}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {formatBytes(attachment.fileSize)}
              </Typography>
              {canUpload && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  onClick={() => void handleRemoveAttachment(attachment.id)}
                >
                  Remove
                </Button>
              )}
            </Box>
          </ListItem>
        ))}
        {policy.attachments.length === 0 && (
          <ListItem>
            <Typography color="text.secondary">No attachments</Typography>
          </ListItem>
        )}
      </List>

      {canUpload && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 3 }}>
          <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
          <Button variant="contained" onClick={() => void handleUpload()} disabled={!selectedFile || uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </Box>
      )}

      <Typography variant="h6">Version history</Typography>
      <TableContainer sx={{ mb: 3 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Published</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {versions.map((v) => (
              <TableRow key={v.id}>
                <TableCell>v{v.version}</TableCell>
                <TableCell>
                  <Chip label={v.status} color={STATUS_COLOR[v.status]} size="small" />
                </TableCell>
                <TableCell>{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '—'}</TableCell>
                <TableCell>
                  {v.id === policy.id ? (
                    <Typography variant="body2" color="text.secondary">
                      Current view
                    </Typography>
                  ) : (
                    <Link to={`/policies/${v.id}`}>View</Link>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {isOfficer && (
        <>
          <Typography variant="h6">Acknowledgement status ({policy._count.acknowledgements} acknowledged)</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Department / Branch</TableCell>
                  <TableCell>Acknowledged</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(ackStatus ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      {row.fullName}{' '}
                      <Typography component="span" variant="body2" color="text.secondary">
                        ({row.email})
                      </Typography>
                    </TableCell>
                    <TableCell>{row.department?.name ?? row.branch?.branchName ?? '—'}</TableCell>
                    <TableCell>
                      {row.acknowledgedAt ? (
                        new Date(row.acknowledgedAt).toLocaleString()
                      ) : (
                        <Chip label="Pending" color="warning" size="small" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {(ackStatus ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Typography color="text.secondary">No targeted users</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </div>
  )
}
```

`List`+`ListItem` replaces `MDBListGroup`+`MDBListGroupItem` for the attachments list — plain MUI list primitives, no MDB-specific behavior to preserve. The `react-hooks/exhaustive-deps` disable on this file's fetch effect is kept exactly as it was pre-migration (deps `[id]`, `load`/`isOfficer` intentionally omitted) — this predates the MDB migration too and isn't touched by this plan; only the `react-hooks/set-state-in-effect` disable comment's wording changes to reference `load()` instead of nothing (matching the file's actual current comment).

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open an existing policy's detail page. Confirm: status/category chips render, the attachments list shows download links and (for a draft, as an officer) a Remove button, uploading a file works, the version history table renders, and — as the admin (an officer) — the acknowledgement status table appears with correct Pending/timestamp cells. Test Edit/Publish/Delete/Start New Version buttons on a draft policy if one exists. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 16: PolicyDetail page MUI conversion"
```

---

### Task 17: FindingList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `useAuth()`, `Finding`/`FindingStatus` types (all unchanged). Same conversion pattern as Task 14.
- Produces: `FindingList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingList.tsx` in full**

```tsx
import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingStatus } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<FindingStatus, ChipColor> = {
  PENDING: 'warning',
  COMPLIED: 'info',
  VERIFIED_COMPLIANCE: 'success',
}

export function FindingList() {
  const { permissions } = useAuth()
  const [findings, setFindings] = useState<Finding[]>([])
  const [statusFilter, setStatusFilter] = useState<FindingStatus | 'ALL'>('ALL')
  const [branchFilter, setBranchFilter] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding[]>('/api/findings')
    setFindings(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filtered = useMemo(() => {
    const term = branchFilter.trim().toLowerCase()
    return findings.filter((finding) => {
      if (statusFilter !== 'ALL' && finding.status !== statusFilter) return false
      if (term && !finding.branch.branchName.toLowerCase().includes(term)) return false
      return true
    })
  }, [findings, statusFilter, branchFilter])

  return (
    <div>
      <PageHeader
        title="Findings"
        subtitle="Audit and Compliance findings monitoring"
        action={
          permissions.includes('findings.create') ? (
            <Button variant="contained" component={Link} to="/findings/new">
              New Finding
            </Button>
          ) : undefined
        }
      />

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          select
          label="Status"
          sx={{ minWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as FindingStatus | 'ALL')}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="PENDING">Pending</MenuItem>
          <MenuItem value="COMPLIED">Complied</MenuItem>
          <MenuItem value="VERIFIED_COMPLIANCE">Verified Compliance</MenuItem>
        </TextField>
        <TextField
          sx={{ minWidth: 220 }}
          label="Branch"
          placeholder="Branch name"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        />
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Branch</TableCell>
              <TableCell>Personnel</TableCell>
              <TableCell>Owner Team</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Deadline</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((finding) => (
              <TableRow key={finding.id} hover>
                <TableCell>{finding.code}</TableCell>
                <TableCell>{finding.branch.branchName}</TableCell>
                <TableCell>{finding.personnel.fullName}</TableCell>
                <TableCell>{finding.ownerTeam}</TableCell>
                <TableCell>
                  <Chip label={finding.status.replace('_', ' ')} color={STATUS_COLOR[finding.status]} size="small" />
                </TableCell>
                <TableCell>{new Date(finding.deadline).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Button component={Link} to={`/findings/${finding.id}`} size="small" variant="outlined">
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography color="text.secondary">No findings match the current filters.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Findings. Confirm: status filter and branch search work, status chips show correct colors (warning/info/success), "New Finding" and each row's "View" button navigate correctly. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 17: FindingList page MUI conversion"
```

---

### Task 18: FindingForm.tsx conversion (`value={String(id)}` applies here too — read carefully)

**Files:**
- Modify: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage`, `Finding`/`FindingOwnerTeam`/`OfficerOption`/`PersonnelOption` types (all unchanged).
- Produces: `FindingForm()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingForm.tsx` in full**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Finding, FindingOwnerTeam, OfficerOption, PersonnelOption } from './types'

interface BranchOption {
  id: number
  branchName: string
}

interface PolicyOption {
  id: number
  title: string
  status: string
}

const emptyForm = {
  branchId: '',
  personnelId: '',
  description: '',
  recommendation: '',
  deadline: '',
  policyId: '',
  ownerTeam: 'AUDIT' as FindingOwnerTeam,
  assignedOfficerId: '',
}

export function FindingForm() {
  const navigate = useNavigate()

  const [branches, setBranches] = useState<BranchOption[]>([])
  const [policies, setPolicies] = useState<PolicyOption[]>([])
  const [personnel, setPersonnel] = useState<PersonnelOption[]>([])
  const [officers, setOfficers] = useState<OfficerOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [branchesRes, policiesRes, personnelRes] = await Promise.all([
        api.get<BranchOption[]>('/api/branches'),
        api.get<PolicyOption[]>('/api/policies'),
        api.get<PersonnelOption[]>('/api/findings/lookup/personnel'),
      ])
      setBranches(branchesRes.data)
      setPolicies(policiesRes.data.filter((p) => p.status === 'PUBLISHED'))
      setPersonnel(personnelRes.data)
    }
    void loadReferenceData()
  }, [])

  useEffect(() => {
    async function loadOfficers(): Promise<void> {
      const { data } = await api.get<OfficerOption[]>('/api/findings/lookup/officers', {
        params: { team: form.ownerTeam },
      })
      setOfficers(data)
      setForm((prev) => ({ ...prev, assignedOfficerId: '' }))
    }
    void loadOfficers()
  }, [form.ownerTeam])

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      branchId: Number(form.branchId),
      personnelId: Number(form.personnelId),
      description: form.description,
      recommendation: form.recommendation,
      deadline: form.deadline,
      policyId: form.policyId ? Number(form.policyId) : undefined,
      ownerTeam: form.ownerTeam,
      assignedOfficerId: Number(form.assignedOfficerId),
    }

    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader title="New Finding" />
      <Card sx={{ maxWidth: 720 }}>
        <CardContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch Concerned"
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((branch) => (
                <MenuItem key={branch.id} value={String(branch.id)}>
                  {branch.branchName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Personnel"
              value={form.personnelId}
              onChange={(e) => setForm({ ...form, personnelId: e.target.value })}
              required
            >
              <MenuItem value="">Select personnel…</MenuItem>
              {personnel.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              rows={4}
              sx={{ mb: 2 }}
              label="Findings Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
            <TextField
              fullWidth
              multiline
              rows={3}
              sx={{ mb: 2 }}
              label="Recommendation"
              value={form.recommendation}
              onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="date"
              label="Deadline"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Tag with Policy (optional)"
              value={form.policyId}
              onChange={(e) => setForm({ ...form, policyId: e.target.value })}
            >
              <MenuItem value="">None</MenuItem>
              {policies.map((policy) => (
                <MenuItem key={policy.id} value={String(policy.id)}>
                  {policy.title}
                </MenuItem>
              ))}
            </TextField>
            <RadioGroup
              row
              sx={{ mb: 2 }}
              value={form.ownerTeam}
              onChange={(e) => setForm({ ...form, ownerTeam: e.target.value as FindingOwnerTeam })}
            >
              <FormControlLabel value="AUDIT" control={<Radio />} label="Audit" />
              <FormControlLabel value="COMPLIANCE" control={<Radio />} label="Compliance" />
            </RadioGroup>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Assigned Officer"
              value={form.assignedOfficerId}
              onChange={(e) => setForm({ ...form, assignedOfficerId: e.target.value })}
              required
            >
              <MenuItem value="">Select officer…</MenuItem>
              {officers.map((officer) => (
                <MenuItem key={officer.id} value={String(officer.id)}>
                  {officer.fullName}
                </MenuItem>
              ))}
            </TextField>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
```

Every id-backed `MenuItem` (`branch`, `personnel`, `policy`, `officer`) uses `value={String(id)}` per Global Constraints. The Deadline `TextField` uses `slotProps={{ inputLabel: { shrink: true } }}` per Global Constraints — this is the first task in the plan with a `type="date"` field.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Findings → New Finding. Confirm: all dropdowns populate and are selectable, switching "Owning Team" between Audit/Compliance refreshes the "Assigned Officer" dropdown's options, the Deadline date field's label sits above the date value (not overlapping it), submitting with all required fields filled creates a finding and navigates to its detail page. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 18: FindingForm page MUI conversion"
```

---

### Task 19: FindingDetail.tsx conversion (largest file — read carefully)

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api`, `getApiErrorMessage`, `useAuth()`, `Finding`/`FindingOwnerTeam`/`FindingStatus`/`ResponseComplianceStatus`/`ReviewVerdict` types (all unchanged).
- Produces: `FindingDetail()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingDetail.tsx` in full**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus, ResponseComplianceStatus, ReviewVerdict } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<FindingStatus, ChipColor> = {
  PENDING: 'warning',
  COMPLIED: 'info',
  VERIFIED_COMPLIANCE: 'success',
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()

  const [finding, setFinding] = useState<Finding | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ description: '', recommendation: '', deadline: '' })

  const [replyNote, setReplyNote] = useState('')
  const [replyTargetDate, setReplyTargetDate] = useState('')
  const [replyStatus, setReplyStatus] = useState<ResponseComplianceStatus>('PENDING')
  const [replyFile, setReplyFile] = useState<File | null>(null)

  const [reviewVerdict, setReviewVerdict] = useState<ReviewVerdict>('VERIFIED_COMPLIANCE')
  const [reviewNote, setReviewNote] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding>(`/api/findings/${id}`)
    setFinding(data)
    setEditForm({
      description: data.description,
      recommendation: data.recommendation,
      deadline: data.deadline.slice(0, 10),
    })
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!finding || !user) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const isAssignedOfficer = finding.assignedOfficer.id === user.id
  const isPersonnel = finding.personnel.id === user.id
  const isOwningTeamOfficer = user.role.name === OWNER_TEAM_ROLE_NAME[finding.ownerTeam]

  const canEdit = isAssignedOfficer && finding.status === 'PENDING' && permissions.includes('findings.edit_own')
  const canReply = isPersonnel && finding.status === 'PENDING' && permissions.includes('findings.submit_response')
  const canReview =
    isOwningTeamOfficer &&
    finding.status === 'COMPLIED' &&
    (permissions.includes('findings.verify') || permissions.includes('findings.reject'))

  const latestResponse = finding.responses[finding.responses.length - 1] ?? null

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.patch(`/api/findings/${id}`, editForm)
      setEditing(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to save changes'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReply(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/responses`, {
        note: replyNote,
        targetComplianceDate: replyTargetDate,
        complianceStatus: replyStatus,
      })
      if (replyFile) {
        const { data: refreshed } = await api.get<Finding>(`/api/findings/${id}`)
        const newResponseId = refreshed.responses[refreshed.responses.length - 1]?.id
        if (newResponseId) {
          const uploadForm = new FormData()
          uploadForm.append('file', replyFile)
          await api.post(`/api/findings/${id}/responses/${newResponseId}/attachments`, uploadForm)
        }
      }
      setReplyNote('')
      setReplyTargetDate('')
      setReplyStatus('PENDING')
      setReplyFile(null)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit reply'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/reviews`, { verdict: reviewVerdict, note: reviewNote })
      setReviewNote('')
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit review'))
    } finally {
      setBusy(false)
    }
  }

  function downloadUrl(responseId: number, attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/findings/${id}/responses/${responseId}/attachments/${attachmentId}/download`
  }

  return (
    <div>
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch.branchName} · ${finding.personnel.fullName}`}
        action={
          canEdit && !editing ? (
            <Button variant="outlined" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
        <Chip label={finding.status.replace('_', ' ')} color={STATUS_COLOR[finding.status]} size="small" />
        <Chip label={finding.ownerTeam} variant="outlined" size="small" />
        {finding.policy && <Chip label={finding.policy.title} size="small" />}
      </Box>

      {editing ? (
        <Card sx={{ mb: 3, maxWidth: 720 }}>
          <CardContent>
            <Box component="form" onSubmit={(e) => void handleSaveEdit(e)}>
              <TextField
                fullWidth
                multiline
                rows={4}
                sx={{ mb: 2 }}
                label="Findings Description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                required
              />
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Recommendation"
                value={editForm.recommendation}
                onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                required
              />
              <TextField
                fullWidth
                sx={{ mb: 2 }}
                type="date"
                label="Deadline"
                value={editForm.deadline}
                onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                required
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button type="submit" variant="contained" disabled={busy}>
                  Save
                </Button>
                <Button onClick={() => setEditing(false)}>Cancel</Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      ) : (
        <>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{finding.description}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            <strong>Recommendation: </strong>
            {finding.recommendation}
          </Typography>
          <Typography color="text.secondary">
            <strong>Deadline: </strong>
            {new Date(finding.deadline).toLocaleDateString()}
          </Typography>
        </>
      )}

      <Typography variant="h6" sx={{ mt: 3 }}>
        Timeline
      </Typography>
      <List sx={{ mb: 3 }}>
        {finding.responses.map((response) => (
          <ListItem key={response.id} sx={{ display: 'block', borderBottom: 1, borderColor: 'divider', py: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography sx={{ fontWeight: 700 }}>{response.submittedBy.fullName}</Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date(response.createdAt).toLocaleString()}
              </Typography>
            </Box>
            <Chip
              label={response.complianceStatus}
              color={response.complianceStatus === 'COMPLIED' ? 'info' : 'warning'}
              size="small"
              sx={{ my: 1 }}
            />
            <Typography sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{response.note}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Target compliance date: {new Date(response.targetComplianceDate).toLocaleDateString()}
            </Typography>
            {response.attachments.length > 0 && (
              <Box component="ul" sx={{ mb: 1, pl: 3 }}>
                {response.attachments.map((a) => (
                  <li key={a.id}>
                    <a href={downloadUrl(response.id, a.id)}>{a.fileName}</a>{' '}
                    <Typography component="span" variant="body2" color="text.secondary">
                      {formatBytes(a.fileSize)}
                    </Typography>
                  </li>
                ))}
              </Box>
            )}
            {response.review && (
              <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1, mt: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 700 }}>{response.review.reviewedBy.fullName} reviewed</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {new Date(response.review.createdAt).toLocaleString()}
                  </Typography>
                </Box>
                <Chip
                  label={response.review.verdict.replace('_', ' ')}
                  color={response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'error'}
                  size="small"
                  sx={{ my: 1 }}
                />
                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{response.review.note}</Typography>
              </Box>
            )}
          </ListItem>
        ))}
        {finding.responses.length === 0 && (
          <ListItem>
            <Typography color="text.secondary">No replies yet</Typography>
          </ListItem>
        )}
      </List>

      {canReply && (
        <Card sx={{ maxWidth: 720, mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Submit Reply
            </Typography>
            <Box component="form" onSubmit={(e) => void handleSubmitReply(e)}>
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Reply"
                value={replyNote}
                onChange={(e) => setReplyNote(e.target.value)}
                required
              />
              <TextField
                fullWidth
                sx={{ mb: 2 }}
                type="date"
                label="Target Compliance Date"
                value={replyTargetDate}
                onChange={(e) => setReplyTargetDate(e.target.value)}
                required
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Status
              </Typography>
              <RadioGroup
                row
                sx={{ mb: 2 }}
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value as ResponseComplianceStatus)}
              >
                <FormControlLabel value="PENDING" control={<Radio />} label="Pending (still working)" />
                <FormControlLabel value="COMPLIED" control={<Radio />} label="Complied" />
              </RadioGroup>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  Proof of compliance (optional)
                </Typography>
                <input type="file" onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)} />
              </Box>
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Reply
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {canReview && latestResponse && (
        <Card sx={{ maxWidth: 720, mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Review Reply
            </Typography>
            <Box component="form" onSubmit={(e) => void handleSubmitReview(e)}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Verdict
              </Typography>
              <RadioGroup
                row
                sx={{ mb: 2 }}
                value={reviewVerdict}
                onChange={(e) => setReviewVerdict(e.target.value as ReviewVerdict)}
              >
                <FormControlLabel value="VERIFIED_COMPLIANCE" control={<Radio />} label="Verified Compliance" />
                <FormControlLabel value="NOT_ACCEPTABLE" control={<Radio />} label="Not Acceptable" />
              </RadioGroup>
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                required
              />
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Review
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      <Button onClick={() => navigate('/findings')} sx={{ pl: 0 }}>
        ← Back to Findings
      </Button>
    </div>
  )
}
```

`response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'error'` replaces MDB's `'success' : 'danger'` — `'error'` is MUI's name for the same semantic (destructive/negative) red, per Global Constraints.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open an existing finding's detail page (as the seeded admin, whichever role-gated panels are visible). Confirm: status/owner-team/policy chips render, the timeline lists all responses with correct compliance-status chips and any nested review verdict chips, attachments download-link correctly. If a test account for the assigned officer/personnel/reviewing-team role is available, additionally verify: Edit (assigned officer, PENDING status) opens the edit form and saves; Submit Reply (personnel, PENDING) submits with an optional file attachment; Review Reply (owning-team officer, COMPLIED status) submits a verdict. At minimum, as the admin, confirm none of these gated panels render when the admin doesn't hold the matching role/permission combination. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 19: FindingDetail page MUI conversion"
```

---

### Task 20: Remove `mdb-react-ui-kit`/`lucide-react` from `package.json`

**Files:**
- Modify: `frontend/package.json`

**Interfaces:**
- Consumes: nothing (Tasks 1–19 have removed every `mdb-react-ui-kit`/`lucide-react` import from `frontend/src`; this task only removes the now-unused dependency entries).
- Produces: nothing consumed by later tasks — this is the last file-touching task before Task 21's verification-only pass.

- [ ] **Step 1: Confirm no remaining imports**

```bash
cd "C:/www/project/grc-system/frontend"
grep -rn "mdb-react-ui-kit\|lucide-react" src
```

Expected: no output. If either string still appears in `src`, STOP — a page was missed in Tasks 1–19; do not proceed with removal until the remaining import is converted.

- [ ] **Step 2: Remove the two dependency entries from `frontend/package.json`**

Delete the `"lucide-react": "^1.6.0",` and `"mdb-react-ui-kit": "^10.0.0",` lines from the `dependencies` object (confirmed as the only two lines to remove — every other dependency, including `@mui/material`/`@mui/icons-material`/`@emotion/react`/`@emotion/styled` added ahead of Task 1, stays).

- [ ] **Step 3: Reinstall to regenerate the lockfile**

```bash
cd "C:/www/project/grc-system"
npm install
```

This updates the root `package-lock.json` (an npm workspaces setup — `frontend` has no lockfile of its own, per the root `package-lock.json` diff already on this branch) to drop `mdb-react-ui-kit`/`lucide-react` and their now-unreferenced transitive dependencies. Expected: exits 0.

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0 — removing an already-unused dependency cannot introduce a type/lint/build error; if one of these fails, the Step 1 grep missed a real usage and this task is blocked until that page is fixed.

- [ ] **Step 5: Commit**

```bash
git add frontend/package.json package-lock.json
git commit -m "Task 20: Remove mdb-react-ui-kit and lucide-react dependencies"
```

---

### Task 21: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: the fully migrated app (Tasks 1–20).
- Produces: nothing — this task's only output is confirming the branch is ready to hand off.

- [ ] **Step 1: Full type-check, lint, and build from a clean install**

```bash
cd "C:/www/project/grc-system"
npm install
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all exit 0, with zero `mdb-react-ui-kit`/`lucide-react`-related output anywhere.

- [ ] **Step 2: Full manual browser pass**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as `admin@grc.local` / `Admin@12345` and walk every route the plan touched, confirming MUI styling throughout (no unstyled/Bootstrap-class remnants, no console errors):
- `/login` (fade/stagger entrance, error alert on bad credentials)
- `/dashboard` (stat/progress cards, counters, staggered entrance)
- `/change-password`
- `/users` (table, status chips, add/edit dialog, dropdown pre-fill on Edit)
- `/departments`, `/branches` (table, status chips, add/edit dialog)
- `/roles` (permission matrix, checkboxes, per-role save)
- `/policies` (filters, search, acknowledgement switch, New Policy, View)
- `/policies/new` and editing an existing draft (target-audience radio, department/branch checkbox lists)
- a policy detail page (status chip, version list, acknowledgement table if an officer)
- `/findings` and its filters
- a finding's create/edit form (deadline date field label behavior)
- a finding detail page (edit fields, reply/target-date field label behavior)

Confirm the left sidebar's permission-gating still shows exactly the nav items the logged-in admin should see (all 7), and that resizing the browser narrower reflows the Dashboard grid and Users/Policies/Findings tables without breaking layout (horizontal scroll inside `TableContainer`, not page-level overflow). Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
