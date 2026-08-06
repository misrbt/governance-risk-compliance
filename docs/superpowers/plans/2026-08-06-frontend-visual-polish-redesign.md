# Frontend Visual Polish & Micro-Interaction Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Elevate the existing `mdb-react-ui-kit`-based frontend into a more polished, professional experience — deeper shadows/hierarchy, subtle motion (hover/press feedback, staggered entrance, animated counters) — without changing the navy/gold/serif brand, without new dependencies, and without touching data flow/routing/permissions.

**Architecture:** A small foundation of CSS custom properties and rules is added to `theme.css` (Task 2), then a hand-rolled motion primitives library (`frontend/src/lib/motion/`, Task 3: `useCountUp`, `useInView`, `FadeIn`, `StaggerList`) is built once and imported by every later page task. `StatCard`/`ProgressCard` gain `useCountUp` internally with unchanged external props (Task 4). Every remaining task applies `FadeIn`/`StaggerList` to one page's JSX — presentational only, no task touches `api`, routing, or `useAuth`/permission logic.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `mdb-react-ui-kit` (existing). No new dependencies.

## Global Constraints

- **No new npm dependencies.** The motion layer is hand-rolled React hooks + CSS.
- **Presentational-only.** No task touches API calls, routing, `useAuth`/permission checks, or business logic — only JSX/CSS.
- **Existing prop interfaces on shared components do not change.** `PageHeader({ title, subtitle?, action? })`, `StatCard({ value, label })`, `ProgressCard({ label, percent, color? })` keep their exact external signatures.
- **Brand values (`--grc-navy`, `--grc-navy-light`, `--grc-gold`, `--grc-gold-dark`, `--grc-font-serif`) are read, never redefined.**
- **Motion tokens, once defined in Task 2, are the only source of duration/easing values used anywhere in this plan** (`--grc-duration-fast: 150ms`, `--grc-duration-base: 250ms`, `--grc-ease: cubic-bezier(0.4, 0, 0.2, 1)`). Never hardcode a raw `ms`/`ease` value in a later task — reference the variable.
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build`, plus a manual browser check per task, logging in as seeded admin `admin@grc.local` / `Admin@12345`.
- **Commit-per-task**, following the `Task N: <summary>` convention (see `git log`).
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports an error against code given in a task, open the real `.d.ts` file and correct the prop — never loosen a type, add `as any`, or silently drop a prop.

## File Structure

New files:
- `frontend/src/lib/motion/useCountUp.ts`, `useInView.ts`, `FadeIn.tsx`, `StaggerList.tsx` — Task 3

Modified files, in task order:
- `frontend/src/pages/Login.tsx`, `frontend/vite.config.ts`, `frontend/src/index.css`, `package.json` (revert only) — Task 1
- `frontend/src/theme.css` — Task 2
- `frontend/src/components/StatCard.tsx`, `frontend/src/components/ProgressCard.tsx` — Task 4
- `frontend/src/pages/Login.tsx` (redesign) — Task 5
- `frontend/src/pages/dashboard/Dashboard.tsx` — Task 6
- `frontend/src/layouts/AppShell.tsx`, `frontend/src/components/UserMenu.tsx` — Task 7 (verification-only, see task)
- `frontend/src/pages/users/UserList.tsx` — Task 8
- `frontend/src/pages/departments/DepartmentList.tsx` — Task 9
- `frontend/src/pages/branches/BranchList.tsx` — Task 10
- `frontend/src/pages/roles/RolePermissions.tsx` — Task 11
- `frontend/src/pages/policies/PolicyList.tsx` — Task 12
- `frontend/src/pages/policies/PolicyForm.tsx` — Task 13
- `frontend/src/pages/policies/PolicyDetail.tsx` — Task 14
- `frontend/src/pages/findings/FindingList.tsx` — Task 15
- `frontend/src/pages/findings/FindingForm.tsx` — Task 16
- `frontend/src/pages/findings/FindingDetail.tsx` — Task 17
- `frontend/src/pages/ChangePassword.tsx` — Task 18
- Verification only, no files — Task 19

---

### Task 1: Discard the uncommitted Tailwind Login WIP

**Files:**
- Revert: `frontend/src/pages/Login.tsx`, `frontend/vite.config.ts`, `frontend/src/index.css` (to last-committed state)
- Modify: `package.json` (root)

**Interfaces:**
- Consumes: nothing.
- Produces: a clean working tree matching `origin/develop` for these 4 files, the correct starting point for every later task (especially Task 5's fresh Login redesign).

- [ ] **Step 1: Revert the three uncommitted frontend files**

```bash
cd "C:/www/project/grc-system"
git checkout -- frontend/src/pages/Login.tsx frontend/vite.config.ts frontend/src/index.css
```

- [ ] **Step 2: Manually revert the root `package.json` devDependency addition**

Find:

```json
  "devDependencies": {
    "concurrently": "^10.0.3",
    "ts-node": "^10.9.2",
    "typescript": "^6.0.3"
  }
```

Replace with:

```json
  "devDependencies": {
    "concurrently": "^10.0.3"
  }
