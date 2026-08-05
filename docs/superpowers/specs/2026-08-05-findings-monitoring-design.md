# GRC System — Findings Monitoring (Phase C) Design

**Date:** 2026-08-05
**Status:** Design approved by user in conversation; spec drafted — awaiting user review of this document before proceeding to `superpowers:writing-plans`.

## Purpose

Phase B (Policy Database, `docs/superpowers/specs/` — implemented, merged into `develop`) gave Audit/Compliance a place to register policies. This phase implements the core of the GRC system's original spec item 3, "Findings monitoring": Audit/Compliance officers log findings against a branch/personnel, the concerned personnel replies with proof of compliance, and the officer reviews that reply — closing the loop or kicking it back for another attempt.

This also implements spec item 1a — Compliance can view Audit's findings, but Audit cannot view Compliance's — via the already-seeded permission split (`findings.view.audit` vs `findings.view.compliance`; see `backend/prisma/seed.ts`).

Reports (spec item 4 — view by Branch/Finding/Date, historical records) is explicitly **out of scope** for this phase; the findings list's own filters cover ad-hoc lookups for now.

## Current State (as of design time)

- Backend: `backend/src/modules/{departments,branches,roles,users,audit,policies}/` — each a `*.schema.ts` (zod validation) + `*.service.ts` (Prisma queries, business rules, thrown `*ServiceError`) + `*.controller.ts` (thin, calls service) + `*.routes.ts` (per-route `requirePermission`, never a blanket `router.use(verifyJwt, requirePermission(...))` — that was a real bug found and fixed in Phase B; `auditRouter`/`policiesRouter` are the correct reference pattern).
- `backend/prisma/seed.ts` already defines the full findings permission set — `findings.create`, `findings.edit_own`, `findings.view.audit`, `findings.view.compliance`, `findings.submit_response`, `findings.verify`, `findings.reject` — and assigns them: **Audit** gets `.view.audit` only; **Compliance** gets both `.view.audit` and `.view.compliance`; **Users** gets only `findings.submit_response`. This phase implements against that existing seed, not the reverse.
- File uploads: `backend/src/middleware/upload.ts` — per-entity `multer.diskStorage`, disk path `backend/uploads/<entity>/<id>/`, UUID-prefixed filenames, MIME allowlist (PDF/Word/Excel/PNG/JPEG), 10MB limit. `uploadPolicyAttachment` is the reference to copy for a new `uploadFindingAttachment`.
- Frontend: `frontend/src/pages/policies/{PolicyList,PolicyForm,PolicyDetail}.tsx` + `types.ts` is the direct structural precedent — react-bootstrap, local component state (no global state library), permission-gated nav entries in `frontend/src/layouts/AppShell.tsx`.
- `Policy` model already exists (`backend/prisma/schema.prisma`) with `PUBLISHED` status — this phase adds an optional FK from `Finding` to it.

## Decisions

| Question | Decision |
|---|---|
| Finding assignee | Always a specific `User` (Users role) — not just a branch. |
| Finding ownership | Explicitly chosen at creation: creator picks an owning team (`AUDIT` or `COMPLIANCE`) and a specific assigned officer within that team — not implicitly the creator's own team. |
| Reply/review history | Full history kept — every personnel reply and every officer review verdict is its own timestamped record, not overwritten. |
| Finding ID | Human-readable code, `FND-YYYY-NNNN` (year + zero-padded sequence), generated server-side on creation. |
| Reports | Out of scope this phase — deferred until real findings data exists. |
| Policy tag | Single optional FK (`policyId`) — one policy per finding, not many-to-many. |
| Review permission scope | Any officer on the owning team can review/verify a reply (matches the un-suffixed `findings.verify`/`findings.reject` permission keys) — `assignedOfficerId` governs editing the finding's core fields, not who may review. |

## Data Model

Four new Prisma models, following the existing normalized-table convention (mirrors how Phase B split `PolicyAttachment`/`PolicyTarget`/`PolicyAcknowledgement` out of `Policy` rather than using JSON blobs):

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

model Finding {
  id               Int              @id @default(autoincrement())
  code             String           @unique          // FND-2026-0001
  branchId         Int
  personnelId      Int                                // concerned User (Users role)
  description      String           @db.Text
  recommendation   String           @db.Text
  deadline         DateTime
  policyId         Int?
  ownerTeam        FindingOwnerTeam
  assignedOfficerId Int
  status           FindingStatus    @default(PENDING)
  createdById      Int
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt

  branch         Branch    @relation(fields: [branchId], references: [id])
  personnel      User      @relation("FindingPersonnel", fields: [personnelId], references: [id])
  policy         Policy?   @relation(fields: [policyId], references: [id])
  assignedOfficer User     @relation("FindingAssignedOfficer", fields: [assignedOfficerId], references: [id])
  createdBy      User      @relation("FindingCreatedBy", fields: [createdById], references: [id])
  responses      FindingResponse[]
  reviews        FindingReview[]

  @@index([branchId])
  @@index([personnelId])
  @@index([status])
  @@index([ownerTeam])
  @@map("findings")
}

