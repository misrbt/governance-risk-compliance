# Admin Panel Redesign & Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the GRC admin panel a premium navy/gold corporate visual identity, add a `/dashboard` landing page, and close the Change Password UI gap — frontend-only, no backend changes.

**Architecture:** A new global stylesheet (`theme.css`) carries the navy/gold theme as CSS custom properties and Bootstrap variable overrides, so existing react-bootstrap tables/modals/buttons pick up the new look without per-page logic changes. A small shared component layer (`PageHeader`, `StatCard`, `ProgressCard`, `UserMenu`) replaces duplicated markup and gives Phase B+ reusable building blocks. `AppShell.tsx` is restyled in place, not replaced.

**Tech Stack:** React 18 + TypeScript + Vite (existing), react-bootstrap 2.10 / Bootstrap 5.3 (existing, CSS-variable-driven so it can be re-themed without a rebuild step), React Router 7 (existing). No new dependencies.

## Global Constraints

- **Frontend-only.** No backend files (`backend/**`) are touched by this plan. Phase A's API is complete and out of scope.
- **Commit-per-task.** Each task ends with its own commit covering only that task's files, after its verification steps pass, following the established `Task N: <summary>` commit message convention (see `git log`). Not spelled out per task below.
- **Colors (exact, verbatim from the approved spec):** deep navy `#0b1f3a` (sidebar/stat-card background), gold `#d4af37` (accent/active-state border). Headings use a serif font (`Georgia, 'Times New Roman', serif`).
- **No test framework in this project** — verification stays manual/smoke-level: `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build`, and browser checks, matching the precedent set by `docs/superpowers/plans/2026-07-14-project-scaffold.md` and the Phase A plan.
- **CSS import order matters.** `frontend/src/main.tsx` imports `bootstrap/dist/css/bootstrap.min.css`, then `./index.css`, then (after Task 1) `./theme.css`, in that order. Bootstrap 5.3 exposes its theme as CSS custom properties on `:root` (`--bs-primary`, etc.); `theme.css` must be the *last* import so its `:root` overrides win the cascade (same specificity, later source wins).
- **`frontend/src/index.css` currently ships the unedited Vite template defaults** — a dark `color-scheme`/background, a `body { display:flex; place-items:center }` rule that can prevent the app root from stretching full-width, and a generic `button` dark-mode override. These conflict with a full-bleed light-content-area layout and must be cleaned up as part of Task 1, not left in place.
- **Dashboard stat tiles degrade gracefully** for a role lacking `users.manage`/`branches.manage`/`system.admin` — use `Promise.allSettled` against the three endpoints, same pattern as `frontend/src/pages/users/UserList.tsx`'s `loadAll()` (the Phase A review fix), not `Promise.all`.
- **Error messages:** any new page that submits a form to the API reuses `getApiErrorMessage` from `frontend/src/lib/getApiErrorMessage.ts` — do not re-derive error extraction locally.
- **`POST /api/auth/change-password` contract (already implemented, backend/src/modules/auth/):** body `{ currentPassword: string; newPassword: string }` (`newPassword` min 8 chars, enforced server-side via zod), response `{ success: true }` on 200, error body `{ error: string }` on 4xx. Requires the `token` auth cookie, already sent automatically by `frontend/src/lib/api.ts`'s `withCredentials: true`.

## File Structure

New files:
- `frontend/src/theme.css` — navy/gold theme: CSS custom properties, Bootstrap variable overrides, shell/sidebar/topbar/footer layout classes, dashboard card classes.
- `frontend/src/components/PageHeader.tsx` — `{ title, subtitle?, action? }`, replaces each CRUD page's duplicated header block.
- `frontend/src/components/StatCard.tsx` — `{ value, label }`, navy stat tile.
- `frontend/src/components/ProgressCard.tsx` — `{ label, percent, color? }`, labeled progress bar card.
- `frontend/src/components/UserMenu.tsx` — avatar-initials + name/role dropdown (Change Password / Logout), replaces `AppShell`'s inline name+logout markup.
- `frontend/src/pages/dashboard/Dashboard.tsx` — route `/dashboard`, 3 real-data `StatCard`s + 4 placeholder `ProgressCard`s.
- `frontend/src/pages/ChangePassword.tsx` — route `/change-password`, form wired to `POST /api/auth/change-password`.