```

`git checkout` isn't used here because `package.json` may carry other legitimate future edits by the time this task runs — hand-editing only removes the two specific lines this task owns.

- [ ] **Step 3: Verify the working tree is clean for these files**

```bash
git status --short
```

Expected: `frontend/src/pages/Login.tsx`, `frontend/vite.config.ts`, `frontend/src/index.css`, `package.json` do NOT appear in the output (i.e. they now match `HEAD` exactly). If `frontend/package-lock.json` shows as a deleted-but-untracked file, leave it — that's pre-existing, unrelated cruft from before this plan (a stale lockfile from before this repo used npm workspaces), not something this task touches.

- [ ] **Step 4: No commit**

There is nothing to commit — this task reverts uncommitted changes back to what's already in `HEAD`, so `git status --short` (Step 3) already shows a clean tree for these files. Do not run `git commit`. Proceed directly to Task 2.

---

### Task 2: Theme foundation — shadow scale, motion tokens, hover/press rules

**Files:**
- Modify: `frontend/src/theme.css`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `--grc-shadow-sm`, `--grc-shadow-md`, `--grc-shadow-lg`, `--grc-ease`, `--grc-duration-fast`, `--grc-duration-base` custom properties and the `@keyframes grc-stagger-in` animation — consumed by every later task's `StaggerList` usage (Task 3+) and by the `.card`/`.btn`/`.form-check-input` hover/press rules this task adds.

- [ ] **Step 1: Add the shadow scale and motion tokens to `:root`**

Find the end of the `:root` block in `frontend/src/theme.css`:

```css
  --mdb-card-box-shadow: var(--grc-card-shadow);
  --mdb-body-font-family: system-ui, Avenir, Helvetica, Arial, sans-serif;
}
```

Replace with:

```css
  --mdb-card-box-shadow: var(--grc-card-shadow);
  --mdb-body-font-family: system-ui, Avenir, Helvetica, Arial, sans-serif;

  --grc-shadow-sm: 0 1px 3px rgba(11, 31, 58, 0.06);
  --grc-shadow-md: 0 2px 8px rgba(11, 31, 58, 0.08);
  --grc-shadow-lg: 0 8px 24px rgba(11, 31, 58, 0.14);
  --grc-ease: cubic-bezier(0.4, 0, 0.2, 1);
  --grc-duration-fast: 150ms;
  --grc-duration-base: 250ms;
}
```

`--grc-shadow-md` intentionally duplicates `--grc-card-shadow`'s value rather than replacing it — `--grc-card-shadow` stays as-is since `--mdb-card-box-shadow` and the `.card` rule below already reference it, and this task is additive-only per the Global Constraints.

- [ ] **Step 2: Add card hover-lift and button press feedback**

Find:

```css
.card {
  box-shadow: var(--grc-card-shadow);
  border: none;
}
```

Replace with:

```css
.card {
  box-shadow: var(--grc-card-shadow);
  border: none;
  transition: transform var(--grc-duration-fast) var(--grc-ease), box-shadow var(--grc-duration-fast) var(--grc-ease);
}

.card:hover,
.grc-stat-card:hover,
.grc-progress-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--grc-shadow-lg);
}

.btn {
  transition:
    transform var(--grc-duration-fast) var(--grc-ease),
    background-color var(--grc-duration-fast) var(--grc-ease),
    border-color var(--grc-duration-fast) var(--grc-ease),
    color var(--grc-duration-fast) var(--grc-ease);
}

.btn:active {
  transform: scale(0.97);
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

`.grc-stat-card`/`.grc-progress-card` aren't `.card` (they're plain `div`s styled by their own `theme.css` classes, confirmed by reading `StatCard.tsx`/`ProgressCard.tsx` — neither imports `MDBCard`), so the hover-lift selector lists them explicitly rather than relying on `.card`'s rule to cascade. `@keyframes grc-stagger-in` is defined here (not in Task 3) because it's referenced by inline `style.animation` strings in `StaggerList.tsx` (Task 3) — CSS keyframes must exist somewhere in a loaded stylesheet, and `theme.css` is that place for every other animation in this app.

- [ ] **Step 3: Add smooth checkbox/radio/switch toggle transition**

Find:

```css
/* Same hardcoded-blue issue on checked MDBCheckbox/MDBRadio/MDBSwitch inputs. */
.form-check-input:checked {
  background-color: var(--grc-navy) !important;
  border-color: var(--grc-navy) !important;
}
```

Replace with:

```css
/* Same hardcoded-blue issue on checked MDBCheckbox/MDBRadio/MDBSwitch inputs. */
.form-check-input {
  transition: background-color var(--grc-duration-fast) var(--grc-ease), border-color var(--grc-duration-fast) var(--grc-ease);
}

.form-check-input:checked {
  background-color: var(--grc-navy) !important;
  border-color: var(--grc-navy) !important;
}
```

Confirmed by grepping `frontend/node_modules/mdb-react-ui-kit/dist/css/mdb.min.css` for `\.form-check-input\{`: MDB's base `.form-check-input` rule has no `transition` property at all, so toggling any checkbox/radio/switch in this app currently snaps color instantly — this is a real, needed addition, not a duplicate of something MDB already provides.

- [ ] **Step 4: Retune modal fade timing to the shared tokens**

Find:

```css
.card,
.table,
.modal-content {
  border-radius: var(--grc-card-radius);
}
```

Replace with:

```css
.card,
.table,
.modal-content {
  border-radius: var(--grc-card-radius);
}

.fade {
  transition: opacity var(--grc-duration-fast) var(--grc-ease);
}

.modal.fade .modal-dialog {
  transition: transform var(--grc-duration-base) var(--grc-ease);
}
```

**Discovery — the design spec's "dropdown timing tuned" claim doesn't apply, don't attempt it:** confirmed by grepping `mdb.min.css` for `\.dropdown-menu\{`, MDB's dropdown has no `transition` property anywhere in its CSS — `MDBDropdown` shows/hides its menu via a hard `display:none`/`display:block` toggle, not a fade, so there's no timing to retune for it. Only `.fade`/`.modal.fade .modal-dialog` (both confirmed present with `transition: opacity .15s linear` and `transition: transform .3s ease-out` respectively) are real, retunable rules. This task overrides both to point at the shared duration/ease tokens instead of their hardcoded values (`.15s`→`var(--grc-duration-fast)` is a value-preserving swap since `--grc-duration-fast` is also `150ms`; `.3s`→`var(--grc-duration-base)` intentionally tightens 300ms to 250ms for consistency with the rest of this app's motion).

- [ ] **Step 5: Point the sidebar active-indicator transition at the shared tokens**

Find:

```css
.grc-sidebar__link {
  color: rgba(255, 255, 255, 0.75);
  border-left: 3px solid transparent;
  border-radius: 0;
  padding: 0.6rem 0.75rem;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
```

Replace with:

```css
.grc-sidebar__link {
  color: rgba(255, 255, 255, 0.75);
  border-left: 3px solid transparent;
  border-radius: 0;
  padding: 0.6rem 0.75rem;
  transition:
    background-color var(--grc-duration-fast) var(--grc-ease),
    color var(--grc-duration-fast) var(--grc-ease),
    border-color var(--grc-duration-fast) var(--grc-ease);
}
```

**Discovery — the design spec assumed this transitioned instantly ("snap"); it doesn't.** Reading the actual file shows `.grc-sidebar__link` already transitions `border-color` (among other properties) at a hardcoded `0.15s ease` — the active-link gold indicator was never actually snapping. This step is a value-preserving token consolidation (`0.15s ease` × 3 → `var(--grc-duration-fast) var(--grc-ease)` × 3, same numbers, same visual result) so the sidebar's motion draws from the same shared tokens as everything else in this plan, not a new animation.