model FindingResponse {
  id                   Int             @id @default(autoincrement())
  findingId            Int
  submittedById        Int
  note                 String          @db.Text
  targetComplianceDate DateTime
  complianceStatus     ResponseComplianceStatus
  createdAt            DateTime        @default(now())

  finding     Finding                   @relation(fields: [findingId], references: [id], onDelete: Cascade)
  submittedBy User                      @relation(fields: [submittedById], references: [id])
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
  id               Int           @id @default(autoincrement())
  findingId        Int
  findingResponseId Int          @unique   // the one response this verdict is reviewing
  reviewedById     Int
  verdict          ReviewVerdict
  note             String        @db.Text
  createdAt        DateTime      @default(now())

  finding  Finding         @relation(fields: [findingId], references: [id], onDelete: Cascade)
  response FindingResponse @relation(fields: [findingResponseId], references: [id])
  reviewedBy User          @relation(fields: [reviewedById], references: [id])

  @@map("finding_reviews")
}
```

`Finding.code` generation: `FND-<currentYear>-<seq>`, sequence computed server-side inside the create transaction (count existing findings for the year + 1, zero-padded to 4 digits). Simple counting query is fine at this scale — no separate sequence table needed.

## Status State Machine

1. Officer creates a `Finding` → `status = PENDING` (awaiting personnel's first reply).
2. Personnel opens their assigned finding and submits a `FindingResponse`:
   - `complianceStatus = PENDING` — "still working" checkpoint. `Finding.status` stays `PENDING`. They can submit another response later.
   - `complianceStatus = COMPLIED` — asserts done. `Finding.status` becomes `COMPLIED`, entering the owning team's review queue.
3. Any officer on the `ownerTeam` reviews the finding **while `status = COMPLIED`**, creating a `FindingReview` tied to that specific `FindingResponse` (`findingResponseId` — enforces one review per response via `@unique`):
   - `VERIFIED_COMPLIANCE` → `Finding.status = VERIFIED_COMPLIANCE`. Terminal — closed.
   - `NOT_ACCEPTABLE` → `Finding.status` auto-resets to `PENDING`. Personnel must submit a new response; the cycle repeats from step 2.
4. Reviewing is only possible while `status = COMPLIED` — i.e. only the latest (unreviewed) response is reviewable. This is enforced server-side, not just in the UI.

## Backend API

New module `backend/src/modules/findings/` (`findings.schema.ts`, `findings.service.ts`, `findings.controller.ts`, `findings.routes.ts`), mirroring the `policies` module's layering. All routes `verifyJwt` + per-route `requirePermission` (no blanket `.use()`).

| Route | Permission | Notes |
|---|---|---|
| `GET /api/findings` | `findings.view.audit` OR `findings.view.compliance` OR self (`personnelId = actor.id`, no permission key — Users role reaches this via `findings.submit_response` implying read access to their own) | List, scoped: Audit role → `ownerTeam = AUDIT` rows only; Compliance role → all rows; Users role → only rows where `personnelId = self`. Query filters by branch/status/date. |
| `GET /api/findings/:id` | same scoping as list | 403 if the finding falls outside the actor's scope (not just filtered out of a list). |
| `POST /api/findings` | `findings.create` | Body includes `assignedOfficerId`; service validates that user actually holds the chosen `ownerTeam`'s role. |
| `PATCH /api/findings/:id` | `findings.edit_own` | Only if `assignedOfficerId = actor.id` AND `status = PENDING` (covers both the initial pre-reply state and a post-`NOT_ACCEPTABLE` reset) — editing core details (description, deadline, policy tag) is for correcting a finding while nothing is currently mid-review; blocked while `status = COMPLIED` since a response is actively awaiting review at that point. |
| `POST /api/findings/:id/responses` | `findings.submit_response` | Only if `personnelId = actor.id` and `Finding.status = PENDING`. |
| `POST /api/findings/:id/responses/:responseId/attachments` | `findings.submit_response` | Only the response's own `submittedById = actor.id`; multer upload via new `uploadFindingAttachment` (same pattern as `uploadPolicyAttachment`, storage root `backend/uploads/findings/<findingId>/<responseId>/`). |
| `GET /api/findings/:id/responses/:responseId/attachments/:attachmentId/download` | same view scoping as `GET /api/findings/:id` | |
| `POST /api/findings/:id/reviews` | `findings.verify` (if verdict = `VERIFIED_COMPLIANCE`) or `findings.reject` (if verdict = `NOT_ACCEPTABLE`) | Only if actor's role matches `Finding.ownerTeam`, and only while `Finding.status = COMPLIED`; targets the current (latest, unreviewed) response automatically — no need to pass `responseId` in the body. |

## Frontend Pages

New `frontend/src/pages/findings/` (`FindingList.tsx`, `FindingForm.tsx`, `FindingDetail.tsx`, `types.ts`), following the Policy pages' structural precedent (react-bootstrap tables/modals/forms, local state, `getApiErrorMessage` for error display).

- **`FindingList.tsx`** (route `/findings`) — table: Code / Branch / Personnel / Status / Deadline. Filters: branch, status. Rows scoped server-side per the API table above. "New Finding" button visible only with `findings.create` permission.
- **`FindingForm.tsx`** (route `/findings/new`) — create form: branch (dropdown), personnel (user picker filtered to Users-role members, optionally narrowed by selected branch), description, recommendation, deadline (date picker), policy tag (optional dropdown of `PUBLISHED` policies), owner team (Audit/Compliance radio) + assigned officer (user picker filtered to that team's role members).
- **`FindingDetail.tsx`** (route `/findings/:id`) — finding header details, then a chronological timeline interleaving `FindingResponse`s (with their attachments) and `FindingReview`s. Below the timeline, a contextual action panel:
  - Personnel, when `personnelId = self` and `status = PENDING`: reply form (note, target compliance date, compliance status radio, file attachment).
  - Officer, when actor's role matches `ownerTeam` and `status = COMPLIED`: review form (verdict radio, note).
  - Otherwise: read-only, no action panel.

`AppShell.tsx` nav: new entry `{ to: '/findings', label: 'Findings', permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'] }` (nav gating needs to support "any of" a permission list — check whether the existing `NavItem`/permission-gate helper already supports an array or only a single key; extend it if not, following its current shape).

## File Uploads

New `uploadFindingAttachment` in `backend/src/middleware/upload.ts`, copied from `uploadPolicyAttachment`: same MIME allowlist (PDF/Word/Excel/PNG/JPEG) and 10MB limit, storage root `backend/uploads/findings/<findingId>/<responseId>/`, UUID-prefixed filenames.

## Out of Scope

- Reports module (spec item 4) — deferred to its own future phase.
- Notifications/alerts (e.g. emailing personnel when a finding is assigned, or an officer when a reply lands) — no notification system exists yet in this codebase.
- Editing/deleting a `FindingResponse` or `FindingReview` once submitted — history is append-only by design (full audit trail requirement).
- Bulk finding import or CSV export.
- Dashboard wiring — the Phase A dashboard's "Findings Resolved" placeholder metric stays hardcoded; wiring it to real `Finding` counts is a small follow-up, not bundled into this phase's plan.

## Verification

Same convention as prior phases (no automated test framework in this project):

1. Backend: `npx prisma generate` after schema changes, `npx prisma migrate dev` (or equivalent for this environment — see `[[project_grc_environment_quirks]]` for the `allowPublicKeyRetrieval` connection-string quirk), `npx tsc --noEmit` clean.
2. Frontend: `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` all clean.
3. Manual smoke pass covering the full lifecycle across roles (needs at least one seeded Audit user, one Compliance user, one Users-role personnel — or create them via the existing Users admin page):
   - Audit officer creates a finding assigned to a Compliance officer's team → 403 rejected (owner team / assigned officer role mismatch validation).
   - Audit officer creates a finding owned by `AUDIT`, assigned to themselves, targeting a real branch + personnel user.
   - Log in as that Compliance officer → **can** see the Audit-owned finding in their list (view.compliance implies view.audit). Log in as a different Audit officer with no Compliance role → **cannot** see any Compliance-owned finding (create one to confirm) — this is the spec's core "Compliance sees Audit, not vice versa" rule.
   - Log in as the assigned personnel (Users role) → finding appears in their scoped list, reply form visible, submit a `PENDING` checkpoint reply with an attachment → status stays `PENDING`, finding still editable-by-officer path unaffected since a response now exists (confirm `PATCH` is now blocked).
   - Personnel submits a `COMPLIED` reply → status flips to `COMPLIED`, review form now visible to officers on the owning team, reply form disappears for personnel.
   - Officer reviews with `NOT_ACCEPTABLE` → status auto-resets to `PENDING`, reply form reappears for personnel, timeline shows both the original response and the rejection review.
   - Personnel submits a second `COMPLIED` reply → officer reviews with `VERIFIED_COMPLIANCE` → status becomes terminal, no further action panel for either side, full 2-response/2-review timeline visible.
   - Confirm `Finding.code` values are sequential and unique (`FND-2026-0001`, `FND-2026-0002`, ...).

## Note for whoever executes this

Once this spec is reviewed and approved, generate a task-by-task implementation plan via `superpowers:writing-plans`, following the same granular, checkbox-driven style as prior phases (see `docs/superpowers/plans/` for format convention: Global Constraints section, per-task Files/Interfaces/Steps, checkbox syntax, one commit per task). Suggested task order: (1) Prisma schema + migration + seed check (permissions already exist, just verify), (2) backend `findings` module (schema/service/controller/routes) + `uploadFindingAttachment` middleware, (3) frontend `types.ts` + `FindingList`, (4) `FindingForm`, (5) `FindingDetail` with timeline + reply/review action panels, (6) nav entry + any multi-permission nav-gate extension, (7) full verification pass per the checklist above. Use a git worktree per `[[project_grc_environment_quirks]]` guidance, consistent with how Phase B (Policy Database) was built.
