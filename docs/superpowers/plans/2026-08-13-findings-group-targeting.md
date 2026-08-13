# Findings Group Targeting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a Finding be raised against a Department, a Branch, a Position, a specific Person, or the entire Organization — not just one person — with each targeted person getting their own independent reply/review thread and status inside the same finding.

**Architecture:** A new `FindingAssignee` join table (one row per resolved person, snapshot at creation time) carries per-person status; `Finding` gains `targetType`/`targetRefId`/`targetLabel` and drops `personnelId`; `Finding.status` becomes a cached aggregate over its assignees. Backend resolution/scoping/review logic moves from "the finding's one personnel" to "the caller's own assignee row" (reply) or "the assignee row named in the request" (review). Frontend gains a target-type picker on creation and a person-switcher on the detail page, visible only to the reviewing officer when there's more than one assignee.

**Tech Stack:** Express + Prisma (MySQL via `@prisma/adapter-mariadb`) on the backend, React + MUI on the frontend. No test runner is configured in this repo — verification throughout is `tsc --noEmit`, direct PowerShell `Invoke-RestMethod` calls, and manual browser checks, matching every other module in this codebase (Departments, Positions, the recent Policy memo fields work).

**Spec:** `docs/superpowers/specs/2026-08-13-findings-group-targeting-design.md`

## Global Constraints

- Target types are `DEPARTMENT | BRANCH | POSITION | USER | ORGANIZATION`, exactly one per finding, not combinable.
- Target resolution is a **snapshot** at creation time — no live/dynamic membership.
- A regular targeted user only ever sees their own thread; the owning-team officer sees every assignee via a person-switcher.
- Single-person findings (`targetType: USER`) must behave exactly as findings do today — this is a superset, not a breaking change.
- `branchId` on `Finding` is optional: auto-locked for `BRANCH` targets, defaulted-but-editable for `USER` targets, blank for `DEPARTMENT`/`POSITION`/`ORGANIZATION`.
- The reviewer side (`assignedOfficerId`) stays a single Audit/Compliance officer — unchanged by this plan.
- This repo commits directly to `develop` for this kind of work (no feature branch) — commit each task there as you go.

---

### Task 1: Prisma schema — additive migration (`FindingAssignee` table + nullable target columns)

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Migration: `backend/prisma/migrations/<timestamp>_add_finding_assignees/` (generated)