- [ ] **Step 6: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. This task only edits CSS — no new type errors should appear (only the 2 known pre-existing `PolicyDetail.tsx`/`PolicyForm.tsx` warnings should show in the `eslint` output).

- [ ] **Step 7: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in. Hover over any card on the Dashboard — confirm a subtle lift + shadow deepen, smoothly animated (not instant). Click and hold any button — confirm a slight shrink. Open a user/department/branch Add/Edit modal — confirm it still fades/slides in without visual glitches. Stop the dev server.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/theme.css
git commit -m "Task 2: Theme foundation - shadow scale, motion tokens, hover/press rules"
```

---

### Task 3: Motion primitives library

**Files:**
- Create: `frontend/src/lib/motion/useCountUp.ts`
- Create: `frontend/src/lib/motion/useInView.ts`
- Create: `frontend/src/lib/motion/FadeIn.tsx`
- Create: `frontend/src/lib/motion/StaggerList.tsx`

**Interfaces:**
- Consumes: `--grc-duration-base`, `--grc-ease`, `@keyframes grc-stagger-in` (Task 2).
- Produces (exact signatures every later task imports verbatim):
  - `useCountUp(target: number, duration?: number): number`
  - `useInView<T extends HTMLElement>(): [RefObject<T>, boolean]`
  - `<FadeIn delayMs?: number, className?: string>{children}</FadeIn>`
  - `<StaggerList maxStaggerItems?: number, staggerMs?: number>{children: ReactNode[]}</StaggerList>`

- [ ] **Step 1: Create `frontend/src/lib/motion/useCountUp.ts`**

```ts
import { useEffect, useRef, useState } from 'react'

export function useCountUp(target: number, duration = 600): number {
  const [value, setValue] = useState(0)
  const fromRef = useRef(0)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const from = fromRef.current
    if (from === target) {
      return
    }
    const startTime = performance.now()

    function tick(now: number): void {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(from + (target - from) * eased)
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
        setValue(target)
      }
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current)
      }
    }
  }, [target, duration])

  return Math.round(value)
}
```

Starts at `0` on every mount and animates to `target` with a cubic ease-out — this is deliberate so `ProgressCard`'s static percent values (never `0` on their own) still count up on first paint, not just `StatCard`'s live-fetched values (which go `0 → real value` naturally as `Dashboard`'s `useState` updates after its API call resolves).

- [ ] **Step 2: Create `frontend/src/lib/motion/useInView.ts`**

```ts
import { useEffect, useRef, useState, type RefObject } from 'react'

export function useInView<T extends HTMLElement>(): [RefObject<T>, boolean] {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) {
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.1 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return [ref, inView]
}
```

`useRef<T>(null)` (not `useRef<T | null>(null)`) matches React's `RefObject<T>`-returning overload exactly, so this satisfies the Interfaces block's signature without a cast. Fires once (disconnects itself after the first intersection) — this is an entrance trigger, not a scroll-spy.

- [ ] **Step 3: Create `frontend/src/lib/motion/FadeIn.tsx`**

```tsx
import { useEffect, useRef, useState, type ReactNode } from 'react'

interface FadeInProps {
  children: ReactNode
  delayMs?: number
  className?: string
}

export function FadeIn({ children, delayMs = 0, className }: FadeInProps) {
  const [visible, setVisible] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    timeoutRef.current = setTimeout(() => setVisible(true), delayMs)
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [delayMs])

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(8px)',
        transition: 'opacity var(--grc-duration-base) var(--grc-ease), transform var(--grc-duration-base) var(--grc-ease)',
      }}
    >
      {children}
    </div>
  )
}
```

Renders one wrapping `<div>` — safe for the page-level/card/modal-body use sites this plan uses it for (none of them require the child to be a direct table-row-family element; that's what `StaggerList`, Step 4, is for).

- [ ] **Step 4: Create `frontend/src/lib/motion/StaggerList.tsx`**

```tsx
import { Children, cloneElement, isValidElement, type CSSProperties, type ReactNode } from 'react'

interface StaggerListProps {
  children: ReactNode[]
  maxStaggerItems?: number
  staggerMs?: number
}

export function StaggerList({ children, maxStaggerItems = 8, staggerMs = 40 }: StaggerListProps) {
  const items = Children.toArray(children)
  return (
    <>
      {items.map((child, index) => {
        if (!isValidElement<{ style?: CSSProperties }>(child)) {
          return child
        }
        const delay = Math.min(index, maxStaggerItems) * staggerMs
        return cloneElement(child, {
          style: {
            ...child.props.style,
            animation: 'grc-stagger-in var(--grc-duration-base) var(--grc-ease) both',
            animationDelay: `${delay}ms`,
          },
        })
      })}
    </>
  )
}
```

**Critical design note — this does NOT wrap children in a new element.** `StaggerList` is used around `<tr>` elements inside `MDBTableBody` (a plain `<tbody>`) in almost every later task; wrapping each `<tr>` in a `<div>` would be invalid HTML (browsers hoist `<div>`s out of `<tbody>`, silently breaking every table this plan touches). Instead it clones each child via `cloneElement`, injecting only an inline `animation`/`animationDelay` style — the child keeps its own tag (`tr`, `MDBListGroupItem`, plain `div`, whatever the caller passes) and its own existing `key` (preserved automatically by `cloneElement`/`Children.toArray`). `maxStaggerItems` caps the delay so a 50-row table finishes its entrance in `8 × 40ms = 320ms`, not several seconds.

- [ ] **Step 5: Type-check and lint**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint src/lib/motion
```

Expected: both exit 0. These 4 files aren't imported anywhere yet, so `npm run build` isn't required this task (nothing changed in the actual bundle output) — Task 4 onward will each run the full `tsc`/`eslint`/`build` triad as they wire these primitives into real pages.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/lib/motion/useCountUp.ts frontend/src/lib/motion/useInView.ts frontend/src/lib/motion/FadeIn.tsx frontend/src/lib/motion/StaggerList.tsx
git commit -m "Task 3: Motion primitives library (useCountUp, useInView, FadeIn, StaggerList)"
```

---

### Task 4: StatCard + ProgressCard — animated counters

**Files:**
- Modify: `frontend/src/components/StatCard.tsx`
- Modify: `frontend/src/components/ProgressCard.tsx`

**Interfaces:**
- Consumes: `useCountUp` (Task 3).
- Produces: `StatCard({ value, label })`, `ProgressCard({ label, percent, color? })` — **prop interfaces unchanged**, consumed unmodified by `Dashboard.tsx` (Task 6).

- [ ] **Step 1: Replace `frontend/src/components/StatCard.tsx`**

```tsx
import { useCountUp } from '../lib/motion/useCountUp'

