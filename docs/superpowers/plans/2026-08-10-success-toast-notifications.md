# Success Toast Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single app-wide success toast/snackbar system and wire it into every mutating action's success path across Users, Departments, Branches, Policies, Findings, Roles & Permissions, and Change Password.

**Architecture:** A new `ToastProvider` (`frontend/src/lib/ToastContext.tsx`) wraps `<App />` in `main.tsx`, exposing a `useToast()` hook with `showSuccess(message)`. It renders one `Snackbar`/`Alert` pair that overlays the whole app regardless of route, so a toast fired immediately before a `navigate()` call survives the route change. Every existing handler keeps its exact current logic — `showSuccess(...)` is inserted as one new line into each already-successful `try` block, right after the mutating API call succeeds.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0` (`Snackbar`, `Alert` — both already used elsewhere in the app; the exact `onClose`/`autoHideDuration`/`anchorOrigin` API confirmed via an empirical `tsc` compile against the real installed package during design).

## Global Constraints

- **No business-logic changes.** Every `load()`, validation, API call, dialog, and navigation call stays byte-for-byte identical — `showSuccess(...)` is purely additive, one new line per handler.
- **No change to error handling.** Every existing `error` state + inline `<Alert severity="error">` stays exactly as-is in every file.
- **`ToastProvider` follows the exact same pattern as `AuthProvider`** (`frontend/src/lib/auth-context.tsx`) — a `createContext<T | undefined>(undefined)`, a `use*()` hook that throws if called outside its provider, and the same `eslint-disable-next-line react-refresh/only-export-components` comment for the same reason (hook co-located with its provider in one file).
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Commit-per-task**, following the `Task N: <summary>` convention already used across this repo's UI phases.

---

### Task 1: `ToastContext.tsx` + wire into `main.tsx`

**Files:**
- Create: `frontend/src/lib/ToastContext.tsx`
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Consumes: nothing (foundation for every later task).
- Produces: `ToastProvider({ children })`, `useToast(): { showSuccess: (message: string) => void }` — consumed by Tasks 2–10.

- [ ] **Step 1: Create `frontend/src/lib/ToastContext.tsx` in full**

```tsx
import { createContext, useContext, useState, type ReactNode } from 'react'
import { Alert, Snackbar } from '@mui/material'

interface ToastContextValue {
  showSuccess: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')

  function showSuccess(nextMessage: string): void {
    setMessage(nextMessage)
    setOpen(true)
  }

  function handleClose(): void {
    setOpen(false)
  }