**Interfaces:**
- Produces: `FindingTargetType` enum, `FindingAssignee` model (`id`, `findingId`, `userId`, `status`, `createdAt`), `Finding.targetType: FindingTargetType?` / `targetRefId: Int?` / `targetLabel: String?` (all nullable in this step — Task 3 makes `targetType`/`targetLabel` required after backfill), `Finding.branchId` becomes `Int?` (permanent — not a transitional nullability), `FindingResponse.assigneeId: Int?` (nullable in this step — Task 3 makes it required). `Finding.personnelId` and its `personnel` relation are **untouched** in this step (Task 2's backfill script still reads them).

- [ ] **Step 1: Add the `FindingTargetType` enum**

In `backend/prisma/schema.prisma`, find:

```prisma
enum ReviewVerdict {
  VERIFIED_COMPLIANCE
  NOT_ACCEPTABLE
}
```

Add immediately after it:

```prisma
enum FindingTargetType {
  DEPARTMENT
  BRANCH
  POSITION
  USER
  ORGANIZATION
}
```

- [ ] **Step 2: Update the `Finding` model**

Find the `Finding` model:

```prisma
model Finding {
  id                Int               @id @default(autoincrement())
  code              String            @unique
  branchId          Int
  personnelId       Int
  description       String            @db.Text
  recommendation    String            @db.Text
  deadline          DateTime?
  policyId          Int?
  ownerTeam         FindingOwnerTeam
  assignedOfficerId Int
  status            FindingStatus     @default(PENDING)
  createdById       Int
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt

  branch          Branch          @relation(fields: [branchId], references: [id])
  personnel       User            @relation("FindingPersonnel", fields: [personnelId], references: [id])
  policy          Policy?         @relation(fields: [policyId], references: [id])
  assignedOfficer User            @relation("FindingAssignedOfficer", fields: [assignedOfficerId], references: [id])
  createdBy       User            @relation("FindingCreatedBy", fields: [createdById], references: [id])
  responses       FindingResponse[]
  reviews         FindingReview[]

  @@index([branchId])
  @@index([personnelId])
  @@index([status])
  @@index([ownerTeam])
  @@map("findings")
}
```

Replace with:

```prisma
model Finding {
  id                Int               @id @default(autoincrement())
  code              String            @unique
  branchId          Int?
  personnelId       Int
  description       String            @db.Text
  recommendation    String            @db.Text
  deadline          DateTime?
  policyId          Int?
  ownerTeam         FindingOwnerTeam
  assignedOfficerId Int
  status            FindingStatus     @default(PENDING)
  targetType        FindingTargetType?
  targetRefId       Int?
  targetLabel       String?
  createdById       Int
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt

  branch          Branch?           @relation(fields: [branchId], references: [id])
  personnel       User              @relation("FindingPersonnel", fields: [personnelId], references: [id])
  policy          Policy?           @relation(fields: [policyId], references: [id])
  assignedOfficer User              @relation("FindingAssignedOfficer", fields: [assignedOfficerId], references: [id])
  createdBy       User              @relation("FindingCreatedBy", fields: [createdById], references: [id])
  assignees       FindingAssignee[]
  responses       FindingResponse[]
  reviews         FindingReview[]

  @@index([branchId])
  @@index([personnelId])
  @@index([status])
  @@index([ownerTeam])
  @@map("findings")
}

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

- [ ] **Step 3: Add `assigneeId` to `FindingResponse`**

Find:

```prisma
model FindingResponse {
  id                   Int                       @id @default(autoincrement())
  findingId            Int
  submittedById        Int
  note                 String   @db.Text
  targetComplianceDate DateTime?
  createdAt            DateTime @default(now())

  finding     Finding                     @relation(fields: [findingId], references: [id], onDelete: Cascade)
  submittedBy User                        @relation(fields: [submittedById], references: [id])
  attachments FindingResponseAttachment[]
  review      FindingReview?

  @@index([findingId])
  @@map("finding_responses")
}
```

Replace with:

```prisma
model FindingResponse {
  id                   Int                       @id @default(autoincrement())
  findingId            Int
  assigneeId           Int?
  submittedById        Int
  note                 String   @db.Text
  targetComplianceDate DateTime?
  createdAt            DateTime @default(now())

  finding     Finding                     @relation(fields: [findingId], references: [id], onDelete: Cascade)
  assignee    FindingAssignee?            @relation(fields: [assigneeId], references: [id], onDelete: Cascade)
  submittedBy User                        @relation(fields: [submittedById], references: [id])
  attachments FindingResponseAttachment[]
  review      FindingReview?

  @@index([findingId])
  @@index([assigneeId])
  @@map("finding_responses")
}
```

- [ ] **Step 4: Add the reverse relation on `User`**

Find:

```prisma
  findingsAsPersonnel       Finding[]         @relation("FindingPersonnel")
  findingsAsAssignedOfficer Finding[]         @relation("FindingAssignedOfficer")
  findingsCreated           Finding[]         @relation("FindingCreatedBy")
  findingResponses          FindingResponse[]
  findingReviews            FindingReview[]
```

Replace with:

```prisma
  findingsAsPersonnel       Finding[]         @relation("FindingPersonnel")
  findingsAsAssignedOfficer Finding[]         @relation("FindingAssignedOfficer")
  findingsCreated           Finding[]         @relation("FindingCreatedBy")
  findingAssignments        FindingAssignee[]
  findingResponses          FindingResponse[]
  findingReviews            FindingReview[]
```

- [ ] **Step 5: Generate and run the migration**

Run from `backend/`:

```bash
npx prisma migrate dev --name add_finding_assignees
```

Expected: Prisma generates `CREATE TABLE finding_assignees (...)`, `ALTER TABLE findings ADD COLUMN targetType ..., ADD COLUMN targetRefId ..., ADD COLUMN targetLabel ..., MODIFY branchId INT NULL`, and `ALTER TABLE finding_responses ADD COLUMN assigneeId INT NULL, ADD CONSTRAINT ... FOREIGN KEY (assigneeId) REFERENCES finding_assignees(id)`. Applies cleanly — every change here is either a new nullable column/table or a loosened `NOT NULL` constraint, so there's no data-loss prompt.

- [ ] **Step 6: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: no new errors — this step only adds columns/tables and loosens `branchId`'s nullability; nothing yet reads the new fields, and no existing code assigns a non-nullable value to `branchId` in a way that would break under the wider type.

- [ ] **Step 7: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "Task 1: add FindingAssignee table and nullable Finding target columns"
```

---

### Task 2: Backfill `FindingAssignee` rows and target fields for existing findings

**Files:**
- Create: `backend/prisma/backfill-finding-assignees.ts`

**Interfaces:**
- Consumes: `Finding.personnelId` (still present from Task 1), `FindingAssignee`/`Finding.targetType`/`targetRefId`/`targetLabel`/`FindingResponse.assigneeId` from Task 1.
- Produces: every existing `Finding` has `targetType = 'USER'`, `targetRefId = <its old personnelId>`, `targetLabel = <that user's fullName>`; a `FindingAssignee` row per existing finding (`userId = personnelId`, `status = <the finding's current status>`); every existing `FindingResponse.assigneeId` set to that finding's (sole) assignee row.

- [ ] **Step 1: Write the backfill script**

Create `backend/prisma/backfill-finding-assignees.ts`, following the same shape as `backend/prisma/backfill-positions.ts`:

```typescript
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const findings = await prisma.finding.findMany({
    select: { id: true, personnelId: true, status: true },
  });

  console.log(`Found ${findings.length} findings to backfill.`);

  for (const finding of findings) {
    const personnel = await prisma.user.findUniqueOrThrow({
      where: { id: finding.personnelId },
      select: { fullName: true },
    });

    const assignee = await prisma.findingAssignee.upsert({
      where: { findingId_userId: { findingId: finding.id, userId: finding.personnelId } },
      update: { status: finding.status },
      create: { findingId: finding.id, userId: finding.personnelId, status: finding.status },
    });

    await prisma.finding.update({
      where: { id: finding.id },
      data: {
        targetType: 'USER',
        targetRefId: finding.personnelId,
        targetLabel: personnel.fullName,
      },
    });

    await prisma.findingResponse.updateMany({
      where: { findingId: finding.id },
      data: { assigneeId: assignee.id },
    });

    console.log(`  Finding ${finding.id} -> assignee ${assignee.id} (${personnel.fullName})`);
  }

  const remaining = await prisma.finding.count({ where: { targetType: null } });
  console.log(`Backfill complete. Findings still missing targetType: ${remaining}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 2: Run the backfill against the live dev DB**

Run from `backend/`:

```bash
npx tsx prisma/backfill-finding-assignees.ts
```

Expected: one line per existing finding, then `Backfill complete. Findings still missing targetType: 0`.

- [ ] **Step 3: Verify by re-running the backfill script**

The script is idempotent (`upsert` on `[findingId, userId]`, unconditional updates otherwise), so running it again is safe and doubles as verification. Run from `backend/`:

```bash
npx tsx prisma/backfill-finding-assignees.ts
```

Expected: same finding count, and the final line still reads `Findings still missing targetType: 0`.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/backfill-finding-assignees.ts
git commit -m "Task 2: backfill FindingAssignee rows and target fields from existing findings"
```

---

### Task 3: Prisma schema — finalize (`drop personnelId`, require target fields)

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Migration: `backend/prisma/migrations/<timestamp>_finalize_finding_assignees/` (generated)

**Interfaces:**
- Consumes: fully-backfilled `targetType`/`targetLabel`/`FindingAssignee` rows/`FindingResponse.assigneeId` from Task 2 (this step fails if any row is still missing them).
- Produces: `Finding.targetType: FindingTargetType` (required), `Finding.targetLabel: String` (required), `FindingResponse.assigneeId: Int` (required) — the shapes every later task's code assumes. `Finding.personnelId` and its relation are gone.

- [ ] **Step 1: Update the `Finding` model**

Find:

```prisma
  targetType        FindingTargetType?
  targetRefId       Int?
  targetLabel       String?
```

Replace with:

```prisma
  targetType        FindingTargetType
  targetRefId       Int?
  targetLabel       String
```

Find:

```prisma
  branch          Branch?           @relation(fields: [branchId], references: [id])
  personnel       User              @relation("FindingPersonnel", fields: [personnelId], references: [id])
  policy          Policy?           @relation(fields: [policyId], references: [id])
```

Replace with:

```prisma
  branch          Branch?           @relation(fields: [branchId], references: [id])
  policy          Policy?           @relation(fields: [policyId], references: [id])
```

Find:

```prisma
  id                Int               @id @default(autoincrement())
  code              String            @unique
  branchId          Int?
  personnelId       Int
  description       String            @db.Text
```

Replace with:

```prisma
  id                Int               @id @default(autoincrement())
  code              String            @unique
  branchId          Int?
  description       String            @db.Text
```

Find:

```prisma
  @@index([branchId])
  @@index([personnelId])
  @@index([status])
  @@index([ownerTeam])
  @@map("findings")
```

Replace with:

```prisma
  @@index([branchId])
  @@index([status])
  @@index([ownerTeam])
  @@map("findings")
```

- [ ] **Step 2: Update `FindingResponse.assigneeId` to required**

Find:

```prisma
  findingId            Int
  assigneeId           Int?
  submittedById        Int
```

Replace with:

```prisma
  findingId            Int
  assigneeId           Int
  submittedById        Int
```

Find:

```prisma
  finding     Finding                     @relation(fields: [findingId], references: [id], onDelete: Cascade)
  assignee    FindingAssignee?            @relation(fields: [assigneeId], references: [id], onDelete: Cascade)
```

Replace with:

```prisma
  finding     Finding                     @relation(fields: [findingId], references: [id], onDelete: Cascade)
  assignee    FindingAssignee             @relation(fields: [assigneeId], references: [id], onDelete: Cascade)
```

- [ ] **Step 3: Remove the now-unused `User.findingsAsPersonnel` relation**

Find:

```prisma
  findingsAsPersonnel       Finding[]         @relation("FindingPersonnel")
  findingsAsAssignedOfficer Finding[]         @relation("FindingAssignedOfficer")
```

Replace with:

```prisma
  findingsAsAssignedOfficer Finding[]         @relation("FindingAssignedOfficer")
```

- [ ] **Step 4: Generate and run the migration**

Run from `backend/`:

```bash
npx prisma migrate dev --name finalize_finding_assignees
```

Expected: Prisma generates `ALTER TABLE findings DROP COLUMN personnelId, MODIFY targetType ... NOT NULL, MODIFY targetLabel VARCHAR(191) NOT NULL` and `ALTER TABLE finding_responses MODIFY assigneeId INT NOT NULL`. If Prisma warns about dropping `personnelId` or tightening these columns to `NOT NULL`, that's expected and safe — Task 2 already backfilled every row.

- [ ] **Step 5: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: errors in `src/modules/findings/findings.schema.ts` and `src/modules/findings/findings.service.ts` (both still reference `personnelId`/`finding.personnel`) — fixed in Tasks 4–5. Confirm no *other* files have new errors from this schema change.

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "Task 3: require Finding target fields and drop legacy personnelId"
```

---

### Task 4: Backend — `findings.schema.ts` target validation

**Files:**
- Modify: `backend/src/modules/findings/findings.schema.ts`

**Interfaces:**
- Produces: `FindingTarget` type (`{ type: FindingTargetType, refId?: number }`), `CreateFindingInput.target: FindingTarget` (replacing `personnelId`), `CreateFindingInput.branchId?: number` (now optional), `SubmitReviewInput.assigneeId: number` (new) — the shapes Task 5's service functions and Task 9/11's frontend calls use.

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `backend/src/modules/findings/findings.schema.ts` with:

```typescript
import { z } from 'zod';

const ownerTeamSchema = z.enum(['AUDIT', 'COMPLIANCE']);
const findingStatusSchema = z.enum(['PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE']);
const reviewVerdictSchema = z.enum(['VERIFIED_COMPLIANCE', 'NOT_ACCEPTABLE']);
const findingTargetTypeSchema = z.enum(['DEPARTMENT', 'BRANCH', 'POSITION', 'USER', 'ORGANIZATION']);

const findingTargetSchema = z.object({
  type: findingTargetTypeSchema,
  refId: z.number().int().optional(),
});

export const createFindingSchema = z.object({
  branchId: z.number().int().optional(),
  target: findingTargetSchema,
  description: z.string().min(1),
  recommendation: z.string().min(1),
  policyId: z.number().int().optional(),
  ownerTeam: ownerTeamSchema,
  assignedOfficerId: z.number().int(),
});

export const updateFindingSchema = z.object({
  description: z.string().min(1).optional(),
  recommendation: z.string().min(1).optional(),
  policyId: z.number().int().nullable().optional(),
});

export const setFindingDeadlineSchema = z.object({
  deadline: z.coerce.date(),
});

export const submitResponseSchema = z.object({
  note: z.string().min(1),
});

export const submitReviewSchema = z.object({
  assigneeId: z.number().int(),
  verdict: reviewVerdictSchema,
  note: z.string().min(1),
});

export const listFindingsQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
  status: findingStatusSchema.optional(),
});

export const lookupPersonnelQuerySchema = z.object({
  branchId: z.coerce.number().int().optional(),
});

export const lookupOfficersQuerySchema = z.object({
  team: ownerTeamSchema,
});

export type FindingTargetType = z.infer<typeof findingTargetTypeSchema>;
export type FindingTarget = z.infer<typeof findingTargetSchema>;
export type CreateFindingInput = z.infer<typeof createFindingSchema>;
export type UpdateFindingInput = z.infer<typeof updateFindingSchema>;
export type SetFindingDeadlineInput = z.infer<typeof setFindingDeadlineSchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;
export type ListFindingsQuery = z.infer<typeof listFindingsQuerySchema>;
export type LookupPersonnelQuery = z.infer<typeof lookupPersonnelQuerySchema>;
export type LookupOfficersQuery = z.infer<typeof lookupOfficersQuerySchema>;
```

- [ ] **Step 2: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: errors now concentrated in `src/modules/findings/findings.service.ts` (still uses the old `personnelId`-based schema shapes) — fixed in Task 5. No errors in `findings.schema.ts` itself or in `findings.controller.ts` (it just passes `parsed.data` through, untyped against the specific shape).

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/findings/findings.schema.ts
git commit -m "Task 4: add target validation to findings schema"
```

---

### Task 5: Backend — `findings.service.ts` group-targeting logic

**Files:**
- Modify: `backend/src/modules/findings/findings.service.ts`

**Interfaces:**
- Consumes: `FindingTarget`/`CreateFindingInput`/`SubmitReviewInput` from Task 4; `FindingAssignee`/`Finding.targetType` etc. from Task 3.
- Produces: `createFinding` accepting `target` instead of `personnelId`; `submitResponse`/`submitReview`/`setFindingDeadline` operating on the caller's/named assignee; `getFinding`/`listFindings` returning `target: {type, refId, label}` plus `assignees`/`assigneeSummary` — the shapes Task 8's frontend types and Tasks 9–11's components consume.

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `backend/src/modules/findings/findings.service.ts` with:

```typescript
import fs from 'node:fs';
import path from 'node:path';
import type { FindingOwnerTeam, FindingTargetType, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import { notifyUsers } from '../notifications/notifications.service.js';
import { FINDING_UPLOAD_ROOT } from '../../middleware/upload.js';
import type {
  CreateFindingInput,
  UpdateFindingInput,
  SetFindingDeadlineInput,
  SubmitResponseInput,
  SubmitReviewInput,
  ListFindingsQuery,
  FindingTarget,
} from './findings.schema.js';

export class FindingServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
};

interface ActorContext {
  id: number;
  roleName: string;
  permissionKeys: string[];
}

async function getActorContext(actorId: number): Promise<ActorContext> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actorId },
    select: {
      id: true,
      role: {
        select: {
          name: true,
          rolePermissions: { select: { permission: { select: { key: true } } } },
        },
      },
    },
  });
  return {
    id: user.id,
    roleName: user.role.name,
    permissionKeys: user.role.rolePermissions.map((rp) => rp.permission.key),
  };
}