interface StatCardProps {
  value: number | string
  label: string
}

export function StatCard({ value, label }: StatCardProps) {
  const animated = useCountUp(typeof value === 'number' ? value : 0)
  const display = typeof value === 'number' ? animated : value

  return (
    <div className="grc-stat-card">
      <div className="grc-stat-card__value">{display}</div>
      <div className="grc-stat-card__label">{label}</div>
    </div>
  )
}
```

`useCountUp` is called unconditionally (React's rules of hooks forbid calling it only when `value` is a number) with `0` as a harmless fallback target when `value` is a string; `display` then picks the animated number or the original string, so `useCountUp`'s output is only ever rendered when it's actually animating a real number.

- [ ] **Step 2: Replace `frontend/src/components/ProgressCard.tsx`**

```tsx
import { useCountUp } from '../lib/motion/useCountUp'

interface ProgressCardProps {
  label: string
  percent: number
  color?: string
}

export function ProgressCard({ label, percent, color = '#0b1f3a' }: ProgressCardProps) {
  const clamped = Math.min(100, Math.max(0, percent))
  const animated = useCountUp(clamped)
  return (
    <div className="grc-progress-card">
      <div className="d-flex justify-content-between mb-2">
        <span className="grc-progress-card__label">{label}</span>
        <span className="grc-progress-card__percent">{animated}%</span>
      </div>
      <div className="grc-progress-card__track">
        <div className="grc-progress-card__fill" style={{ width: `${clamped}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}
```

The fill bar's `width` still uses `clamped` directly (not `animated`) — its own `width` CSS transition (`.grc-progress-card__fill { transition: width 0.3s ease; }`, already present in `theme.css`, untouched by this plan) already animates the bar smoothly; only the numeric label ticks up via `useCountUp`.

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

Log in, land on the Dashboard. Confirm: the 4 progress percentages and 3 stat numbers count up from 0 on load rather than appearing instantly, and the animation finishes within well under a second (not sluggish). Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/StatCard.tsx frontend/src/components/ProgressCard.tsx
git commit -m "Task 4: StatCard and ProgressCard animated counters"
```

---

### Task 5: Login.tsx — fresh MDB-based redesign

**Files:**
- Modify: `frontend/src/pages/Login.tsx`

**Interfaces:**
- Consumes: `useAuth()`, `useNavigate()` (unchanged). MDB: `MDBBtn`, `MDBCard`, `MDBCardBody`, `MDBInput`. Motion: `FadeIn` (Task 3).
- Produces: `Login()` component, unchanged external usage (routed in `App.tsx`, not modified here).

- [ ] **Step 1: Replace `frontend/src/pages/Login.tsx`**

```tsx
import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput } from 'mdb-react-ui-kit'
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
    <div
      className="d-flex"
      style={{ minHeight: '100vh', background: 'linear-gradient(135deg, var(--grc-navy) 0%, var(--grc-navy-light) 100%)' }}
    >
      <div className="d-none d-lg-flex flex-column justify-content-center flex-grow-1 p-5" style={{ color: '#ffffff' }}>
        <h1 style={{ fontFamily: 'var(--grc-font-serif)', maxWidth: 480 }}>Governance, Risk &amp; Compliance System</h1>
        <p className="text-white-50" style={{ maxWidth: 440 }}>
          Securely manage governance, risk, compliance, audits, and internal controls from one centralized platform.
        </p>
      </div>
      <div className="d-flex align-items-center justify-content-center flex-grow-1 p-4" style={{ backgroundColor: '#ffffff' }}>
        <FadeIn className="w-100" delayMs={80}>
          <MDBCard style={{ width: 380, maxWidth: '100%' }}>
            <MDBCardBody>
              <h4 className="mb-1" style={{ fontFamily: 'var(--grc-font-serif)' }}>
                Welcome back
              </h4>
              <p className="text-muted mb-3">Sign in to access your account</p>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <form onSubmit={handleSubmit}>
                <FadeIn delayMs={140}>
                  <MDBInput
                    className="mb-3"
                    type="email"
                    label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FadeIn>
                <FadeIn delayMs={200}>
                  <MDBInput
                    className="mb-3"
                    type="password"
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </FadeIn>
                <MDBBtn type="submit" className="w-100" disabled={submitting}>
                  {submitting ? 'Signing in…' : 'Sign in'}
                </MDBBtn>
              </form>
            </MDBCardBody>
          </MDBCard>
        </FadeIn>
      </div>
    </div>
  )
}
```

Split layout: a navy-gradient brand panel (hidden below Bootstrap's `lg` breakpoint via `d-none d-lg-flex`, so small screens just get the centered card, matching the original single-column layout's mobile behavior) and a white panel holding the login card. The card itself, and each of its two fields, fade in on staggered `delayMs` (`80`/`140`/`200`) — a hand-placed stagger rather than `StaggerList`, since there are only two fields and `StaggerList` is built for arrays of children, not two individually-named ones. `MDBBtn`'s built-in `.btn:active` press feedback (Task 2) and `MDBInput`'s existing navy focus ring (already in `theme.css` from the original MDB migration) apply here with no extra code.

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

Visit `/login` (log out first if needed). Confirm: on a wide window, the navy brand panel shows on the left and the white card panel on the right; narrowing the window below ~992px hides the brand panel and centers just the card. The card and its two fields fade/slide in smoothly on load (not instant, not sluggish). Submitting wrong credentials shows the red error alert; `admin@grc.local` / `Admin@12345` logs in and redirects to `/dashboard`. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/Login.tsx
git commit -m "Task 5: Login page redesign with split layout and entrance motion"
```

---

### Task 6: Dashboard.tsx — staggered tile entrance

**Files:**
- Modify: `frontend/src/pages/dashboard/Dashboard.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `StatCard`, `ProgressCard` (Task 4, unchanged props), `api` (unchanged). Motion: `StaggerList` (Task 3).
- Produces: `Dashboard()` component, unchanged external usage.

- [ ] **Step 1: Wrap both grids in `StaggerList`**

Find:

```tsx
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
```

Replace with:

```tsx
      <div className="grc-progress-grid mb-4">
        <StaggerList>
          {PLACEHOLDER_METRICS.map((metric) => (
            <ProgressCard key={metric.label} label={metric.label} percent={metric.percent} color={metric.color} />
          ))}
        </StaggerList>
      </div>
      <div className="grc-stat-grid">
        <StaggerList>
          <StatCard value={stats.users} label="Total Users" />
          <StatCard value={stats.branches} label="Branches" />
          <StatCard value={stats.roles} label="Roles" />
        </StaggerList>
      </div>
```

And add the import:

```tsx
import { StaggerList } from '../../lib/motion/StaggerList'
```

`StaggerList`'s `<>...</>` Fragment output sits directly inside `.grc-progress-grid`/`.grc-stat-grid` (both CSS grid containers) — since `StaggerList` clones each child rather than wrapping it, `ProgressCard`/`StatCard` remain direct grid children and the grid layout is unaffected.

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

Log in, reload the Dashboard a few times. Confirm the 4 progress tiles and 3 stat tiles cascade in with a slight delay between each rather than all appearing simultaneously, and the grid layout (columns/gaps) looks identical to before. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/dashboard/Dashboard.tsx
git commit -m "Task 6: Dashboard staggered tile entrance"
```

---

### Task 7: AppShell / UserMenu — verify shell motion (likely no JSX changes)

**Files:**
- Modify: none expected (verification-only) — see discovery below.

**Interfaces:**
- Consumes: Task 2's sidebar-link and modal/dropdown timing rules.
- Produces: nothing new; confirms the shared shell needs no per-file changes.

- [ ] **Step 1: Confirm no JSX changes are needed**

Re-read `frontend/src/layouts/AppShell.tsx` and `frontend/src/components/UserMenu.tsx`. Per the design spec's Section 3, this task's scope is "sidebar active-indicator transition (Section 1), topbar/dropdown timing tuned" — both are pure CSS, already fully delivered by Task 2 (Step 5's sidebar-link token consolidation; Task 2 Step 4 established that `MDBDropdown` has no fade mechanic to tune at all). Neither file needs a JSX edit for this plan's scope. Do not invent a change here — an unnecessary diff on shared, high-traffic shell files is worse than no diff.

- [ ] **Step 2: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in. Click between sidebar links — confirm the gold active-indicator transitions smoothly (not instantly) as you navigate. Open the user menu dropdown in the topbar — confirm it still opens/closes correctly (no fade expected, per Task 2's discovery that MDB dropdowns don't fade). Stop the dev server.

- [ ] **Step 3: No commit**

No files changed — nothing to commit. Proceed directly to Task 8.

---

### Task 8: UserList.tsx — staggered rows + modal FadeIn

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). MDB components (unchanged). Motion: `StaggerList`, `FadeIn` (Task 3).
- Produces: `UserList()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { FadeIn } from '../../lib/motion/FadeIn'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the table rows in `StaggerList`**

Find:

```tsx
        <MDBTableBody>
          {users.map((user) => (
            <tr key={user.id}>
```

Replace with:

```tsx
        <MDBTableBody>
          <StaggerList>
            {users.map((user) => (
              <tr key={user.id}>
```

And find the matching close (end of the `.map` callback, right before `</MDBTableBody>`):

```tsx
            </tr>
          ))}
        </MDBTableBody>
```

Replace with:

```tsx
              </tr>
            ))}
          </StaggerList>
        </MDBTableBody>
```

(Re-indent the `<tr>...</tr>` block one level deeper between these two edits — the JSX content itself is unchanged, only wrapped.)

- [ ] **Step 3: Wrap the modal body content in `FadeIn`**

Find:

```tsx
            <MDBModalBody>
              {error && (
```

Replace with:

```tsx
            <MDBModalBody>
              <FadeIn>
              {error && (
```

Find the matching close, the last field before `</MDBModalBody>`:

```tsx
                </select>
              </div>
            </MDBModalBody>
```

Replace with:

```tsx
                </select>
              </div>
              </FadeIn>
            </MDBModalBody>
```

`FadeIn` re-mounts fresh every time `openCreate()`/`openEdit()` sets `show` to `true` (React remounts the modal's subtree each time `MDBModal`'s `open` prop flips from `false`→`true`... actually MDB keeps the DOM node mounted and toggles visibility via `display`/`.show` class, not full unmount/remount — verify this in Step 5's browser check specifically: if the fade-in doesn't replay on a second open of the modal, that's expected MDB behavior (the `FadeIn`'s internal `visible` state only resets on true unmount), not a bug to fix in this task; note it as a Minor observation in your task report rather than working around it, since forcing a remount would require a `key` prop tied to `show` toggling, which is out of this task's presentational-only, minimal-diff scope).

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 5: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Navigate to Users. Confirm: rows cascade in on page load, the table itself is still valid (no visual breakage from the `StaggerList` wrapping — open browser DevTools and confirm the rendered DOM still has `<tr>` as direct children of `<tbody>`, not wrapped in a stray `<div>`). Open "Add User" — confirm the modal body still renders and functions identically (create/edit/save/cancel all still work). Note in your task report whether the fade replays on a second modal open (informational only, per Step 3). Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 8: UserList staggered rows and modal fade-in"
```

---

### Task 9: DepartmentList.tsx — staggered rows + modal FadeIn

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: same as Task 8. Motion: `StaggerList`, `FadeIn` (Task 3).
- Produces: `DepartmentList()` component, unchanged external usage.

- [ ] **Step 1: Add the imports**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { FadeIn } from '../../lib/motion/FadeIn'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the table rows in `StaggerList`**

Find:

```tsx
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
```

Replace with:

```tsx
        <MDBTableBody>
          <StaggerList>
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
          </StaggerList>
        </MDBTableBody>
```

- [ ] **Step 3: Wrap the modal body in `FadeIn`**

Find:

```tsx
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput label="Name" value={name} onChange={(e) => setName(e.target.value)} />
            </MDBModalBody>
```

Replace with:

```tsx
            <MDBModalBody>
              <FadeIn>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput label="Name" value={name} onChange={(e) => setName(e.target.value)} />
              </FadeIn>
            </MDBModalBody>
```

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 5: Manual browser check**

Navigate to Departments. Confirm the same behaviors verified in Task 8 (row cascade, modal still functions, `<tr>` still direct children of `<tbody>` in DevTools).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 9: DepartmentList staggered rows and modal fade-in"
```

---

### Task 10: BranchList.tsx — staggered rows + modal FadeIn

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: same as Tasks 8–9. Motion: `StaggerList`, `FadeIn` (Task 3).
- Produces: `BranchList()` component, unchanged external usage.

- [ ] **Step 1: Add the imports**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { FadeIn } from '../../lib/motion/FadeIn'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the table rows in `StaggerList`**

Find:

```tsx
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
```

Replace with:

```tsx
        <MDBTableBody>
          <StaggerList>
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
          </StaggerList>
        </MDBTableBody>
```

- [ ] **Step 3: Wrap the modal body in `FadeIn`**

Find:

```tsx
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
```

Replace with:

```tsx
            <MDBModalBody>
              <FadeIn>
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
              </FadeIn>
            </MDBModalBody>
```

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 5: Manual browser check**

Navigate to Branches. Confirm the same behaviors verified in Tasks 8–9.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 10: BranchList staggered rows and modal fade-in"
```

---

### Task 11: RolePermissions.tsx — row hover-highlight

**Files:**
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api` (unchanged). MDB: `MDBTable` (unchanged import list — only a prop is added).
- Produces: `RolePermissions()` component, unchanged external usage.

- [ ] **Step 1: Add the `hover` prop to `MDBTable`**

Find:

```tsx
      <MDBTable bordered responsive>
```

Replace with:

```tsx
      <MDBTable bordered responsive hover>
```

**Discovery — this is the entire task; no `StaggerList` and no custom CSS is needed.** `MDBTable`'s `hover` prop is the same Bootstrap `.table-hover` mechanism every other list page already uses (`UserList`, `DepartmentList`, `BranchList`, `PolicyList`, `FindingList` all already pass `hover`) — `RolePermissions` was simply the one table missed during the original MDB migration. Confirmed by grepping `frontend/node_modules/mdb-react-ui-kit/dist/css/mdb.min.css`: `.table-hover>tbody>tr{transition:.5s}` already exists as a built-in transition, so this one-prop addition gets a smooth, non-instant row highlight for free. The design spec's separate "smooth checkbox-toggle transition" requirement was already delivered app-wide by Task 2 Step 3's `.form-check-input` transition — `MDBCheckbox` (used here for every permission cell) renders that exact class, so no change is needed in this file for it. No stagger here, per the design spec — animating ~20 permission rows × 4 role columns would feel slow, not polished.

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

Navigate to Roles & Permissions. Confirm: hovering a permission row highlights it smoothly, and toggling a checkbox transitions its navy fill in rather than snapping. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/roles/RolePermissions.tsx
git commit -m "Task 11: RolePermissions row hover-highlight"
```

---

### Task 12: PolicyList.tsx — staggered rows

**Files:**
- Modify: `frontend/src/pages/policies/PolicyList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `useAuth` (unchanged). Motion: `StaggerList` (Task 3).
- Produces: `PolicyList()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the filtered-row mapping in `StaggerList`**

Find:

```tsx
        <MDBTableBody>
          {filtered.map((policy) => (
            <tr key={policy.id}>
```

… through …

```tsx
            </tr>
          ))}
          {filtered.length === 0 && (
```

Replace with:

```tsx
        <MDBTableBody>
          <StaggerList>
            {filtered.map((policy) => (
              <tr key={policy.id}>
```

… (re-indent the row body one level, unchanged content) …

```tsx
              </tr>
            ))}
          </StaggerList>
          {filtered.length === 0 && (
```

**Discovery — no modal `FadeIn` for this page.** Reading `PolicyList.tsx` shows it has no inline create/edit modal — "New Policy" links to the separate `/policies/new` route (`PolicyForm.tsx`, Task 13 handles that page's own `FadeIn`). The design spec's Section 3 table description ("Table rows in `StaggerList`, row hover-lift, Add/Edit modal bodies in `FadeIn`") describes the list-page archetype in general; this file only has the row-stagger part of it. Row hover is already covered for free (Task 11's discovery applies here too: `MDBTable striped bordered hover` is already present in this file, and `.table-hover>tbody>tr{transition:.5s}` is a built-in MDB transition — no action needed).

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Manual browser check**

Navigate to Policies. Confirm rows cascade in on load and filtering still works (type/status selects, search, the "Needs my acknowledgement" switch).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/policies/PolicyList.tsx
git commit -m "Task 12: PolicyList staggered rows"
```

---

### Task 13: PolicyForm.tsx — FadeIn form card

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). Motion: `FadeIn` (Task 3).
- Produces: `PolicyForm()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { FadeIn } from '../../lib/motion/FadeIn'
```

- [ ] **Step 2: Wrap the card in `FadeIn`**

Find:

```tsx
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
```

Replace with:

```tsx
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <FadeIn>
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
```

Find the matching close, the very end of the component's return block:

```tsx
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
```

Replace with:

```tsx
        </MDBCardBody>
      </MDBCard>
      </FadeIn>
    </div>
  )
}
```

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0 (the pre-existing `PolicyForm.tsx` "Unused eslint-disable directive" warning is expected and unrelated to this task — confirm no *new* warnings appeared).

- [ ] **Step 4: Manual browser check**

Navigate to Policies → New Policy. Confirm the form card fades in on load, and creating/editing a policy (including switching Target audience to "Specific departments/branches" and picking some) still works exactly as before.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/policies/PolicyForm.tsx
git commit -m "Task 13: PolicyForm fade-in"
```

---

### Task 14: PolicyDetail.tsx — FadeIn header/badges + StaggerList for attachments/versions

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth` (unchanged). Motion: `FadeIn`, `StaggerList` (Task 3).
- Produces: `PolicyDetail()` component, unchanged external usage.

- [ ] **Step 1: Add the imports**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { FadeIn } from '../../lib/motion/FadeIn'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the status/category badge row in `FadeIn`**

Find:

```tsx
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
```

Replace with:

```tsx
      <FadeIn>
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
      </FadeIn>
```

- [ ] **Step 3: Wrap the attachments list in `StaggerList`**

Find:

```tsx
      <MDBListGroup className="mb-2">
        {policy.attachments.map((attachment) => (
          <MDBListGroupItem key={attachment.id} className="d-flex justify-content-between align-items-center">
```

… through …

```tsx
          </MDBListGroupItem>
        ))}
        {policy.attachments.length === 0 && <MDBListGroupItem className="text-muted">No attachments</MDBListGroupItem>}
      </MDBListGroup>
```

Replace with:

```tsx
      <MDBListGroup className="mb-2">
        <StaggerList>
          {policy.attachments.map((attachment) => (
            <MDBListGroupItem key={attachment.id} className="d-flex justify-content-between align-items-center">
```

… (re-indent one level, unchanged content) …

```tsx
            </MDBListGroupItem>
          ))}
        </StaggerList>
        {policy.attachments.length === 0 && <MDBListGroupItem className="text-muted">No attachments</MDBListGroupItem>}
      </MDBListGroup>
```

The empty-state `<MDBListGroupItem>` stays outside `StaggerList` (it's a static fallback, not part of the array being animated) — `StaggerList`'s `children: ReactNode[]` prop only ever receives the `.map()` output here, matching its designed usage.

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0 (the pre-existing `PolicyDetail.tsx` warning is expected).

- [ ] **Step 5: Manual browser check**

Open any policy's detail page. Confirm the status badges fade in and attachments (if any) cascade in; publish/new-version/delete/acknowledge/upload/remove-attachment all still work.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 14: PolicyDetail fade-in and staggered attachments"
```

---

### Task 15: FindingList.tsx — staggered rows

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `useAuth` (unchanged). Motion: `StaggerList` (Task 3).
- Produces: `FindingList()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { StaggerList } from '../../lib/motion/StaggerList'
```

- [ ] **Step 2: Wrap the filtered-row mapping in `StaggerList`**

Find:

```tsx
        <MDBTableBody>
          {filtered.map((finding) => (
            <tr key={finding.id}>
```

… through …

```tsx
            </tr>
          ))}
          {filtered.length === 0 && (
```

Replace with:

```tsx
        <MDBTableBody>
          <StaggerList>
            {filtered.map((finding) => (
              <tr key={finding.id}>
```

… (re-indent one level, unchanged content) …

```tsx
              </tr>
            ))}
          </StaggerList>
          {filtered.length === 0 && (
```

Same discovery as Task 12: no inline modal on this page ("New Finding" links to `/findings/new`, handled separately in Task 16), and row hover is already covered by the existing `hover` prop + MDB's built-in `.table-hover` transition.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Manual browser check**

Navigate to Findings. Confirm rows cascade in and the status filter/branch search still work.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 15: FindingList staggered rows"
```

---

### Task 16: FindingForm.tsx — FadeIn form card

**Files:**
- Modify: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). Motion: `FadeIn` (Task 3).
- Produces: `FindingForm()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { FadeIn } from '../../lib/motion/FadeIn'
```

- [ ] **Step 2: Wrap the card in `FadeIn`**

Find:

```tsx
      <PageHeader title="New Finding" />
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
```

Replace with:

```tsx
      <PageHeader title="New Finding" />
      <FadeIn>
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
```

Find the matching close:

```tsx
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
```

Replace with:

```tsx
        </MDBCardBody>
      </MDBCard>
      </FadeIn>
    </div>
  )
}
```

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Manual browser check**

Navigate to Findings → New Finding. Confirm the form card fades in; creating a finding (including switching Owning Team and confirming the Assigned Officer list reloads) still works.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 16: FindingForm fade-in"
```

---

### Task 17: FindingDetail.tsx — FadeIn header/badges + staggered timeline with `useInView`

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth` (unchanged). Motion: `FadeIn`, `StaggerList`, `useInView` (Task 3) — **the one page in this plan that uses `useInView`**, per the design spec.
- Produces: `FindingDetail()` component, unchanged external usage.

- [ ] **Step 1: Add the imports**

Find:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
```

Replace with:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { FadeIn } from '../../lib/motion/FadeIn'
import { StaggerList } from '../../lib/motion/StaggerList'
import { useInView } from '../../lib/motion/useInView'
```

- [ ] **Step 2: Call `useInView` and wrap the badge row in `FadeIn`**

Find:

```tsx
  function downloadUrl(responseId: number, attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/findings/${id}/responses/${responseId}/attachments/${attachmentId}/download`
  }

  return (
```

Replace with:

```tsx
  function downloadUrl(responseId: number, attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/findings/${id}/responses/${responseId}/attachments/${attachmentId}/download`
  }

  const [timelineRef, timelineInView] = useInView<HTMLDivElement>()

  return (
```

`useInView` is called unconditionally at the top level of the component (not inside the `if (!finding || !user) return ...` early-return above it — confirm this hook call sits AFTER that early return in the actual file, which it does: the early return is above `isAssignedOfficer` near the top of the function, well before `downloadUrl`, so this is safe and satisfies the rules of hooks without an extra guard).

Find:

```tsx
      <div className="d-flex gap-2 align-items-center mb-3">
        <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
        <MDBBadge color="light" className="text-dark">
          {finding.ownerTeam}
        </MDBBadge>
        {finding.policy && <MDBBadge color="secondary">{finding.policy.title}</MDBBadge>}
      </div>
```

Replace with:

```tsx
      <FadeIn>
      <div className="d-flex gap-2 align-items-center mb-3">
        <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
        <MDBBadge color="light" className="text-dark">
          {finding.ownerTeam}
        </MDBBadge>
        {finding.policy && <MDBBadge color="secondary">{finding.policy.title}</MDBBadge>}
      </div>
      </FadeIn>
```

- [ ] **Step 3: Attach `timelineRef` and gate the stagger on `timelineInView`**

Find:

```tsx
      <h5>Timeline</h5>
      <MDBListGroup className="mb-4">
        {finding.responses.map((response) => (
          <MDBListGroupItem key={response.id}>
```

Replace with:

```tsx
      <h5>Timeline</h5>
      <MDBListGroup className="mb-4" ref={timelineRef}>
        <StaggerList>
          {(timelineInView ? finding.responses : []).map((response) => (
            <MDBListGroupItem key={response.id}>
```

Find the matching close:

```tsx
          </MDBListGroupItem>
        ))}
        {finding.responses.length === 0 && <MDBListGroupItem className="text-muted">No replies yet</MDBListGroupItem>}
      </MDBListGroup>
```

Replace with:

```tsx
            </MDBListGroupItem>
          ))}
        </StaggerList>
        {!timelineInView && finding.responses.length > 0 && (
          <MDBListGroupItem className="text-muted">Loading timeline…</MDBListGroupItem>
        )}
        {timelineInView && finding.responses.length === 0 && (
          <MDBListGroupItem className="text-muted">No replies yet</MDBListGroupItem>
        )}
      </MDBListGroup>
```

(Re-indent the response-rendering block one level for the two edits above.) Rendering `(timelineInView ? finding.responses : [])` rather than always rendering `finding.responses` is what makes the entrance genuinely triggered by scroll: `MDBListGroup` (a plain `div`) is given the `ref`, so `useInView` observes the actual list container; until it scrolls into view, the list shows a lightweight "Loading timeline…" placeholder instead of the real (unanimated) rows, then swaps to the real, staggered rows the moment it's observed. **Verify `MDBListGroup` actually forwards a DOM `ref`** — confirmed via `frontend/node_modules/mdb-react-ui-kit/dist/types/free/data/ListGroup/types.d.ts`: `MDBListGroup` is exported as `forwardRef<HTMLDivElement, MDBListGroupProps>`, so `ref={timelineRef}` (typed `RefObject<HTMLDivElement>`) is valid.

- [ ] **Step 4: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. If `MDBListGroup`'s `ref` prop doesn't type-check as written, re-open `frontend/node_modules/mdb-react-ui-kit/dist/types/free/data/ListGroup/types.d.ts` and correct against the real shape — do not loosen types or drop the `ref`.

- [ ] **Step 5: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open a finding with at least one reply in its timeline (create one via the reply-review lifecycle if needed, matching the checks already run in the MDB migration's Task 17). Confirm: the badge row fades in immediately; the timeline area briefly shows "Loading timeline…" (or renders immediately if it's already on-screen at load — the viewport is usually tall enough that this container starts in view, which is expected and fine, not a bug) then the reply entries cascade in. Re-run the reply → review → verify/reject cycle end-to-end to confirm nothing regressed. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 17: FindingDetail fade-in and staggered timeline with scroll trigger"
```

---

### Task 18: ChangePassword.tsx — FadeIn form card

**Files:**
- Modify: `frontend/src/pages/ChangePassword.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). Motion: `FadeIn` (Task 3).
- Produces: `ChangePassword()` component, unchanged external usage.

- [ ] **Step 1: Add the import**

Find:

```tsx
import { PageHeader } from '../components/PageHeader'
import { api } from '../lib/api'
import { getApiErrorMessage } from '../lib/getApiErrorMessage'
```

Replace with:

```tsx
import { PageHeader } from '../components/PageHeader'
import { api } from '../lib/api'
import { getApiErrorMessage } from '../lib/getApiErrorMessage'
import { FadeIn } from '../lib/motion/FadeIn'
```

- [ ] **Step 2: Wrap the card in `FadeIn`**

Find:

```tsx
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <MDBCard style={{ maxWidth: 480 }}>
        <MDBCardBody>
```

Replace with:

```tsx
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <FadeIn>
      <MDBCard style={{ maxWidth: 480 }}>
        <MDBCardBody>
```

Find the matching close:

```tsx
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
```

Replace with:

```tsx
        </MDBCardBody>
      </MDBCard>
      </FadeIn>
    </div>
  )
}
```

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 4: Manual browser check**

Navigate to Change Password via the user menu. Confirm the card fades in; submitting mismatched passwords still shows the red error, and a correct current/new/confirm triple still shows the green success alert. If you actually change the password during this check, change it back to `Admin@12345` afterward so Task 19's login check still works.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/ChangePassword.tsx
git commit -m "Task 18: ChangePassword fade-in"
```

---

### Task 19: Full whole-app verification pass

**Files:** none (verification only).

**Interfaces:** none — exercises the full frontend built across Tasks 1–18.

- [ ] **Step 1: Final type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0, only the 2 known pre-existing `PolicyDetail.tsx`/`PolicyForm.tsx` warnings in the `eslint` output.

- [ ] **Step 2: Backend sanity check**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0 — confirms this plan touched nothing backend-side. If this fails with `Module '"@prisma/client"' has no exported member ...` errors, the generated Prisma client is missing from `node_modules` in this environment (a local setup issue unrelated to this plan's code) — run `npx prisma generate` from `backend/` first, then re-run this check.

- [ ] **Step 3: Full manual browser walkthrough**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as `admin@grc.local` / `Admin@12345` (or the password set during Task 18's manual check, if changed and not reset). Walk every page once, confirming the navy/gold/serif brand is unchanged everywhere and motion feels subtle — never janky, never slow enough to make the UI feel sluggish:

- **Login** — split layout, card + fields fade/stagger in, error alert on bad credentials.
- **Dashboard** — stat/progress tiles cascade in, numbers count up.
- **Sidebar / topbar** — active-link indicator transitions smoothly; user menu dropdown opens/closes.
- **Users / Departments / Branches** — rows cascade in, Add/Edit modals open/save/cancel correctly.
- **Roles & Permissions** — row hover-highlight, checkbox toggle transitions smoothly.
- **Policies** — list rows cascade in, filters/search/switch work; New Policy form fades in and saves; detail page badges fade in, attachments (if any) cascade in, publish/new-version/delete/acknowledge/upload all work.
- **Findings** — list rows cascade in; New Finding form fades in and saves (including owning-team reload); detail page badges fade in, timeline cascades in on scroll, full reply → review → verify/reject cycle still works end-to-end.
- **Change Password** — card fades in, error/success alerts work.

Confirm throughout: no console errors related to the new `frontend/src/lib/motion/` imports, no layout shift/jank from any `StaggerList`/`FadeIn` usage, no page stuck at `opacity: 0` (a `FadeIn` that never receives its `visible` state). Stop the dev server.

- [ ] **Step 4: Commit (only if Step 3 surfaced fixes)**

If the walkthrough found and required fixing any regression, commit each fix individually with a descriptive message. If everything passed clean, this task has no commit of its own — Task 18 remains the last commit until this phase is merged per `superpowers:finishing-a-development-branch`.
