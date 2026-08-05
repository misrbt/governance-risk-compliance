# Findings Monitoring (Phase C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Findings module — Audit/Compliance officers log findings against a branch/personnel, personnel reply with proof of compliance, officers review and close the loop — per `docs/superpowers/specs/2026-08-05-findings-monitoring-design.md`.

**Architecture:** A new `backend/src/modules/findings/` module (schema/service/controller/routes) mirrors the existing `policies` module's layering exactly. Four new Prisma models (`Finding`, `FindingResponse`, `FindingResponseAttachment`, `FindingReview`) implement the append-only history design. Three new frontend pages (`FindingList`, `FindingForm`, `FindingDetail`) under `frontend/src/pages/findings/` follow the `policies` pages' react-bootstrap + local-state conventions, with edit-in-place on `FindingDetail` rather than a second form route.

**Tech Stack:** Express 5.2 + Prisma 7.3 (MySQL via `@prisma/adapter-mariadb`) + zod 4 (existing backend stack). React 18 + TypeScript + Vite + react-bootstrap + React Router 7 + axios (existing frontend stack). No new dependencies.

## Global Constraints

- **Permission keys already exist** in `backend/prisma/seed.ts` — `findings.create`, `findings.edit_own`, `findings.view.audit`, `findings.view.compliance`, `findings.submit_response`, `findings.verify`, `findings.reject` — already assigned to `Admin`/`Audit`/`Compliance`/`Users` roles. **Do not modify `seed.ts`** — no task in this plan touches it.
- **Never use a blanket `router.use(verifyJwt, requirePermission(...))`.** Apply `requirePermission` per-route only. This was a real bug (Phase B) that broke every non-admin request app-wide; `policiesRouter`/`auditRouter` are the correct reference pattern.
- **Role names are literal strings** `'Audit'`, `'Compliance'`, `'Users'`, `'Admin'` in the live DB (confirmed, not the long-form names in old docs). `users.service.ts`'s `BRANCH_PERSONNEL_ROLE = 'Users'` constant is the established pattern for this kind of literal role-name check — findings code follows the same pattern with an `OWNER_TEAM_ROLE_NAME` map.
- **Scoping by permission, not role name.** Visibility (`GET /findings`, `GET /findings/:id`) is decided by which of `findings.view.audit`/`findings.view.compliance` the actor's role holds — not by role-name equality — so `Admin` (which holds every permission key) correctly sees everything without a special case.
- **Commit-per-task.** Each task ends with its own commit covering only that task's files, after its verification steps pass, following the `Task N: <summary>` convention (see `git log`).
- **No test framework in this project** — verification is `npx tsc --noEmit` / `npx eslint .` (both backend and frontend) plus manual smoke checks, matching the precedent in `docs/superpowers/plans/2026-07-27-admin-panel-redesign.md`.
- **Environment quirks** (see project memory `project_grc_environment_quirks`): `backend/.env`'s `DATABASE_URL` needs `?allowPublicKeyRetrieval=true`; ports 4000/5173 may be occupied by unrelated processes — use alternates if so; `.env` files are gitignored and must be recreated by hand in a fresh worktree.
- **Work in an isolated git worktree**, consistent with how Phase B (Policy Database) was built — set one up via `superpowers:using-git-worktrees` before Task 1.

## File Structure

New backend files:
- `backend/src/modules/findings/findings.schema.ts` — zod schemas for create/update/response/review/lookup.
- `backend/src/modules/findings/findings.service.ts` — Prisma queries, scoping, state machine, code generation.
- `backend/src/modules/findings/findings.controller.ts` — thin HTTP layer, mirrors `policies.controller.ts`.
- `backend/src/modules/findings/findings.routes.ts` — per-route `requirePermission`.

Modified backend files:
- `backend/prisma/schema.prisma` — 4 new enums, 4 new models, relation fields on `User`/`Branch`/`Policy`.
- `backend/src/middleware/upload.ts` — add `uploadFindingAttachment` + `FINDING_UPLOAD_ROOT`.
- `backend/src/app.ts` — mount `findingsRouter`.

New frontend files:
- `frontend/src/pages/findings/types.ts`
- `frontend/src/pages/findings/FindingList.tsx`
- `frontend/src/pages/findings/FindingForm.tsx` (create only)
- `frontend/src/pages/findings/FindingDetail.tsx` (view + inline edit + reply + review)

Modified frontend files:
- `frontend/src/layouts/AppShell.tsx` — `NavItem.permission` becomes `string | string[]`; add "Findings" nav entry.
- `frontend/src/App.tsx` — add `findings`, `findings/new`, `findings/:id` routes.

---

### Task 1: Prisma schema — Findings data model

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `Finding`, `FindingResponse`, `FindingResponseAttachment`, `FindingReview` Prisma models and `FindingOwnerTeam`, `FindingStatus`, `ResponseComplianceStatus`, `ReviewVerdict` enums — consumed by every later backend task via the generated Prisma client.

- [ ] **Step 1: Add the four new enums**

Insert after the existing `enum PolicyTargetScope { ... }` block:

```prisma
enum FindingOwnerTeam {
  AUDIT
  COMPLIANCE
}

enum FindingStatus {
  PENDING
  COMPLIED
  VERIFIED_COMPLIANCE
}

enum ResponseComplianceStatus {
  PENDING
  COMPLIED
}

enum ReviewVerdict {
  VERIFIED_COMPLIANCE
  NOT_ACCEPTABLE
}
```