function scopeWhereForActor(actor: ActorContext) {
  if (actor.permissionKeys.includes('findings.view.compliance')) return {};
  if (actor.permissionKeys.includes('findings.view.audit')) return { ownerTeam: 'AUDIT' as const };
  return { assignees: { some: { userId: actor.id } } };
}

function hasBroadVisibility(finding: { ownerTeam: FindingOwnerTeam }, actor: ActorContext): boolean {
  if (actor.permissionKeys.includes('findings.view.compliance')) return true;
  if (actor.permissionKeys.includes('findings.view.audit') && finding.ownerTeam === 'AUDIT') return true;
  return false;
}

function assertInScope(
  finding: { ownerTeam: FindingOwnerTeam; assignees: { user: { id: number } }[] },
  actor: ActorContext
): void {
  if (hasBroadVisibility(finding, actor)) return;
  if (finding.assignees.some((a) => a.user.id === actor.id)) return;
  throw new FindingServiceError('Finding not found', 404);
}

function toTargetDto(finding: { targetType: FindingTargetType; targetRefId: number | null; targetLabel: string }) {
  return { type: finding.targetType, refId: finding.targetRefId, label: finding.targetLabel };
}

const ELIGIBLE_TARGET_USER_WHERE = { status: 'ACTIVE' as const, role: { name: 'Users' } };

async function resolveTargetUsers(target: FindingTarget): Promise<{ userIds: number[]; label: string }> {
  if (target.type === 'USER') {
    if (target.refId === undefined) {
      throw new FindingServiceError('A specific person must be selected for this target type', 400);
    }
    const user = await prisma.user.findFirst({ where: { ...ELIGIBLE_TARGET_USER_WHERE, id: target.refId } });
    if (!user) throw new FindingServiceError('Selected person is not an eligible target', 400);
    return { userIds: [user.id], label: user.fullName };
  }

  if (target.type === 'DEPARTMENT') {
    if (target.refId === undefined) throw new FindingServiceError('A department must be selected', 400);
    const department = await prisma.department.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, departmentId: target.refId } });
    return { userIds: users.map((u) => u.id), label: department.name };
  }

  if (target.type === 'BRANCH') {
    if (target.refId === undefined) throw new FindingServiceError('A branch must be selected', 400);
    const branch = await prisma.branch.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, branchId: target.refId } });
    return { userIds: users.map((u) => u.id), label: branch.branchName };
  }

  if (target.type === 'POSITION') {
    if (target.refId === undefined) throw new FindingServiceError('A position must be selected', 400);
    const position = await prisma.position.findUniqueOrThrow({ where: { id: target.refId } });
    const users = await prisma.user.findMany({ where: { ...ELIGIBLE_TARGET_USER_WHERE, positionId: target.refId } });
    return { userIds: users.map((u) => u.id), label: position.name };
  }

  const users = await prisma.user.findMany({ where: ELIGIBLE_TARGET_USER_WHERE });
  return { userIds: users.map((u) => u.id), label: 'Entire Organization' };
}

async function recomputeFindingStatus(tx: Prisma.TransactionClient, findingId: number): Promise<void> {
  const assignees = await tx.findingAssignee.findMany({ where: { findingId }, select: { status: true } });
  const allVerified = assignees.every((a) => a.status === 'VERIFIED_COMPLIANCE');
  await tx.finding.update({
    where: { id: findingId },
    data: { status: allVerified ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
  });
}

const findingAssigneeSelect = {
  id: true,
  status: true,
  user: { select: { id: true, fullName: true } },
  responses: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      note: true,
      targetComplianceDate: true,
      createdAt: true,
      submittedBy: { select: { id: true, fullName: true } },
      attachments: {
        select: { id: true, fileName: true, fileSize: true, mimeType: true, uploadedAt: true },
      },
      review: {
        select: {
          id: true,
          verdict: true,
          note: true,
          createdAt: true,
          reviewedBy: { select: { id: true, fullName: true } },
        },
      },
    },
  },
} as const;

const findingSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  targetType: true,
  targetRefId: true,
  targetLabel: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  assignees: { orderBy: { createdAt: 'asc' as const }, select: findingAssigneeSelect },
} as const;

const findingListSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  targetType: true,
  targetRefId: true,
  targetLabel: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  assignees: { select: { status: true } },
} as const;

async function nextFindingCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `FND-${year}-`;
  const count = await prisma.finding.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, '0')}`;
}

export async function listFindings(actorId: number, query: ListFindingsQuery) {
  const actor = await getActorContext(actorId);
  const findings = await prisma.finding.findMany({
    where: { ...scopeWhereForActor(actor), branchId: query.branchId, status: query.status },
    select: findingListSelect,
    orderBy: { createdAt: 'desc' },
  });
  return findings.map(({ targetType, targetRefId, targetLabel, assignees, ...rest }) => ({
    ...rest,
    target: toTargetDto({ targetType, targetRefId, targetLabel }),
    assigneeSummary: {
      total: assignees.length,
      verified: assignees.filter((a) => a.status === 'VERIFIED_COMPLIANCE').length,
    },
  }));
}

export async function getFinding(id: number, actorId: number) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id }, select: findingSelect });
  assertInScope(finding, actor);

  const { targetType, targetRefId, targetLabel, assignees, ...rest } = finding;
  const visibleAssignees = hasBroadVisibility(finding, actor)
    ? assignees
    : assignees.filter((a) => a.user.id === actor.id);

  return { ...rest, target: toTargetDto({ targetType, targetRefId, targetLabel }), assignees: visibleAssignees };
}

export async function createFinding(input: CreateFindingInput, actorId: number, ipAddress: string | null) {
  const assignedOfficer = await prisma.user.findUniqueOrThrow({
    where: { id: input.assignedOfficerId },
    select: { role: { select: { name: true } } },
  });
  if (assignedOfficer.role.name !== OWNER_TEAM_ROLE_NAME[input.ownerTeam]) {
    throw new FindingServiceError(
      `Assigned officer must hold the ${OWNER_TEAM_ROLE_NAME[input.ownerTeam]} role`,
      400
    );
  }

  const { userIds, label } = await resolveTargetUsers(input.target);
  if (userIds.length === 0) {
    throw new FindingServiceError('No eligible people were found for this target', 400);
  }

  let branchId = input.branchId ?? null;
  if (input.target.type === 'BRANCH') {
    branchId = input.target.refId ?? null;
  } else if (input.target.type === 'USER' && branchId === null) {
    const targetUser = await prisma.user.findUniqueOrThrow({
      where: { id: userIds[0] },
      select: { branchId: true },
    });
    branchId = targetUser.branchId;
  }

  const code = await nextFindingCode();
  const finding = await prisma.$transaction(async (tx) => {
    const created = await tx.finding.create({
      data: {
        code,
        branchId,
        description: input.description,
        recommendation: input.recommendation,
        policyId: input.policyId ?? null,
        ownerTeam: input.ownerTeam,
        assignedOfficerId: input.assignedOfficerId,
        createdById: actorId,
        targetType: input.target.type,
        targetRefId: input.target.refId ?? null,
        targetLabel: label,
      },
    });
    await tx.findingAssignee.createMany({
      data: userIds.map((userId) => ({ findingId: created.id, userId })),
    });
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'CREATE',
    recordId: String(finding.id),
    description: `Created finding ${finding.code} targeting ${label} (${userIds.length} ${userIds.length === 1 ? 'person' : 'people'})`,
    newValue: finding,
    ipAddress,
  });

  // Deliberately bypasses assertInScope (unlike getFinding): the creator must always
  // see the finding they just made in full, even if their own role's broad-visibility
  // rule wouldn't otherwise cover this finding's ownerTeam (e.g. an Audit-role actor,
  // who holds `findings.create`, creating a Compliance-owned finding for someone else).
  const created = await prisma.finding.findUniqueOrThrow({ where: { id: finding.id }, select: findingSelect });
  const { targetType, targetRefId, targetLabel, assignees, ...rest } = created;
  return { ...rest, target: toTargetDto({ targetType, targetRefId, targetLabel }), assignees };
}

export async function updateFinding(
  id: number,
  input: UpdateFindingInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.finding.findUniqueOrThrow({ where: { id } });
  if (existing.assignedOfficerId !== actorId) {
    throw new FindingServiceError('Only the assigned officer can edit this finding', 403);
  }
  if (existing.status !== 'PENDING') {
    throw new FindingServiceError('Finding can only be edited while status is PENDING', 409);
  }

  const finding = await prisma.finding.update({
    where: { id },
    data: {
      description: input.description,
      recommendation: input.recommendation,
      policyId: input.policyId,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'UPDATE',
    recordId: String(id),
    description: `Updated finding ${finding.code}`,
    oldValue: existing,
    newValue: finding,
    ipAddress,
  });

  return getFinding(id, actorId);
}

export async function setFindingDeadline(
  id: number,
  input: SetFindingDeadlineInput,
  actorId: number,
  ipAddress: string | null
) {
  const existing = await prisma.finding.findUniqueOrThrow({ where: { id } });
  const assignee = await prisma.findingAssignee.findUnique({
    where: { findingId_userId: { findingId: id, userId: actorId } },
  });
  if (!assignee) {
    throw new FindingServiceError('Only a targeted recipient can set the deadline', 403);
  }
  if (assignee.status !== 'PENDING') {
    throw new FindingServiceError('Deadline can only be set while your status is PENDING', 409);
  }

  const finding = await prisma.finding.update({ where: { id }, data: { deadline: input.deadline } });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'DEADLINE_SET',
    recordId: String(id),
    description: `Set deadline for finding ${finding.code} to ${finding.deadline?.toISOString() ?? ''}`,
    oldValue: existing,
    newValue: finding,
    ipAddress,
  });

  await notifyUsers({
    userIds: [finding.assignedOfficerId].filter((userId) => userId !== actorId),
    type: 'FINDING_DEADLINE_SET',
    message: `Deadline for finding ${finding.code} was set to ${finding.deadline?.toLocaleDateString()}`,
    link: `/findings/${finding.id}`,
  });

  return getFinding(id, actorId);
}

export async function submitResponse(
  findingId: number,
  input: SubmitResponseInput,
  actorId: number,
  ipAddress: string | null
) {
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  const assignee = await prisma.findingAssignee.findUnique({
    where: { findingId_userId: { findingId, userId: actorId } },
  });
  if (!assignee) {
    throw new FindingServiceError('You are not a targeted recipient of this finding', 403);
  }
  if (assignee.status !== 'PENDING') {
    throw new FindingServiceError('A reply can only be submitted while your status is PENDING', 409);
  }

  const response = await prisma.$transaction(async (tx) => {
    const created = await tx.findingResponse.create({
      data: {
        findingId,
        assigneeId: assignee.id,
        submittedById: actorId,
        note: input.note,
      },
    });
    await tx.findingAssignee.update({ where: { id: assignee.id }, data: { status: 'COMPLIED' } });
    await recomputeFindingStatus(tx, findingId);
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_SUBMIT',
    recordId: String(findingId),
    description: `Submitted a reply to finding ${finding.code}`,
    newValue: response,
    ipAddress,
  });

  return response;
}

interface UploadedFile {
  originalname: string;
  filename: string;
  size: number;
  mimetype: string;
}

export async function addResponseAttachment(
  findingId: number,
  responseId: number,
  file: UploadedFile,
  actorId: number,
  ipAddress: string | null
) {
  const uploadedFilePath = path.join(FINDING_UPLOAD_ROOT, String(findingId), String(responseId), file.filename);
  const response = await prisma.findingResponse.findUniqueOrThrow({ where: { id: responseId } });
  if (response.findingId !== findingId) {
    fs.unlinkSync(uploadedFilePath);
    throw new FindingServiceError('Response does not belong to this finding', 404);
  }
  if (response.submittedById !== actorId) {
    fs.unlinkSync(uploadedFilePath);
    throw new FindingServiceError('Only the reply author can attach files to it', 403);
  }

  const attachment = await prisma.findingResponseAttachment.create({
    data: {
      responseId,
      fileName: file.originalname,
      fileUrl: path.join(String(findingId), String(responseId), file.filename),
      fileSize: file.size,
      mimeType: file.mimetype,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_ATTACHMENT_UPLOAD',
    recordId: String(findingId),
    description: `Uploaded attachment "${file.originalname}" to a reply on finding ${findingId}`,
    ipAddress,
  });

  return attachment;
}

export async function getResponseAttachmentForDownload(
  findingId: number,
  responseId: number,
  attachmentId: number
) {
  const [response, attachment] = await Promise.all([
    prisma.findingResponse.findUniqueOrThrow({ where: { id: responseId } }),
    prisma.findingResponseAttachment.findUniqueOrThrow({ where: { id: attachmentId } }),
  ]);
  if (response.findingId !== findingId || attachment.responseId !== responseId) {
    throw new FindingServiceError('Attachment does not belong to this finding', 404);
  }

  const absolutePath = path.join(FINDING_UPLOAD_ROOT, attachment.fileUrl);
  if (!fs.existsSync(absolutePath)) {
    throw new FindingServiceError('Attachment file is missing on disk', 404);
  }

  return { attachment, absolutePath };
}

export async function submitReview(
  findingId: number,
  input: SubmitReviewInput,
  actorId: number,
  ipAddress: string | null
) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (actor.roleName !== OWNER_TEAM_ROLE_NAME[finding.ownerTeam]) {
    throw new FindingServiceError('Only an officer on the owning team can review this finding', 403);
  }

  const assignee = await prisma.findingAssignee.findUnique({ where: { id: input.assigneeId } });
  if (!assignee || assignee.findingId !== findingId) {
    throw new FindingServiceError('That person is not a targeted recipient of this finding', 404);
  }
  if (assignee.status !== 'PENDING' && assignee.status !== 'COMPLIED') {
    throw new FindingServiceError('This person can only be reviewed while awaiting a verdict', 409);
  }

  const latestResponse = await prisma.findingResponse.findFirst({
    where: { assigneeId: assignee.id },
    orderBy: { createdAt: 'desc' },
    include: { review: true },
  });
  if (!latestResponse) {
    throw new FindingServiceError('This person has no reply to review yet', 409);
  }
  if (latestResponse.review) {
    throw new FindingServiceError('This reply has already been reviewed', 409);
  }

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.findingReview.create({
      data: {
        findingId,
        findingResponseId: latestResponse.id,
        reviewedById: actorId,
        verdict: input.verdict,
        note: input.note,
      },
    });
    await tx.findingAssignee.update({
      where: { id: assignee.id },
      data: { status: input.verdict === 'VERIFIED_COMPLIANCE' ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
    });
    await recomputeFindingStatus(tx, findingId);
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'REVIEW',
    recordId: String(findingId),
    description: `Reviewed finding ${finding.code} for assignee ${assignee.id} as ${input.verdict}`,
    newValue: review,
    ipAddress,
  });

  return review;
}

const personnelLookupSelect = {
  id: true,
  fullName: true,
  branch: { select: { id: true, branchName: true } },
} as const;

export function lookupPersonnel(branchId?: number) {
  return prisma.user.findMany({
    where: { status: 'ACTIVE', role: { name: 'Users' }, branchId },
    select: personnelLookupSelect,
    orderBy: { fullName: 'asc' },
  });
}

export function lookupOfficers(team: FindingOwnerTeam) {
  return prisma.user.findMany({
    where: { status: 'ACTIVE', role: { name: OWNER_TEAM_ROLE_NAME[team] } },
    select: { id: true, fullName: true },
    orderBy: { fullName: 'asc' },
  });
}
```