Modified files:
- `frontend/src/index.css` — strip Vite-template dark-mode/centering artifacts (Task 1).
- `frontend/src/main.tsx` — add `import './theme.css'` (Task 1).
- `frontend/src/layouts/AppShell.tsx` — navy/gold shell markup, new Dashboard nav item, `UserMenu` in topbar, new `<footer>` (Task 3).
- `frontend/src/App.tsx` — `index` redirect `/users` → `/dashboard`; add `dashboard` and `change-password` routes (Tasks 4–5).
- `frontend/src/pages/users/UserList.tsx`, `frontend/src/pages/departments/DepartmentList.tsx`, `frontend/src/pages/branches/BranchList.tsx`, `frontend/src/pages/roles/RolePermissions.tsx` — header markup replaced with `<PageHeader>` (Task 6).

---

### Task 1: Global theme stylesheet + template cleanup

**Files:**
- Create: `frontend/src/theme.css`
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Produces: CSS custom properties (`--grc-navy`, `--grc-navy-light`, `--grc-gold`, `--grc-content-bg`, `--grc-card-shadow`, `--grc-card-radius`, `--grc-font-serif`) and layout classes (`.grc-shell`, `.grc-sidebar`, `.grc-sidebar__*`, `.grc-main`, `.grc-topbar`, `.grc-content`, `.grc-footer*`, `.grc-user-menu-*`, `.grc-stat-*`, `.grc-progress-*`) consumed by Tasks 2–4.
- Consumes: nothing from earlier tasks.

- [ ] **Step 1: Replace `frontend/src/index.css` with a minimal, theme-neutral reset**

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body,
#root {
  height: 100%;
}