- [ ] **Step 2: Add relation fields to `User`, `Branch`, `Policy`**

In `model User`, after the existing `policyAcknowledgements PolicyAcknowledgement[]` line, add:

```prisma
  findingsAsPersonnel       Finding[]         @relation("FindingPersonnel")
  findingsAsAssignedOfficer Finding[]         @relation("FindingAssignedOfficer")
  findingsCreated           Finding[]         @relation("FindingCreatedBy")
  findingResponses          FindingResponse[]
  findingReviews            FindingReview[]
```

In `model Branch`, after `policyTargets PolicyTarget[]`, add:

```prisma
  findings Finding[]
```

In `model Policy`, after `acknowledgements PolicyAcknowledgement[]`, add:

```prisma
  findings Finding[]
```

- [ ] **Step 3: Add the four new models**

Insert after `model PolicyAcknowledgement { ... }` and before `model AuditLog`:

```prisma
model Finding {
  id                Int               @id @default(autoincrement())
  code              String            @unique
  branchId          Int
  personnelId       Int
  description       String            @db.Text
  recommendation    String            @db.Text
  deadline          DateTime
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

model FindingResponse {
  id                   Int                       @id @default(autoincrement())
  findingId            Int
  submittedById        Int
  note                 String                    @db.Text
  targetComplianceDate DateTime
  complianceStatus     ResponseComplianceStatus
  createdAt            DateTime                  @default(now())

  finding     Finding                     @relation(fields: [findingId], references: [id], onDelete: Cascade)
  submittedBy User                        @relation(fields: [submittedById], references: [id])
  attachments FindingResponseAttachment[]
  review      FindingReview?

  @@index([findingId])
  @@map("finding_responses")
}

model FindingResponseAttachment {
  id         Int      @id @default(autoincrement())
  responseId Int
  fileName   String
  fileUrl    String
  fileSize   Int?
  mimeType   String?
  uploadedAt DateTime @default(now())

  response FindingResponse @relation(fields: [responseId], references: [id], onDelete: Cascade)

  @@map("finding_response_attachments")
}

model FindingReview {
  id                Int           @id @default(autoincrement())
  findingId         Int
  findingResponseId Int           @unique
  reviewedById      Int
  verdict           ReviewVerdict
  note              String        @db.Text
  createdAt         DateTime      @default(now())

  finding    Finding         @relation(fields: [findingId], references: [id], onDelete: Cascade)
  response   FindingResponse @relation(fields: [findingResponseId], references: [id])
  reviewedBy User            @relation(fields: [reviewedById], references: [id])

  @@map("finding_reviews")
}
```

- [ ] **Step 4: Generate the Prisma client and run the migration**

```bash
cd "C:/www/project/grc-system/backend"
npx prisma generate
npx prisma migrate dev --name add_findings_module
```

Expected: migration creates `findings`, `finding_responses`, `finding_response_attachments`, `finding_reviews` tables plus the new columns/relations on `users`, `branches`, `policies`; both commands exit 0.

- [ ] **Step 5: Type-check the backend**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0 (schema-only change, no application code references the new models yet).

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations
git commit -m "Task 1: Findings Prisma schema and migration"
```

---

### Task 2: Finding attachment upload middleware

**Files:**
- Modify: `backend/src/middleware/upload.ts`

**Interfaces:**
- Consumes: existing `ALLOWED_MIME_TYPES`, `MAX_FILE_SIZE_BYTES`, `BACKEND_ROOT` constants already defined in this file.
- Produces: `FINDING_UPLOAD_ROOT: string`, `uploadFindingAttachment: multer.Multer` — consumed by Task 4 (`findings.routes.ts`).

- [ ] **Step 1: Add `FINDING_UPLOAD_ROOT` and `uploadFindingAttachment` to `backend/src/middleware/upload.ts`**

Append at the end of the file:

```ts
export const FINDING_UPLOAD_ROOT = path.join(BACKEND_ROOT, 'uploads', 'findings');

const findingStorage = multer.diskStorage({
  destination(req, _file, cb) {
    const findingId = String(req.params.id);
    const responseId = String(req.params.responseId);
    const dir = path.join(FINDING_UPLOAD_ROOT, findingId, responseId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    cb(null, `${randomUUID()}-${file.originalname}`);
  },
});

export const uploadFindingAttachment = multer({
  storage: findingStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type'));
      return;
    }
    cb(null, true);
  },
});
```

- [ ] **Step 2: Type-check the backend**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add backend/src/middleware/upload.ts
git commit -m "Task 2: Finding attachment upload middleware"
```

---

### Task 3: Findings backend module — schema + service

**Files:**
- Create: `backend/src/modules/findings/findings.schema.ts`
- Create: `backend/src/modules/findings/findings.service.ts`