- [ ] **Step 2: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: no errors anywhere in `backend/src/`.

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/findings/findings.service.ts
git commit -m "Task 5: rewrite findings service for group targeting"
```

---

### Task 6: Backend — manual verification of group targeting end-to-end

**Files:** none (verification only — no commit at the end of this task).

**Interfaces:**
- Consumes: everything from Tasks 1–5.

This task creates its own throwaway fixtures (a department, two "Users"-role people, one Audit officer, all with known passwords) so it doesn't depend on any pre-existing account's password. Start the backend dev server first if it isn't running (check `Get-NetTCPConnection -LocalPort 4000` for a collision per this repo's known quirk).

- [ ] **Step 1: Create fixtures and the group finding**

Run from anywhere, using PowerShell:

```powershell
$admin = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -Uri "http://localhost:4000/api/auth/login" -Method Post -Body (@{ email = "admin@grc.local"; password = "Admin@12345" } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin -UseBasicParsing | Out-Null

$dept = Invoke-RestMethod -Uri "http://localhost:4000/api/departments" -Method Post -Body (@{ name = "Group-Target Verification Dept" } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin
$roles = Invoke-RestMethod -Uri "http://localhost:4000/api/roles" -WebSession $admin
$usersRole = $roles | Where-Object { $_.name -eq 'Users' } | Select-Object -First 1
$auditRole = $roles | Where-Object { $_.name -eq 'Audit' } | Select-Object -First 1
$positions = Invoke-RestMethod -Uri "http://localhost:4000/api/positions" -WebSession $admin
$pos = $positions[0]

$p1 = Invoke-RestMethod -Uri "http://localhost:4000/api/users" -Method Post -Body (@{
  fullName = "Group Verify Person One"; email = "group-verify-1@grc.local"; password = "Verify@12345"
  positionId = $pos.id; departmentId = $dept.id; roleId = $usersRole.id
} | ConvertTo-Json) -ContentType "application/json" -WebSession $admin

$p2 = Invoke-RestMethod -Uri "http://localhost:4000/api/users" -Method Post -Body (@{
  fullName = "Group Verify Person Two"; email = "group-verify-2@grc.local"; password = "Verify@12345"
  positionId = $pos.id; departmentId = $dept.id; roleId = $usersRole.id
} | ConvertTo-Json) -ContentType "application/json" -WebSession $admin

$officer = Invoke-RestMethod -Uri "http://localhost:4000/api/users" -Method Post -Body (@{
  fullName = "Group Verify Officer"; email = "group-verify-officer@grc.local"; password = "Verify@12345"
  positionId = $pos.id; departmentId = $dept.id; roleId = $auditRole.id
} | ConvertTo-Json) -ContentType "application/json" -WebSession $admin

$finding = Invoke-RestMethod -Uri "http://localhost:4000/api/findings" -Method Post -Body (@{
  target = @{ type = "DEPARTMENT"; refId = $dept.id }
  description = "Group targeting verification finding"
  recommendation = "N/A - test"
  ownerTeam = "AUDIT"
  assignedOfficerId = $officer.id
} | ConvertTo-Json) -ContentType "application/json" -WebSession $admin

"finding=$($finding.id) target=$($finding.target.type)/$($finding.target.label) branchId=$($finding.branch) assignees=$($finding.assignees.Count) status=$($finding.status)"
$finding.assignees | ForEach-Object { "  assignee $($_.id) -> $($_.user.fullName) status=$($_.status)" }
```

Expected: `assignees=2`, `status=PENDING`, `target=DEPARTMENT/Group-Target Verification Dept`, `branch` is `null` (no single branch applies to a Department target), and both assignees print with `status=PENDING`.

- [ ] **Step 2: Person One replies, gets verified**

```powershell
$s1 = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -Uri "http://localhost:4000/api/auth/login" -Method Post -Body (@{ email = "group-verify-1@grc.local"; password = "Verify@12345" } | ConvertTo-Json) -ContentType "application/json" -WebSession $s1 -UseBasicParsing | Out-Null
Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/responses" -Method Post -Body (@{ note = "Person One's reply" } | ConvertTo-Json) -ContentType "application/json" -WebSession $s1 | Out-Null

$afterReply1 = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $s1
"Person One's own view: assignees=$($afterReply1.assignees.Count) myStatus=$($afterReply1.assignees[0].status)"

$sOfficer = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -Uri "http://localhost:4000/api/auth/login" -Method Post -Body (@{ email = "group-verify-officer@grc.local"; password = "Verify@12345" } | ConvertTo-Json) -ContentType "application/json" -WebSession $sOfficer -UseBasicParsing | Out-Null
$asOfficer = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
"Officer's view: assignees=$($asOfficer.assignees.Count) statuses=$($asOfficer.assignees.status -join ',')"

$p1Assignee = $asOfficer.assignees | Where-Object { $_.user.id -eq $p1.id }
Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/reviews" -Method Post -Body (@{
  assigneeId = $p1Assignee.id; verdict = "VERIFIED_COMPLIANCE"; note = "Looks good"
} | ConvertTo-Json) -ContentType "application/json" -WebSession $sOfficer | Out-Null