body {
  margin: 0;
  font-family: system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

This removes the Vite template's dark `color-scheme`, dark root `color`/`background-color`, the `body { display:flex; place-items:center }` rule (which fights a full-width app shell), the oversized `h1` rule, the blue anchor color, and the dark-mode `button` override — none of which belong in a themed admin panel.

- [ ] **Step 2: Write `frontend/src/theme.css`**

```css
:root {
  --grc-navy: #0b1f3a;
  --grc-navy-light: #13294f;
  --grc-gold: #d4af37;
  --grc-gold-dark: #b8952e;
  --grc-content-bg: #f4f6fa;
  --grc-card-shadow: 0 2px 8px rgba(11, 31, 58, 0.08);
  --grc-card-radius: 0.75rem;
  --grc-font-serif: Georgia, 'Times New Roman', serif;

  --bs-primary: var(--grc-navy);
  --bs-primary-rgb: 11, 31, 58;
  --bs-link-color: var(--grc-navy);
  --bs-link-color-rgb: 11, 31, 58;
  --bs-link-hover-color: var(--grc-navy-light);
  --bs-border-radius: var(--grc-card-radius);
}

h1, h2, h3, h4, h5, h6 {
  font-family: var(--grc-font-serif);
}

.btn-primary {
  --bs-btn-bg: var(--grc-navy);
  --bs-btn-border-color: var(--grc-navy);
  --bs-btn-hover-bg: var(--grc-navy-light);
  --bs-btn-hover-border-color: var(--grc-navy-light);
  --bs-btn-active-bg: var(--grc-navy-light);
  --bs-btn-active-border-color: var(--grc-navy-light);
}

.card,
.table,
.modal-content {
  border-radius: var(--grc-card-radius);
}

.card {
  box-shadow: var(--grc-card-shadow);
  border: none;
}

/* App shell */
.grc-shell {
  display: flex;
  min-height: 100vh;
  background-color: var(--grc-content-bg);
}

.grc-sidebar {
  width: 240px;
  flex-shrink: 0;
  background-color: var(--grc-navy);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  padding: 1.5rem 1rem;
}

.grc-sidebar__brand {
  font-family: var(--grc-font-serif);
  font-size: 1.35rem;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 2rem;
  padding-left: 0.5rem;
}

.grc-sidebar__nav {
  gap: 0.25rem;
}

.grc-sidebar__link {
  color: rgba(255, 255, 255, 0.75);
  border-left: 3px solid transparent;
  border-radius: 0;
  padding: 0.6rem 0.75rem;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.grc-sidebar__link:hover {
  background-color: var(--grc-navy-light);
  color: #ffffff;
}

.grc-sidebar__link.active {
  background-color: var(--grc-navy-light);
  color: #ffffff;
  border-left-color: var(--grc-gold);
  font-weight: 600;
}

.grc-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.grc-topbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 0.75rem 1.5rem;
  background-color: #ffffff;
  border-bottom: 1px solid #e2e6ee;
}

.grc-content {
  flex: 1;
  padding: 1.5rem;
}

.grc-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1.5rem;
  background-color: #ffffff;
  border-top: 1px solid #e2e6ee;
  font-size: 0.85rem;
  color: #6c7a94;
}

.grc-footer__support {
  color: var(--grc-navy);
}

/* UserMenu */
.grc-user-menu-toggle.btn.btn-link {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  color: inherit;
  padding: 0.25rem 0.5rem;
}

.grc-user-menu-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background-color: var(--grc-navy);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.grc-user-menu-info {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.2;
}

.grc-user-menu-name {
  font-weight: 600;
  color: #1a2540;
}

.grc-user-menu-role {
  font-size: 0.8rem;
  color: #6c7a94;
}

/* Dashboard */
.grc-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.grc-stat-card {
  background-color: var(--grc-navy);
  color: #ffffff;
  border-radius: var(--grc-card-radius);
  padding: 1.25rem 1.5rem;
  box-shadow: var(--grc-card-shadow);
}

.grc-stat-card__value {
  font-family: var(--grc-font-serif);
  font-size: 2rem;
  font-weight: 700;
}

.grc-stat-card__label {
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.75);
}

.grc-progress-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
}

.grc-progress-card {
  background-color: #ffffff;
  border-radius: var(--grc-card-radius);
  box-shadow: var(--grc-card-shadow);
  padding: 1.25rem 1.5rem;
}

.grc-progress-card__label {
  font-weight: 600;
  color: #1a2540;
}

.grc-progress-card__percent {
  font-weight: 700;
  color: var(--grc-navy);
}

.grc-progress-card__track {
  width: 100%;
  height: 8px;
  border-radius: 4px;
  background-color: #e9ecf3;
  overflow: hidden;
}

.grc-progress-card__fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}
```

- [ ] **Step 3: Import the new stylesheet in `frontend/src/main.tsx`**

Change:
```tsx
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import App from './App.tsx'
```
to:
```tsx
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import './theme.css'
import App from './App.tsx'
```

- [ ] **Step 4: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output (CSS-only/import changes, nothing here should affect TS/lint).

- [ ] **Step 5: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Open `http://localhost:5173`, log in with the seeded admin (`admin@grc.local` / `Admin@12345`). Confirm: page headings render in a serif font, primary buttons (e.g. "Add User") are navy instead of Bootstrap's default blue, and the body background is no longer dark. The layout itself still looks like the old plain shell — that's expected, `AppShell` isn't restyled until Task 3. Stop the dev server (Ctrl+C).

---

### Task 2: Shared presentational components

**Files:**
- Create: `frontend/src/components/PageHeader.tsx`
- Create: `frontend/src/components/StatCard.tsx`
- Create: `frontend/src/components/ProgressCard.tsx`
- Create: `frontend/src/components/UserMenu.tsx`

**Interfaces:**
- Consumes: `useAuth()` (`frontend/src/lib/auth-context.tsx`, existing) for `UserMenu`; `.grc-*` classes from `theme.css` (Task 1).
- Produces: `PageHeader({ title, subtitle?, action? })`, `StatCard({ value, label })`, `ProgressCard({ label, percent, color? })`, `UserMenu()` — consumed by `AppShell` (Task 3), `Dashboard` (Task 4), and the CRUD pages (Task 6). None of these are wired into the app yet in this task, so verification is type-check/lint only, matching the precedent set by Task 4 of the Foundation & Identity plan for standalone, not-yet-consumed files.

- [ ] **Step 1: Write `frontend/src/components/PageHeader.tsx`**

```tsx
import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  subtitle?: string
  action?: ReactNode
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="d-flex justify-content-between align-items-start mb-4">
      <div>
        <h3 className="mb-0">{title}</h3>
        {subtitle && <p className="text-muted mb-0">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
```

- [ ] **Step 2: Write `frontend/src/components/StatCard.tsx`**

```tsx
interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  return (
    <div className="grc-stat-card">
      <div className="grc-stat-card__value">{value}</div>
      <div className="grc-stat-card__label">{label}</div>
    </div>
  )
}
```

- [ ] **Step 3: Write `frontend/src/components/ProgressCard.tsx`**

```tsx
interface ProgressCardProps {
  label: string
  percent: number
  color?: string
}

export function ProgressCard({ label, percent, color = '#0b1f3a' }: ProgressCardProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  return (
    <div className="grc-progress-card">
      <div className="d-flex justify-content-between mb-2">
        <span className="grc-progress-card__label">{label}</span>
        <span className="grc-progress-card__percent">{clamped}%</span>
      </div>
      <div className="grc-progress-card__track">
        <div className="grc-progress-card__fill" style={{ width: `${clamped}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Write `frontend/src/components/UserMenu.tsx`**

```tsx
import { Dropdown } from 'react-bootstrap'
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

  if (!user) {
    return null
  }

  async function handleLogout(): Promise<void> {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="link" className="grc-user-menu-toggle" id="grc-user-menu-toggle">
        <span className="grc-user-menu-avatar">{getInitials(user.fullName)}</span>
        <span className="grc-user-menu-info">
          <span className="grc-user-menu-name">{user.fullName}</span>
          <span className="grc-user-menu-role">{user.role.name}</span>
        </span>
      </Dropdown.Toggle>
      <Dropdown.Menu>
        <Dropdown.Item onClick={() => navigate('/change-password')}>Change Password</Dropdown.Item>
        <Dropdown.Item onClick={() => void handleLogout()}>Logout</Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  )
}
```

- [ ] **Step 5: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output.

---

### Task 3: `AppShell` redesign

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`

**Interfaces:**
- Consumes: `UserMenu` (Task 2), `.grc-shell`/`.grc-sidebar*`/`.grc-main`/`.grc-topbar`/`.grc-content`/`.grc-footer*` classes (Task 1), `useAuth()` (existing).
- Produces: the restyled shell that every protected route (Tasks 4–6) renders inside via `<Outlet />` — unchanged interface, no props.

- [ ] **Step 1: Rewrite `frontend/src/layouts/AppShell.tsx`**

```tsx
import { NavLink, Outlet } from 'react-router-dom'
import { Nav } from 'react-bootstrap'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

interface NavItem {
  to: string
  label: string
  permission?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission))

  return (
    <div className="grc-shell">
      <aside className="grc-sidebar">
        <div className="grc-sidebar__brand">GRC System</div>
        <Nav className="flex-column grc-sidebar__nav">
          {visibleItems.map((item) => (
            <Nav.Link key={item.to} as={NavLink} to={item.to} className="grc-sidebar__link">
              {item.label}
            </Nav.Link>
          ))}
        </Nav>
      </aside>
      <div className="grc-main">
        <header className="grc-topbar">
          <UserMenu />
        </header>
        <main className="grc-content">
          <Outlet />
        </main>
        <footer className="grc-footer">
          <span>© 2026 RBT Bank — GRC System</span>
          <span>v0.1.0</span>
          <a href="mailto:support@rbtbank.com" className="grc-footer__support">
            Support
          </a>
        </footer>
      </div>
    </div>
  )
}
```

Note: `Nav.Link as={NavLink}` with a plain string `className` still gets React Router's automatic `active` class appended when the route matches (React Router v6+ behavior) — that's what `.grc-sidebar__link.active` in `theme.css` targets, no extra wiring needed.

- [ ] **Step 2: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Log in as the seeded admin. Confirm: navy sidebar with a "GRC System" serif wordmark, nav items including a new "Dashboard" entry (it 404s to nothing meaningful yet — Task 4 adds the route, that's expected), the currently active nav item shows a gold left border, the topbar now shows an avatar-initials circle + name/role instead of the old plain text, clicking it opens a dropdown with "Change Password" (navigates but 404s until Task 5 — expected) and "Logout" (works), and a footer with copyright/version/Support link appears at the bottom of every page. Stop the dev server (Ctrl+C).

---

### Task 4: Dashboard page

**Files:**
- Create: `frontend/src/pages/dashboard/Dashboard.tsx`
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `StatCard`, `ProgressCard` (Task 2), `api` (`frontend/src/lib/api.ts`, existing), `GET /api/users` / `GET /api/departments`-adjacent `GET /api/branches` / `GET /api/roles` (existing, unchanged).
- Produces: `Dashboard` component mounted at route `/dashboard`; `App.tsx`'s index route now redirects to `/dashboard` instead of `/users`.

- [ ] **Step 1: Write `frontend/src/pages/dashboard/Dashboard.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { StatCard } from '../../components/StatCard'
import { ProgressCard } from '../../components/ProgressCard'
import { api } from '../../lib/api'