**Interfaces:**
- Consumes: `prisma` (`backend/src/db/prisma.js`), `logAction` (`backend/src/modules/audit/audit.service.js`), `FINDING_UPLOAD_ROOT` (Task 2), `FindingOwnerTeam` type from `@prisma/client`.
- Produces (consumed by Task 4's controller): `FindingServiceError`, and functions `listFindings(actorId, query)`, `getFinding(id, actorId)`, `createFinding(input, actorId, ip)`, `updateFinding(id, input, actorId, ip)`, `submitResponse(findingId, input, actorId, ip)`, `addResponseAttachment(findingId, responseId, file, actorId, ip)`, `getResponseAttachmentForDownload(findingId, responseId, attachmentId)`, `submitReview(findingId, input, actorId, ip)`, `lookupPersonnel(branchId?)`, `lookupOfficers(team)`. Types `CreateFindingInput`, `UpdateFindingInput`, `SubmitResponseInput`, `SubmitReviewInput`, `ListFindingsQuery`, `LookupPersonnelQuery`, `LookupOfficersQuery` from the schema file.

- [ ] **Step 1: Write `backend/src/modules/findings/findings.schema.ts`**

```ts
import { z } from 'zod';

const ownerTeamSchema = z.enum(['AUDIT', 'COMPLIANCE']);
const findingStatusSchema = z.enum(['PENDING', 'COMPLIED', 'VERIFIED_COMPLIANCE']);
const responseComplianceStatusSchema = z.enum(['PENDING', 'COMPLIED']);
const reviewVerdictSchema = z.enum(['VERIFIED_COMPLIANCE', 'NOT_ACCEPTABLE']);

export const createFindingSchema = z.object({
  branchId: z.number().int(),
  personnelId: z.number().int(),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  deadline: z.coerce.date(),
  policyId: z.number().int().optional(),
  ownerTeam: ownerTeamSchema,
  assignedOfficerId: z.number().int(),
});

export const updateFindingSchema = z.object({
  description: z.string().min(1).optional(),
  recommendation: z.string().min(1).optional(),
  deadline: z.coerce.date().optional(),
  policyId: z.number().int().nullable().optional(),
});

export const submitResponseSchema = z.object({
  note: z.string().min(1),
  targetComplianceDate: z.coerce.date(),
  complianceStatus: responseComplianceStatusSchema,
});

export const submitReviewSchema = z.object({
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

export type CreateFindingInput = z.infer<typeof createFindingSchema>;
export type UpdateFindingInput = z.infer<typeof updateFindingSchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;
export type ListFindingsQuery = z.infer<typeof listFindingsQuerySchema>;
export type LookupPersonnelQuery = z.infer<typeof lookupPersonnelQuerySchema>;
export type LookupOfficersQuery = z.infer<typeof lookupOfficersQuerySchema>;
```

- [ ] **Step 2: Write `backend/src/modules/findings/findings.service.ts`**

```ts
import fs from 'node:fs';
import path from 'node:path';
import type { FindingOwnerTeam } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { logAction } from '../audit/audit.service.js';
import { FINDING_UPLOAD_ROOT } from '../../middleware/upload.js';
import type {
  CreateFindingInput,
  UpdateFindingInput,
  SubmitResponseInput,
  SubmitReviewInput,
  ListFindingsQuery,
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
  return { personnelId: actor.id };
}

function assertInScope(
  finding: { ownerTeam: FindingOwnerTeam; personnelId: number },
  actor: ActorContext
): void {
  if (actor.permissionKeys.includes('findings.view.compliance')) return;
  if (actor.permissionKeys.includes('findings.view.audit')) {
    if (finding.ownerTeam === 'AUDIT') return;
    throw new FindingServiceError('Finding not found', 404);
  }
  if (finding.personnelId === actor.id) return;
  throw new FindingServiceError('Finding not found', 404);
}

const findingSelect = {
  id: true,
  code: true,
  description: true,
  recommendation: true,
  deadline: true,
  ownerTeam: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  branch: { select: { id: true, branchName: true } },
  personnel: { select: { id: true, fullName: true } },
  policy: { select: { id: true, title: true } },
  assignedOfficer: { select: { id: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  responses: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      note: true,
      targetComplianceDate: true,
      complianceStatus: true,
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

async function nextFindingCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `FND-${year}-`;
  const count = await prisma.finding.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, '0')}`;
}