$afterReview1 = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
"After reviewing Person One: aggregate status=$($afterReview1.status) statuses=$($afterReview1.assignees.status -join ',')"
```

Expected: Person One's own view shows exactly `assignees=1` (own-thread-only visibility), `myStatus=COMPLIED`. The officer's view shows `assignees=2` (full roster) with statuses `COMPLIED,PENDING`. After reviewing Person One as `VERIFIED_COMPLIANCE`, the aggregate finding `status` is still `PENDING` (Person Two hasn't finished yet), with per-assignee statuses `VERIFIED_COMPLIANCE,PENDING`.

- [ ] **Step 3: Person Two goes through a reject-then-accept cycle, finding reaches full aggregate Verified**

```powershell
$s2 = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -Uri "http://localhost:4000/api/auth/login" -Method Post -Body (@{ email = "group-verify-2@grc.local"; password = "Verify@12345" } | ConvertTo-Json) -ContentType "application/json" -WebSession $s2 -UseBasicParsing | Out-Null
Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/responses" -Method Post -Body (@{ note = "Person Two's first reply" } | ConvertTo-Json) -ContentType "application/json" -WebSession $s2 | Out-Null

$asOfficer2 = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
$p2Assignee = $asOfficer2.assignees | Where-Object { $_.user.id -eq $p2.id }
Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/reviews" -Method Post -Body (@{
  assigneeId = $p2Assignee.id; verdict = "NOT_ACCEPTABLE"; note = "Needs more detail"
} | ConvertTo-Json) -ContentType "application/json" -WebSession $sOfficer | Out-Null

$afterReject = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
"After rejecting Person Two: aggregate status=$($afterReject.status) statuses=$($afterReject.assignees.status -join ',')"

Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/responses" -Method Post -Body (@{ note = "Person Two's corrected reply" } | ConvertTo-Json) -ContentType "application/json" -WebSession $s2 | Out-Null
$asOfficer3 = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
$p2AssigneeAgain = $asOfficer3.assignees | Where-Object { $_.user.id -eq $p2.id }
Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)/reviews" -Method Post -Body (@{
  assigneeId = $p2AssigneeAgain.id; verdict = "VERIFIED_COMPLIANCE"; note = "Now looks good"
} | ConvertTo-Json) -ContentType "application/json" -WebSession $sOfficer | Out-Null

$final = Invoke-RestMethod -Uri "http://localhost:4000/api/findings/$($finding.id)" -WebSession $sOfficer
"Final: aggregate status=$($final.status) statuses=$($final.assignees.status -join ',')"

