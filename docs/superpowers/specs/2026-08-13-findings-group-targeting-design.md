# Findings: Group Targeting Design

**Status:** Approved for planning
**Date:** 2026-08-13

## Overview

Today a `Finding` is raised against exactly one person (`personnelId`) and reviewed by exactly one Audit/Compliance officer (`assignedOfficerId`). This spec broadens who a finding can be raised against: a Department, a Branch, a Position (job title, org-wide), a specific Person, or the entire Organization. When more than one person is resolved, each targeted person gets their own independent reply/review thread and status within the *same* finding record, and the finding tracks an aggregate status across all of them.

This builds directly on top of the submit-then-review workflow already implemented in the Findings module (`FindingResponse` submitted by personnel, `FindingReview` submitted by the owning-team officer with a `VERIFIED_COMPLIANCE`/`NOT_ACCEPTABLE` verdict), including the `PENDING → COMPLIED` transition fixed earlier in this session (`backend/src/modules/findings/findings.service.ts`, `submitResponse`).

The reviewer side (`assignedOfficerId`) is out of scope — it remains a single Audit or Compliance officer, unchanged.

## Goals

- A finding can target a Department, a Branch, a Position, a specific Person, or the entire Organization — exactly one type per finding, not combinable.
- The target list is a **snapshot** resolved once at creation time (matches existing audit-record conventions in this codebase — immutable record of who was accountable when the finding was raised).
- Each targeted person has their own independent status (`PENDING` / `COMPLIED` / `VERIFIED_COMPLIANCE`) and reply/review thread within the one finding.
- Single-person findings (`targetType: USER`) behave exactly as findings do today — this is a superset, not a breaking change to the existing common case.
- A regular targeted user only ever sees their own thread. The owning-team officer sees every targeted person's thread via a person-switcher on the same detail page.

## Non-Goals

- Combinable/multi-filter targeting (e.g. "Tellers within Cash Section") — out of scope, may be revisited later.
- Live/dynamic target membership (auto-adding/removing people as department membership changes after creation) — out of scope; snapshot only.
- Broadening the reviewer (`assignedOfficerId`) side — stays a single Audit/Compliance officer.
- Notification triggers on reply/review submission — out of scope for this change; existing notification behavior (deadline-set notifies the assigned officer) is preserved as-is, not extended.

## Data Model

New enum:

```prisma
enum FindingTargetType {
  DEPARTMENT
  BRANCH
  POSITION
  USER
  ORGANIZATION
}
```

`Finding` changes:

- Remove `personnelId` (and the `personnel` relation).
- Add `targetType FindingTargetType`.
- Add `targetRefId Int?` — the Department/Branch/Position/User id when applicable (for `USER` this duplicates the sole `FindingAssignee.userId`, kept for informational/display consistency with the other target types); null only for `ORGANIZATION`.
- Add `targetLabel String` — a denormalized display snapshot (e.g. `"Cash Section"`, `"Main Branch"`, `"Teller"`, `"Jane Doe"`, `"Entire Organization"`) captured at creation time, so the finding always shows what it was raised against even if the underlying department/branch/position is later renamed or deactivated.
- `branchId` becomes optional (`Int?`). See "Branch Concerned" below.
- `status` keeps its existing `FindingStatus` type and column but its meaning becomes an aggregate, recomputed whenever any assignee's status changes: `PENDING` while any assignee is not yet `VERIFIED_COMPLIANCE`; `VERIFIED_COMPLIANCE` once every assignee is. (`COMPLIED` is never a finding-level aggregate value once there's more than one assignee — it stays meaningful only for single-assignee findings, where it's identical to that assignee's own status.)

New model:

```prisma
model FindingAssignee {
  id        Int           @id @default(autoincrement())
  findingId Int
  userId    Int
  status    FindingStatus @default(PENDING)
  createdAt DateTime      @default(now())

  finding   Finding           @relation(fields: [findingId], references: [id], onDelete: Cascade)
  user      User              @relation(fields: [userId], references: [id])
  responses FindingResponse[]

  @@unique([findingId, userId])
  @@index([findingId])
  @@index([userId])
  @@map("finding_assignees")
}
```

`FindingResponse` changes:

