# GRC System — Success Toast Notifications Design

**Date:** 2026-08-10
**Status:** Design approved by user in conversation; proceeding straight to implementation.

## Purpose

Most mutating actions across the app (create/edit/delete/activate/deactivate/publish/acknowledge/upload/submit-reply/submit-review/save-permissions) currently give the user no explicit confirmation that the action succeeded — they either just close a dialog, silently reload the list, or navigate to another page. `ChangePassword.tsx` is the one exception, with a local inline success `Alert`. This phase adds a single, app-wide success toast/snackbar system and wires it into every mutating action's success path.

## Current State (as of design time)

- No toast/snackbar mechanism exists anywhere in the app.
- Every list/detail/form page's error handling already uses a local `error` state + inline `<Alert severity="error">` — this pattern is untouched by this phase.
- `ChangePassword.tsx` is the only page with a local success indicator: `const [success, setSuccess] = useState(false)` + inline `<Alert severity="success">Password changed successfully.</Alert>`.
- `main.tsx` currently wraps the app in `<ThemeProvider theme={theme}><CssBaseline /><App /></ThemeProvider>` — no other app-wide context providers exist besides `AuthProvider` (inside `App.tsx`, confirmed via the console stack traces seen during the app-wide redesign's testing).

## Decisions

| Question | Decision |
|---|---|
| Mechanism | One shared global toast system (`ToastProvider` + `useToast()` hook), not per-page local `Snackbar` state duplicated ~10 times — same "shared mechanics, not duplicated" principle as `useDataTable` from the datatable phase. |
| Provider placement | Wraps `<App />` in `main.tsx`, alongside (inside) the existing `<ThemeProvider>` — sits above the router, so a toast triggered immediately before a `navigate()` call survives the route change instead of unmounting with the page that triggered it. |
| Scope: success only | Only success feedback is added. Every existing inline error `Alert` in every file stays exactly as-is — untouched, out of scope. |
| Scope: which actions | Every mutating action's success path, across every module: Users (Add/Edit, Activate/Deactivate), Departments (Add/Edit, Activate/Deactivate), Branches (Add/Edit, Activate/Deactivate), Policies (Create/Edit via `PolicyForm`, Publish, New Version, Delete, Acknowledge, Attachment Upload/Remove), Findings (Create via `FindingForm`, Edit, Submit Reply, Submit Review), Roles & Permissions (Save Changes). |
| `ChangePassword.tsx` | Converted to use the new shared toast instead of its local inline success `Alert`, for full consistency — its local `success` boolean state is removed. |
| Visual style | Plain MUI `Alert severity="success"` inside a `Snackbar` (green, MUI's default success coloring) — matches the coloring already used by every existing inline success/error `Alert` in the app; no new soft-pastel treatment invented for this. |
| Position / duration | Bottom-center, auto-hides after 4000ms, dismissible early via the `Alert`'s built-in close action. |
| Message content | One specific, short message per action (e.g. "User created successfully", "Policy published successfully", "Attachment removed successfully") — not a generic "Success!" for every action. |
| Business logic | **Untouched.** No change to any `load()`, validation, API call, or navigation behavior — every `showSuccess(...)` call is added immediately after an already-successful `try` block's existing logic, never replacing anything. |

## `ToastProvider` / `useToast()` Design

```tsx
interface ToastContextValue {
  showSuccess: (message: string) => void
}
```

- Internal state: `{ open: boolean; message: string }`.
- `showSuccess(message)` sets `message` and `open: true`. If called again while already open, it replaces the message and keeps it open (resets the auto-hide timer) rather than queuing multiple toasts — simplicity over a full multi-toast queue, since this app never fires two independent success actions in rapid succession.
- Renders one `<Snackbar open={open} autoHideDuration={4000} onClose={...} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}><Alert severity="success" onClose={...}>{message}</Alert></Snackbar>` as a sibling to `children`, so it overlays the whole app regardless of route.
- `useToast()` throws a clear error if called outside `ToastProvider` (same defensive pattern already used by `useAuth()` in `auth-context.tsx`, confirmed via existing codebase convention).

## Testing

Same convention as every prior UI phase: `npx tsc --noEmit`, `npx eslint .`, `npm run build` from `frontend/`, plus a manual browser check — log in as `admin@grc.local`/`Admin@12345`, trigger at least one success action per module (e.g. create a department, toggle a user's status, publish a policy, submit a finding reply, save role permissions, change password) and confirm the toast appears with the correct message and auto-dismisses, confirm existing error `Alert`s are unaffected, confirm a toast triggered right before navigation (e.g. creating a policy) is still visible on the page it navigates to. No console errors.

## Out of Scope

- Any change to error-handling/error-display logic anywhere.
- A multi-toast queue (stacking multiple simultaneous toasts) — single-toast-at-a-time is sufficient given this app's UX (one action in flight at a time).
- Toast notifications for non-mutating actions (page loads, filters, navigation).
- Any backend/API change.
- Persisting toast history or a notification center.