$list = Invoke-RestMethod -Uri "http://localhost:4000/api/findings" -WebSession $sOfficer
$listRow = $list | Where-Object { $_.id -eq $finding.id }
"List row: target=$($listRow.target.label) summary=$($listRow.assigneeSummary.verified)/$($listRow.assigneeSummary.total)"
```

Expected: after rejecting Person Two, aggregate `status=PENDING` with statuses `VERIFIED_COMPLIANCE,PENDING`. After the corrected reply is verified, the final aggregate `status=VERIFIED_COMPLIANCE` with statuses `VERIFIED_COMPLIANCE,VERIFIED_COMPLIANCE`, and the list row shows `summary=2/2`.

- [ ] **Step 4: Clean up the throwaway fixtures**

No hard-delete endpoints exist for any of these (matches every other module in this repo) — deactivate instead, leaving them `INACTIVE` like other test/demo rows already in this shared dev DB:

```powershell
Invoke-RestMethod -Uri "http://localhost:4000/api/users/$($p1.id)/status" -Method Patch -Body (@{ status = 'INACTIVE' } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin | Out-Null
Invoke-RestMethod -Uri "http://localhost:4000/api/users/$($p2.id)/status" -Method Patch -Body (@{ status = 'INACTIVE' } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin | Out-Null
Invoke-RestMethod -Uri "http://localhost:4000/api/users/$($officer.id)/status" -Method Patch -Body (@{ status = 'INACTIVE' } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin | Out-Null
Invoke-RestMethod -Uri "http://localhost:4000/api/departments/$($dept.id)" -Method Patch -Body (@{ status = 'INACTIVE' } | ConvertTo-Json) -ContentType "application/json" -WebSession $admin | Out-Null
```

No commit for this task — it's verification only, nothing to check in.

---

### Task 7: Frontend — `types.ts` target and assignee shapes

**Files:**
- Modify: `frontend/src/pages/findings/types.ts`

**Interfaces:**
- Produces: `FindingTargetType`, `FindingTarget`, `FindingAssignee`, `Finding.target`/`Finding.assignees` (replacing `Finding.personnel`), `FindingListItem` (replacing `assignees` with `assigneeSummary`) — the shapes Tasks 8–10's components consume.

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `frontend/src/pages/findings/types.ts` with:

```typescript
export type FindingOwnerTeam = 'AUDIT' | 'COMPLIANCE'
export type FindingStatus = 'PENDING' | 'COMPLIED' | 'VERIFIED_COMPLIANCE'
export type ReviewVerdict = 'VERIFIED_COMPLIANCE' | 'NOT_ACCEPTABLE'
export type FindingTargetType = 'DEPARTMENT' | 'BRANCH' | 'POSITION' | 'USER' | 'ORGANIZATION'

export interface FindingTarget {
  type: FindingTargetType
  refId: number | null
  label: string
}

export interface FindingResponseAttachment {
  id: number
  fileName: string
  fileSize: number | null
  mimeType: string | null
  uploadedAt: string
}

export interface FindingReview {
  id: number
  verdict: ReviewVerdict
  note: string
  createdAt: string
  reviewedBy: { id: number; fullName: string }
}

export interface FindingResponse {
  id: number
  note: string
  targetComplianceDate: string | null
  createdAt: string
  submittedBy: { id: number; fullName: string }
  attachments: FindingResponseAttachment[]
  review: FindingReview | null
}

export interface FindingAssignee {
  id: number
  status: FindingStatus
  user: { id: number; fullName: string }
  responses: FindingResponse[]
}

export interface FindingAssigneeSummary {
  total: number
  verified: number
}

export interface Finding {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string | null
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  target: FindingTarget
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string } | null
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  assignees: FindingAssignee[]
}

export interface FindingListItem {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string | null
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  target: FindingTarget
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string } | null
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  assigneeSummary: FindingAssigneeSummary
}

export interface PersonnelOption {
  id: number
  fullName: string
  branch: { id: number; branchName: string } | null
}

export interface OfficerOption {
  id: number
  fullName: string
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/findings/types.ts
git commit -m "Task 7: add target and assignee types for group-targeted findings"
```

Note: this introduces expected `tsc` errors in `FindingCreateModal.tsx`, `FindingList.tsx`, and `FindingDetail.tsx` (they still reference the old `personnel`/`responses`-on-`Finding` shape) — fixed in Tasks 8–10. No need to run `tsc` after this task specifically; Task 10 verifies the whole frontend compiles clean.

---

### Task 8: Frontend — `FindingCreateModal.tsx` target-by picker

**Files:**
- Modify: `frontend/src/pages/findings/FindingCreateModal.tsx`

**Interfaces:**
- Consumes: `FindingTargetType`/`Finding` from Task 7; `GET /api/departments`, `GET /api/branches`, `GET /api/positions` (all open to any authenticated user, no new backend permission needed — confirmed against `departments.routes.ts`/`branches.routes.ts`/`positions.routes.ts`), `POST /api/findings` with `target` from Task 5.

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `frontend/src/pages/findings/FindingCreateModal.tsx` with:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, FindingTargetType, OfficerOption, PersonnelOption } from './types'

interface BranchOption {
  id: number
  branchName: string
}

interface PolicyOption {
  id: number
  title: string
  status: string
}

interface NamedOption {
  id: number
  name: string
}

const emptyForm = {
  branchId: '',
  targetType: 'USER' as FindingTargetType,
  targetRefId: '',
  description: '',
  recommendation: '',
  policyId: '',
  ownerTeam: 'AUDIT' as FindingOwnerTeam,
  assignedOfficerId: '',
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', mb: 1.5 }}
    >
      {children}
    </Typography>
  )
}

const TARGET_TYPE_OPTIONS: { value: FindingTargetType; label: string }[] = [
  { value: 'DEPARTMENT', label: 'Department' },
  { value: 'BRANCH', label: 'Branch' },
  { value: 'POSITION', label: 'Position' },
  { value: 'USER', label: 'Specific Person' },
  { value: 'ORGANIZATION', label: 'Entire Organization' },
]

interface FindingCreateModalProps {
  open: boolean
  onClose: () => void
}

export function FindingCreateModal({ open, onClose }: FindingCreateModalProps) {
  const navigate = useNavigate()
  const { showSuccess } = useToast()

  const [branches, setBranches] = useState<BranchOption[]>([])
  const [departments, setDepartments] = useState<NamedOption[]>([])
  const [positions, setPositions] = useState<NamedOption[]>([])
  const [policies, setPolicies] = useState<PolicyOption[]>([])
  const [personnel, setPersonnel] = useState<PersonnelOption[]>([])
  const [officers, setOfficers] = useState<OfficerOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(emptyForm)
    setError(null)

    async function loadReferenceData(): Promise<void> {
      const [branchesRes, departmentsRes, positionsRes, policiesRes, personnelRes] = await Promise.all([
        api.get<BranchOption[]>('/api/branches'),
        api.get<NamedOption[]>('/api/departments'),
        api.get<NamedOption[]>('/api/positions'),
        api.get<PolicyOption[]>('/api/policies'),
        api.get<PersonnelOption[]>('/api/findings/lookup/personnel'),
      ])
      setBranches(branchesRes.data)
      setDepartments(departmentsRes.data)
      setPositions(positionsRes.data)
      setPolicies(policiesRes.data.filter((p) => p.status === 'PUBLISHED'))
      setPersonnel(personnelRes.data)
    }
    void loadReferenceData()
  }, [open])

  useEffect(() => {
    if (!open) return
    async function loadOfficers(): Promise<void> {
      const { data } = await api.get<OfficerOption[]>('/api/findings/lookup/officers', {
        params: { team: form.ownerTeam },
      })
      setOfficers(data)
      setForm((prev) => ({ ...prev, assignedOfficerId: '' }))
    }
    void loadOfficers()
  }, [open, form.ownerTeam])

  function handleTargetTypeChange(targetType: FindingTargetType): void {
    setForm((prev) => ({
      ...prev,
      targetType,
      targetRefId: '',
      branchId: targetType === 'USER' ? prev.branchId : '',
    }))
  }

  function handleTargetRefChange(targetRefId: string): void {
    setForm((prev) => {
      if (prev.targetType === 'BRANCH') {
        return { ...prev, targetRefId, branchId: targetRefId }
      }
      if (prev.targetType === 'USER') {
        const selected = personnel.find((p) => String(p.id) === targetRefId)
        return { ...prev, targetRefId, branchId: selected?.branch ? String(selected.branch.id) : prev.branchId }
      }
      return { ...prev, targetRefId }
    })
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      branchId: form.branchId ? Number(form.branchId) : undefined,
      target: {
        type: form.targetType,
        refId: form.targetType === 'ORGANIZATION' ? undefined : Number(form.targetRefId),
      },
      description: form.description,
      recommendation: form.recommendation,
      policyId: form.policyId ? Number(form.policyId) : undefined,
      ownerTeam: form.ownerTeam,
      assignedOfficerId: Number(form.assignedOfficerId),
    }

    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      showSuccess(
        `Finding created for ${data.assignees.length} ${data.assignees.length === 1 ? 'person' : 'people'} (${data.target.label})`
      )
      onClose()
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const showBranchField = form.targetType === 'BRANCH' || form.targetType === 'USER'

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        New Finding
        <IconButton size="small" onClick={onClose} disabled={submitting}>
          <CloseOutlinedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
        <DialogContent dividers sx={{ pt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <SectionLabel>Target</SectionLabel>
          <RadioGroup
            row
            sx={{ mb: 2 }}
            value={form.targetType}
            onChange={(e) => handleTargetTypeChange(e.target.value as FindingTargetType)}
          >
            {TARGET_TYPE_OPTIONS.map((option) => (
              <FormControlLabel key={option.value} value={option.value} control={<Radio />} label={option.label} />
            ))}
          </RadioGroup>

          {form.targetType === 'DEPARTMENT' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Department"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select department…</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={String(d.id)}>
                  {d.name}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'BRANCH' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((b) => (
                <MenuItem key={b.id} value={String(b.id)}>
                  {b.branchName}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'POSITION' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Position"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select position…</MenuItem>
              {positions.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.name}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'USER' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Personnel"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select personnel…</MenuItem>
              {personnel.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'ORGANIZATION' && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              This will target every active user in the organization.
            </Typography>
          )}

          {showBranchField && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch Concerned"
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              disabled={form.targetType === 'BRANCH'}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((branch) => (
                <MenuItem key={branch.id} value={String(branch.id)}>
                  {branch.branchName}
                </MenuItem>
              ))}
            </TextField>
          )}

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
            select
            fullWidth
            sx={{ mb: 3 }}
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

          <SectionLabel>Assignment</SectionLabel>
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
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            The assigned officer sets the deadline after the finding is created.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Saving…' : 'Create Finding'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/findings/FindingCreateModal.tsx
git commit -m "Task 8: add target-by picker to the finding creation modal"
```

Note: `tsc` will still show errors in `FindingList.tsx`/`FindingDetail.tsx` until Tasks 9–10 — expected at this point.

---

### Task 9: Frontend — `FindingList.tsx` target column and progress

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `FindingListItem` from Task 7; `GET /api/findings` from Task 5 (now returns `target`/`assigneeSummary` instead of `personnel`).

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `frontend/src/pages/findings/FindingList.tsx` with:

```tsx
import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  Card,
  Chip,
  InputAdornment,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { compareDates, compareStrings, useDataTable } from '../../lib/useDataTable'
import { useAuth } from '../../lib/auth-context'
import { FindingCreateModal } from './FindingCreateModal'
import type { FindingListItem, FindingOwnerTeam, FindingStatus } from './types'

const CHIP_STYLE: Record<FindingStatus, { bgcolor: string; color: string }> = {
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
  COMPLIED: { bgcolor: '#e8f0fe', color: '#1a56db' },
  VERIFIED_COMPLIANCE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
}

const OWNER_TEAM_ICON: Record<FindingOwnerTeam, { Icon: typeof FactCheckOutlinedIcon; bg: string; color: string }> = {
  AUDIT: { Icon: FactCheckOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { Icon: GavelOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function FindingList() {
  const { permissions } = useAuth()
  const [findings, setFindings] = useState<FindingListItem[]>([])
  const [statusFilter, setStatusFilter] = useState<FindingStatus | 'ALL'>('ALL')
  const [ownerTeamFilter, setOwnerTeamFilter] = useState<FindingOwnerTeam | 'ALL'>('ALL')
  const [createOpen, setCreateOpen] = useState(false)

  async function load(): Promise<void> {
    const { data } = await api.get<FindingListItem[]>('/api/findings')
    setFindings(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filterFn = (finding: FindingListItem): boolean => {
    if (statusFilter !== 'ALL' && finding.status !== statusFilter) return false
    if (ownerTeamFilter !== 'ALL' && finding.ownerTeam !== ownerTeamFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: FindingListItem, b: FindingListItem) => number> = {
    code: (a, b) => compareStrings(a.code, b.code),
    branch: (a, b) => compareStrings(a.branch?.branchName ?? '', b.branch?.branchName ?? ''),
    target: (a, b) => compareStrings(a.target.label, b.target.label),
    ownerTeam: (a, b) => compareStrings(a.ownerTeam, b.ownerTeam),
    status: (a, b) => compareStrings(a.status, b.status),
    deadline: (a, b) => compareDates(a.deadline, b.deadline),
  }

  const {
    search,
    setSearch,
    sortKey,
    sortDirection,
    handleSort,
    page,
    rowsPerPage,
    handlePageChange,
    handleRowsPerPageChange,
    resetPage,
    pagedRows,
    filteredCount,
  } = useDataTable(findings, filterFn, sortComparators, {
    searchFields: (finding) => [finding.code, finding.branch?.branchName ?? '', finding.target.label],
  })

  return (
    <div>
      <PageHeader
        title="Findings"
        subtitle="Audit and Compliance findings monitoring"
        action={
          permissions.includes('findings.create') ? (
            <Button variant="contained" onClick={() => setCreateOpen(true)}>
              New Finding
            </Button>
          ) : undefined
        }
      />

      <FindingCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <Paper
        elevation={0}
        sx={{
          display: 'flex',
          gap: 2,
          mb: 3,
          p: 2,
          flexWrap: 'wrap',
          alignItems: 'center',
          borderRadius: 3,
          boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)',
        }}
      >
        <TextField
          select
          label="Status"
          sx={{ minWidth: 180 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as FindingStatus | 'ALL')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="PENDING">Pending</MenuItem>
          <MenuItem value="COMPLIED">Complied</MenuItem>
          <MenuItem value="VERIFIED_COMPLIANCE">Verified Compliance</MenuItem>
        </TextField>
        <TextField
          select
          label="Owner Team"
          sx={{ minWidth: 180 }}
          value={ownerTeamFilter}
          onChange={(e) => {
            setOwnerTeamFilter(e.target.value as FindingOwnerTeam | 'ALL')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All teams</MenuItem>
          <MenuItem value="AUDIT">Audit</MenuItem>
          <MenuItem value="COMPLIANCE">Compliance</MenuItem>
        </TextField>
        <TextField
          sx={{ minWidth: 240 }}
          label="Search"
          placeholder="Code, branch, or target"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Code" sortKey="code" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Branch" sortKey="branch" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Target" sortKey="target" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Owner Team" sortKey="ownerTeam" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Deadline" sortKey="deadline" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((finding) => {
                const teamMeta = OWNER_TEAM_ICON[finding.ownerTeam]
                const TeamIcon = teamMeta.Icon
                return (
                  <TableRow key={finding.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box
                          sx={{
                            width: 30,
                            height: 30,
                            borderRadius: 1.5,
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: teamMeta.bg,
                          }}
                        >
                          <TeamIcon sx={{ fontSize: 16, color: teamMeta.color }} />
                        </Box>
                        <Typography sx={{ fontWeight: 600, color: '#0b1f3a' }}>{finding.code}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{finding.branch?.branchName ?? '—'}</TableCell>
                    <TableCell>{finding.target.label}</TableCell>
                    <TableCell>{finding.ownerTeam}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Chip
                          label={finding.status.replace('_', ' ')}
                          size="small"
                          sx={{ fontWeight: 700, ...CHIP_STYLE[finding.status] }}
                        />
                        {finding.assigneeSummary.total > 1 && (
                          <Typography variant="caption" color="text.secondary">
                            {finding.assigneeSummary.verified}/{finding.assigneeSummary.total} verified
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>{finding.deadline ? new Date(finding.deadline).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>
                      <Button component={Link} to={`/findings/${finding.id}`} size="small" variant="outlined">
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
              {filteredCount === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No findings match the current filters.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={filteredCount}
          page={page}
          onPageChange={(_e, newPage) => handlePageChange(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => handleRowsPerPageChange(Number(e.target.value))}
          rowsPerPageOptions={[10, 25, 50]}
        />
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 9: show target label and verification progress on the findings list"
```

Note: `tsc` will still show errors in `FindingDetail.tsx` until Task 10 — expected at this point.

---

### Task 10: Frontend — `FindingDetail.tsx` person-switcher and per-assignee actions

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `Finding`/`FindingAssignee` from Task 7; `POST /api/findings/:id/responses` (unchanged caller-side), `POST /api/findings/:id/reviews` (now needs `assigneeId`) from Task 5.

This task preserves everything unrelated to targeting exactly as it exists today: `ConversationBubble`, `formatBytes`, `initials`, `isImageAttachment`, the deadline-urgency helpers, `DeadlineBadge`, the file-attachment picker/preview logic, and the `editing`/`editForm` block (including its pre-existing, out-of-scope `editForm.deadline` type mismatch — that belongs to separate in-progress work on this branch and is intentionally left untouched here).

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `frontend/src/pages/findings/FindingDetail.tsx` with:

```tsx
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, FindingResponseAttachment, ReviewVerdict } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
  COMPLIED: { bgcolor: '#e8f0fe', color: '#1a56db' },
  VERIFIED_COMPLIANCE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  NOT_ACCEPTABLE: { bgcolor: '#fdecea', color: '#c62828' },
  AUDIT: { bgcolor: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { bgcolor: '#e6f7f5', color: '#0f8f7f' },
  POLICY_TAG: { bgcolor: '#f0eeff', color: '#4636d6' },
}

const OWNER_TEAM_ICON: Record<FindingOwnerTeam, { Icon: typeof FactCheckOutlinedIcon; bg: string; color: string }> = {
  AUDIT: { Icon: FactCheckOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { Icon: GavelOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
}

const cardSx = { borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type UrgencyTone = 'safe' | 'warning' | 'overdue'

const URGENCY_TONE: Record<UrgencyTone, { bgcolor: string; color: string }> = {
  safe: CHIP_STYLE.VERIFIED_COMPLIANCE,
  warning: CHIP_STYLE.PENDING,
  overdue: CHIP_STYLE.NOT_ACCEPTABLE,
}

function getDeadlineUrgency(deadline: string): { tone: UrgencyTone; label: string } {
  const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000)
  if (daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft)
    return { tone: 'overdue', label: `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}` }
  }
  if (daysLeft === 0) return { tone: 'overdue', label: 'Due today' }
  if (daysLeft <= 7) return { tone: 'warning', label: `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` }
  return { tone: 'safe', label: `${daysLeft} days left` }
}

function DeadlineBadge({ deadline }: { deadline: string | null }) {
  if (deadline === null) {
    return (
      <Chip
        icon={<AccessTimeOutlinedIcon sx={{ fontSize: '15px !important' }} />}
        label="No deadline set"
        size="small"
        sx={{ fontWeight: 700, bgcolor: '#eef0f4', color: '#6b7280' }}
      />
    )
  }
  const { tone, label } = getDeadlineUrgency(deadline)
  return (
    <Chip
      icon={<AccessTimeOutlinedIcon sx={{ fontSize: '15px !important' }} />}
      label={label}
      size="small"
      sx={{ fontWeight: 700, ...URGENCY_TONE[tone] }}
    />
  )
}

const fieldLabelSx = {
  display: 'block',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.5,
} as const

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + second).toUpperCase()
}

function isImageAttachment(mimeType: string | null): boolean {
  return mimeType !== null && mimeType.startsWith('image/')
}

interface ConversationBubbleProps {
  align: 'left' | 'right'
  name: string
  timestamp: string
  statusLabel?: string
  statusStyle?: { bgcolor: string; color: string }
  note: string
  metaLine?: string
  attachments?: FindingResponseAttachment[]
  attachmentUrl?: (attachmentId: number) => string
}

function ConversationBubble({
  align,
  name,
  timestamp,
  statusLabel,
  statusStyle,
  note,
  metaLine,
  attachments,
  attachmentUrl,
}: ConversationBubbleProps) {
  const isRight = align === 'right'
  return (
    <Box sx={{ display: 'flex', justifyContent: isRight ? 'flex-end' : 'flex-start' }}>
      <Box sx={{ maxWidth: '78%' }}>
        <Box
          sx={{
            display: 'flex',
            gap: 0.75,
            alignItems: 'center',
            mb: 0.5,
            flexDirection: isRight ? 'row-reverse' : 'row',
          }}
        >
          <Avatar
            sx={{
              width: 22,
              height: 22,
              fontSize: '0.65rem',
              bgcolor: isRight ? CHIP_STYLE.COMPLIANCE.bgcolor : CHIP_STYLE.AUDIT.bgcolor,
              color: isRight ? CHIP_STYLE.COMPLIANCE.color : CHIP_STYLE.AUDIT.color,
            }}
          >
            {initials(name)}
          </Avatar>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            {name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {new Date(timestamp).toLocaleString()}
          </Typography>
        </Box>
        <Box
          sx={{
            borderRadius: 3,
            ...(isRight ? { borderTopRightRadius: 4 } : { borderTopLeftRadius: 4 }),
            bgcolor: isRight ? '#0b1f3a' : '#f1f3f8',
            color: isRight ? '#fff' : 'text.primary',
            p: 1.5,
          }}
        >
          {statusLabel && statusStyle && (
            <Chip label={statusLabel} size="small" sx={{ fontWeight: 700, mb: 0.75, ...statusStyle }} />
          )}
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {note}
          </Typography>
          {metaLine && (
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.5, color: isRight ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}
            >
              {metaLine}
            </Typography>
          )}
          {attachments && attachments.length > 0 && attachmentUrl && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 0.75, mt: 1.25 }}>
              {attachments.map((a) =>
                isImageAttachment(a.mimeType) ? (
                  <Box
                    key={a.id}
                    component="a"
                    href={attachmentUrl(a.id)}
                    target="_blank"
                    rel="noreferrer"
                    sx={{
                      display: 'block',
                      borderRadius: 1.5,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: isRight ? 'rgba(255,255,255,0.2)' : 'divider',
                    }}
                  >
                    <Box
                      component="img"
                      src={attachmentUrl(a.id)}
                      alt={a.fileName}
                      sx={{ width: '100%', height: 64, objectFit: 'cover', display: 'block' }}
                    />
                  </Box>
                ) : (
                  <Box
                    key={a.id}
                    component="a"
                    href={attachmentUrl(a.id)}
                    target="_blank"
                    rel="noreferrer"
                    sx={{
                      gridColumn: '1 / -1',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      bgcolor: isRight ? 'rgba(255,255,255,0.08)' : '#fff',
                      border: '1px solid',
                      borderColor: isRight ? 'rgba(255,255,255,0.2)' : 'divider',
                      borderRadius: 1.5,
                      p: 1,
                      textDecoration: 'none',
                    }}
                  >
                    <InsertDriveFileOutlinedIcon fontSize="small" sx={{ color: isRight ? '#fff' : '#c62828' }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        sx={{
                          display: 'block',
                          color: isRight ? '#fff' : 'text.primary',
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {a.fileName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: isRight ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}>
                        {formatBytes(a.fileSize)}
                      </Typography>
                    </Box>
                  </Box>
                ),
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()
  const { showSuccess } = useToast()

  const [finding, setFinding] = useState<Finding | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ description: '', recommendation: '' })
  const editingRef = useRef(editing)
  editingRef.current = editing

  const [deadlineEditing, setDeadlineEditing] = useState(false)
  const [deadlineDraft, setDeadlineDraft] = useState('')

  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number | null>(null)

  const [replyNote, setReplyNote] = useState('')
  const [replyFiles, setReplyFiles] = useState<File[]>([])
  const [replyPreviewUrls, setReplyPreviewUrls] = useState<Map<File, string>>(new Map())

  const [reviewVerdict, setReviewVerdict] = useState<ReviewVerdict>('VERIFIED_COMPLIANCE')
  const [reviewNote, setReviewNote] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding>(`/api/findings/${id}`)
    setFinding(data)
    if (!editingRef.current) {
      setEditForm({
        description: data.description,
        recommendation: data.recommendation,
      })
    }
  }

  function handleFilesSelected(e: ChangeEvent<HTMLInputElement>): void {
    const picked = Array.from(e.target.files ?? [])
    setReplyFiles((prev) => {
      const merged = [...prev]
      for (const file of picked) {
        if (!merged.some((existing) => existing.name === file.name && existing.size === file.size)) {
          merged.push(file)
        }
      }
      return merged
    })
    e.target.value = ''
  }

  function removeReplyFile(index: number): void {
    setReplyFiles((prev) => prev.filter((_, i) => i !== index))
  }

  useEffect(() => {
    setSelectedAssigneeId(null)
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Poll for new replies/reviews so the conversation updates live, like a chat.
  useEffect(() => {
    const interval = setInterval(() => void load(), 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Keep local image-preview object URLs in sync with the selected files, revoking
  // any that are no longer selected so we don't leak blob URLs.
  useEffect(() => {
    setReplyPreviewUrls((prev) => {
      const next = new Map<File, string>()
      for (const file of replyFiles) {
        if (prev.has(file)) {
          next.set(file, prev.get(file) as string)
        } else if (file.type.startsWith('image/')) {
          next.set(file, URL.createObjectURL(file))
        }
      }
      for (const [file, url] of prev) {
        if (!next.has(file)) URL.revokeObjectURL(url)
      }
      return next
    })
  }, [replyFiles])

  useEffect(() => {
    return () => {
      for (const url of replyPreviewUrls.values()) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!finding || !user) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const isAssignedOfficer = finding.assignedOfficer.id === user.id
  const isOwningTeamOfficer = user.role.name === OWNER_TEAM_ROLE_NAME[finding.ownerTeam]

  const myAssignee = finding.assignees.find((a) => a.user.id === user.id) ?? null
  // Whether the backend sent the full roster (broad-visibility viewers, e.g. Admin or the
  // owning-team officer) rather than just the caller's own row (regular targeted users always
  // get exactly 1) — see getFinding's hasBroadVisibility check. Deliberately not role-based:
  // a broad-visibility viewer who isn't literally the owning-team role (e.g. Admin) should
  // still see the roster, even though only the owning-team role can submit a review (canReview,
  // below, correctly stays role-gated to match the backend's submitReview authorization).
  const showSwitcher = finding.assignees.length > 1
  const activeAssignee = showSwitcher
    ? (finding.assignees.find((a) => a.id === selectedAssigneeId) ?? finding.assignees[0])
    : (myAssignee ?? finding.assignees[0])

  const canEdit = isAssignedOfficer && finding.status === 'PENDING' && permissions.includes('findings.edit_own')
  const canReply = myAssignee !== null && myAssignee.status === 'PENDING' && permissions.includes('findings.submit_response')

  const activeLatestResponse = activeAssignee ? (activeAssignee.responses[activeAssignee.responses.length - 1] ?? null) : null

  const canReview =
    isOwningTeamOfficer &&
    activeAssignee !== null &&
    (activeAssignee.status === 'PENDING' || activeAssignee.status === 'COMPLIED') &&
    activeLatestResponse !== null &&
    activeLatestResponse.review === null &&
    (permissions.includes('findings.verify') || permissions.includes('findings.reject'))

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
      })
      if (replyFiles.length > 0) {
        const { data: refreshed } = await api.get<Finding>(`/api/findings/${id}`)
        const myRefreshedAssignee = refreshed.assignees.find((a) => a.user.id === user.id)
        const newResponseId = myRefreshedAssignee?.responses[myRefreshedAssignee.responses.length - 1]?.id
        if (newResponseId) {
          for (const file of replyFiles) {
            const uploadForm = new FormData()
            uploadForm.append('file', file)
            await api.post(`/api/findings/${id}/responses/${newResponseId}/attachments`, uploadForm)
          }
        }
      }
      showSuccess('Reply submitted successfully')
      setReplyNote('')
      setReplyFiles([])
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit reply'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (!activeAssignee) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/reviews`, {
        assigneeId: activeAssignee.id,
        verdict: reviewVerdict,
        note: reviewNote,
      })
      showSuccess('Review submitted successfully')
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

  const teamMeta = OWNER_TEAM_ICON[finding.ownerTeam]
  const TeamIcon = teamMeta.Icon
  const verifiedCount = finding.assignees.filter((a) => a.status === 'VERIFIED_COMPLIANCE').length

  return (
    <div>
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch ? finding.branch.branchName + ' · ' : ''}${finding.target.label}`}
        action={
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            <DeadlineBadge deadline={finding.deadline} />
            {canEdit && !editing && (
              <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
                Edit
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

      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 3 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: teamMeta.bg,
          }}
        >
          <TeamIcon sx={{ fontSize: 18, color: teamMeta.color }} />
        </Box>
        <Chip
          label={finding.status.replace('_', ' ')}
          size="small"
          sx={{ fontWeight: 700, ...CHIP_STYLE[finding.status] }}
        />
        <Chip label={finding.ownerTeam} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[finding.ownerTeam] }} />
        {finding.assignees.length > 1 && (
          <Typography variant="body2" color="text.secondary">
            {verifiedCount}/{finding.assignees.length} verified
          </Typography>
        )}
        {finding.policy && (
          <Chip label={finding.policy.title} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.POLICY_TAG }} />
        )}
      </Box>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          {editing ? (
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
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography component="span" sx={fieldLabelSx}>
                  Description
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{finding.description}</Typography>
              </Box>
              <Box>
                <Typography component="span" sx={fieldLabelSx}>
                  Recommendation
                </Typography>
                <Typography color="text.secondary">{finding.recommendation}</Typography>
              </Box>
              <Box>
                <Typography component="span" sx={fieldLabelSx}>
                  Deadline
                </Typography>
                <Typography color="text.secondary">
                  {finding.deadline ? new Date(finding.deadline).toLocaleDateString() : 'Not set yet'}
                </Typography>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {showSwitcher && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Targeted People ({finding.assignees.length})
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {finding.assignees.map((assignee) => (
                <Box
                  key={assignee.id}
                  onClick={() => setSelectedAssigneeId(assignee.id)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1.5,
                    py: 1,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    bgcolor: activeAssignee?.id === assignee.id ? '#f1f3f8' : 'transparent',
                    '&:hover': { bgcolor: '#f7f8fb' },
                  }}
                >
                  <Typography sx={{ fontWeight: activeAssignee?.id === assignee.id ? 700 : 500 }}>
                    {assignee.user.fullName}
                  </Typography>
                  <Chip
                    label={assignee.status.replace('_', ' ')}
                    size="small"
                    sx={{ fontWeight: 700, ...CHIP_STYLE[assignee.status] }}
                  />
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Timeline{showSwitcher && activeAssignee ? ` — ${activeAssignee.user.fullName}` : ''}
          </Typography>
          {!activeAssignee || activeAssignee.responses.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <ForumOutlinedIcon sx={{ fontSize: 28, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                No replies yet — waiting on {activeAssignee ? activeAssignee.user.fullName : 'the targeted people'}
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {activeAssignee.responses.map((response) => (
                <Box key={response.id} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <ConversationBubble
                    align="left"
                    name={response.submittedBy.fullName}
                    timestamp={response.createdAt}
                    note={response.note}
                    metaLine={
                      response.targetComplianceDate
                        ? `Target date: ${new Date(response.targetComplianceDate).toLocaleDateString()}`
                        : undefined
                    }
                    attachments={response.attachments}
                    attachmentUrl={(attachmentId) => downloadUrl(response.id, attachmentId)}
                  />
                  {response.review && (
                    <ConversationBubble
                      align="right"
                      name={response.review.reviewedBy.fullName}
                      timestamp={response.review.createdAt}
                      statusLabel={response.review.verdict.replace('_', ' ')}
                      statusStyle={CHIP_STYLE[response.review.verdict]}
                      note={response.review.note}
                    />
                  )}
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {canReply && (
        <Card
          elevation={0}
          sx={{
            borderRadius: 3,
            mb: 3,
            border: '1px solid #f0dfa8',
            background: 'linear-gradient(180deg, #fffdf6, #fff)',
          }}
        >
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
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.75 }}>
                  Supporting evidence (optional — images or PDF, multiple allowed)
                </Typography>
                <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Button component="label" size="small" variant="outlined" startIcon={<AttachFileOutlinedIcon />}>
                    Browse files
                    <input
                      hidden
                      type="file"
                      accept="image/png,image/jpeg,application/pdf"
                      multiple
                      onChange={handleFilesSelected}
                    />
                  </Button>
                  {replyFiles.length > 0 && (
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
                        gap: 1,
                        mt: 1.25,
                      }}
                    >
                      {replyFiles.map((file, index) => {
                        const previewUrl = replyPreviewUrls.get(file)
                        return (
                          <Box key={`${file.name}-${file.size}`} sx={{ position: 'relative' }}>
                            {previewUrl ? (
                              <Box
                                component="img"
                                src={previewUrl}
                                alt={file.name}
                                sx={{
                                  width: '100%',
                                  height: 72,
                                  objectFit: 'cover',
                                  display: 'block',
                                  borderRadius: 1.5,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                }}
                              />
                            ) : (
                              <Box
                                sx={{
                                  height: 72,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 0.5,
                                  bgcolor: '#fff',
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: 1.5,
                                  px: 0.5,
                                }}
                              >
                                <PictureAsPdfOutlinedIcon fontSize="small" sx={{ color: '#c62828' }} />
                                <Typography
                                  variant="caption"
                                  sx={{
                                    maxWidth: '100%',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {file.name}
                                </Typography>
                              </Box>
                            )}
                            <IconButton
                              size="small"
                              onClick={() => removeReplyFile(index)}
                              sx={{
                                position: 'absolute',
                                top: -8,
                                right: -8,
                                width: 20,
                                height: 20,
                                bgcolor: 'background.paper',
                                boxShadow: '0 1px 3px rgba(11, 31, 58, 0.3)',
                                '&:hover': { bgcolor: 'background.paper' },
                              }}
                            >
                              <CloseOutlinedIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Box>
                        )
                      })}
                    </Box>
                  )}
                </Box>
              </Box>
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Reply
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {canReview && activeAssignee && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Review Reply{showSwitcher ? ` — ${activeAssignee.user.fullName}` : ''}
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

- [ ] **Step 2: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: only the pre-existing, unrelated errors already present in this working tree before this plan started (`deadlineEditing`/`deadlineDraft` unused, `editForm.deadline` type mismatch — both belong to separate in-progress work on this branch, intentionally left untouched per this task's note above). Nothing new from `FindingDetail.tsx`, `FindingList.tsx`, `FindingCreateModal.tsx`, or `types.ts`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 10: add person-switcher and per-assignee reply/review to finding detail"
```

