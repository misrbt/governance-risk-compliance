# Navigation Bar Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the app shell (sidebar, top bar, footer) a premium "Executive Navy" visual treatment — navy/gold brand palette, icon-driven collapsible sidebar, flat hairline top bar — replacing MUI's untouched default theme left over from the MUI migration.

**Architecture:** `theme.ts` gains a two-color `palette` (`primary` navy, `secondary` gold) that applies app-wide via `ThemeProvider` (already wired in `main.tsx`). `AppShell.tsx` is rebuilt with icon-labeled nav items, a collapsible `Drawer` (state lives in `AppShell`, not persisted), a gold-accented active state, and a flat-bordered `AppBar` holding the new collapse toggle plus the existing `UserMenu`. `UserMenu.tsx`'s `Avatar` gets explicit brand colors instead of MUI's default fill.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0`, `@mui/icons-material@9.3.0` (already installed, confirmed in `frontend/node_modules` — this plan is the first to use icons beyond dialog close buttons). React Router 7 `NavLink`/`Outlet` (existing, unchanged usage).

## Global Constraints

- Real facts confirmed via `mcp__mui-mcp__fetchDocs` / `frontend/node_modules/@mui/material/**` where noted — not assumed from older MUI versions.
- **Only `palette.primary`/`palette.secondary` are added to `theme.ts`.** No `typography`, `shape`, or `components` overrides — out of scope per the design doc.
- **Semantic status colors are untouched.** Every existing `Chip color="success"/"error"/"warning"/"info"` across the app (status pills, review verdicts) keeps its current MUI-default color unchanged — this plan never touches those files.
- **Collapse state is not persisted.** `useState(false)` in `AppShell` only — no `localStorage` read/write. Every fresh page load starts expanded.
- **No new dependencies.** `@mui/icons-material` is already installed; every icon import in this plan is a real, existing export from it (verified against `frontend/node_modules/@mui/icons-material/*.d.ts` naming convention: PascalCase icon name + `Outlined` + `Icon` suffix, e.g. `DashboardOutlinedIcon`).
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Commit-per-task**, following the `Task N: <summary>` convention already used across this repo's UI phases (see `git log`).
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports a prop-type error, open the real `.d.ts` under `frontend/node_modules/@mui/material/**` and correct the prop to match reality — never loosen a type or add `as any`.

---

### Task 1: `theme.ts` — navy/gold brand palette

**Files:**
- Modify: `frontend/src/theme.ts`

**Interfaces:**
- Consumes: nothing (already wired into `main.tsx`'s `<ThemeProvider theme={theme}>`, unmodified by this plan).
- Produces: `theme.palette.primary.main` (`#0b1f3a`), `theme.palette.secondary.main` (`#c9a227`) — consumed implicitly by every `Button`/`Chip`/focused `TextField` app-wide (MUI's default component styling reads `palette.primary`/`palette.secondary`), and explicitly by `AppShell.tsx` (Task 2, via `'primary.main'` sx references) and `UserMenu.tsx` (Task 3).

- [ ] **Step 1: Replace `frontend/src/theme.ts` in full**

```ts
import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: { main: '#0b1f3a' },
    secondary: { main: '#c9a227' },
  },
})
```

MUI auto-derives `light`/`dark`/`contrastText` shades from each `main` via its tonal-offset algorithm — no manual overrides needed for a two-color brand palette.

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

Log in as the seeded admin. Confirm every `variant="contained"` button (e.g. Dashboard has none visible, but Users → "Add User", or Login → "Sign in") now renders navy instead of MUI's stock blue, and focused `TextField` borders/labels are navy. Confirm existing status `Chip`s (e.g. a user's Active/Inactive badge) are unchanged (still green/grey, not navy/gold) — this is expected since `success`/`default` chip colors don't read from `primary`/`secondary`. The sidebar/top bar will not look redesigned yet (Task 2). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/theme.ts
git commit -m "Task 1: Navy/gold brand palette"
```

---

### Task 2: `AppShell.tsx` — icons, collapsible sidebar, flat top bar

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`

**Interfaces:**
- Consumes: `theme.palette.primary`/`secondary` (Task 1, implicit via MUI's default component styling — this task also hardcodes the sidebar's bespoke navy-gradient/gold-tint art direction directly as literal hex values in `sx`, matching the design doc's decision to keep shell-specific decoration local rather than adding it to the global theme). `UserMenu` (unchanged import/usage), `useAuth()` (unchanged).
- Produces: `AppShell()`, unchanged external usage (routed as a layout element in `App.tsx`, not modified here). No new exports consumed by later tasks.

- [ ] **Step 1: Replace `frontend/src/layouts/AppShell.tsx` in full**

```tsx
import { useState, type ComponentType } from 'react'
import { AppBar, Box, Drawer, IconButton, Toolbar, Tooltip, Typography, type SvgIconProps } from '@mui/material'
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined'
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined'
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined'
import ChevronLeftOutlinedIcon from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined'
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

const EXPANDED_WIDTH = 240
const COLLAPSED_WIDTH = 72

interface NavItem {
  to: string
  label: string
  icon: ComponentType<SvgIconProps>
  permission?: string | string[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: DashboardOutlinedIcon },
  { to: '/policies', label: 'Policies', icon: DescriptionOutlinedIcon, permission: 'policies.view' },
  {
    to: '/findings',
    label: 'Findings',
    icon: ReportProblemOutlinedIcon,
    permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'],
  },
  { to: '/users', label: 'Users', icon: PeopleAltOutlinedIcon, permission: 'users.manage' },
  { to: '/departments', label: 'Departments', icon: ApartmentOutlinedIcon, permission: 'users.manage' },
  { to: '/branches', label: 'Branches', icon: AccountBalanceOutlinedIcon, permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', icon: AdminPanelSettingsOutlinedIcon, permission: 'system.admin' },
]

function hasNavPermission(item: NavItem, permissions: string[]): boolean {
  if (!item.permission) return true
  const required = Array.isArray(item.permission) ? item.permission : [item.permission]
  return required.some((key) => permissions.includes(key))
}

export function AppShell() {
  const { permissions } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))
  const drawerWidth = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          whiteSpace: 'nowrap',
          transition: (theme) => theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            overflowX: 'hidden',
            background: 'linear-gradient(180deg, #0b1f3a, #0d2445)',
            borderRight: 'none',
            transition: (theme) =>
              theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
          },
        }}
      >
        <Toolbar
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, justifyContent: collapsed ? 'center' : 'flex-start' }}
        >
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1.5,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: '#132a4d',
              border: '1px solid rgba(201, 162, 39, 0.35)',
            }}
          >
            <ShieldOutlinedIcon sx={{ fontSize: 18, color: '#c9a227' }} />
          </Box>
          {!collapsed && (
            <Box sx={{ overflow: 'hidden' }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.2 }}>
                GRC System
              </Typography>
              <Typography
                sx={{ color: '#9fb2cf', fontSize: '0.6rem', fontWeight: 400, letterSpacing: '0.08em', textTransform: 'uppercase' }}
              >
                RBT Bank
              </Typography>
            </Box>
          )}
        </Toolbar>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, px: 1.25, mt: 1 }}>
          {visibleItems.map((item) => {
            const Icon = item.icon
            const link = (
              <Box
                key={item.to}
                component={NavLink}
                to={item.to}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  px: collapsed ? 1.25 : 1.5,
                  py: 1.1,
                  borderRadius: 1.5,
                  position: 'relative',
                  color: '#9fb2cf',
                  textDecoration: 'none',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  '&.active': {
                    color: '#fff',
                    fontWeight: 600,
                    bgcolor: 'rgba(201, 162, 39, 0.12)',
                    '& .MuiSvgIcon-root': { color: '#e8c765' },
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      left: -10,
                      top: 6,
                      bottom: 6,
                      width: 3,
                      borderRadius: '0 3px 3px 0',
                      bgcolor: '#c9a227',
                    },
                  },
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
                }}
              >
                <Icon sx={{ fontSize: 20, flexShrink: 0 }} />
                {!collapsed && <Typography sx={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{item.label}</Typography>}
              </Box>
            )
            return collapsed ? (
              <Tooltip key={item.to} title={item.label} placement="right">
                {link}
              </Tooltip>
            ) : (
              link
            )
          })}
        </Box>
      </Drawer>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <IconButton onClick={() => setCollapsed((prev) => !prev)} size="small" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              {collapsed ? <ChevronRightOutlinedIcon /> : <ChevronLeftOutlinedIcon />}
            </IconButton>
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
        </Box>
      </Box>
    </Box>
  )
}
```

Notes on this conversion:
- `NavItem.icon` is typed `ComponentType<SvgIconProps>` — every `@mui/icons-material` icon export matches this shape (confirmed: they're all `OverridableComponent<SvgIconTypeMap>`, which is assignable to `ComponentType<SvgIconProps>`), so `<Icon sx={{...}} />` type-checks without `as any`. If `tsc` disagrees, open one real icon's `.d.ts` (e.g. `frontend/node_modules/@mui/icons-material/DashboardOutlined.d.ts`) and correct the field type to match — don't loosen it.
- The `Drawer`'s width transition uses `theme.transitions.create`, MUI's documented helper for consistent easing/duration — applied to both the `Drawer` root's `sx.width` and the `.MuiDrawer-paper` override (the actual visible panel) so both animate together instead of the paper snapping instantly while the root's flex-basis eases.
- `key={item.to}` lives on the `link` `Box` itself; when `collapsed` is true the map callback returns `<Tooltip key={item.to}>{link}</Tooltip>` instead — React only requires the key on whichever element is the direct return value of the map callback, so the inner, unused-in-that-branch key on `link` is harmless (React silently strips reserved props, no duplicate-key warning).
- `Tooltip` wrapping a `Box component={NavLink}` works because MUI's `Box` (built via `styled('div')`) forwards refs to whatever `component` renders, and React Router's `NavLink` (v6+) forwards refs itself — `Tooltip` needs a ref-forwarding child to position itself, which this chain satisfies.
- `AppBar` switches from `elevation={1}` to `elevation={0}` + an explicit `borderBottom: 1, borderColor: 'divider'` for a flat hairline seam instead of a drop shadow, per the design's "flat, premium" direction.
- The bespoke navy gradient (`#0b1f3a`→`#0d2445`), muted nav-item grey (`#9fb2cf`), gold tints (`#c9a227`/`#e8c765`), and brand-mark background (`#132a4d`) are hardcoded here rather than added to `theme.ts` — per the design doc, this is shell-specific art direction, not a generic app-wide token.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `Icon` (the destructured `item.icon`) doesn't type-check as a JSX element, open `frontend/node_modules/@mui/icons-material/DashboardOutlined.d.ts` and correct `NavItem.icon`'s type against the real exported type — don't add `as any`.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as the seeded admin. Confirm: sidebar renders a navy gradient background with all 7 nav items showing an icon + label, the current route's item shows the gold left-edge bar + gold-tinted background + gold icon tint, hovering other items shows a subtle lighter overlay, the brand mark (navy swatch + gold shield icon + "GRC System" / "RBT Bank" text) renders at the top. Click the collapse toggle (top-left of the top bar): sidebar smoothly shrinks to an icon-only rail, wordmark/labels disappear, hovering an icon shows its label as a tooltip to the right, the toggle icon flips direction; click again to expand back. Confirm the top bar shows a flat hairline border (no drop shadow) and `UserMenu` still works (click avatar → menu opens). Confirm no page-level horizontal overflow and no console errors. Reload the page — sidebar should start expanded again (no persistence, per design). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/layouts/AppShell.tsx
git commit -m "Task 2: AppShell icons, collapsible sidebar, and flat top bar"
```

---

### Task 3: `UserMenu.tsx` — brand-colored Avatar

**Files:**
- Modify: `frontend/src/components/UserMenu.tsx`

**Interfaces:**
- Consumes: `theme.palette.primary.main` (Task 1, via the `'primary.main'` sx token). `useAuth()`, `useNavigate()` (unchanged).
- Produces: `UserMenu()`, unchanged external usage (no props) — consumed by `AppShell.tsx` (Task 2, already wired, no change needed there).

- [ ] **Step 1: Update the `Avatar` in `frontend/src/components/UserMenu.tsx`**

Change:

```tsx
        <Avatar sx={{ width: 36, height: 36, fontSize: '0.85rem' }}>{getInitials(user.fullName)}</Avatar>
```

to:

```tsx
        <Avatar
          sx={{
            width: 36,
            height: 36,
            fontSize: '0.85rem',
            bgcolor: 'primary.main',
            color: '#e8c765',
            border: '1px solid rgba(201, 162, 39, 0.35)',
          }}
        >
          {getInitials(user.fullName)}
        </Avatar>
```

No other line in the file changes — `getInitials`, the `ButtonBase` trigger, and the `Menu`/`MenuItem`s are untouched.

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

Log in as the seeded admin. Confirm the top-right avatar now shows navy fill with gold initials and a thin gold-tinted border (instead of MUI's default grey fill), and the dropdown menu still opens/closes and both items ("Change Password", "Logout") still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/UserMenu.tsx
git commit -m "Task 3: UserMenu avatar brand styling"
```

---

### Task 5: Full navy top bar revision (post-Task-2 scope change)

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`
- Modify: `frontend/src/components/UserMenu.tsx`

**Context:** After Task 2 shipped (flat white top bar with a grey hairline), the user asked for the top bar to carry the navy/gold brand treatment too. Two options were mocked up (full navy bar vs. white bar with a gold underline); the user picked full navy. This flips the top bar's background from white to the same navy gradient as the sidebar, which in turn requires re-tuning `UserMenu.tsx`'s colors — the original navy-fill/gold-text avatar and default dark name/role text were designed for a white bar and would have poor contrast on navy.

**Interfaces:**
- Consumes: nothing new.
- Produces: no signature changes — `AppShell()` and `UserMenu()` keep their existing external usage.

- [ ] **Step 1: Update the `AppBar` in `frontend/src/layouts/AppShell.tsx`**

Change:

```tsx
        <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <IconButton
              onClick={() => setCollapsed((prev) => !prev)}
              size="small"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRightOutlinedIcon /> : <ChevronLeftOutlinedIcon />}
            </IconButton>
            <UserMenu />
          </Toolbar>
        </AppBar>
```

to:

```tsx
        <AppBar
          position="static"
          elevation={0}
          sx={{
            background: 'linear-gradient(90deg, #0b1f3a, #0d2445)',
            borderBottom: '2px solid #c9a227',
          }}
        >
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <IconButton
              onClick={() => setCollapsed((prev) => !prev)}
              size="small"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              sx={{ color: '#e8c765', '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' } }}
            >
              {collapsed ? <ChevronRightOutlinedIcon /> : <ChevronLeftOutlinedIcon />}
            </IconButton>
            <UserMenu />
          </Toolbar>
        </AppBar>
```

- [ ] **Step 2: Update the `ButtonBase`/`Avatar`/text colors in `frontend/src/components/UserMenu.tsx`**

Change:

```tsx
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
```

to:

```tsx
      <ButtonBase
        onClick={(e: MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          borderRadius: 1,
          px: 1,
          py: 0.5,
          '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
        }}
      >
        <Avatar
          sx={{
            width: 36,
            height: 36,
            fontSize: '0.85rem',
            bgcolor: '#c9a227',
            color: '#0b1f3a',
            border: '1px solid rgba(255, 255, 255, 0.2)',
          }}
        >
          {getInitials(user.fullName)}
        </Avatar>
        <Box sx={{ textAlign: 'left' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2, color: '#fff' }}>
            {user.fullName}
          </Typography>
          <Typography variant="caption" sx={{ lineHeight: 1.2, display: 'block', color: '#9fb2cf' }}>
            {user.role.name}
          </Typography>
        </Box>
      </ButtonBase>
```

The dropdown `Menu`/`MenuItem`s are untouched — they're a popup on white `Paper` (MUI's default), not part of the bar's own background, so they need no color changes.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as the seeded admin. Confirm: top bar now shows the same navy gradient as the sidebar with a 2px gold seam at the bottom, the collapse toggle icon is gold and visible, clicking it still collapses/expands the sidebar correctly, the avatar shows gold fill with navy initials, the name is white and the role is light blue-grey (both readable against navy), clicking the avatar still opens the dropdown menu (white popup, unaffected) and both menu items still work. Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/layouts/AppShell.tsx frontend/src/components/UserMenu.tsx
git commit -m "Task 5: Full navy top bar with gold seam; re-tune UserMenu colors for navy background"
```

---

### Task 6: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: the fully redesigned shell (Tasks 1–3).
- Produces: nothing — confirms the branch is ready to hand off.

- [ ] **Step 1: Full type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all exit 0.

- [ ] **Step 2: Full manual browser pass**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as `admin@grc.local` / `Admin@12345` and walk the app end-to-end:
- Sidebar: navy gradient, all 7 icons + labels, correct active highlight per route (click through Dashboard, Policies, Findings, Users, Departments, Branches, Roles & Permissions), collapse/expand toggle works with tooltips while collapsed.
- Top bar: full navy gradient matching the sidebar with a 2px gold seam at the bottom, gold collapse toggle icon, `UserMenu` avatar shows gold fill/navy initials with white name/light-blue-grey role text, dropdown menu still opens/works.
- Footer: unchanged content, still renders correctly.
- Global palette bleed-through: a `variant="contained"` `Button` elsewhere (e.g. Users → "Add User", or a form's "Save" button) renders navy; an existing status `Chip` (e.g. a user's Active/Inactive badge, a finding's status pill) is unchanged from its prior success/error/warning/default color.
- No console errors, no page-level horizontal overflow (tables still scroll inside their own container, per the earlier MUI migration's established pattern).

Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