export async function listFindings(actorId: number, query: ListFindingsQuery) {
  const actor = await getActorContext(actorId);
  return prisma.finding.findMany({
    where: { ...scopeWhereForActor(actor), branchId: query.branchId, status: query.status },
    select: findingSelect,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getFinding(id: number, actorId: number) {
  const actor = await getActorContext(actorId);
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id }, select: findingSelect });
  assertInScope(finding, actor);
  return finding;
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

  const code = await nextFindingCode();
  const finding = await prisma.finding.create({
    data: {
      code,
      branchId: input.branchId,
      personnelId: input.personnelId,
      description: input.description,
      recommendation: input.recommendation,
      deadline: input.deadline,
      policyId: input.policyId ?? null,
      ownerTeam: input.ownerTeam,
      assignedOfficerId: input.assignedOfficerId,
      createdById: actorId,
    },
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'CREATE',
    recordId: String(finding.id),
    description: `Created finding ${finding.code}`,
    newValue: finding,
    ipAddress,
  });

  return getFinding(finding.id, actorId);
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
      deadline: input.deadline,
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

export async function submitResponse(
  findingId: number,
  input: SubmitResponseInput,
  actorId: number,
  ipAddress: string | null
) {
  const finding = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (finding.personnelId !== actorId) {
    throw new FindingServiceError('Only the concerned personnel can reply to this finding', 403);
  }
  if (finding.status !== 'PENDING') {
    throw new FindingServiceError('A reply can only be submitted while status is PENDING', 409);
  }

  const response = await prisma.$transaction(async (tx) => {
    const created = await tx.findingResponse.create({
      data: {
        findingId,
        submittedById: actorId,
        note: input.note,
        targetComplianceDate: input.targetComplianceDate,
        complianceStatus: input.complianceStatus,
      },
    });
    if (input.complianceStatus === 'COMPLIED') {
      await tx.finding.update({ where: { id: findingId }, data: { status: 'COMPLIED' } });
    }
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'RESPONSE_SUBMIT',
    recordId: String(findingId),
    description: `Submitted a ${input.complianceStatus} reply to finding ${finding.code}`,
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
  const response = await prisma.findingResponse.findUniqueOrThrow({ where: { id: responseId } });
  if (response.findingId !== findingId) {
    fs.unlinkSync(path.join(FINDING_UPLOAD_ROOT, String(findingId), String(responseId), file.filename));
    throw new FindingServiceError('Response does not belong to this finding', 404);
  }
  if (response.submittedById !== actorId) {
    fs.unlinkSync(path.join(FINDING_UPLOAD_ROOT, String(findingId), String(responseId), file.filename));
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
  if (finding.status !== 'COMPLIED') {
    throw new FindingServiceError('A finding can only be reviewed while status is COMPLIED', 409);
  }

  const latestResponse = await prisma.findingResponse.findFirstOrThrow({
    where: { findingId },
    orderBy: { createdAt: 'desc' },
  });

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
    await tx.finding.update({
      where: { id: findingId },
      data: { status: input.verdict === 'VERIFIED_COMPLIANCE' ? 'VERIFIED_COMPLIANCE' : 'PENDING' },
    });
    return created;
  });

  await logAction({
    userId: actorId,
    module: 'findings',
    action: 'REVIEW',
    recordId: String(findingId),
    description: `Reviewed finding ${finding.code} as ${input.verdict}`,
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

Note: `submitResponse` and `submitReview` return the raw created `FindingResponse`/`FindingReview` row (not the full finding) — the frontend re-fetches `GET /findings/:id` after each action, matching how `policiesService.acknowledgePolicy`/`addAttachment` return the raw sub-resource and `PolicyDetail.tsx` reloads via `load()` afterward.

- [ ] **Step 3: Type-check the backend**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0. If `FindingOwnerTeam` (or other model names) fail to resolve from `@prisma/client`, re-run `npx prisma generate` (Task 1, Step 4) — the client must be regenerated after schema changes.

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/findings/findings.schema.ts backend/src/modules/findings/findings.service.ts
git commit -m "Task 3: Findings backend schema and service layer"
```

---

### Task 4: Findings backend module — controller, routes, app mount

**Files:**
- Create: `backend/src/modules/findings/findings.controller.ts`
- Create: `backend/src/modules/findings/findings.routes.ts`
- Modify: `backend/src/app.ts`

**Interfaces:**
- Consumes: everything produced by Task 3 (`findings.schema.ts`, `findings.service.ts`) and Task 2 (`uploadFindingAttachment`); `getAuthUserId`/`AuthenticatedRequest` (`backend/src/middleware/auth.js`); `requirePermission` (`backend/src/middleware/requirePermission.js`).
- Produces: `findingsRouter` mounted at `/api`, consumed by Tasks 5–7's frontend pages via HTTP.

- [ ] **Step 1: Write `backend/src/modules/findings/findings.controller.ts`**

```ts
import fs from 'node:fs';
import type { Response } from 'express';
import contentDisposition from 'content-disposition';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import {
  createFindingSchema,
  updateFindingSchema,
  submitResponseSchema,
  submitReviewSchema,
  listFindingsQuerySchema,
  lookupPersonnelQuerySchema,
  lookupOfficersQuerySchema,
} from './findings.schema.js';
import * as findingsService from './findings.service.js';

function handleServiceError(err: unknown, res: Response): boolean {
  if (err instanceof findingsService.FindingServiceError) {
    res.status(err.status).json({ error: err.message });
    return true;
  }
  return false;
}

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = listFindingsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.listFindings(getAuthUserId(req), parsed.data));
}

export async function getOne(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    res.status(200).json(await findingsService.getFinding(Number(req.params.id), getAuthUserId(req)));
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = createFindingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const finding = await findingsService.createFinding(parsed.data, getAuthUserId(req), req.ip ?? null);
    res.status(201).json(finding);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function update(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = updateFindingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const finding = await findingsService.updateFinding(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(200).json(finding);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function submitResponse(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = submitResponseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const response = await findingsService.submitResponse(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(response);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function uploadResponseAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  try {
    const attachment = await findingsService.addResponseAttachment(
      Number(req.params.id),
      Number(req.params.responseId),
      file,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(attachment);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function downloadResponseAttachment(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { attachment, absolutePath } = await findingsService.getResponseAttachmentForDownload(
      Number(req.params.id),
      Number(req.params.responseId),
      Number(req.params.attachmentId)
    );
    res.setHeader('Content-Disposition', contentDisposition(attachment.fileName));
    res.setHeader('Content-Type', attachment.mimeType ?? 'application/octet-stream');
    const stream = fs.createReadStream(absolutePath);
    stream.on('error', (err) => {
      res.status(500).json({ error: err.message });
    });
    stream.pipe(res);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function submitReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = submitReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' });
    return;
  }
  try {
    const review = await findingsService.submitReview(
      Number(req.params.id),
      parsed.data,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(review);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function lookupPersonnel(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = lookupPersonnelQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.lookupPersonnel(parsed.data.branchId));
}

export async function lookupOfficers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = lookupOfficersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  res.status(200).json(await findingsService.lookupOfficers(parsed.data.team));
}
```

- [ ] **Step 2: Write `backend/src/modules/findings/findings.routes.ts`**

```ts
import { Router } from 'express';
import { verifyJwt } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import { uploadFindingAttachment } from '../../middleware/upload.js';
import * as findingsController from './findings.controller.js';

export const findingsRouter = Router();

findingsRouter.use(verifyJwt);

findingsRouter.get(
  '/findings/lookup/personnel',
  requirePermission('findings.create'),
  findingsController.lookupPersonnel
);
findingsRouter.get(
  '/findings/lookup/officers',
  requirePermission('findings.create'),
  findingsController.lookupOfficers
);

findingsRouter.get('/findings', findingsController.list);
findingsRouter.get('/findings/:id', findingsController.getOne);
findingsRouter.post('/findings', requirePermission('findings.create'), findingsController.create);
findingsRouter.patch('/findings/:id', requirePermission('findings.edit_own'), findingsController.update);

findingsRouter.post(
  '/findings/:id/responses',
  requirePermission('findings.submit_response'),
  findingsController.submitResponse
);
findingsRouter.post(
  '/findings/:id/responses/:responseId/attachments',
  requirePermission('findings.submit_response'),
  uploadFindingAttachment.single('file'),
  findingsController.uploadResponseAttachment
);
findingsRouter.get(
  '/findings/:id/responses/:responseId/attachments/:attachmentId/download',
  findingsController.downloadResponseAttachment
);

findingsRouter.post(
  '/findings/:id/reviews',
  requirePermission('findings.verify'),
  findingsController.submitReview
);
```

`findings.verify` gates the whole review route rather than branching per verdict: both seeded roles that can review (`Audit`, `Compliance`) hold `findings.verify` and `findings.reject` together in `seed.ts` — there is no role with one but not the other, so a single-permission gate is correct for current data. `GET /findings` and `GET /findings/:id` carry no `requirePermission` — the service's `scopeWhereForActor`/`assertInScope` do the real access control (Users-role personnel see only their own findings with no dedicated permission key, matching the approved API design).

- [ ] **Step 3: Mount `findingsRouter` in `backend/src/app.ts`**

Add the import after the `policiesRouter` import:

```ts
import { findingsRouter } from './modules/findings/findings.routes.js';
```

Add the mount line after `app.use('/api', policiesRouter);`:

```ts
  app.use('/api', findingsRouter);
```

- [ ] **Step 4: Type-check the backend**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 5: Manual API smoke check**

```bash
cd "C:/www/project/grc-system/backend"
npm run dev
```

In a second terminal, log in as the seeded admin and hit the new endpoints:

```bash
curl -c cookies.txt -X POST http://localhost:4000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"admin@grc.local\",\"password\":\"Admin@12345\"}"
curl -b cookies.txt http://localhost:4000/api/findings
curl -b cookies.txt "http://localhost:4000/api/findings/lookup/officers?team=AUDIT"
```

Expected: first call sets the auth cookie; `GET /api/findings` returns `[]` (200, empty array — no findings exist yet); the lookup call returns `[]` too unless Audit-role users already exist in the seeded DB (an empty array is still correct — it means no active Audit users exist yet, not an error). Stop the dev server (Ctrl+C).

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/findings/findings.controller.ts backend/src/modules/findings/findings.routes.ts backend/src/app.ts
git commit -m "Task 4: Findings backend controller, routes, and app mount"
```

---

### Task 5: Frontend types + FindingList page

**Files:**
- Create: `frontend/src/pages/findings/types.ts`
- Create: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (`frontend/src/components/PageHeader.tsx`), `api` (`frontend/src/lib/api.ts`), `useAuth` (`frontend/src/lib/auth-context.tsx`).
- Produces: `Finding`, `FindingOwnerTeam`, `FindingStatus`, `ResponseComplianceStatus`, `ReviewVerdict`, `FindingResponse`, `FindingResponseAttachment`, `FindingReview`, `PersonnelOption`, `OfficerOption` types — consumed by Tasks 6–7.

- [ ] **Step 1: Write `frontend/src/pages/findings/types.ts`**

```ts
export type FindingOwnerTeam = 'AUDIT' | 'COMPLIANCE'
export type FindingStatus = 'PENDING' | 'COMPLIED' | 'VERIFIED_COMPLIANCE'
export type ResponseComplianceStatus = 'PENDING' | 'COMPLIED'
export type ReviewVerdict = 'VERIFIED_COMPLIANCE' | 'NOT_ACCEPTABLE'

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
  targetComplianceDate: string
  complianceStatus: ResponseComplianceStatus
  createdAt: string
  submittedBy: { id: number; fullName: string }
  attachments: FindingResponseAttachment[]
  review: FindingReview | null
}

export interface Finding {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string }
  personnel: { id: number; fullName: string }
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  responses: FindingResponse[]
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

- [ ] **Step 2: Write `frontend/src/pages/findings/FindingList.tsx`**

```tsx
import { useEffect, useMemo, useState } from 'react'
import { Badge, Form, Table } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingStatus } from './types'

const STATUS_VARIANT: Record<FindingStatus, string> = {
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
            <Link to="/findings/new" className="btn btn-primary">
              New Finding
            </Link>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <Form.Group>
          <Form.Label className="mb-1">Status</Form.Label>
          <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as FindingStatus | 'ALL')}>
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLIED">Complied</option>
            <option value="VERIFIED_COMPLIANCE">Verified Compliance</option>
          </Form.Select>
        </Form.Group>
        <Form.Group style={{ minWidth: '220px' }}>
          <Form.Label className="mb-1">Branch</Form.Label>
          <Form.Control
            placeholder="Branch name"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
          />
        </Form.Group>
      </div>

      <Table striped bordered hover>
        <thead>
          <tr>
            <th>Code</th>
            <th>Branch</th>
            <th>Personnel</th>
            <th>Owner Team</th>
            <th>Status</th>
            <th>Deadline</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((finding) => (
            <tr key={finding.id}>
              <td>{finding.code}</td>
              <td>{finding.branch.branchName}</td>
              <td>{finding.personnel.fullName}</td>
              <td>{finding.ownerTeam}</td>
              <td>
                <Badge bg={STATUS_VARIANT[finding.status]}>{finding.status.replace('_', ' ')}</Badge>
              </td>
              <td>{new Date(finding.deadline).toLocaleDateString()}</td>
              <td>
                <Link to={`/findings/${finding.id}`} className="btn btn-sm btn-outline-primary">
                  View
                </Link>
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
        </tbody>
      </Table>
    </div>
  )
}
```

- [ ] **Step 3: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```

Expected: both exit 0. `FindingList` isn't routed yet (Task 8), so this is a standalone compile check — matching the precedent set by Task 2 of the admin-panel-redesign plan for not-yet-wired components.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/types.ts frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 5: Findings types and FindingList page"
```

---

### Task 6: FindingForm page (create)

**Files:**
- Create: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `Finding`/`FindingOwnerTeam`/`OfficerOption`/`PersonnelOption` (Task 5), `GET /api/branches`, `GET /api/policies`, `GET /api/findings/lookup/personnel`, `GET /api/findings/lookup/officers` (Task 4).
- Produces: `FindingForm` component, routed in Task 8 as `/findings/new`.

- [ ] **Step 1: Write `frontend/src/pages/findings/FindingForm.tsx`**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reloads whenever ownerTeam changes; setState happens after an await, not synchronously.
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
      <Card style={{ maxWidth: 720 }}>
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={(e) => void handleSubmit(e)}>
            <Form.Group className="mb-3" controlId="branch">
              <Form.Label>Branch Concerned</Form.Label>
              <Form.Select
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
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="personnel">
              <Form.Label>Personnel</Form.Label>
              <Form.Select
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
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="description">
              <Form.Label>Findings Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="recommendation">
              <Form.Label>Recommendation</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.recommendation}
                onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="deadline">
              <Form.Label>Deadline</Form.Label>
              <Form.Control
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="policy">
              <Form.Label>Tag with Policy (optional)</Form.Label>
              <Form.Select value={form.policyId} onChange={(e) => setForm({ ...form, policyId: e.target.value })}>
                <option value="">None</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.title}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Owning Team</Form.Label>
              <div>
                <Form.Check
                  inline
                  type="radio"
                  id="team-audit"
                  name="ownerTeam"
                  label="Audit"
                  checked={form.ownerTeam === 'AUDIT'}
                  onChange={() => setForm({ ...form, ownerTeam: 'AUDIT' })}
                />
                <Form.Check
                  inline
                  type="radio"
                  id="team-compliance"
                  name="ownerTeam"
                  label="Compliance"
                  checked={form.ownerTeam === 'COMPLIANCE'}
                  onChange={() => setForm({ ...form, ownerTeam: 'COMPLIANCE' })}
                />
              </div>
            </Form.Group>
            <Form.Group className="mb-3" controlId="assignedOfficer">
              <Form.Label>Assigned Officer</Form.Label>
              <Form.Select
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
              </Form.Select>
            </Form.Group>

            <div className="d-flex gap-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </Button>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```

Expected: both exit 0.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 6: FindingForm create page"
```

---

### Task 7: FindingDetail page (view, inline edit, reply, review)

**Files:**
- Create: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth` (provides `user.role.name`, `permissions`), all types from Task 5, `PATCH /api/findings/:id`, `POST /api/findings/:id/responses`, `POST /api/findings/:id/responses/:responseId/attachments`, `POST /api/findings/:id/reviews` (Task 4).
- Produces: `FindingDetail` component, routed in Task 8 as `/findings/:id`.

- [ ] **Step 1: Write `frontend/src/pages/findings/FindingDetail.tsx`**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Form, ListGroup } from 'react-bootstrap'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus, ResponseComplianceStatus, ReviewVerdict } from './types'

const STATUS_VARIANT: Record<FindingStatus, string> = {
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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside load(), not synchronously in the effect body.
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
            <Button variant="outline-primary" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : undefined
        }
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="d-flex gap-2 align-items-center mb-3">
        <Badge bg={STATUS_VARIANT[finding.status]}>{finding.status.replace('_', ' ')}</Badge>
        <Badge bg="light" text="dark">{finding.ownerTeam}</Badge>
        {finding.policy && <Badge bg="secondary">{finding.policy.title}</Badge>}
      </div>

      {editing ? (
        <Card className="mb-4" style={{ maxWidth: 720 }}>
          <Card.Body>
            <Form onSubmit={(e) => void handleSaveEdit(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Findings Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Recommendation</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={editForm.recommendation}
                  onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Deadline</Form.Label>
                <Form.Control
                  type="date"
                  value={editForm.deadline}
                  onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                  required
                />
              </Form.Group>
              <div className="d-flex gap-2">
                <Button type="submit" disabled={busy}>
                  Save
                </Button>
                <Button variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </Form>
          </Card.Body>
        </Card>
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
      <ListGroup className="mb-4">
        {finding.responses.map((response) => (
          <ListGroup.Item key={response.id}>
            <div className="d-flex justify-content-between">
              <strong>{response.submittedBy.fullName}</strong>
              <span className="text-muted">{new Date(response.createdAt).toLocaleString()}</span>
            </div>
            <Badge bg={response.complianceStatus === 'COMPLIED' ? 'info' : 'warning'} className="my-1">
              {response.complianceStatus}
            </Badge>
            <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>{response.note}</p>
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
                <Badge bg={response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'danger'} className="my-1">
                  {response.review.verdict.replace('_', ' ')}
                </Badge>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{response.review.note}</p>
              </div>
            )}
          </ListGroup.Item>
        ))}
        {finding.responses.length === 0 && <ListGroup.Item className="text-muted">No replies yet</ListGroup.Item>}
      </ListGroup>

      {canReply && (
        <Card style={{ maxWidth: 720 }} className="mb-4">
          <Card.Body>
            <h5>Submit Reply</h5>
            <Form onSubmit={(e) => void handleSubmitReply(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Reply</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Target Compliance Date</Form.Label>
                <Form.Control
                  type="date"
                  value={replyTargetDate}
                  onChange={(e) => setReplyTargetDate(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Status</Form.Label>
                <div>
                  <Form.Check
                    inline
                    type="radio"
                    id="reply-pending"
                    name="replyStatus"
                    label="Pending (still working)"
                    checked={replyStatus === 'PENDING'}
                    onChange={() => setReplyStatus('PENDING')}
                  />
                  <Form.Check
                    inline
                    type="radio"
                    id="reply-complied"
                    name="replyStatus"
                    label="Complied"
                    checked={replyStatus === 'COMPLIED'}
                    onChange={() => setReplyStatus('COMPLIED')}
                  />
                </div>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Proof of compliance (optional)</Form.Label>
                <input
                  type="file"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  className="form-control"
                />
              </Form.Group>
              <Button type="submit" disabled={busy}>
                Submit Reply
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      {canReview && latestResponse && (
        <Card style={{ maxWidth: 720 }} className="mb-4">
          <Card.Body>
            <h5>Review Reply</h5>
            <Form onSubmit={(e) => void handleSubmitReview(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Verdict</Form.Label>
                <div>
                  <Form.Check
                    inline
                    type="radio"
                    id="verdict-verified"
                    name="reviewVerdict"
                    label="Verified Compliance"
                    checked={reviewVerdict === 'VERIFIED_COMPLIANCE'}
                    onChange={() => setReviewVerdict('VERIFIED_COMPLIANCE')}
                  />
                  <Form.Check
                    inline
                    type="radio"
                    id="verdict-not-acceptable"
                    name="reviewVerdict"
                    label="Not Acceptable"
                    checked={reviewVerdict === 'NOT_ACCEPTABLE'}
                    onChange={() => setReviewVerdict('NOT_ACCEPTABLE')}
                  />
                </div>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Note</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  required
                />
              </Form.Group>
              <Button type="submit" disabled={busy}>
                Submit Review
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      <Button variant="link" onClick={() => navigate('/findings')} className="ps-0">
        ← Back to Findings
      </Button>
    </div>
  )
}
```

- [ ] **Step 2: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
```

Expected: both exit 0.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 7: FindingDetail page with timeline, reply, and review"
```

---

### Task 8: Nav entry and routing

**Files:**
- Modify: `frontend/src/layouts/AppShell.tsx`
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `FindingList`, `FindingForm`, `FindingDetail` (Tasks 5–7).
- Produces: `/findings`, `/findings/new`, `/findings/:id` routes; a permission-gated "Findings" sidebar entry visible to any role holding at least one of `findings.view.audit`/`findings.view.compliance`/`findings.submit_response`.

- [ ] **Step 1: Extend `NavItem.permission` to accept an array in `frontend/src/layouts/AppShell.tsx`**

Replace:

```ts
interface NavItem {
  to: string
  label: string
  permission?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/policies', label: 'Policies', permission: 'policies.view' },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission))
```

with:

```ts
interface NavItem {
  to: string
  label: string
  permission?: string | string[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/policies', label: 'Policies', permission: 'policies.view' },
  {
    to: '/findings',
    label: 'Findings',
    permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'],
  },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

function hasNavPermission(item: NavItem, permissions: string[]): boolean {
  if (!item.permission) return true
  const required = Array.isArray(item.permission) ? item.permission : [item.permission]
  return required.some((key) => permissions.includes(key))
}

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))
```

- [ ] **Step 2: Add routes in `frontend/src/App.tsx`**

Add imports after the `PolicyDetail` import:

```ts
import { FindingList } from './pages/findings/FindingList'
import { FindingForm } from './pages/findings/FindingForm'
import { FindingDetail } from './pages/findings/FindingDetail'
```

Add routes after the `policies/:id/edit` route:

```tsx
            <Route path="findings" element={<FindingList />} />
            <Route path="findings/new" element={<FindingForm />} />
            <Route path="findings/:id" element={<FindingDetail />} />
```

- [ ] **Step 3: Type-check and lint the frontend**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0; `npm run build` ends with Vite's `✓ built in ...` output.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/layouts/AppShell.tsx frontend/src/App.tsx
git commit -m "Task 8: Findings nav entry and routing"
```

---

### Task 9: Full lifecycle verification pass

**Files:** none (verification only).

**Interfaces:** none — exercises the full stack built in Tasks 1–8.

- [ ] **Step 1: Seed test users for each role**

```bash
cd "C:/www/project/grc-system/backend"
npm run dev
```

Log in as `admin@grc.local` / `Admin@12345` in the browser (`npm run dev` in `frontend/` too, per `[[project_grc_environment_quirks]]` port-collision guidance — use alternate ports if 4000/5173 are occupied). Via the Users admin page, create (if they don't already exist): one `Audit`-role user, one `Compliance`-role user, one `Users`-role user with a branch assigned. Note their emails/passwords.

- [ ] **Step 2: Cross-team creation is rejected**

Log in as the Audit officer, go to Findings → New Finding, select owning team "Compliance" but pick the Audit officer as assigned officer (or vice versa). Submit. Expected: 400 error "Assigned officer must hold the Compliance role" (or Audit, per whichever mismatch was tried) — confirms `createFinding`'s role-match check.

- [ ] **Step 3: Create a valid Audit-owned finding**

As the Audit officer, create a finding: owning team Audit, assigned officer = self, branch and personnel = the seeded Users-role user, any description/recommendation/deadline. Submit. Expected: redirected to `/findings/<id>`, status badge shows PENDING, code is `FND-2026-0001` (or next sequential number if findings already exist).

- [ ] **Step 4: Compliance sees Audit's finding; Audit doesn't see Compliance's**

Log in as the Compliance officer → open Findings list → confirm the Audit-owned finding from Step 3 **is visible**. Create a second finding owned by Compliance (assigned to self). Log out, log in as a *different* Audit-only officer (not Compliance) → confirm the Compliance-owned finding **does not appear** in the list and `GET /api/findings/<compliance-finding-id>` returns 404 if navigated to directly. This is the spec's core visibility rule.

- [ ] **Step 5: Personnel reply — PENDING checkpoint**

Log in as the Users-role personnel → Findings list shows only the finding(s) assigned to them → open the Audit finding from Step 3 → Submit Reply with status "Pending (still working)" and an attached file (any PDF/PNG under 10MB). Expected: timeline shows the new reply with the attachment as a downloadable link; finding status stays PENDING; reply form is still visible (can submit again).

- [ ] **Step 6: Officer edit while still PENDING**

Log in as the Audit officer (assigned officer) → open the finding → the "Edit" button is still visible (edit is gated on `status = PENDING`, which holds regardless of how many checkpoint replies exist). Click it, change the description, Save. Expected: 200, description updates, timeline unaffected.

- [ ] **Step 7: Personnel submits COMPLIED reply**

Back as personnel, submit another reply with status "Complied". Expected: finding status flips to COMPLIED; reply form disappears (status no longer PENDING); Edit button (if you log back in as the officer) is also gone now (status is COMPLIED, not PENDING).

- [ ] **Step 8: Officer rejects**

Log in as the Audit officer → Review Reply form is now visible → submit verdict "Not Acceptable" with a note. Expected: finding status resets to PENDING; timeline shows the rejection review nested under the COMPLIED reply; reply form reappears for personnel.

- [ ] **Step 9: Second reply and verification**

As personnel, submit a second COMPLIED reply. As the officer, review with "Verified Compliance". Expected: finding status becomes VERIFIED_COMPLIANCE (terminal); no reply or review form shown to either party; timeline shows both full reply/review cycles.

- [ ] **Step 10: Confirm findings.edit_own is scoped per-officer, not per-team**

Create a new PENDING finding owned by Audit but assigned to a *different* Audit officer than the one currently logged in (needs a second Audit-role test user). Confirm the logged-in Audit officer does **not** see an Edit button on that finding (only the actual `assignedOfficerId` can edit), even though both are on the Audit team.

- [ ] **Step 11: Final type-check and lint (both projects)**

```bash
cd "C:/www/project/grc-system/backend"
npx tsc --noEmit
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all clean, exit 0. Stop both dev servers (Ctrl+C).

- [ ] **Step 12: Commit (if Steps 1–10 surfaced any fixes)**

If any bugs were found and fixed during this pass, commit them individually with descriptive messages (`git add <files>`, `git commit -m "Fix: <description>"`). If no fixes were needed, this task has no commit of its own — Task 8 remains the last commit until this phase is merged per `superpowers:finishing-a-development-branch`.
