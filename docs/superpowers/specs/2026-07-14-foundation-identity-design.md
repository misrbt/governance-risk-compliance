# GRC System — Foundation & Identity Design

**Date:** 2026-07-14
**Status:** Approved

## Purpose

Build the first real domain layer of the GRC system: Users, Departments,
Branches, dynamic Role-Based Access Control, authentication, and the
audit-log write infrastructure that every later module (Policies, Findings,
Branch Response, Verification, Notifications, Dashboards, Search, Reports,
Historical Records) will build on top of or write into.

This follows immediately after the project scaffold
(`docs/superpowers/specs/2026-07-14-project-scaffold-design.md`), which is
now fully implemented: Express + TypeScript + Prisma/MySQL backend, React +
TypeScript frontend, connected via a working `/api/health` endpoint.

This phase intentionally excludes Policies, Findings, Branch Response,
Verification, Notifications, Dashboards, Search, Reports, and the
Historical Records/Audit Trail *viewer* UI — each gets its own
brainstorm → spec → plan cycle later, per the roadmap in
`C:\Users\Mis Assistant2\.claude\plans\project-overview-develop-a-fuzzy-valley.md`.

## Current State (as of design time)

- Backend: `backend/src/{app,server}.ts`, `db/prisma.ts` (Prisma Client via
  `@prisma/adapter-mariadb`, required by Prisma 7's driver-adapter model),
  `middleware/{errorHandler,auth}.ts` (a `verifyJwt` stub not yet wired to
  any route), `utils/password.ts` (bcrypt helpers, unused so far),
  `modules/health/health.routes.ts`. `prisma/schema.prisma` has no models.
- Frontend: unedited Vite + React 18 + TypeScript template (`App.tsx`), plus
  Tailwind v4, Bootstrap 5/react-bootstrap/mdb-react-ui-kit, React Router
  v7, axios (`src/lib/api.ts`, `withCredentials: true`, not yet consumed by
  any component), sweetalert2, lucide-react.
- No database models, no auth flow, no protected routes, no UI beyond the
  default template.

## Decisions

| Question | Decision |
|---|---|
| RBAC model | Dynamic DB-driven role↔permission matrix (roles, permissions, and their mapping all live in the database and are editable by an admin) |
| Auth transport | JWT in an httpOnly cookie — matches the existing `verifyJwt` stub and the frontend's `withCredentials: true` |
| User provisioning | Admin-only creation; no public self-registration |
| Audit logging mechanism | Explicit `logAction()` service-layer calls at each write site, not a Prisma middleware/extension that diffs automatically |
| Department / Position | Department = admin-managed lookup table (referenced consistently elsewhere, e.g. policy "Department Owner" later); Position = free-text field on the user profile |
| Deletion | Users/Branches/Departments are never hard-deleted — a `status` field (`ACTIVE`/`INACTIVE`) is flipped instead |
| Frontend scope | Backend API + a minimal working UI (login, app shell, admin CRUD screens) — not backend-only |
| UI library | react-bootstrap (Bootstrap 5) for all new screens; Tailwind and mdb-react-ui-kit stay installed but unused for now |

## 1. Data model (`backend/prisma/schema.prisma`)

First real models in the schema (currently empty):

- **Department** — `id`, `name` (unique), `status`
- **Branch** — `id`, `branchName`, `branchCode` (unique), `address`, `status`
- **Role** — `id`, `name` (unique), `description`
- **Permission** — `id`, `key` (unique), `description`
- **RolePermission** — join table, `(roleId, permissionId)` composite unique
- **User** — `id`, `fullName`, `email` (unique), `passwordHash`, `position`
  (string), `departmentId` (FK), `branchId` (FK, nullable — required only
  for Branch Personnel, enforced in the user service, not the schema),
  `roleId` (FK), `status`
- **AuditLog** — `id`, `userId` (FK, nullable — system actions), `module`,
  `action`, `recordId`, `description`, `oldValue` (Json, nullable),
  `newValue` (Json, nullable), `ipAddress` (nullable), `createdAt`

`status` on Department/Branch/User is an enum: `ACTIVE` | `INACTIVE`.

## 2. Permission catalog and default role mapping

Permission keys seeded (this is the full Module 13 catalog from the
requirements spec):

```
policies.view, policies.create, policies.edit, policies.upload_document,
findings.create, findings.edit_own,
findings.view.audit, findings.view.compliance,
findings.submit_response, findings.verify, findings.reject,
reports.view, reports.export,
users.manage, branches.manage,
audit_trail.view, system.admin
```

Default `RolePermission` seed rows:

- **System Administrator** — every permission key.
- **Audit Officer** — `policies.view`, `policies.create`, `findings.create`,
  `findings.edit_own`, `findings.view.audit`, `findings.verify`,
  `findings.reject`, `reports.view`, `reports.export`. No
  `findings.view.compliance` (Audit cannot see Compliance findings).
- **Compliance Officer** — `policies.view`, `policies.create`,
  `findings.create`, `findings.edit_own`, `findings.view.audit`,
  `findings.view.compliance`, `findings.verify`, `findings.reject`,
  `reports.view`, `reports.export`. Can *view* Audit findings; a later
  phase's finding service must still block a Compliance user from
  editing/deleting an Audit-type finding — that's a type-ownership rule
  enforced in Phase C, not a permission key here.
- **Branch Personnel** — `findings.submit_response` only. "View findings
  assigned to me" is row-level filtering added in Phase D, not a permission
  key.

This is seed data, not a hardcoded constant — editable later through the
Roles & Permissions screen without a code change.

## 3. Backend module structure

Establishes the pattern every later module (Policies, Findings, etc.)
follows:

```
backend/src/modules/<name>/
  <name>.routes.ts       # Router; wires HTTP verbs to controller fns
  <name>.controller.ts   # req/res handling, calls service, shapes response
  <name>.service.ts      # business logic + prisma calls
  <name>.schema.ts       # zod request-body/query validation schemas
```

`zod` is added as a new backend dependency (not present in the scaffold).

Modules built this phase: `auth`, `users`, `departments`, `branches`,
`roles`, `audit`.

- `middleware/auth.ts`'s `verifyJwt` is updated to treat the `token`
  httpOnly cookie as the primary credential source (the existing
  Bearer-header fallback stays as a secondary path). A new
  `requirePermission(key: string)` middleware factory loads the caller's
  role and that role's permission keys (one Prisma query per request — no
  caching needed at this scale) and responds 403 if the key is missing.