  return (
    <ToastContext.Provider value={{ showSuccess }}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={(_event, reason) => {
          if (reason === 'clickaway') return
          handleClose()
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" onClose={handleClose} sx={{ width: '100%' }}>
          {message}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- useToast is consumed by many components via this same file; splitting it out would require updating every import path for a purely cosmetic dev-experience rule.
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return ctx
}
```

`showSuccess` replaces the current message and reopens (rather than queuing) if called while a toast is already visible — sufficient since this app never fires two independent success actions in rapid succession. The `Snackbar`/`Alert` pair is rendered as a sibling to `children`, so it overlays every route.

- [ ] **Step 2: Replace `frontend/src/main.tsx` in full**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, ThemeProvider } from '@mui/material'
import './index.css'
import './theme.css'
import { theme } from './theme'
import { ToastProvider } from './lib/ToastContext'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
        <App />
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
```

`ToastProvider` sits inside `ThemeProvider` (so its `Alert`/`Snackbar` picks up the app's MUI theme) and outside/above `<App />` (which contains the router and `AuthProvider`) — this is what lets a toast survive a route change triggered by the same action that fired it.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. No manual browser check for this task alone — no page calls `useToast()` yet; verified once wired into a real page in Task 2.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/ToastContext.tsx frontend/src/main.tsx
git commit -m "Task 1: ToastProvider and useToast hook"
```

---

### Task 2: `UserList.tsx` — success toasts for create/edit/activate/deactivate

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `UserList()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
```

to:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
import { useToast } from '../../lib/ToastContext'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function UserList() {
  const [users, setUsers] = useState<UserRow[]>([])
```

to:

```tsx
export function UserList() {
  const { showSuccess } = useToast()
  const [users, setUsers] = useState<UserRow[]>([])
```

- [ ] **Step 3: Add `showSuccess` calls to `handleSubmit` and `toggleStatus`**

Change:

```tsx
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
```

to:

```tsx
    try {
      if (editing) {
        await api.patch(`/api/users/${form.id}`, payload)
        showSuccess('User updated successfully')
      } else {
        await api.post('/api/users', payload)
        showSuccess('User created successfully')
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
    showSuccess(nextStatus === 'ACTIVE' ? 'User activated' : 'User deactivated')
    await loadAll()
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/users`. Create a user, confirm "User created successfully" toast appears and auto-dismisses. Edit a user, confirm "User updated successfully". Toggle a user's status, confirm "User activated"/"User deactivated". Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 2: UserList success toasts"
```

---

### Task 3: `DepartmentList.tsx` — success toasts for create/edit/activate/deactivate

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `DepartmentList()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
```

to:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
import { useToast } from '../../lib/ToastContext'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function DepartmentList() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
```

to:

```tsx
export function DepartmentList() {
  const { showSuccess } = useToast()
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
```

- [ ] **Step 3: Add `showSuccess` calls to `handleSubmit` and `toggleStatus`**

Change:

```tsx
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
```

to:

```tsx
  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editing) {
        await api.patch(`/api/departments/${editing.id}`, { name })
        showSuccess('Department updated successfully')
      } else {
        await api.post('/api/departments', { name })
        showSuccess('Department created successfully')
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
    showSuccess(nextStatus === 'ACTIVE' ? 'Department activated' : 'Department deactivated')
    await load()
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/departments`. Create/edit/toggle a department and confirm each corresponding toast appears. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 3: DepartmentList success toasts"
```

---

### Task 4: `BranchList.tsx` — success toasts for create/edit/activate/deactivate

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `BranchList()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
```

to:

```tsx
import { compareStrings, useDataTable } from '../../lib/useDataTable'
import { useToast } from '../../lib/ToastContext'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function BranchList() {
  const [branches, setBranches] = useState<BranchRow[]>([])
```

to:

```tsx
export function BranchList() {
  const { showSuccess } = useToast()
  const [branches, setBranches] = useState<BranchRow[]>([])
```

- [ ] **Step 3: Add `showSuccess` calls to `handleSubmit` and `toggleStatus`**

Change:

```tsx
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
```

to:

```tsx
  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editingId !== null) {
        await api.patch(`/api/branches/${editingId}`, form)
        showSuccess('Branch updated successfully')
      } else {
        await api.post('/api/branches', form)
        showSuccess('Branch created successfully')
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
    showSuccess(nextStatus === 'ACTIVE' ? 'Branch activated' : 'Branch deactivated')
    await load()
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/branches`. Create/edit/toggle a branch and confirm each corresponding toast appears. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 4: BranchList success toasts"
```

---

### Task 5: `PolicyDetail.tsx` — success toasts for publish/new-version/delete/acknowledge/upload/remove

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `PolicyDetail()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyType } from './types'
```

to:

```tsx
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Policy, PolicyType } from './types'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { permissions } = useAuth()
```

to:

```tsx
export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { permissions } = useAuth()
  const { showSuccess } = useToast()
```

- [ ] **Step 3: Add `showSuccess` calls to all six action handlers**

Change:

```tsx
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
```

to:

```tsx
  async function handlePublish(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/policies/${policy.id}/publish`)
      showSuccess('Policy published successfully')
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
      showSuccess('New version created')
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
      showSuccess('Policy deleted successfully')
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
      showSuccess('Policy acknowledged')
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
      showSuccess('Attachment uploaded successfully')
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
      showSuccess('Attachment removed successfully')
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to remove attachment'))
    }
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open a DRAFT policy as the seeded admin. Publish it, confirm "Policy published successfully" toast. On a published policy, Start New Version, confirm "New version created" toast is still visible after the navigation to the new draft. Upload and then remove an attachment on a draft, confirm both toasts. If a non-admin acknowledging account is available, confirm "Policy acknowledged". Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 5: PolicyDetail success toasts"
```

---

### Task 6: `PolicyForm.tsx` — success toast for create/edit

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `PolicyForm()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Policy, PolicyTargetScope, PolicyType } from './types'
```

to:

```tsx
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
import type { Policy, PolicyTargetScope, PolicyType } from './types'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditing = id !== undefined
```

to:

```tsx
export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showSuccess } = useToast()
  const isEditing = id !== undefined
```

- [ ] **Step 3: Add `showSuccess` calls to `handleSubmit`**

Change:

```tsx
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
```

to:

```tsx
    try {
      if (isEditing) {
        await api.patch(`/api/policies/${id}`, payload)
        showSuccess('Policy updated successfully')
        navigate(`/policies/${id}`)
      } else {
        const { data } = await api.post<Policy>('/api/policies', payload)
        showSuccess('Policy created successfully')
        navigate(`/policies/${data.id}`)
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Create a new policy at `/policies/new`, confirm "Policy created successfully" toast is visible on the detail page it navigates to. Edit an existing draft, confirm "Policy updated successfully". Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/policies/PolicyForm.tsx
git commit -m "Task 6: PolicyForm success toast"
```

---

### Task 7: `FindingDetail.tsx` — success toasts for save-edit/submit-reply/submit-review

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `FindingDetail()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, ResponseComplianceStatus, ReviewVerdict } from './types'
```

to:

```tsx
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, ResponseComplianceStatus, ReviewVerdict } from './types'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()
```

to:

```tsx
export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()
  const { showSuccess } = useToast()
```

- [ ] **Step 3: Add `showSuccess` calls to `handleSaveEdit`, `handleSubmitReply`, and `handleSubmitReview`**

Change:

```tsx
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
```

to:

```tsx
  async function handleSaveEdit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.patch(`/api/findings/${id}`, editForm)
      showSuccess('Finding updated successfully')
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
      showSuccess('Reply submitted successfully')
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
      showSuccess('Review submitted successfully')
      setReviewNote('')
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit review'))
    } finally {
      setBusy(false)
    }
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

If a test account with `findings.edit_own`/`findings.submit_response`/`findings.verify` is available on a matching finding, verify each toast ("Finding updated successfully", "Reply submitted successfully", "Review submitted successfully") appears after its action. At minimum, confirm the file still builds and no gated panel is broken for the admin account. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 7: FindingDetail success toasts"
```

---

### Task 8: `FindingForm.tsx` — success toast for create

**Files:**
- Modify: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `FindingForm()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Finding, FindingOwnerTeam, OfficerOption, PersonnelOption } from './types'
```

to:

```tsx
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, OfficerOption, PersonnelOption } from './types'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function FindingForm() {
  const navigate = useNavigate()

  const [branches, setBranches] = useState<BranchOption[]>([])
```

to:

```tsx
export function FindingForm() {
  const navigate = useNavigate()
  const { showSuccess } = useToast()

  const [branches, setBranches] = useState<BranchOption[]>([])
```

- [ ] **Step 3: Add `showSuccess` call to `handleSubmit`**

Change:

```tsx
    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
```

to:

```tsx
    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      showSuccess('Finding created successfully')
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Create a finding at `/findings/new`, confirm "Finding created successfully" toast is visible on the detail page it navigates to. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 8: FindingForm success toast"
```

---

### Task 9: `RolePermissions.tsx` — success toast for Save Changes

**Files:**
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `RolePermissions()`, unchanged external usage.

- [ ] **Step 1: Add the `useToast` import**

Change:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
```

to:

```tsx
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useToast } from '../../lib/ToastContext'
```

- [ ] **Step 2: Call the hook inside the component**

Change:

```tsx
export function RolePermissions() {
  const [roles, setRoles] = useState<RoleRow[]>([])
```

to:

```tsx
export function RolePermissions() {
  const { showSuccess } = useToast()
  const [roles, setRoles] = useState<RoleRow[]>([])
```

- [ ] **Step 3: Add `showSuccess` call to `saveAll`**

Change:

```tsx
  async function saveAll(): Promise<void> {
    setSaving(true)
    try {
      await Promise.all(
        roles.map((role) =>
          api.patch(`/api/roles/${role.id}/permissions`, {
            permissionIds: Array.from(selected[role.id] ?? []),
          }),
        ),
      )
      await load()
    } finally {
      setSaving(false)
    }
  }
```

to:

```tsx
  async function saveAll(): Promise<void> {
    setSaving(true)
    try {
      await Promise.all(
        roles.map((role) =>
          api.patch(`/api/roles/${role.id}/permissions`, {
            permissionIds: Array.from(selected[role.id] ?? []),
          }),
        ),
      )
      showSuccess('Permissions saved successfully')
      await load()
    } finally {
      setSaving(false)
    }
  }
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

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/roles`, click "Save Changes", confirm "Permissions saved successfully" toast appears. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/roles/RolePermissions.tsx
git commit -m "Task 9: RolePermissions success toast"
```

---

### Task 10: `ChangePassword.tsx` — convert local success Alert to the shared toast

**Files:**
- Modify: `frontend/src/pages/ChangePassword.tsx`

**Interfaces:**
- Consumes: `useToast` (Task 1).
- Produces: `ChangePassword()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/ChangePassword.tsx` in full**

```tsx
import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, TextField } from '@mui/material'
import { PageHeader } from '../components/PageHeader'
import { api } from '../lib/api'
import { getApiErrorMessage } from '../lib/getApiErrorMessage'
import { useToast } from '../lib/ToastContext'

export function ChangePassword() {
  const { showSuccess } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }

    setSubmitting(true)
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword })
      showSuccess('Password changed successfully')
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