---

### Task 11: Manual browser verification

**Files:** none (verification only — no commit at the end of this task).

**Interfaces:**
- Consumes: everything from Tasks 1–10.

Start both dev servers if not already running (check for port collisions on 4000/5173 per this repo's known quirk). Log in as `admin@grc.local` / `Admin@12345`.

- [ ] **Step 1: Create a Department-targeted finding**

Navigate to `/findings`, click "New Finding". Confirm the "Target" radio group shows Department / Branch / Position / Specific Person / Entire Organization. Select "Department", pick any department with more than one active "Users"-role member (e.g. "Cash Section" — reuse whichever department already has multiple personnel from this session's earlier testing, or pick one from `/departments`). Confirm "Branch Concerned" is hidden for a Department target. Fill in description/recommendation, pick Audit as the owner team and any Audit officer, submit.

Expected: success toast reads "Finding created for N people in \<department name\>" (N > 1), and you land on the new finding's detail page.

- [ ] **Step 2: Confirm the detail page for the officer shows the person-switcher**

On the finding detail page (still logged in as admin, who has broad Audit visibility), confirm a "Targeted People (N)" card appears listing every targeted person with a status chip, and that clicking a different person switches the "Timeline" section below to show `Timeline — <that person's name>`.

- [ ] **Step 3: Confirm the list page shows the target and progress**

Navigate back to `/findings`. Confirm the new finding's row shows the department name in the "Target" column, and the Status cell shows the status chip plus "0/N verified" (or however many have been verified so far).

- [ ] **Step 4: Confirm single-person findings still work exactly as before**

Create a second finding with Target = "Specific Person", picking one person. Confirm "Branch Concerned" is shown, pre-filled to that person's branch, and editable. On its detail page, confirm there is **no** person-switcher card (since it has exactly one assignee) and the reply/review flow looks identical to how single-target findings looked before this plan (matches this session's earlier verification of the `PENDING → COMPLIED` transition).

- [ ] **Step 5: Confirm visibility scoping**

If you have credentials for one of the people targeted by the Department finding from Step 1 (or create one via `/users` with a known password and add them to that department first), log in as that person in a private/incognito window (or a separate PowerShell session per this repo's known cookie-collision quirk — the UI check itself still needs an actual browser session). Open the same finding's detail URL. Confirm there is no person-switcher and the page only shows that person's own thread — not their colleagues' names or replies.

No commit for this task — it's verification only.

---