interface DashboardStats {
  users: number
  branches: number
  roles: number
}

interface PlaceholderMetric {
  label: string
  percent: number
  color: string
}

const PLACEHOLDER_METRICS: PlaceholderMetric[] = [
  { label: 'Compliance Rate', percent: 78, color: '#d4af37' },
  { label: 'Findings Resolved', percent: 62, color: '#0b1f3a' },
  { label: 'Policy Coverage', percent: 85, color: '#d4af37' },
  { label: 'Branch Audit Progress', percent: 54, color: '#0b1f3a' },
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside loadStats(), not synchronously in the effect body.
    void loadStats()
  }, [])

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of your GRC system" />
      <div className="grc-progress-grid mb-4">
        {PLACEHOLDER_METRICS.map((metric) => (
          <ProgressCard key={metric.label} label={metric.label} percent={metric.percent} color={metric.color} />
        ))}
      </div>
      <div className="grc-stat-grid">
        <StatCard value={stats.users} label="Total Users" />
        <StatCard value={stats.branches} label="Branches" />
        <StatCard value={stats.roles} label="Roles" />
      </div>
    </div>
  )
}
```

Layout order matches the spec's locked-in Decision ("Card grid: 4 `ProgressCard`s ... + 3 `StatCard`s below") — progress metrics on top, real-data stat tiles below.

- [ ] **Step 2: Wire the route into `frontend/src/App.tsx`**

Add the import:
```tsx
import { Dashboard } from './pages/dashboard/Dashboard'
```

Change the index route from:
```tsx
<Route index element={<Navigate to="/users" replace />} />
```
to:
```tsx
<Route index element={<Navigate to="/dashboard" replace />} />
<Route path="dashboard" element={<Dashboard />} />
```

- [ ] **Step 3: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output.

- [ ] **Step 4: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Log in as the seeded admin — you should land on `/dashboard` (not `/users`). Confirm the 3 navy stat tiles show real counts matching what `/users`, `/branches`, `/roles` show, and the 4 gold/navy progress cards render with the placeholder percentages. Click "Dashboard" in the sidebar from another page to confirm it navigates back and highlights correctly. Stop the dev server (Ctrl+C).

---

### Task 5: Change Password page

**Files:**
- Create: `frontend/src/pages/ChangePassword.tsx`
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2), `api` (existing), `getApiErrorMessage` (existing), `POST /api/auth/change-password` (existing backend endpoint, contract in Global Constraints).
- Produces: `ChangePassword` component mounted at route `/change-password`, reachable from `UserMenu`'s "Change Password" item (Task 2/3, already navigates there).

- [ ] **Step 1: Write `frontend/src/pages/ChangePassword.tsx`**

```tsx
import { useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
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
    <div>
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <Card style={{ maxWidth: 480 }}>
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          {success && <Alert variant="success">Password changed successfully.</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="currentPassword">
              <Form.Label>Current password</Form.Label>
              <Form.Control
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="newPassword">
              <Form.Label>New password</Form.Label>
              <Form.Control
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="confirmPassword">
              <Form.Label>Confirm new password</Form.Label>
              <Form.Control
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </Form.Group>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change password'}
            </Button>
          </Form>
        </Card.Body>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Wire the route into `frontend/src/App.tsx`**

Add the import:
```tsx
import { ChangePassword } from './pages/ChangePassword'
```

Add the route alongside the others inside the `ProtectedRoute`-wrapped layout route:
```tsx
<Route path="change-password" element={<ChangePassword />} />
```

- [ ] **Step 3: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output.

- [ ] **Step 4: Manual browser check against the real backend**

```bash
cd "C:/www/project/grc-system/backend"
npm run dev
```
In a second terminal:
```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Log in as the seeded admin (`admin@grc.local` / `Admin@12345`), open the user menu → "Change Password". Submit with mismatched new/confirm passwords — confirm the inline "do not match" error appears with no request sent (check the Network tab). Then submit a real change to e.g. `Admin@12345New` — confirm the success alert appears. Log out, log back in with the new password to confirm it took effect, then change it back to `Admin@12345` via the same screen so the seeded credentials stay valid for future sessions. Stop both dev servers (Ctrl+C).

---

### Task 6: Restyle existing CRUD pages with `PageHeader`

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`
- Modify: `frontend/src/pages/branches/BranchList.tsx`
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: `PageHeader` (Task 2).
- Produces: no new interfaces — internal markup change only, all existing component exports/behavior unchanged.

- [ ] **Step 1: Update `frontend/src/pages/users/UserList.tsx`**

Add the import alongside the existing ones:
```tsx
import { PageHeader } from '../../components/PageHeader'
```

Replace:
```tsx
<div className="d-flex justify-content-between align-items-center mb-3">
  <h3>Users</h3>
  <Button onClick={openCreate}>Add User</Button>
</div>
```
with:
```tsx
<PageHeader title="Users" action={<Button onClick={openCreate}>Add User</Button>} />
```

- [ ] **Step 2: Update `frontend/src/pages/departments/DepartmentList.tsx`**

Add the import:
```tsx
import { PageHeader } from '../../components/PageHeader'
```

Replace:
```tsx
<div className="d-flex justify-content-between align-items-center mb-3">
  <h3>Departments</h3>
  <Button onClick={openCreate}>Add Department</Button>
</div>
```
with:
```tsx
<PageHeader title="Departments" action={<Button onClick={openCreate}>Add Department</Button>} />
```

- [ ] **Step 3: Update `frontend/src/pages/branches/BranchList.tsx`**

Add the import:
```tsx
import { PageHeader } from '../../components/PageHeader'
```

Replace:
```tsx
<div className="d-flex justify-content-between align-items-center mb-3">
  <h3>Branches</h3>
  <Button onClick={openCreate}>Add Branch</Button>
</div>
```
with:
```tsx
<PageHeader title="Branches" action={<Button onClick={openCreate}>Add Branch</Button>} />
```

- [ ] **Step 4: Update `frontend/src/pages/roles/RolePermissions.tsx`**

Add the import:
```tsx
import { PageHeader } from '../../components/PageHeader'
```

Replace:
```tsx
<h3 className="mb-3">Roles &amp; Permissions</h3>
```
with:
```tsx
<PageHeader title="Roles & Permissions" />
```

- [ ] **Step 5: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```
Expected: both exit with code 0, no output (in particular, confirm no `noUnusedLocals` errors — `Button` stays used by each page's action button and other in-page buttons).

- [ ] **Step 6: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Visit `/users`, `/departments`, `/branches`, `/roles` in turn. Confirm each page's header now renders via the shared `PageHeader` layout (title left-aligned, action button right-aligned where present) and the tables/modals show the restyled look (rounded cards, navy primary buttons) from Task 1's theme carrying through automatically. Stop the dev server (Ctrl+C).

---

### Task 7: Full verification pass

**Files:**
- None created or modified — this task only runs verification commands and a full manual smoke pass across the whole redesign.

**Interfaces:**
- Consumes: everything from Tasks 1–6.

- [ ] **Step 1: Backend sanity check (should be unaffected)**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```
Expected: exits with code 0, no output — confirms this plan touched nothing backend-side.

- [ ] **Step 2: Frontend type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```
Expected: all three exit with code 0. `npm run build` ends with Vite's `✓ built in ...` output and produces `frontend/dist/`.

- [ ] **Step 3: Full manual browser smoke pass**

Start both dev servers:
```bash
cd "C:/www/project/grc-system/backend"
npm run dev
```
```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```
Walk through, in order:
1. Log in as the seeded admin → land on `/dashboard` (not `/users`).
2. Confirm the 3 stat tiles show real counts and the 4 progress cards render with placeholder data.
3. Click through the sidebar nav (Dashboard, Users, Departments, Branches, Roles & Permissions) — each highlights with the gold accent border when active.
4. Click the user avatar/name in the topbar → dropdown shows "Change Password" and "Logout".
5. Open Change Password, submit a real change against the backend, confirm success, log out, log back in with the new password, then change it back to `Admin@12345`.
6. Confirm the footer (copyright, `v0.1.0`, Support link) renders on every page.
7. Exercise one CRUD flow end-to-end (e.g. create a Department, edit it, deactivate it) to confirm the restyle didn't break existing functionality.

Stop both dev servers (Ctrl+C) once every item above is confirmed.

- [ ] **Step 4: Commit**

If any fixes were needed during this verification pass, commit them now covering only the files touched. If verification passed clean with no fixes needed, this step is a no-op — nothing to commit.
