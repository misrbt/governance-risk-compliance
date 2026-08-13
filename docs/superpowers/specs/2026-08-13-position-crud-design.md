# Position Entity + CRUD — Design

## Context

`User.position` is currently a free-text `String` column. The user wants it turned into a
real, managed entity — a `Position` table with its own CRUD (mirroring the existing
`Department`/`Branch` pattern) — with `User` holding a `positionId` foreign key instead of
a string.

This is the first of two sub-projects. The second — reworking the Policy "Target audience"
picker into checkboxes that can target by Department, Branch, Position, and specific User
simultaneously — depends on `positionId` existing and is designed separately once this
lands.

## Data model

New `Position` model, identical shape to `Department`:

```prisma
model Position {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  status    Status   @default(ACTIVE)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  users User[]

  @@map("positions")
}
```

`User.position: String` is replaced with a required FK:

```prisma
model User {
  ...
  positionId Int
  position   Position @relation(fields: [positionId], references: [id])
  ...
}
```

(field name `position` on the relation, `positionId` as the scalar FK — same convention as
`department`/`departmentId`.)

### Migration

A plain `prisma migrate dev` schema diff can't backfill data, so this ships as a
hand-written migration (same category as this repo's other manual migrations already in
`backend/prisma/migrations/`), in three steps within one migration file:

1. `CREATE TABLE positions (...)` and `INSERT INTO positions (name) SELECT DISTINCT position FROM users` to backfill one `Position` row per distinct existing string value.
2. `ALTER TABLE users ADD COLUMN positionId INT`, then `UPDATE users u JOIN positions p ON p.name = u.position SET u.positionId = p.id` to wire every existing user to its matching row.
3. `ALTER TABLE users MODIFY positionId INT NOT NULL`, add the FK constraint, then `ALTER TABLE users DROP COLUMN position`.

Verify after running: `SELECT COUNT(*) FROM users WHERE positionId IS NULL` returns 0
before step 3 drops the old column.

## Backend

New module `backend/src/modules/positions/`, mirroring `departments` file-for-file:

- `positions.schema.ts` — `createPositionSchema { name: z.string().min(1) }`,
  `updatePositionSchema { name?: string, status?: 'ACTIVE' | 'INACTIVE' }`.
- `positions.service.ts` — `listPositions()`, `createPosition(input, actorId, ipAddress)`,
  `updatePosition(id, input, actorId, ipAddress)`, each logging via `logAction` exactly as
  `departments.service.ts` does (module: `'positions'`). No delete — status toggle only,
  matching Department/Branch.
- `positions.controller.ts` / `positions.routes.ts` — `GET /positions` open to any
  authenticated user (no `requirePermission`, matching `departmentsRouter`); `POST
  /positions` and `PATCH /positions/:id` gated on `requirePermission('users.manage')`. No
  new permission key.
- Wire `positionsRouter` into `app.ts` next to `departmentsRouter`.

### `users` module changes

- `users.schema.ts`: `position: z.string().min(1)` → `positionId: z.number().int()` in
  `createUserSchema`; same swap (optional) in `updateUserSchema`.
- `users.service.ts`: `userSelect` swaps `position: true` for
  `position: { select: { id: true, name: true } }` (matching the existing
  `department`/`branch` select shape). `createUser`/`updateUser` write `positionId:
  input.positionId` instead of `position: input.position`.

## Frontend

- New `frontend/src/pages/positions/PositionList.tsx` — a close copy of
  `DepartmentList.tsx`: search box, status filter, sortable Name/Status table, create/edit
  dialog (`name` field only), activate/deactivate toggle button. Same `useDataTable` /
  `useToast` / `getApiErrorMessage` wiring.
- `AppShell.tsx`: new nav entry `{ to: '/positions', label: 'Positions', icon: ...,
  permission: 'users.manage' }`, placed next to Departments. New route registered in
  `App.tsx` alongside `/departments`.
- `UserList.tsx`: the create/edit user dialog's Position field changes from a free-text
  `TextField` to a `Select` populated from `GET /api/positions` (same pattern the
  Department `Select` in that same dialog already uses — fetch once on mount, render
  `MenuItem` per position). The Position table column reads `user.position.name` instead
  of `user.position`. Form state field renamed `position` (string) → `positionId` (number).

## Out of scope

- The Policy Target Audience checkbox redesign (Departments/Branches/Position/Specific-user
  targeting) — separate sub-project, designed after this lands.
- Any icon choice for the Positions nav entry beyond "pick something visually distinct from
  Departments/Branches" — left to implementation.