The local `success` boolean and its inline `<Alert severity="success">` are removed — `showSuccess('Password changed successfully')` replaces them. The error `Alert` and all validation/API logic are unchanged.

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

Go to Change Password via the user menu. Submit mismatched new/confirm passwords, confirm the red error `Alert` still renders inline (unchanged). Submit a correct current password with a matching new/confirm pair, confirm the toast "Password changed successfully" appears (not an inline alert) and the fields clear. Change it back to `Admin@12345` afterward so later manual checks still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ChangePassword.tsx
git commit -m "Task 10: ChangePassword converted to shared success toast"
```

---

### Task 11: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: the `ToastProvider` (Task 1) wired into every mutating action across the app (Tasks 2–10).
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

Log in as `admin@grc.local` / `Admin@12345` and trigger at least one success action per module, confirming the toast text and auto-dismiss behavior each time:
- Users: create, edit, activate/deactivate.
- Departments: create, edit, activate/deactivate.
- Branches: create, edit, activate/deactivate.
- Policies: create (`PolicyForm`), publish, new version, delete a draft, upload/remove an attachment.
- Findings: create (`FindingForm`).
- Roles & Permissions: Save Changes.
- Change Password: change password successfully.

Confirm every existing error `Alert` (e.g. submitting an empty required field, mismatched Change Password confirmation) still renders inline exactly as before — untouched. Confirm no console errors and no page-level layout shift caused by the toast.

Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
