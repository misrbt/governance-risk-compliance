# MDB Frontend Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every `react-bootstrap` component usage with its `mdb-react-ui-kit` (free tier, v10) equivalent across the entire frontend, re-skinned to the existing navy/gold/serif brand, then remove `react-bootstrap`/`bootstrap` from the dependency tree.

**Architecture:** `theme.css` is rewritten against MDB's own CSS custom-property set (`--mdb-*`, confirmed present in `mdb-react-ui-kit/dist/css/mdb.min.css`) instead of Bootstrap's `--bs-*` set, carrying forward the same navy/gold/serif values. Every page then swaps its `react-bootstrap` imports for the matching `mdb-react-ui-kit` components one file at a time. Two component types the free MDB kit does not ship (`Select`, `Alert` — both Pro-only) fall back to plain HTML/Bootstrap-class markup, which MDB's CSS still re-skins since MDB's stylesheet is a full Bootstrap 5 superset (documented in Global Constraints below).

**Tech Stack:** React 18 + TypeScript + Vite (existing). `mdb-react-ui-kit` v10.0.0 (existing dependency, currently unused — free/community edition, `types/index-free.d.ts`). React Router 7 (existing). No new dependencies; `react-bootstrap`/`bootstrap` removed at the end.

## Global Constraints

- **No `MDBSelect` or `MDBAlert` in the installed package.** Confirmed by reading `frontend/node_modules/mdb-react-ui-kit/dist/types/index-free.d.ts` directly — the free tier's full export list has no `MDBSelect` and no `MDBAlert` (both are MDB Pro-only components). Every `<Form.Select>` conversion uses a plain `<select className="form-select">` (Bootstrap 5's native select class, which MDB's stylesheet re-themes identically to its other form controls since MDB ships as a full Bootstrap 5 CSS superset, not a separate framework). Every `<Alert variant="...">` conversion uses a plain `<div className="alert alert-danger" role="alert">` / `alert-success` (same reasoning — Bootstrap's `.alert` classes are present and re-skinned in `mdb.min.css`). Do not attempt to import `MDBSelect` or `MDBAlert` — they do not exist in this package and importing them is a compile error.
- **`MDBModal` uses `open`/`onClose`, not `show`/`onHide`.** Confirmed via `frontend/node_modules/mdb-react-ui-kit/dist/types/free/components/Modal/types.d.ts`. Composition is verbose and manual — unlike react-bootstrap's single `<Modal>` with `.Header`/`.Body`/`.Footer` sub-components, MDB requires nesting `MDBModal > MDBModalDialog > MDBModalContent > (MDBModalHeader + MDBModalTitle) + MDBModalBody + MDBModalFooter` as five separate imports. There is no `closeButton` prop on `MDBModalHeader` — the close button is a plain `<button type="button" className="btn-close" aria-label="Close" onClick={...}></button>` placed inside `MDBModalHeader` (standard Bootstrap 5 markup, present in MDB's CSS).
- **Confirmed real MDB CSS variables** (grepped directly from `mdb-react-ui-kit/dist/css/mdb.min.css`, not guessed): `--mdb-primary`, `--mdb-primary-rgb`, `--mdb-link-color`, `--mdb-link-hover-color`, `--mdb-border-radius`, `--mdb-btn-border-radius`, `--mdb-card-border-radius`, `--mdb-card-box-shadow`, `--mdb-body-font-family`. There is no `--mdb-headings-font-family` variable (Bootstrap 5 doesn't have one either) — serif headings stay a plain CSS rule on `h1`–`h6`, exactly as `theme.css` already does today.
- **MDB component families used in this plan** (confirmed present in `index-free.d.ts`): `MDBBadge`, `MDBBtn`, `MDBCard`/`MDBCardHeader`/`MDBCardBody`/`MDBCardFooter`/`MDBCardTitle`/`MDBCardText`, `MDBListGroup`/`MDBListGroupItem`, `MDBTable`/`MDBTableHead`/`MDBTableBody`, `MDBInput`, `MDBCheckbox`, `MDBRadio`, `MDBTextArea`, `MDBDropdown`/`MDBDropdownToggle`/`MDBDropdownMenu`/`MDBDropdownItem`, `MDBModal`/`MDBModalDialog`/`MDBModalContent`/`MDBModalHeader`/`MDBModalTitle`/`MDBModalBody`/`MDBModalFooter`, `MDBContainer`, `MDBIcon`, `MDBFile`.
- **No `MDBNav`/`MDBSidenav` suited to a fixed vertical sidebar.** `MDBNavbar`'s family (`MDBNavbarLink`, `MDBNavbarNav`, etc.) is built for horizontal top navbars, not a fixed left sidebar with a stacked link list. `AppShell.tsx`'s sidebar nav stays plain semantic markup (`<nav>` + React Router `NavLink`) styled via `theme.css`'s existing `.grc-sidebar__link` classes — this is not a "kept react-bootstrap" exception, `Nav`/`Nav.Link` from react-bootstrap are removed, just not replaced by an MDB component that doesn't fit the use case.
- **Commit-per-task.** Each task ends with its own commit covering only that task's files, after its verification steps pass, following the `Task N: <summary>` convention (see `git log`).
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build`, plus a manual browser check per task (log in as seeded admin `admin@grc.local` / `Admin@12345`, confirm navy/gold/serif look preserved and no functional regression).
- **Prop-shape mismatches are expected and must not be forced through.** These conversions are written from `mdb-react-ui-kit`'s TypeScript declaration files (`frontend/node_modules/mdb-react-ui-kit/dist/types/free/**`), not from live runtime testing of every component. If `tsc` reports a prop-type error against the code given in a task, the implementer's job is to open the actual `.d.ts` file for that component (paths are given per-task below) and correct the prop to match reality — never loosen a type, add `as any`, or silently drop a prop to make an error disappear. If a component's real API differs from this plan in a way that changes behavior (not just a prop name typo), stop and report BLOCKED with the `.d.ts` contents rather than guessing further.
- **Existing prop interfaces on shared components do not change.** `PageHeader({ title, subtitle?, action? })`, `StatCard({ value, label })`, `ProgressCard({ label, percent, color? })` keep their exact external signatures — only their internal markup changes — so no consumer page needs a prop-level edit when these convert.
- **`theme.css`'s `.grc-*` layout classes (shell/sidebar/topbar/footer/dashboard grids) are NOT part of this migration and stay as hand-written CSS** — they're structural layout, not component-library styling, and aren't tied to Bootstrap or MDB's class names.

## File Structure

**Confirmed by grepping `frontend/src` for `react-bootstrap` imports directly** (not assumed from the design spec): exactly 14 files actually import from `react-bootstrap`. `PageHeader.tsx`, `StatCard.tsx`, `ProgressCard.tsx`, and `Dashboard.tsx` — despite being listed as in-scope in the design spec's file inventory — import nothing from `react-bootstrap` at all (they're plain `div`s styled via `theme.css`'s `.grc-*` classes). They need **no code changes** in this plan; the spec's inventory was written before this plan verified each file's actual imports. They're omitted from the task list below — there is nothing to convert.

Modified files, in task order:
- `frontend/src/theme.css`, `frontend/src/main.tsx` — Task 1
- `frontend/src/components/UserMenu.tsx` — Task 2
- `frontend/src/layouts/AppShell.tsx` — Task 3
- `frontend/src/pages/Login.tsx` — Task 4
- `frontend/src/pages/ChangePassword.tsx` — Task 5
- `frontend/src/pages/users/UserList.tsx` — Task 6
- `frontend/src/pages/departments/DepartmentList.tsx` — Task 7
- `frontend/src/pages/branches/BranchList.tsx` — Task 8
- `frontend/src/pages/roles/RolePermissions.tsx` — Task 9
- `frontend/src/pages/policies/PolicyList.tsx` — Task 10
- `frontend/src/pages/policies/PolicyForm.tsx` — Task 11
- `frontend/src/pages/policies/PolicyDetail.tsx` — Task 12
- `frontend/src/pages/findings/FindingList.tsx` — Task 13
- `frontend/src/pages/findings/FindingForm.tsx` — Task 14
- `frontend/src/pages/findings/FindingDetail.tsx` — Task 15
- `frontend/package.json` (remove `react-bootstrap`, `bootstrap`) — Task 16
- Verification only, no files — Task 17

No files are created or deleted — every task modifies an existing file in place.

---

### Task 1: Theme rewrite for MDB + CSS import swap

**Files:**
- Modify: `frontend/src/theme.css`
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks (this is the foundation every later task's visual check depends on).
- Produces: MDB variable overrides (`--mdb-primary`, `--mdb-primary-rgb`, `--mdb-link-color`, `--mdb-link-hover-color`, `--mdb-border-radius`, `--mdb-btn-border-radius`, `--mdb-card-border-radius`, `--mdb-card-box-shadow`, `--mdb-body-font-family`) and the existing `--grc-*`/`.grc-*` custom properties and layout classes (unchanged) — consumed visually by every subsequent task.

- [ ] **Step 1: Replace the top of `frontend/src/theme.css`**

Find this block (the file's opening `:root` rule and the Bootstrap-variable-override section that follows it):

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
```

Replace it with:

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

  --mdb-primary: var(--grc-navy);
  --mdb-primary-rgb: 11, 31, 58;
  --mdb-link-color: var(--grc-navy);
  --mdb-link-hover-color: var(--grc-navy-light);
  --mdb-border-radius: var(--grc-card-radius);
  --mdb-btn-border-radius: var(--grc-card-radius);
  --mdb-card-border-radius: var(--grc-card-radius);
  --mdb-card-box-shadow: var(--grc-card-shadow);
  --mdb-body-font-family: system-ui, Avenir, Helvetica, Arial, sans-serif;
}
```

Leave every other rule in the file (`h1, h2, h3...` serif rule, `.card, .table, .modal-content` radius rule, `.card` shadow rule, and every `.grc-*` shell/sidebar/topbar/footer/dashboard rule below it) untouched for now — Step 1b below handles the one remaining rule that needs a real (not cosmetic) fix.

- [ ] **Step 1b: Convert the `.btn-primary` override — MDB does NOT cascade `.btn-primary`'s color from `--mdb-primary`**

This is a discovery made by actually testing the theme change in a browser, not something derivable from reading MDB's docs or type files: MDB's own `mdb.min.css` defines `.btn-primary{--mdb-btn-bg: #3b71ca; ...}` — it hardcodes its default blue directly as a **local** custom-property value on the `.btn-primary` class selector itself, rather than deriving it from the global `--mdb-primary` variable via `var(--mdb-primary)`. Setting `--mdb-primary` at `:root` (Step 1 above) has no effect on button color as a result — confirmed by loading the app after Step 1 alone and seeing the Sign In button render MDB's default blue, not navy. The original file's `.btn-primary { --bs-btn-bg: var(--grc-navy); ... }` rule was already the *correct pattern* for this — it just needs the variable names updated from `--bs-btn-*` (Bootstrap) to `--mdb-btn-*` (MDB), plus a matching override for `.btn-outline-primary` (used extensively by `MDBBtn color="primary" outline` throughout every later task), which MDB also hardcodes to its own blue (`--mdb-btn-color`/`--mdb-btn-border-color: #3b71ca`).

Replace:

```css
.btn-primary {
  --bs-btn-bg: var(--grc-navy);
  --bs-btn-border-color: var(--grc-navy);
  --bs-btn-hover-bg: var(--grc-navy-light);
  --bs-btn-hover-border-color: var(--grc-navy-light);
  --bs-btn-active-bg: var(--grc-navy-light);
  --bs-btn-active-border-color: var(--grc-navy-light);
}
```

with:

```css
.btn-primary {
  --mdb-btn-bg: var(--grc-navy);
  --mdb-btn-hover-bg: var(--grc-navy-light);
  --mdb-btn-focus-bg: var(--grc-navy-light);
  --mdb-btn-active-bg: var(--grc-navy-light);
}

.btn-outline-primary {
  --mdb-btn-color: var(--grc-navy);
  --mdb-btn-border-color: var(--grc-navy);
  --mdb-btn-hover-bg: var(--grc-navy);
  --mdb-btn-hover-color: #ffffff;
  --mdb-btn-hover-border-color: var(--grc-navy);
  --mdb-btn-focus-color: var(--grc-navy);
  --mdb-btn-focus-border-color: var(--grc-navy);
  --mdb-btn-active-bg: var(--grc-navy);
  --mdb-btn-active-color: #ffffff;
}
```

Verify: grep `mdb.min.css` for `\.btn-primary\{` and `\.btn-outline-primary\{` (in `frontend/node_modules/mdb-react-ui-kit/dist/css/mdb.min.css`) if you want to confirm the exact variable names MDB reads before or after making this change — the file is minified but each rule's custom-property list is inline and greppable.

- [ ] **Step 2: Swap the CSS import in `frontend/src/main.tsx`**

Change:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import './theme.css'
import App from './App.tsx'
```

to:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'mdb-react-ui-kit/dist/css/mdb.min.css'
import './index.css'
import './theme.css'
import App from './App.tsx'
```

`theme.css` must stay the last import — its `:root` overrides need to win the cascade against `mdb.min.css`'s own `:root` defaults, same reasoning as the original Bootstrap ordering.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. This step doesn't change any component's JSX, so no new type errors should appear — if `tsc` or `eslint` report anything, it's almost certainly unrelated pre-existing noise (2 warnings are already known-baseline in `PolicyDetail.tsx`/`PolicyForm.tsx` — confirm nothing else appears beyond those 2).

- [ ] **Step 4: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open the app, log in as `admin@grc.local` / `Admin@12345`. Confirm: the app still renders (nothing crashes from the CSS swap alone), primary buttons and links still show navy rather than MDB's default Material blue, page headings still render serif. The layout will look mostly unchanged since no component JSX has converted yet — every `react-bootstrap` component is still present and still pulling its own Bootstrap-class styling from `mdb.min.css` (which is a Bootstrap 5 superset, so `react-bootstrap`'s components keep working visually even before their own conversion tasks land). Stop the dev server (Ctrl+C).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/theme.css frontend/src/main.tsx
git commit -m "Task 1: MDB theme variables and CSS import swap"
```

---

### Task 2: UserMenu.tsx — Dropdown conversion

**Files:**
- Modify: `frontend/src/components/UserMenu.tsx`
- Modify: `frontend/src/theme.css` (one selector fix — see Step 1b)

**Interfaces:**
- Consumes: `useAuth()` (unchanged), `useNavigate()` (unchanged). MDB components from `mdb-react-ui-kit`: `MDBDropdown`, `MDBDropdownToggle`, `MDBDropdownMenu`, `MDBDropdownItem` — type defs at `frontend/node_modules/mdb-react-ui-kit/dist/types/free/components/Dropdown/{Dropdown,DropdownToggle,DropdownMenu,DropdownItem}/types.d.ts` if a prop error appears.
- Produces: `UserMenu()` component, unchanged external usage (no props) — consumed by `AppShell.tsx` (Task 3).

- [ ] **Step 1: Replace `frontend/src/components/UserMenu.tsx`**

```tsx
import { MDBDropdown, MDBDropdownItem, MDBDropdownMenu, MDBDropdownToggle } from 'mdb-react-ui-kit'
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
    <MDBDropdown>
      <MDBDropdownToggle tag="button" type="button" className="grc-user-menu-toggle" id="grc-user-menu-toggle">
        <span className="grc-user-menu-avatar">{getInitials(user.fullName)}</span>
        <span className="grc-user-menu-info">
          <span className="grc-user-menu-name">{user.fullName}</span>
          <span className="grc-user-menu-role">{user.role.name}</span>
        </span>
      </MDBDropdownToggle>
      <MDBDropdownMenu responsive="end">
        <MDBDropdownItem link onClick={() => navigate('/change-password')}>
          Change Password
        </MDBDropdownItem>
        <MDBDropdownItem link onClick={() => void handleLogout()}>
          Logout
        </MDBDropdownItem>
      </MDBDropdownMenu>
    </MDBDropdown>
  )
}
```

`MDBDropdown` manages its own open/closed state uncontrolled (no `isOpen` prop passed) — clicking `MDBDropdownToggle` opens/closes it automatically, matching `react-bootstrap`'s default uncontrolled `<Dropdown>` behavior this replaces. `responsive="end"` on `MDBDropdownMenu` right-aligns the menu (equivalent to the original `<Dropdown align="end">`), since the toggle sits at the far right of the topbar.

- [ ] **Step 1b: Fix `theme.css`'s `.grc-user-menu-toggle` selector — it silently stopped matching**

Discovered by loading the app in a browser after Step 1: the toggle rendered as an unstyled, boxy native `<button>` (default border/background/block padding) instead of the intended borderless inline-flex pill. Cause: `theme.css` styles this element with the compound selector `.grc-user-menu-toggle.btn.btn-link` — the `.btn`/`.btn-link` classes were added automatically by `react-bootstrap`'s `<Dropdown.Toggle variant="link">`, which no longer exists in this file. `MDBDropdownToggle` does not add `.btn`/`.btn-link` classes (it isn't a `Button`-family component), so the compound selector now matches nothing, and the flex layout, gap, padding, and `text-decoration: none` all silently stopped applying — with no build error, since this is a pure CSS specificity/selector-matching issue, invisible to `tsc`/`eslint`.

In `frontend/src/theme.css`, find:

```css
.grc-user-menu-toggle.btn.btn-link {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  color: inherit;
  padding: 0.25rem 0.5rem;
}
```

Replace with:

```css
.grc-user-menu-toggle {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  color: inherit;
  padding: 0.25rem 0.5rem;
  border: none;
  background: none;
  cursor: pointer;
}
```

Dropping the `.btn.btn-link` requirement makes the selector match the plain `<button className="grc-user-menu-toggle">` `MDBDropdownToggle` renders; `border: none; background: none; cursor: pointer` replace the button-chrome reset that `.btn-link` used to provide for free.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `tsc` reports a prop error on `MDBDropdownToggle`/`MDBDropdownMenu`/`MDBDropdownItem`, open the corresponding `.d.ts` file listed in Interfaces above and correct the prop — do not loosen types or use `as any`.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in, click the user avatar/name in the topbar. Confirm: the dropdown opens showing "Change Password" and "Logout", both are clickable and navigate/act correctly, the menu is right-aligned under the toggle (not overflowing off-screen), and clicking outside or selecting an item closes it. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/UserMenu.tsx frontend/src/theme.css
git commit -m "Task 2: UserMenu MDB dropdown conversion"
```

---

### Task 3: AppShell.tsx — sidebar nav conversion

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`

**Interfaces:**
- Consumes: `UserMenu` (Task 2, unchanged usage), `useAuth()`, React Router's `NavLink`/`Outlet` (unchanged).
- Produces: `AppShell()` component, unchanged external usage (routed as a layout element in `App.tsx`, not modified here).

- [ ] **Step 1: Remove the `react-bootstrap` `Nav` import and replace its usage with plain semantic markup in `frontend/src/layouts/AppShell.tsx`**

Change:

```tsx
import { NavLink, Outlet } from 'react-router-dom'
import { Nav } from 'react-bootstrap'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'
```

to:

```tsx
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'
```

Then change:

```tsx
        <Nav className="flex-column grc-sidebar__nav">
          {visibleItems.map((item) => (
            <Nav.Link key={item.to} as={NavLink} to={item.to} className="grc-sidebar__link">
              {item.label}
            </Nav.Link>
          ))}
        </Nav>
```

to:

```tsx
        <nav className="d-flex flex-column grc-sidebar__nav">
          {visibleItems.map((item) => (
            <NavLink key={item.to} to={item.to} className="grc-sidebar__link">
              {item.label}
            </NavLink>
          ))}
        </nav>
```

No other part of this file changes — `NAV_ITEMS`, `hasNavPermission`, the `<aside>`/`<div className="grc-main">`/`<header>`/`<main>`/`<footer>` structure all stay exactly as they are. React Router's `NavLink` already injects the literal class `active` onto the rendered `<a>` when its route matches (the default behavior when `className` is a plain string, not a function) — this is exactly what `theme.css`'s `.grc-sidebar__link.active` rule expects, so the active-state styling carries over unchanged from the previous `Nav.Link as={NavLink}` composition.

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

Log in. Confirm: sidebar links render in a vertical column, the current page's link shows the gold left-border active state (`.grc-sidebar__link.active`), clicking a link navigates and updates which link is highlighted, and the nav item list still respects permission-gating (fewer items visible for a non-admin role, if you have a second test account handy — otherwise confirm the admin sees all 7 items). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/layouts/AppShell.tsx
git commit -m "Task 3: AppShell sidebar nav conversion"
```

---

### Task 4: Login.tsx conversion

**Files:**
- Modify: `frontend/src/pages/Login.tsx`
- Modify: `frontend/src/theme.css` (form-field focus color fix — see Step 1b; this is the first task in the plan to render an `MDBInput`, so it's the right place to add this app-wide fix once)

**Interfaces:**
- Consumes: `useAuth()`, `useNavigate()` (unchanged). MDB: `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBCardTitle`, `MDBContainer`, `MDBInput`.
- Produces: `Login()` component, unchanged external usage (routed in `App.tsx`, not modified here). Also produces the `.form-control:focus`/`.form-notch-*` theme.css rules every later task's `MDBInput`/`MDBTextArea`/plain `<select>` relies on for correct focus-state color.

- [ ] **Step 1: Replace `frontend/src/pages/Login.tsx`**

```tsx
import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBCardTitle, MDBContainer, MDBInput } from 'mdb-react-ui-kit'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'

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
    <MDBContainer className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <MDBCard style={{ width: 380 }}>
        <MDBCardBody>
          <MDBCardTitle className="mb-3">GRC System Login</MDBCardTitle>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <MDBInput
              className="mb-3"
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <MDBBtn type="submit" className="w-100" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </MDBBtn>
          </form>
        </MDBCardBody>
      </MDBCard>
    </MDBContainer>
  )
}
```

`MDBInput`'s `label` prop renders MDB's floating label integrated with the input (its own markup handles the `<label>` element) — this replaces the separate `Form.Group` + `Form.Label` + `Form.Control` trio from `react-bootstrap` with a single component per field. This same collapse applies to every remaining form-conversion task in this plan; it is not repeated as a fresh discovery there. `Alert` becomes a plain `<div className="alert alert-danger" role="alert">` per the Global Constraints note (no `MDBAlert` in the free tier). `<Form onSubmit={...}>` becomes a plain `<form onSubmit={...}>` — no MDB form-wrapper component is needed for basic native-HTML-validation forms like this one.

- [ ] **Step 1b: Fix `theme.css` — MDB hardcodes its own blue on every form-field focus state**

Discovered by clicking into the Email field in a browser after Step 1: the floating label, input border, and the "notched outline" border segments around the label cutout all turned MDB's default blue (`#3b71ca`), not navy. Confirmed by grep: `frontend/node_modules/mdb-react-ui-kit/dist/css/mdb.min.css` sets `.form-control:focus{...border-color:#3b71ca...}`, `.form-control:focus~.form-label{color:#3b71ca}`, and `.form-notch-leading`/`.form-notch-middle`/`.form-notch-trailing{border-color:#3b71ca;...}` — all literal hex values, not `var(--mdb-*)` references, so no `:root`-level variable override can reach them. This affects every `MDBInput`/`MDBTextArea` field in the entire app (and plain `<select class="form-select">` elements too, which share `.form-control`-family focus styling), so it's fixed once here rather than rediscovered in every later form task.

Add to `frontend/src/theme.css`, after the `.btn-outline-primary { ... }` block added in Task 1:

```css
.form-control:focus,
.form-select:focus {
  border-color: var(--grc-navy) !important;
  box-shadow: inset 0 0 0 1px var(--grc-navy) !important;
}

.form-control:focus ~ .form-label {
  color: var(--grc-navy) !important;
}

.form-control:focus ~ .form-notch .form-notch-leading,
.form-control:focus ~ .form-notch .form-notch-middle,
.form-control:focus ~ .form-notch .form-notch-trailing {
  border-color: var(--grc-navy) !important;
  box-shadow: none !important;
}
```

`!important` is used deliberately here (the only place in this migration it's needed) because MDB's own focus rules carry no `!important` themselves but rely on a specific selector chain (`.form-control:focus ~ .form-notch .form-notch-leading`, etc.) whose exact specificity this override must beat unconditionally, regardless of DOM nesting details that could shift between MDB versions.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `MDBInput`'s `onChange` type doesn't match a plain `(e) => setEmail(e.target.value)` callback, open `frontend/node_modules/mdb-react-ui-kit/dist/types/free/forms/Input/types.d.ts` — it extends native `React.InputHTMLAttributes<HTMLInputElement>`, so `onChange` should already be the standard `ChangeEvent<HTMLInputElement>` handler signature with no adjustment needed.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log out if logged in (clear the `token` cookie or use an incognito window), visit `/login`. Confirm: the card is centered on the page, both fields show floating labels, typing works, submitting with wrong credentials shows the red error alert, submitting with `admin@grc.local` / `Admin@12345` logs in and redirects to `/dashboard`. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/Login.tsx frontend/src/theme.css
git commit -m "Task 4: Login page MDB conversion"
```

---

### Task 5: ChangePassword.tsx conversion

**Files:**
- Modify: `frontend/src/pages/ChangePassword.tsx`

**Interfaces:**
- Consumes: `PageHeader` (unchanged), `api`, `getApiErrorMessage` (unchanged). MDB: `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBInput`.
- Produces: `ChangePassword()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/ChangePassword.tsx`**

```tsx
import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput } from 'mdb-react-ui-kit'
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
      <MDBCard style={{ maxWidth: 480 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success" role="alert">
              Password changed successfully.
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <MDBInput
              className="mb-3"
              type="password"
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <MDBBtn type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change password'}
            </MDBBtn>
          </form>
        </MDBCardBody>
      </MDBCard>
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

Log in, navigate to Change Password via the user menu. Confirm: the three password fields render with floating labels, submitting mismatched new/confirm passwords shows the red error alert, submitting the seeded admin's current password (`Admin@12345`) with a matching new/confirm pair shows the green success alert. Change it back to `Admin@12345` afterward (or note the new password) so later tasks' manual checks still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ChangePassword.tsx
git commit -m "Task 5: ChangePassword page MDB conversion"
```

---

### Task 6: UserList.tsx conversion (first Modal conversion — read carefully)

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBTable`, `MDBTableHead`, `MDBTableBody`, `MDBModal`, `MDBModalDialog`, `MDBModalContent`, `MDBModalHeader`, `MDBModalTitle`, `MDBModalBody`, `MDBModalFooter`, `MDBInput`.
- Produces: `UserList()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/users/UserList.tsx`**

```tsx
import { useEffect, useState } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBInput,
  MDBModal,
  MDBModalBody,
  MDBModalContent,
  MDBModalDialog,
  MDBModalFooter,
  MDBModalHeader,
  MDBModalTitle,
  MDBTable,
  MDBTableBody,
  MDBTableHead,
} from 'mdb-react-ui-kit'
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
      <PageHeader title="Users" action={<MDBBtn onClick={openCreate}>Add User</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Position</th>
            <th>Department</th>
            <th>Branch</th>
            <th>Role</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.fullName}</td>
              <td>{user.email}</td>
              <td>{user.position}</td>
              <td>{user.department.name}</td>
              <td>{user.branch?.branchName ?? '—'}</td>
              <td>{user.role.name}</td>
              <td>
                <MDBBadge color={user.status === 'ACTIVE' ? 'success' : 'secondary'}>{user.status}</MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(user)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(user)}>
                  {user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </MDBBtn>
              </td>
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>

      <MDBModal open={show} onClose={() => setShow(false)} tabIndex="-1">
        <MDBModalDialog>
          <MDBModalContent>
            <MDBModalHeader>
              <MDBModalTitle>{editing ? 'Edit User' : 'Add User'}</MDBModalTitle>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)}></button>
            </MDBModalHeader>
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput
                className="mb-2"
                label="Full name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                type="email"
                label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                type="password"
                label={editing ? 'New password (leave blank to keep current)' : 'Password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Position"
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              />
              <div className="mb-2">
                <label className="form-label">Department</label>
                <select
                  className="form-select"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  <option value="">Select…</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label">Role</label>
                <select
                  className="form-select"
                  value={form.roleId}
                  onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                >
                  <option value="">Select…</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label">Branch (required for Users role)</label>
                <select
                  className="form-select"
                  value={form.branchId}
                  onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                >
                  <option value="">None</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.branchName}
                    </option>
                  ))}
                </select>
              </div>
            </MDBModalBody>
            <MDBModalFooter>
              <MDBBtn color="secondary" onClick={() => setShow(false)}>
                Cancel
              </MDBBtn>
              <MDBBtn onClick={() => void handleSubmit()}>Save</MDBBtn>
            </MDBModalFooter>
          </MDBModalContent>
        </MDBModalDialog>
      </MDBModal>
    </div>
  )
}
```

Notes on this conversion (apply the same reasoning to every later Table/Modal/Badge/Button conversion task without re-explaining):
- `MDBTable`'s `striped`/`bordered`/`hover` boolean props match `react-bootstrap`'s `<Table>` 1:1 (confirmed in `frontend/node_modules/mdb-react-ui-kit/dist/types/free/data/Tables/types.d.ts`). `MDBTableHead`/`MDBTableBody` wrap `<thead>`/`<tbody>` the same way `<thead>`/`<tbody>` did directly before — the `<tr>`/`<th>`/`<td>` markup inside is untouched plain HTML in both versions.
- `MDBBadge`'s color prop is named `color`, not `bg` (react-bootstrap). Values (`success`, `secondary`, etc.) are the same Bootstrap color names.
- `MDBBtn`'s `variant="outline-primary"` becomes `color="primary" outline` (two props instead of one compound string); `variant="secondary"` becomes `color="secondary"`; a plain `<Button>` with no variant becomes a plain `<MDBBtn>` with no `color` (defaults to primary in both libraries).
- `MDBModal` is controlled via `open`/`onClose`, not `show`/`onHide`. The five-component nesting (`MDBModal > MDBModalDialog > MDBModalContent > MDBModalHeader/MDBModalBody/MDBModalFooter`) replaces the single `<Modal show onHide>` wrapper. The close (×) button is manual plain-HTML Bootstrap markup (`<button className="btn-close">`) placed inside `MDBModalHeader`, since there's no `closeButton` prop.
- `Form.Group`/`Form.Label`/`Form.Control` for a plain text/password field collapses into one `MDBInput` with a `label` prop. `Form.Select` becomes a plain `<select className="form-select">` with a plain `<label className="form-label">` above it (no MDB `Select` component exists in the free tier).
- The inline `{error && <div className="alert alert-danger">{error}</div>}` inside the modal body was already plain Bootstrap-class markup before this conversion (not a `react-bootstrap` `<Alert>`) — it is untouched.
- **Correction, found by actually running `npx eslint .` rather than assuming from precedent:** the `eslint-disable-next-line react-hooks/set-state-in-effect` comment on `loadAll`'s fetch-on-mount effect must be KEPT, not dropped. This file's `loadAll` differs from `PolicyList.tsx`/`FindingList.tsx`'s single-`await`-then-single-`setState` `load()` pattern (which genuinely doesn't need the disable, confirmed by that pattern lint-passing uncommented elsewhere in this plan) — `loadAll` uses `Promise.allSettled([...])` followed by four separate `setState` calls, and that shape does trip the rule for real (`npx eslint .` reports it as an **error**, not a warning, if the comment is removed: "Calling setState synchronously within an effect can trigger cascading renders"). Keep the comment exactly as it was in the original file, unchanged. Treat "does this specific effect actually need the disable" as a per-file empirical question — verify with `npx eslint .` after writing each task's effect, don't assume a prior task's file with superficially similar code generalizes.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0 (only the 2 known pre-existing warnings in `PolicyDetail.tsx`/`PolicyForm.tsx` should appear in the `eslint` output, nothing from `UserList.tsx`). If `MDBModal`'s `open`/`onClose` or `MDBTable`'s boolean props don't type-check as written, check `frontend/node_modules/mdb-react-ui-kit/dist/types/free/components/Modal/types.d.ts` / `.../data/Tables/types.d.ts` and correct against the real shape — do not loosen types.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Users. Confirm: the table renders with striping/borders/hover, status badges show green (Active) or gray (Inactive), clicking "Add User" opens the modal with the navy/gold styling intact, all fields (including the three selects) work, submitting creates a user and closes the modal, clicking "Edit" on an existing row pre-fills the modal correctly, the × close button and "Cancel" both close the modal without saving. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 6: UserList page MDB conversion"
```

---

### Task 7: DepartmentList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBInput`, `MDBModal`, `MDBModalBody`, `MDBModalContent`, `MDBModalDialog`, `MDBModalFooter`, `MDBModalHeader`, `MDBModalTitle`, `MDBTable`, `MDBTableBody`, `MDBTableHead` — same set as Task 6, same composition rules.
- Produces: `DepartmentList()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/departments/DepartmentList.tsx`**

```tsx
import { useEffect, useState } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBInput,
  MDBModal,
  MDBModalBody,
  MDBModalContent,
  MDBModalDialog,
  MDBModalFooter,
  MDBModalHeader,
  MDBModalTitle,
  MDBTable,
  MDBTableBody,
  MDBTableHead,
} from 'mdb-react-ui-kit'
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
      <PageHeader title="Departments" action={<MDBBtn onClick={openCreate}>Add Department</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {departments.map((department) => (
            <tr key={department.id}>
              <td>{department.name}</td>
              <td>
                <MDBBadge color={department.status === 'ACTIVE' ? 'success' : 'secondary'}>
                  {department.status}
                </MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(department)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(department)}>
                  {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </MDBBtn>
              </td>
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>

      <MDBModal open={show} onClose={() => setShow(false)} tabIndex="-1">
        <MDBModalDialog>
          <MDBModalContent>
            <MDBModalHeader>
              <MDBModalTitle>{editing ? 'Edit Department' : 'Add Department'}</MDBModalTitle>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)}></button>
            </MDBModalHeader>
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput label="Name" value={name} onChange={(e) => setName(e.target.value)} />
            </MDBModalBody>
            <MDBModalFooter>
              <MDBBtn color="secondary" onClick={() => setShow(false)}>
                Cancel
              </MDBBtn>
              <MDBBtn onClick={() => void handleSubmit()}>Save</MDBBtn>
            </MDBModalFooter>
          </MDBModalContent>
        </MDBModalDialog>
      </MDBModal>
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

Navigate to Departments. Confirm the same behaviors verified in Task 6 (table styling, badge colors, modal open/edit/create/close, save). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 7: DepartmentList page MDB conversion"
```

---

### Task 8: BranchList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). MDB: same set as Tasks 6–7.
- Produces: `BranchList()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/branches/BranchList.tsx`**

```tsx
import { useEffect, useState } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBInput,
  MDBModal,
  MDBModalBody,
  MDBModalContent,
  MDBModalDialog,
  MDBModalFooter,
  MDBModalHeader,
  MDBModalTitle,
  MDBTable,
  MDBTableBody,
  MDBTableHead,
} from 'mdb-react-ui-kit'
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
      <PageHeader title="Branches" action={<MDBBtn onClick={openCreate}>Add Branch</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Code</th>
            <th>Address</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {branches.map((branch) => (
            <tr key={branch.id}>
              <td>{branch.branchName}</td>
              <td>{branch.branchCode}</td>
              <td>{branch.address ?? '—'}</td>
              <td>
                <MDBBadge color={branch.status === 'ACTIVE' ? 'success' : 'secondary'}>{branch.status}</MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(branch)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(branch)}>
                  {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </MDBBtn>
              </td>
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>

      <MDBModal open={show} onClose={() => setShow(false)} tabIndex="-1">
        <MDBModalDialog>
          <MDBModalContent>
            <MDBModalHeader>
              <MDBModalTitle>{editingId !== null ? 'Edit Branch' : 'Add Branch'}</MDBModalTitle>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)}></button>
            </MDBModalHeader>
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput
                className="mb-2"
                label="Branch name"
                value={form.branchName}
                onChange={(e) => setForm({ ...form, branchName: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Branch code"
                value={form.branchCode}
                onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </MDBModalBody>
            <MDBModalFooter>
              <MDBBtn color="secondary" onClick={() => setShow(false)}>
                Cancel
              </MDBBtn>
              <MDBBtn onClick={() => void handleSubmit()}>Save</MDBBtn>
            </MDBModalFooter>
          </MDBModalContent>
        </MDBModalDialog>
      </MDBModal>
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

Navigate to Branches. Confirm the same behaviors verified in Tasks 6–7. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 8: BranchList page MDB conversion"
```

---

### Task 9: RolePermissions.tsx conversion

**Files:**
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api` (unchanged). MDB: `MDBBtn`, `MDBCheckbox`, `MDBTable`, `MDBTableBody`, `MDBTableHead`. Type def for `MDBCheckbox` at `frontend/node_modules/mdb-react-ui-kit/dist/types/free/forms/Checkbox/types.d.ts` (re-exports `InputTemplateProps` minus `toggleSwitch` — it's a native `<input>` wrapper, `checked`/`onChange` work exactly as they did on `Form.Check`).
- Produces: `RolePermissions()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/roles/RolePermissions.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { MDBBtn, MDBCheckbox, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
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
      <MDBTable bordered responsive>
        <MDBTableHead>
          <tr>
            <th>Permission</th>
            {roles.map((role) => (
              <th key={role.id} className="text-center">
                {role.name}
              </th>
            ))}
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {permissions.map((permission) => (
            <tr key={permission.id}>
              <td>{permission.key}</td>
              {roles.map((role) => (
                <td key={role.id} className="text-center">
                  <MDBCheckbox
                    checked={selected[role.id]?.has(permission.id) ?? false}
                    onChange={() => toggle(role.id, permission.id)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>
      <div className="d-flex gap-2">
        {roles.map((role) => (
          <MDBBtn key={role.id} size="sm" disabled={savingRoleId === role.id} onClick={() => void save(role.id)}>
            Save {role.name}
          </MDBBtn>
        ))}
      </div>
    </div>
  )
}
```

`MDBTable`'s `responsive` prop accepts `string | boolean` (confirmed in the Table types file) — passing the bare boolean `responsive` (JSX shorthand for `responsive={true}`) matches the original `<Table bordered responsive>`.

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
git commit -m "Task 9: RolePermissions page MDB conversion"
```

---

### Task 10: PolicyList.tsx conversion (first `Link`-as-button conversion — read carefully)

**Files:**
- Modify: `frontend/src/pages/policies/PolicyList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `useAuth()`, `Policy`/`PolicyStatus`/`PolicyType` types (all unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBInput`, `MDBSwitch`, `MDBTable`, `MDBTableBody`, `MDBTableHead`.
- Produces: `PolicyList()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyList.tsx`**

```tsx
import { useEffect, useMemo, useState } from 'react'
import { MDBBadge, MDBBtn, MDBInput, MDBSwitch, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

const STATUS_COLOR: Record<PolicyStatus, string> = {
  DRAFT: 'secondary',
  PUBLISHED: 'success',
  ARCHIVED: 'dark',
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
            <MDBBtn tag={Link} to="/policies/new">
              New Policy
            </MDBBtn>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <div>
          <label className="form-label mb-1">Type</label>
          <select
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as PolicyType | 'ALL')}
          >
            <option value="ALL">All types</option>
            <option value="POLICY">Policy</option>
            <option value="MEMORANDUM">Memorandum</option>
            <option value="CIRCULAR">Circular</option>
          </select>
        </div>
        <div>
          <label className="form-label mb-1">Status</label>
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PolicyStatus | 'ALL')}
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        <MDBInput
          style={{ minWidth: '220px' }}
          label="Search"
          placeholder="Title or category"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <MDBSwitch
          id="needs-ack-only"
          label="Needs my acknowledgement"
          checked={needsAckOnly}
          onChange={(e) => setNeedsAckOnly(e.target.checked)}
        />
      </div>

      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Title</th>
            <th>Type</th>
            <th>Version</th>
            <th>Status</th>
            <th>Category</th>
            <th>Published</th>
            <th>My acknowledgement</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {filtered.map((policy) => (
            <tr key={policy.id}>
              <td>{policy.title}</td>
              <td>{policy.type}</td>
              <td>v{policy.version}</td>
              <td>
                <MDBBadge color={STATUS_COLOR[policy.status]}>{policy.status}</MDBBadge>
              </td>
              <td>{policy.category ?? '—'}</td>
              <td>{policy.publishedAt ? new Date(policy.publishedAt).toLocaleDateString() : '—'}</td>
              <td>
                {policy.status !== 'PUBLISHED' ? (
                  '—'
                ) : policy.myAcknowledgedAt ? (
                  <MDBBadge color="success">Acknowledged</MDBBadge>
                ) : policy.needsMyAcknowledgement ? (
                  <MDBBadge color="warning" className="text-dark">
                    Pending
                  </MDBBadge>
                ) : (
                  '—'
                )}
              </td>
              <td>
                <MDBBtn tag={Link} to={`/policies/${policy.id}`} size="sm" color="primary" outline>
                  View
                </MDBBtn>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={8} className="text-center text-muted">
                No policies match the current filters.
              </td>
            </tr>
          )}
        </MDBTableBody>
      </MDBTable>
    </div>
  )
}
```

Notes on new patterns in this task (apply the same reasoning to every later task without re-explaining):
- The original file used plain `<Link to="..." className="btn btn-primary">`/`className="btn btn-sm btn-outline-primary"` (literal Bootstrap classes on a React Router `Link`, not a `react-bootstrap` component at all). These convert to `<MDBBtn tag={Link} to="...">` — `MDBBtn`'s `ButtonProps` interface explicitly declares a `to?: string` field and accepts a `tag` prop for rendering as a different component, which is MDB's supported pattern for "render this button as a router link" (mirrors how most React component libraries support a `component`/`as`/`tag` prop for exactly this). This gets the button real MDB styling/ripple interaction that a plain `.btn`-class anchor wouldn't have.
- `Badge`'s `text="dark"` prop (react-bootstrap-only, sets text color) has no `MDBBadge` equivalent prop — `text-dark` becomes a plain `className` utility instead, since `color` on `MDBBadge` only controls the background.
- `Form.Check type="switch"` becomes `MDBSwitch` (a real, distinct free-tier component — not a fallback), with the same `label`/`checked`/`onChange`/`id` props.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `MDBBtn`'s `tag={Link}` combined with a `to` prop doesn't type-check cleanly, open `frontend/node_modules/mdb-react-ui-kit/dist/types/free/components/Button/types.d.ts` and adjust — the interface already declares `to?: string` and `tag?: React.ComponentProps<any>` (the latter is intentionally loose/`any`-based), so this should compile without adjustment.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Policies. Confirm: type/status filters and the search box work, the "Needs my acknowledgement" switch toggles and filters the list, "New Policy" navigates via client-side routing (no full page reload — check the browser doesn't flash/reload), each row's "View" button navigates to that policy's detail page, status/acknowledgement badges show correct colors. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyList.tsx
git commit -m "Task 10: PolicyList page MDB conversion"
```

---

### Task 11: PolicyForm.tsx conversion

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `Policy`/`PolicyTargetScope`/`PolicyType` types (all unchanged). MDB: `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBCheckbox`, `MDBInput`, `MDBRadio`, `MDBTextArea`.
- Produces: `PolicyForm()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyForm.tsx`**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBCheckbox, MDBInput, MDBRadio, MDBTextArea } from 'mdb-react-ui-kit'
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
    return <div className="p-5 text-center text-muted">Loading…</div>
  }

  return (
    <div>
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)}>
            <MDBInput
              className="mb-3"
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <div className="mb-3">
              <label className="form-label">Type</label>
              <select
                className="form-select"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
              >
                <option value="POLICY">Policy</option>
                <option value="MEMORANDUM">Memorandum</option>
                <option value="CIRCULAR">Circular</option>
              </select>
            </div>
            <MDBInput
              className="mb-3"
              label="Category (optional)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <MDBTextArea
              className="mb-3"
              label="Description"
              rows={5}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <div className="mb-3">
              <label className="form-label">Target audience</label>
              <div>
                <MDBRadio
                  inline
                  id="scope-all"
                  name="targetScope"
                  label="Whole organization"
                  checked={form.targetScope === 'ALL'}
                  onChange={() => setForm({ ...form, targetScope: 'ALL' })}
                />
                <MDBRadio
                  inline
                  id="scope-specific"
                  name="targetScope"
                  label="Specific departments/branches"
                  checked={form.targetScope === 'SPECIFIC'}
                  onChange={() => setForm({ ...form, targetScope: 'SPECIFIC' })}
                />
              </div>
            </div>

            {form.targetScope === 'SPECIFIC' && (
              <div className="d-flex gap-4 mb-3">
                <div>
                  <label className="form-label">Departments</label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {departments.map((department) => (
                      <MDBCheckbox
                        key={department.id}
                        id={`dept-${department.id}`}
                        label={department.name}
                        checked={form.targetDepartmentIds.includes(department.id)}
                        onChange={() => toggleDepartment(department.id)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="form-label">Branches</label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {branches.map((branch) => (
                      <MDBCheckbox
                        key={branch.id}
                        id={`branch-${branch.id}`}
                        label={branch.branchName}
                        checked={form.targetBranchIds.includes(branch.id)}
                        onChange={() => toggleBranch(branch.id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="d-flex gap-2">
              <MDBBtn type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </MDBBtn>
              <MDBBtn color="secondary" onClick={() => navigate(-1)}>
                Cancel
              </MDBBtn>
            </div>
            {!isEditing && <p className="text-muted mt-3 mb-0">You can attach documents and publish once the draft is saved.</p>}
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
```

The original file's fetch effect has a non-empty dependency array (`[id, isEditing]`) and, unlike the fetch-on-mount effects in Tasks 6–10, carried no `react-hooks/exhaustive-deps` disable in the first place — only the dead `react-hooks/set-state-in-effect` one, which is dropped here with no replacement, same as everywhere else. `Form.Control as="textarea" rows={5}` becomes `MDBTextArea rows={5}` (a distinct component from `MDBInput`, confirmed in `frontend/node_modules/mdb-react-ui-kit/dist/types/free/forms/TextArea/types.d.ts`). `Form.Check type="radio" inline` becomes `MDBRadio inline` (same `InputTemplateProps` shape as `MDBCheckbox`/`MDBSwitch`, confirmed via `frontend/node_modules/mdb-react-ui-kit/dist/types/free/forms/Radio/types.d.ts`).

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
git commit -m "Task 11: PolicyForm page MDB conversion"
```

---

### Task 12: PolicyDetail.tsx conversion

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth()`, `Policy`/`PolicyStatus` types (all unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBListGroup`, `MDBListGroupItem`, `MDBTable`, `MDBTableBody`, `MDBTableHead`.
- Produces: `PolicyDetail()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyDetail.tsx`**

```tsx
import { useEffect, useState } from 'react'
import { MDBBadge, MDBBtn, MDBListGroup, MDBListGroupItem, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus } from './types'

const STATUS_COLOR: Record<PolicyStatus, string> = {
  DRAFT: 'secondary',
  PUBLISHED: 'success',
  ARCHIVED: 'dark',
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
    return <div className="p-5 text-center text-muted">Loading…</div>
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
          <div className="d-flex gap-2">
            {canEdit && (
              <MDBBtn tag={Link} to={`/policies/${policy.id}/edit`} color="primary" outline>
                Edit
              </MDBBtn>
            )}
            {canPublish && (
              <MDBBtn onClick={() => void handlePublish()} disabled={busy}>
                Publish
              </MDBBtn>
            )}
            {canNewVersion && (
              <MDBBtn onClick={() => void handleNewVersion()} disabled={busy} color="secondary" outline>
                Start New Version
              </MDBBtn>
            )}
            {canDelete && (
              <MDBBtn onClick={() => void handleDelete()} disabled={busy} color="danger" outline>
                Delete
              </MDBBtn>
            )}
            {canAcknowledge && (
              <MDBBtn onClick={() => void handleAcknowledge()} disabled={busy} color="success">
                Acknowledge
              </MDBBtn>
            )}
          </div>
        }
      />

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="d-flex gap-2 align-items-center mb-3">
        <MDBBadge color={STATUS_COLOR[policy.status]}>{policy.status}</MDBBadge>
        {policy.category && (
          <MDBBadge color="light" className="text-dark">
            {policy.category}
          </MDBBadge>
        )}
        {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && (
          <MDBBadge color="success">You acknowledged this</MDBBadge>
        )}
      </div>

      <p style={{ whiteSpace: 'pre-wrap' }}>{policy.description}</p>

      <div className="mb-3">
        <strong>Target audience: </strong>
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
      </div>

      <h5>Attachments</h5>
      <MDBListGroup className="mb-2">
        {policy.attachments.map((attachment) => (
          <MDBListGroupItem key={attachment.id} className="d-flex justify-content-between align-items-center">
            <a href={downloadUrl(attachment.id)}>{attachment.fileName}</a>
            <div className="d-flex align-items-center gap-2">
              <span className="text-muted">{formatBytes(attachment.fileSize)}</span>
              {canUpload && (
                <MDBBtn size="sm" color="danger" outline onClick={() => void handleRemoveAttachment(attachment.id)}>
                  Remove
                </MDBBtn>
              )}
            </div>
          </MDBListGroupItem>
        ))}
        {policy.attachments.length === 0 && <MDBListGroupItem className="text-muted">No attachments</MDBListGroupItem>}
      </MDBListGroup>

      {canUpload && (
        <div className="d-flex gap-2 align-items-center mb-4">
          <input
            type="file"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="form-control"
            style={{ maxWidth: 320 }}
          />
          <MDBBtn onClick={() => void handleUpload()} disabled={!selectedFile || uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </MDBBtn>
        </div>
      )}

      <h5>Version history</h5>
      <MDBTable striped bordered small className="mb-4">
        <MDBTableHead>
          <tr>
            <th>Version</th>
            <th>Status</th>
            <th>Published</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {versions.map((v) => (
            <tr key={v.id}>
              <td>v{v.version}</td>
              <td>
                <MDBBadge color={STATUS_COLOR[v.status]}>{v.status}</MDBBadge>
              </td>
              <td>{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '—'}</td>
              <td>
                {v.id === policy.id ? (
                  <span className="text-muted">Current view</span>
                ) : (
                  <Link to={`/policies/${v.id}`}>View</Link>
                )}
              </td>
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>

      {isOfficer && (
        <>
          <h5>Acknowledgement status ({policy._count.acknowledgements} acknowledged)</h5>
          <MDBTable striped bordered small>
            <MDBTableHead>
              <tr>
                <th>Name</th>
                <th>Department / Branch</th>
                <th>Acknowledged</th>
              </tr>
            </MDBTableHead>
            <MDBTableBody>
              {(ackStatus ?? []).map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.fullName} <span className="text-muted">({row.email})</span>
                  </td>
                  <td>{row.department?.name ?? row.branch?.branchName ?? '—'}</td>
                  <td>
                    {row.acknowledgedAt ? (
                      new Date(row.acknowledgedAt).toLocaleString()
                    ) : (
                      <MDBBadge color="warning" className="text-dark">
                        Pending
                      </MDBBadge>
                    )}
                  </td>
                </tr>
              ))}
              {(ackStatus ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="text-center text-muted">
                    No targeted users
                  </td>
                </tr>
              )}
            </MDBTableBody>
          </MDBTable>
        </>
      )}
    </div>
  )
}
```

`Table size="sm"` becomes `MDBTable small` — the prop is named `small` (a boolean), not `size` (confirmed in the Table types file read for Task 6). The `Link`-to-Edit button follows the same `MDBBtn tag={Link} to="..."` pattern established in Task 10. The `react-hooks/exhaustive-deps` disable on this file's fetch effect is kept exactly as the original had it (deps `[id]`, `load`/`isOfficer` intentionally omitted) — this is a case where the original file's own effect genuinely needs it (the effect's behavior branches on `isOfficer`, a value derived from `permissions` on every render, so omitting it from deps is a deliberate, pre-existing choice this migration doesn't touch).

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

Open an existing policy's detail page. Confirm: status/category badges render, the attachments list shows download links and (for a draft, as an officer) a Remove button, uploading a file works, the version history table renders, and — as the admin (an officer) — the acknowledgement status table appears with correct Pending/timestamp cells. Test Edit/Publish/Delete/Start New Version buttons on a draft policy if one exists. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 12: PolicyDetail page MDB conversion"
```

---

### Task 13: FindingList.tsx conversion

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `useAuth()`, `Finding`/`FindingStatus` types (all unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBInput`, `MDBTable`, `MDBTableBody`, `MDBTableHead` — same conversion pattern as Task 10.
- Produces: `FindingList()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingList.tsx`**

```tsx
import { useEffect, useMemo, useState } from 'react'
import { MDBBadge, MDBBtn, MDBInput, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingStatus } from './types'

const STATUS_COLOR: Record<FindingStatus, string> = {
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
            <MDBBtn tag={Link} to="/findings/new">
              New Finding
            </MDBBtn>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <div>
          <label className="form-label mb-1">Status</label>
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FindingStatus | 'ALL')}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLIED">Complied</option>
            <option value="VERIFIED_COMPLIANCE">Verified Compliance</option>
          </select>
        </div>
        <MDBInput
          style={{ minWidth: '220px' }}
          label="Branch"
          placeholder="Branch name"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        />
      </div>

      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Code</th>
            <th>Branch</th>
            <th>Personnel</th>
            <th>Owner Team</th>
            <th>Status</th>
            <th>Deadline</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {filtered.map((finding) => (
            <tr key={finding.id}>
              <td>{finding.code}</td>
              <td>{finding.branch.branchName}</td>
              <td>{finding.personnel.fullName}</td>
              <td>{finding.ownerTeam}</td>
              <td>
                <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
              </td>
              <td>{new Date(finding.deadline).toLocaleDateString()}</td>
              <td>
                <MDBBtn tag={Link} to={`/findings/${finding.id}`} size="sm" color="primary" outline>
                  View
                </MDBBtn>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={7} className="text-center text-muted">
                No findings match the current filters.
              </td>
            </tr>
          )}
        </MDBTableBody>
      </MDBTable>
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

Navigate to Findings. Confirm: status filter and branch search work, status badges show correct colors (warning/info/success), "New Finding" and each row's "View" button navigate correctly. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 13: FindingList page MDB conversion"
```

---

### Task 14: FindingForm.tsx conversion

**Files:**
- Modify: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `Finding`/`FindingOwnerTeam`/`OfficerOption`/`PersonnelOption` types (all unchanged). MDB: `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBInput`, `MDBRadio`, `MDBTextArea`.
- Produces: `FindingForm()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingForm.tsx`**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput, MDBRadio, MDBTextArea } from 'mdb-react-ui-kit'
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
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)}>
            <div className="mb-3">
              <label className="form-label">Branch Concerned</label>
              <select
                className="form-select"
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                required
              >
                <option value="">Select branch…</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.branchName}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label">Personnel</label>
              <select
                className="form-select"
                value={form.personnelId}
                onChange={(e) => setForm({ ...form, personnelId: e.target.value })}
                required
              >
                <option value="">Select personnel…</option>
                {personnel.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <MDBTextArea
              className="mb-3"
              label="Findings Description"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
            <MDBTextArea
              className="mb-3"
              label="Recommendation"
              rows={3}
              value={form.recommendation}
              onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
              required
            />
            <MDBInput
              className="mb-3"
              type="date"
              label="Deadline"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              required
            />
            <div className="mb-3">
              <label className="form-label">Tag with Policy (optional)</label>
              <select
                className="form-select"
                value={form.policyId}
                onChange={(e) => setForm({ ...form, policyId: e.target.value })}
              >
                <option value="">None</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label">Owning Team</label>
              <div>
                <MDBRadio
                  inline
                  id="team-audit"
                  name="ownerTeam"
                  label="Audit"
                  checked={form.ownerTeam === 'AUDIT'}
                  onChange={() => setForm({ ...form, ownerTeam: 'AUDIT' })}
                />
                <MDBRadio
                  inline
                  id="team-compliance"
                  name="ownerTeam"
                  label="Compliance"
                  checked={form.ownerTeam === 'COMPLIANCE'}
                  onChange={() => setForm({ ...form, ownerTeam: 'COMPLIANCE' })}
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label">Assigned Officer</label>
              <select
                className="form-select"
                value={form.assignedOfficerId}
                onChange={(e) => setForm({ ...form, assignedOfficerId: e.target.value })}
                required
              >
                <option value="">Select officer…</option>
                {officers.map((officer) => (
                  <option key={officer.id} value={officer.id}>
                    {officer.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="d-flex gap-2">
              <MDBBtn type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </MDBBtn>
              <MDBBtn color="secondary" onClick={() => navigate(-1)}>
                Cancel
              </MDBBtn>
            </div>
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
```

`Form.Control type="date"` becomes `MDBInput type="date"` — `InputProps` extends the native `InputHTMLAttributes` (minus `size`), so `type="date"` is accepted exactly as it was on the plain `<input>` underneath `Form.Control`.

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

Navigate to Findings → New Finding. Confirm: branch/personnel/policy/officer selects populate from the API, switching the "Owning Team" radio reloads the officer list and clears the previous selection, the date picker works, submitting creates a finding and navigates to its detail page. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 14: FindingForm page MDB conversion"
```

---

### Task 15: FindingDetail.tsx conversion (largest file in the migration — read carefully)

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth()`, all `Finding*` types (all unchanged). MDB: `MDBBadge`, `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBInput`, `MDBListGroup`, `MDBListGroupItem`, `MDBRadio`, `MDBTextArea`.
- Produces: `FindingDetail()` component, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingDetail.tsx`**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBCard,
  MDBCardBody,
  MDBInput,
  MDBListGroup,
  MDBListGroupItem,
  MDBRadio,
  MDBTextArea,
} from 'mdb-react-ui-kit'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus, ResponseComplianceStatus, ReviewVerdict } from './types'

const STATUS_COLOR: Record<FindingStatus, string> = {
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
    return <div className="p-5 text-center text-muted">Loading…</div>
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
            <MDBBtn color="primary" outline onClick={() => setEditing(true)}>
              Edit
            </MDBBtn>
          ) : undefined
        }
      />

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="d-flex gap-2 align-items-center mb-3">
        <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
        <MDBBadge color="light" className="text-dark">
          {finding.ownerTeam}
        </MDBBadge>
        {finding.policy && <MDBBadge color="secondary">{finding.policy.title}</MDBBadge>}
      </div>

      {editing ? (
        <MDBCard className="mb-4" style={{ maxWidth: 720 }}>
          <MDBCardBody>
            <form onSubmit={(e) => void handleSaveEdit(e)}>
              <MDBTextArea
                className="mb-3"
                label="Findings Description"
                rows={4}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                required
              />
              <MDBTextArea
                className="mb-3"
                label="Recommendation"
                rows={3}
                value={editForm.recommendation}
                onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                required
              />
              <MDBInput
                className="mb-3"
                type="date"
                label="Deadline"
                value={editForm.deadline}
                onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                required
              />
              <div className="d-flex gap-2">
                <MDBBtn type="submit" disabled={busy}>
                  Save
                </MDBBtn>
                <MDBBtn color="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </MDBBtn>
              </div>
            </form>
          </MDBCardBody>
        </MDBCard>
      ) : (
        <>
          <p style={{ whiteSpace: 'pre-wrap' }}>{finding.description}</p>
          <p className="text-muted">
            <strong>Recommendation: </strong>
            {finding.recommendation}
          </p>
          <p className="text-muted">
            <strong>Deadline: </strong>
            {new Date(finding.deadline).toLocaleDateString()}
          </p>
        </>
      )}

      <h5>Timeline</h5>
      <MDBListGroup className="mb-4">
        {finding.responses.map((response) => (
          <MDBListGroupItem key={response.id}>
            <div className="d-flex justify-content-between">
              <strong>{response.submittedBy.fullName}</strong>
              <span className="text-muted">{new Date(response.createdAt).toLocaleString()}</span>
            </div>
            <MDBBadge color={response.complianceStatus === 'COMPLIED' ? 'info' : 'warning'} className="my-1">
              {response.complianceStatus}
            </MDBBadge>
            <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>
              {response.note}
            </p>
            <p className="text-muted mb-1">
              Target compliance date: {new Date(response.targetComplianceDate).toLocaleDateString()}
            </p>
            {response.attachments.length > 0 && (
              <ul className="mb-2">
                {response.attachments.map((a) => (
                  <li key={a.id}>
                    <a href={downloadUrl(response.id, a.id)}>{a.fileName}</a>{' '}
                    <span className="text-muted">{formatBytes(a.fileSize)}</span>
                  </li>
                ))}
              </ul>
            )}
            {response.review && (
              <div className="border-top pt-2 mt-2">
                <div className="d-flex justify-content-between">
                  <strong>{response.review.reviewedBy.fullName} reviewed</strong>
                  <span className="text-muted">{new Date(response.review.createdAt).toLocaleString()}</span>
                </div>
                <MDBBadge color={response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'danger'} className="my-1">
                  {response.review.verdict.replace('_', ' ')}
                </MDBBadge>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                  {response.review.note}
                </p>
              </div>
            )}
          </MDBListGroupItem>
        ))}
        {finding.responses.length === 0 && <MDBListGroupItem className="text-muted">No replies yet</MDBListGroupItem>}
      </MDBListGroup>

      {canReply && (
        <MDBCard style={{ maxWidth: 720 }} className="mb-4">
          <MDBCardBody>
            <h5>Submit Reply</h5>
            <form onSubmit={(e) => void handleSubmitReply(e)}>
              <MDBTextArea
                className="mb-3"
                label="Reply"
                rows={3}
                value={replyNote}
                onChange={(e) => setReplyNote(e.target.value)}
                required
              />
              <MDBInput
                className="mb-3"
                type="date"
                label="Target Compliance Date"
                value={replyTargetDate}
                onChange={(e) => setReplyTargetDate(e.target.value)}
                required
              />
              <div className="mb-3">
                <label className="form-label">Status</label>
                <div>
                  <MDBRadio
                    inline
                    id="reply-pending"
                    name="replyStatus"
                    label="Pending (still working)"
                    checked={replyStatus === 'PENDING'}
                    onChange={() => setReplyStatus('PENDING')}
                  />
                  <MDBRadio
                    inline
                    id="reply-complied"
                    name="replyStatus"
                    label="Complied"
                    checked={replyStatus === 'COMPLIED'}
                    onChange={() => setReplyStatus('COMPLIED')}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">Proof of compliance (optional)</label>
                <input
                  type="file"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  className="form-control"
                />
              </div>
              <MDBBtn type="submit" disabled={busy}>
                Submit Reply
              </MDBBtn>
            </form>
          </MDBCardBody>
        </MDBCard>
      )}

      {canReview && latestResponse && (
        <MDBCard style={{ maxWidth: 720 }} className="mb-4">
          <MDBCardBody>
            <h5>Review Reply</h5>
            <form onSubmit={(e) => void handleSubmitReview(e)}>
              <div className="mb-3">
                <label className="form-label">Verdict</label>
                <div>
                  <MDBRadio
                    inline
                    id="verdict-verified"
                    name="reviewVerdict"
                    label="Verified Compliance"
                    checked={reviewVerdict === 'VERIFIED_COMPLIANCE'}
                    onChange={() => setReviewVerdict('VERIFIED_COMPLIANCE')}
                  />
                  <MDBRadio
                    inline
                    id="verdict-not-acceptable"
                    name="reviewVerdict"
                    label="Not Acceptable"
                    checked={reviewVerdict === 'NOT_ACCEPTABLE'}
                    onChange={() => setReviewVerdict('NOT_ACCEPTABLE')}
                  />
                </div>
              </div>
              <MDBTextArea
                className="mb-3"
                label="Note"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                required
              />
              <MDBBtn type="submit" disabled={busy}>
                Submit Review
              </MDBBtn>
            </form>
          </MDBCardBody>
        </MDBCard>
      )}

      <MDBBtn color="link" onClick={() => navigate('/findings')} className="ps-0">
        ← Back to Findings
      </MDBBtn>
    </div>
  )
}
```

Everything outside the JSX (state, `load`, `handleSaveEdit`, `handleSubmitReply`, `handleSubmitReview`, `downloadUrl`, `OWNER_TEAM_ROLE_NAME`, all the `can*`/`is*` gating booleans) is unchanged from the original — only the rendered markup swapped libraries. `Button variant="link"` becomes `MDBBtn color="link"` (`'link'` is one of `ButtonProps.color`'s allowed values, confirmed in Task 6's Button types read).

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

Open an existing finding's detail page (or create one first). Confirm: status/team/policy badges render, the timeline shows each reply with its attachments and any nested review, and — logging in as the right role for each case — the Edit/Reply/Review panels appear and function exactly as they did before this conversion (re-run the core lifecycle: PENDING reply → COMPLIED reply → review → verify/reject, matching the manual checks already validated during the Findings Monitoring phase). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 15: FindingDetail page MDB conversion"
```

---

### Task 16: Remove `react-bootstrap`/`bootstrap` dependencies

**Files:**
- Modify: `frontend/package.json`, `frontend/package-lock.json` (via `npm uninstall`, not hand-edited)

**Interfaces:**
- Consumes: nothing new — this task only removes now-unused packages, after Tasks 1–15 have converted every consumer.
- Produces: a `package.json` with no `react-bootstrap`/`bootstrap` dependency — nothing downstream depends on this task.

- [ ] **Step 1: Confirm nothing imports `react-bootstrap` or `bootstrap` anymore**

```bash
cd "C:/www/project/grc-system/frontend"
grep -rl "react-bootstrap" src || echo "clean: no react-bootstrap imports"
grep -rl "'bootstrap" src || echo "clean: no bootstrap imports"
```

(On Windows, if `grep` isn't available in your shell, use PowerShell: `Select-String -Path src -Pattern "react-bootstrap" -Recurse` / `Select-String -Path src -Pattern "'bootstrap" -Recurse`.) Expected: both report clean — every one of Tasks 2–15 already removed its `react-bootstrap` import, and Task 1 already swapped `main.tsx`'s `bootstrap/dist/css/bootstrap.min.css` import for `mdb-react-ui-kit`'s. If either command finds a real match, STOP — a file was missed in an earlier task; do not proceed with removing the dependency until it's found and fixed (re-open that task's file and finish its conversion; this task does not add new conversion code itself).

- [ ] **Step 2: Uninstall the packages**

```bash
cd "C:/www/project/grc-system/frontend"
npm uninstall react-bootstrap bootstrap
```

Expected: `package.json`'s `dependencies` no longer lists `react-bootstrap` or `bootstrap`; `package-lock.json` updates accordingly. Do not hand-edit either file — let `npm uninstall` do it, so the lockfile stays consistent. `theme.css` needs no changes in this task — Task 1 already converted its `.btn-primary`/`.btn-outline-primary` overrides to the `--mdb-btn-*` variable names MDB actually reads (a fix discovered by testing in a browser, not left as dead Bootstrap CSS), so there is no leftover `--bs-*`-targeting rule to clean up here.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "Task 16: Remove react-bootstrap/bootstrap dependencies"
```

---

### Task 17: Full whole-app verification pass

**Files:** none (verification only).

**Interfaces:** none — exercises the full frontend built across Tasks 1–16.

- [ ] **Step 1: Final type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0, zero warnings anywhere (the 2 warnings that existed as a pre-existing baseline before this migration were in `PolicyDetail.tsx`/`PolicyForm.tsx` — both fully rewritten in Tasks 11–12, so if those specific warnings resurface here, something regressed; if they're gone and nothing else appeared, that's expected and correct).

- [ ] **Step 2: Backend sanity check**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0 — confirms this migration touched nothing backend-side (no task in this plan modifies any file under `backend/`).

- [ ] **Step 3: Full manual browser walkthrough**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as `admin@grc.local` (or the password set in Task 5's manual check, if changed and not reset). Walk every page once:

- **Login** — navy/gold card, floating-label fields, error alert on bad credentials.
- **Dashboard** — loads without error (untouched by this migration, confirms nothing broke it).
- **User menu** — dropdown opens/closes, right-aligned, Change Password/Logout both work.
- **Sidebar nav** — every visible item highlights correctly on the current page.
- **Users / Departments / Branches** — tables render, Add/Edit modals open and submit correctly, status badges show correct colors, Activate/Deactivate toggles work.
- **Roles & Permissions** — checkbox matrix renders and saves.
- **Policies** — list filters/search/switch work, New Policy → fill form (including a specific-scope department/branch selection) → save → publish → start new version → all transitions work, attachment upload/remove works.
- **Findings** — list filters work, New Finding → full field set including the owning-team radio reloading the officer list → save; on the detail page, confirm the timeline, and re-run one full reply → review → verify cycle end-to-end as a sanity check that nothing regressed from the Findings Monitoring phase's own verified behavior.
- **Change Password** — already checked in Task 5; skip unless something looks off.

Confirm throughout: the navy/gold/serif look is consistent everywhere (no page reverting to MDB's default Material blue, no page still showing old Bootstrap-only styling), no console errors related to missing components or broken imports, no full-page reloads on any in-app navigation (confirms `MDBBtn tag={Link}` conversions didn't regress to plain anchor behavior). Stop the dev server.

- [ ] **Step 4: Commit (only if Step 3 surfaced fixes)**

If the walkthrough found and required fixing any regression, commit each fix individually with a descriptive message. If everything passed clean, this task has no commit of its own — Task 16 remains the last commit until this phase is merged per `superpowers:finishing-a-development-branch`.