- Add `assigneeId Int` (required), relation to `FindingAssignee`. `submittedById` is kept as-is (redundant with `assignee.userId` in practice, but harmless and avoids an extra join for display).

`FindingReview` is unchanged in shape — it still links to a specific `FindingResponse`, and a response belongs to exactly one assignee, so "which person is being reviewed" is already implied through that chain.

### Branch Concerned

`Finding.branchId` becomes optional:

- `targetType: BRANCH` → `branchId` is set to that branch automatically (locked in the UI).
- `targetType: USER` → `branchId` defaults to that person's current branch, editable.
- `targetType: DEPARTMENT | POSITION | ORGANIZATION` → `branchId` is left null (no single branch applies).

## API

### `POST /api/findings` (create)

Request body: `personnelId` is replaced by:

```ts
target: {
  type: 'DEPARTMENT' | 'BRANCH' | 'POSITION' | 'USER' | 'ORGANIZATION'
  refId?: number // department id / branch id / position id / user id; omitted for ORGANIZATION
}
```

`branchId` becomes optional in the request (see above — required only when it can't be auto-derived, i.e. `DEPARTMENT`/`POSITION`/`ORGANIZATION` targets may omit it).

Resolution logic (server-side), scoped to `status: 'ACTIVE'` and `role.name: 'Users'` throughout, matching today's `lookupPersonnel` behavior:

- `USER`: the single user with id `refId`.
- `DEPARTMENT`: all matching users with `departmentId: refId`.
- `BRANCH`: all matching users with `branchId: refId`.
- `POSITION`: all matching users with `positionId: refId` (org-wide, not scoped to a department/branch).
- `ORGANIZATION`: all matching users.

If resolution yields zero people, reject with `400`. Otherwise, in one transaction: create the `Finding` row (with `targetType`, `targetRefId`, `targetLabel`, resolved `branchId`) and bulk-create one `FindingAssignee` per resolved user (`status: PENDING`).

Response includes the created finding plus its `assignees` (full roster — the creator is necessarily the officer/admin side, see visibility rule below).

### `GET /api/findings/:id`

Response gains `target: { type, refId, label }` and `assignees: [{ id, user: {id, fullName}, status, responses: [{..., review}] }]`.

**Visibility rule:** if the caller is the owning-team officer (or otherwise holds `findings.view.compliance`/`findings.view.audit` broad visibility), return the full `assignees` array. Otherwise (a regular targeted "Users"-role viewer), filter `assignees` down to only the row where `userId === actorId`.

### `POST /api/findings/:id/responses`

Request body unchanged (`{ note }`). The server looks up the caller's own `FindingAssignee` row for this finding (404/403 if none exists), requires that assignee's `status === 'PENDING'`, creates the `FindingResponse` linked to that assignee, and sets that assignee's `status` to `COMPLIED`. Recompute and persist the finding's aggregate `status`.

### `POST /api/findings/:id/reviews`

Request body gains `assigneeId: number` alongside the existing `{ verdict, note }`. The server verifies the caller is on the owning team, looks up that assignee's latest response, requires it be unreviewed, creates the `FindingReview`, and sets *that assignee's* status to `VERIFIED_COMPLIANCE` (verdict `VERIFIED_COMPLIANCE`) or back to `PENDING` (verdict `NOT_ACCEPTABLE`). Recompute and persist the finding's aggregate `status`.

### `PATCH /api/findings/:id/deadline`

The deadline stays a single finding-level field shared by the whole group (not per-assignee). Authorization changes from "the sole concerned personnel" to: any current assignee whose own `status === 'PENDING'` may set/update it. This is a minimal extension of the existing rule (a targeted person proposes their own target date) rather than shifting the responsibility to the officer; it can be revisited if it proves confusing in a multi-person group.

### `GET /api/findings` (list)

Each row still represents one finding. Add `target: {type, label}` and an `assigneeSummary: { total, verified }` count (e.g. renders as "3/5 Verified" for multi-person findings; omitted/redundant for single-person findings where it's always 0/1 or 1/1). The `?status=` query filter matches the aggregate `Finding.status`, unchanged.

## Permissions & Scoping

In `backend/src/modules/findings/findings.service.ts`:

- `scopeWhereForActor`: the final fallback branch (plain "Users"-role viewer, today `{ personnelId: actor.id }`) becomes `{ assignees: { some: { userId: actor.id } } }`.
- `assertInScope`: the equivalent fallback check (`finding.personnelId === actor.id`) becomes an assignee-membership check.
- Audit/Compliance broad-visibility branches (`findings.view.compliance`, `findings.view.audit`) are unchanged.

Frontend gating in `FindingDetail.tsx`:

- `canReply` keys off the *caller's own* assignee row (`assignees.find(a => a.user.id === user.id)`), requiring its `status === 'PENDING'` — never available for someone else's row, even to the officer.
- `canReview` keys off the *currently selected* assignee in the switcher (owning-team officer only, that assignee's latest response unreviewed).

## Frontend

### `FindingCreateModal.tsx`

Replace the single "Personnel" dropdown with:

1. "Target by" — radio/select: Department / Branch / Position / Specific Person / Entire Organization.
2. A second field that changes based on the choice: department picker / branch picker / position picker / person picker (today's existing personnel lookup) / nothing (Organization — show a static confirmation line instead, e.g. "This will target every active user in the organization").

"Branch Concerned" becomes optional, auto-filled and locked when Target-by is Branch, defaulted-but-editable when Target-by is Person, hidden or disabled when Target-by is Department/Position/Organization.

On success, show how many people were resolved (e.g. a success toast: "Finding created for 5 people in Cash Section").

### `FindingList.tsx`

Add a "Target" column showing `targetLabel`. For multi-person findings, show progress alongside the status chip (e.g. "PENDING · 3/5 Verified"); for single-person findings, show just the plain status chip as today.

### `FindingDetail.tsx`

- Header shows the finding code plus `targetLabel` (e.g. "Cash Section (5 people)") instead of branch + single personnel name.
- If the viewer is the owning-team officer (or admin) and `assignees.length > 1`: render a person-switcher (name + status chip per row) above the conversation area; selecting a person loads their thread (reply history + review, and the review form when applicable) below, replacing the currently-shown thread.
- Otherwise (a regular targeted user, or any single-person finding): skip the switcher and show the one relevant thread directly, exactly like today's UI.
- The reply form appears only when the *viewer's own* assignee status is `PENDING` (see Permissions above).

## Migration

Three-step migration, following the same pattern already used for the Position entity migration in this repo (`docs/superpowers/plans/2026-08-13-position-crud.md`, Tasks 1–3):

1. **Additive**: add `FindingTargetType` enum, `Finding.targetType` (nullable), `Finding.targetRefId`, `Finding.targetLabel` (nullable), make `Finding.branchId` nullable, create `FindingAssignee` table, add `FindingResponse.assigneeId` (nullable). `Finding.personnelId` stays in place, untouched, during this step.
2. **Backfill script** (`backend/prisma/backfill-finding-assignees.ts`, mirroring `backfill-positions.ts`): for every existing `Finding`, set `targetType = 'USER'`, `targetRefId = personnelId`, `targetLabel = <that user's current fullName>`; create one `FindingAssignee` row (`userId = personnelId`, `status = <the finding's current status>` — carrying it over as-is, since a single-assignee finding's aggregate status is identical to that assignee's own status); then set every existing `FindingResponse.assigneeId` to that finding's (now sole) assignee row id.
3. **Finalize**: drop `Finding.personnelId`; make `targetType`, `targetLabel` required; make `FindingResponse.assigneeId` required.

No data-value migration is needed for `Finding.status` itself — existing values (`PENDING`/`COMPLIED`/`VERIFIED_COMPLIANCE`) remain valid and correctly interpreted under the new aggregate definition for every pre-existing (single-assignee) finding.

## Testing / Verification

No test runner is configured in this repo (matches every other module) — verification is `tsc --noEmit` on both backend and frontend, direct API calls (PowerShell `Invoke-RestMethod`, following this session's pattern) for each new/changed endpoint, and manual browser verification of: creating a Department-targeted finding, submitting a reply as one of the resolved people, reviewing that reply as the owning-team officer, confirming the finding's aggregate status and the list page's progress count, and confirming a different targeted person only sees their own thread while the officer sees the full roster.