- `utils/password.ts`'s `hashPassword`/`comparePassword` get wired into the
  auth and user-creation flows.
- `modules/audit/audit.service.ts` exports
  `logAction({ userId, module, action, recordId, description, oldValue?, newValue?, ipAddress? })`.
  Every write path below calls this explicitly.

### API endpoints

- `POST /api/auth/login` — `{ email, password }`; rejects if the user isn't
  `ACTIVE`; sets the httpOnly `token` cookie; logs the login.
- `POST /api/auth/logout` — clears the cookie.
- `GET /api/auth/me` — current user + role name + permission keys; the
  frontend's source of truth for what nav/actions to render.
- `POST /api/auth/change-password` — self-service, requires current
  password.
- `GET/POST /api/users`, `GET/PATCH /api/users/:id`,
  `PATCH /api/users/:id/status` — behind `users.manage`. `POST` requires a
  password (admin sets it directly at creation, no invite-link flow yet);
  `PATCH /api/users/:id` accepts an optional `password` field so an admin
  can reset a user's password from the same edit screen used for their
  profile — this is the interim password-reset path noted in "Out of
  scope" below, until self-service reset exists.
- `GET/POST /api/departments`, `PATCH /api/departments/:id` — behind
  `users.manage` (no separate permission key exists for department admin in
  the spec's catalog; it's grouped with user administration).
- `GET/POST /api/branches`, `PATCH /api/branches/:id` — behind
  `branches.manage`.
- `GET /api/roles`, `GET /api/permissions`,
  `PATCH /api/roles/:id/permissions` — behind `system.admin`.
- `GET /api/audit-logs` — paginated, filterable by module/user/date; behind
  `audit_trail.view`. Proves the logging pipeline end-to-end this phase;
  the full searchable Historical Records/Audit Trail browsing UI is a later
  phase (Phase J).

## 4. Frontend

- `src/lib/auth-context.tsx` — loads `/api/auth/me` on mount; exposes
  `{ user, permissions, login, logout }` via React context.
- `src/components/ProtectedRoute.tsx` — redirects to `/login` when
  unauthenticated.
- `src/pages/Login.tsx` — email/password form (react-bootstrap `Form`).
- `src/layouts/AppShell.tsx` — sidebar nav rendered from the current user's
  permission list; topbar with user info + logout.
- `src/pages/users/*`, `src/pages/branches/*`, `src/pages/departments/*` —
  react-bootstrap `Table` + `Modal` forms; list/create/edit; admin-only.
- `src/pages/roles/RolePermissions.tsx` — a roles × permissions checkbox
  matrix calling `PATCH /api/roles/:id/permissions`.
- React Router v7 (already installed) wires the above into the existing
  `App.tsx` root, replacing the placeholder Vite template content.

## 5. Seed script

`backend/prisma/seed.ts` seeds: the four roles, the full permission
catalog, the default role→permission mappings above, and one initial System
Administrator user — the only way to log in before any admin UI exists.
Wired via Prisma's `seed` config.

## 6. Error handling

Reuses the existing `errorHandler` middleware (`{ error: string }` shape,
no stack traces). Auth failures return 401 (`verifyJwt`) or 403
(`requirePermission`) with the same shape, not generic 500s.

## 7. Verification

1. `npx prisma migrate dev` creates all new tables in `grc_system_db`
   cleanly; the seed command populates roles/permissions/admin user.
2. Backend: `npx tsc --noEmit` clean. Manual curl sequence: login as the
   seeded admin → cookie set → `GET /api/users` succeeds; log in as a
   `Branch Personnel`-role test user → `GET /api/users` returns 403;
   confirm `AuditLog` gains a row per login and per write.
3. Frontend: `npx tsc --noEmit -p tsconfig.json` and `npm run build` clean.
   Manual browser pass: log in, create a department, create a branch,
   create a user assigned to that branch, edit the Branch Personnel role's
   permissions in the matrix UI and confirm that user's nav changes on next
   login, deactivate a user and confirm they can no longer log in (row
   still present in the `User` table).
4. `npm run dev` from root still runs both workspaces together with no
   regression to the `/api/health` endpoint.

## Out of scope

- Policy Database, Findings Management, Branch Response, Verification
  Workflow, Notifications, Dashboards, Search, Reports, Historical
  Records/Audit Trail viewer UI — each is a later phase per the roadmap.
- Self-service password reset (forgot-password email flow) — deferred
  until the Notifications phase has email infrastructure; admins reset
  passwords directly for now via the user edit screen.
- Caching of permission lookups — a single Prisma query per protected
  request is acceptable at this scale; revisit only if it becomes a
  measured bottleneck.
