# Policy Memo Fields + Description Image Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Ref/Memo Number, Memo Date, and Publish Date fields to the Policy create/edit form, and let Description be either typed text or a single uploaded image.

**Architecture:** Four new nullable columns on `Policy` (`memoNumber`, `memoDate`, `publishDate`, `descriptionImageUrl`, `descriptionImageMimeType`); `description` becomes nullable. `memoNumber` is the only "Ref" storage — nothing else stores a ref value. The description image is uploaded via a second multipart call after the policy JSON is created/updated, mirroring the existing `PolicyAttachment` upload flow (same `POLICY_UPLOAD_ROOT`/multer pattern), and served through a dedicated `GET .../description-image` route that the frontend points an `<img src>` at directly (same cookie-auth pattern `FindingDetail` already uses for image attachments).

**Tech Stack:** Express 5 + Prisma 7 + MariaDB adapter + Zod 4 (backend); React 18 + MUI 9 + Vite (frontend). No test framework is configured in this repo (no `*.test.ts`/jest/vitest) — verification is via `tsc --noEmit` type-checking plus manual smoke-testing through the running dev servers, matching how prior tasks in this repo were verified.

## Global Constraints

- `memoNumber`, `memoDate`, `publishDate`, `descriptionImageUrl`, `descriptionImageMimeType` are all **nullable** DB columns — no backfill migration for existing rows.
- `description` becomes nullable (`String? @db.Text`).
- `memoNumber` is the single source of truth for "Ref" — do not add a separate `ref` column or field anywhere.
- `publishDate` is a new manually-entered field, fully independent from the existing `publishedAt` column/workflow (`POST /api/policies/:id/publish`) — do not touch `publishedAt` or the publish action.
- At the API-validation layer (Zod), `memoNumber`/`memoDate`/`publishDate` are **required** on create (even though the DB column is nullable, to accommodate pre-existing rows).
- Exactly one of description-text / description-image must be present — enforced client-side in the form; not cross-validated atomically server-side (the image upload is a second call, same as attachments already work).
- The description-image endpoints follow the exact same rules as `PolicyAttachment` endpoints: mutate only on `DRAFT` policies, permission `policies.upload_document` for write, `policies.view` for read, files stored under `POLICY_UPLOAD_ROOT/<policyId>/`.
- Only PNG/JPEG accepted for the description image.
- `createNewVersion` copies `memoNumber`/`memoDate`/`publishDate`/`description` text to the new draft, but **not** the description image — consistent with how it already doesn't copy `PolicyAttachment` rows.
- No new column/field on `PolicyList`'s table, no cross-field date validation (e.g. publishDate vs memoDate ordering) — out of scope.

---

## File Structure

- Modify `backend/prisma/schema.prisma` — new `Policy` columns.
- Modify `backend/src/modules/policies/policies.schema.ts` — Zod validation for the 3 new fields + nullable description.
- Modify `backend/src/modules/policies/policies.service.ts` — select projection, create/update/new-version data, new `setDescriptionImage`/`removeDescriptionImage`/`getDescriptionImageForServe` functions.
- Modify `backend/src/modules/policies/policies.controller.ts` — new `uploadDescriptionImage`/`deleteDescriptionImage`/`downloadDescriptionImage` handlers.
- Modify `backend/src/middleware/upload.ts` — new `uploadPolicyDescriptionImage` multer instance (image-only file filter), reusing the existing policy disk storage.
- Modify `backend/src/modules/policies/policies.routes.ts` — 3 new routes.
- Modify `frontend/src/pages/policies/types.ts` — new `Policy` fields.
- Modify `frontend/src/pages/policies/policyFormState.ts` — new form-state shape.
- Modify `frontend/src/pages/policies/PolicyFormFields.tsx` — new fields + Text/Image toggle UI.
- Modify `frontend/src/pages/policies/PolicyCreateModal.tsx` — submit wiring.
- Modify `frontend/src/pages/policies/PolicyForm.tsx` — load + submit wiring for edit.
- Modify `frontend/src/pages/policies/PolicyDetail.tsx` — display Ref/Memo Date/Publish Date + image-or-text description.

---

### Task 1: Prisma schema — new Policy columns + migration

**Files:**
- Modify: `backend/prisma/schema.prisma:160-184`

**Interfaces:**
- Produces: `Policy.memoNumber: string | null`, `Policy.memoDate: Date | null`, `Policy.publishDate: Date | null`, `Policy.descriptionImageUrl: string | null`, `Policy.descriptionImageMimeType: string | null`, `Policy.description: string | null` (now nullable) — all later tasks read/write these exact Prisma field names.

- [ ] **Step 1: Edit the `Policy` model**

In `backend/prisma/schema.prisma`, replace:

```prisma
model Policy {
  id          Int               @id @default(autoincrement())
  title       String
  description String            @db.Text
  type        PolicyType
  category    String?
  version     Int               @default(1)
  groupId     Int
  status      PolicyStatus      @default(DRAFT)
  targetScope PolicyTargetScope @default(ALL)
  createdById Int
  publishedAt DateTime?
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt
```

with:

```prisma
model Policy {
  id                       Int               @id @default(autoincrement())
  title                    String
  description              String?           @db.Text
  type                     PolicyType
  category                 String?
  memoNumber               String?
  memoDate                 DateTime?
  publishDate              DateTime?
  descriptionImageUrl      String?
  descriptionImageMimeType String?
  version                  Int               @default(1)
  groupId                  Int
  status                   PolicyStatus      @default(DRAFT)
  targetScope              PolicyTargetScope @default(ALL)
  createdById              Int
  publishedAt              DateTime?
  createdAt                DateTime          @default(now())
  updatedAt                DateTime          @updatedAt
```

(Leave the relations block below `updatedAt` — `createdBy`, `targets`, `attachments`, `acknowledgements`, `findings`, and the `@@index`/`@@map` lines — unchanged.)

- [ ] **Step 2: Verify `backend/.env` has a working `DATABASE_URL`**

Check `backend/.env` exists and its `DATABASE_URL` includes `?allowPublicKeyRetrieval=true` (this repo's shared local MySQL requires it — without it every query fails with `RSA public key is not available client side`). If `backend/.env` is missing (fresh worktree), create it with the same `DATABASE_URL`/`JWT_SECRET` as the main checkout's `backend/.env`, plus `PORT`, `NODE_ENV`, `CORS_ORIGIN`.

- [ ] **Step 3: Generate and run the migration**

Run from `backend/`:

```bash
npx prisma migrate dev --name add_policy_memo_fields
```

Expected: Prisma prints `Your database is now in sync with your schema` and creates `backend/prisma/migrations/<timestamp>_add_policy_memo_fields/migration.sql` containing `ALTER TABLE` statements adding the 5 new nullable columns and dropping the `NOT NULL` constraint on `description`. It also regenerates the Prisma client.

- [ ] **Step 4: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: fails with pre-existing errors in `policies.service.ts`/`policies.schema.ts` (they still reference `description` as required in a couple of spots) — that's expected and fixed in Tasks 2–3. If it fails anywhere else, stop and investigate before continuing.

- [ ] **Step 5: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations
git commit -m "Task 1: add memo/description-image columns to Policy schema"
```

---

### Task 2: Backend — memo fields in validation, service, and controller

**Files:**
- Modify: `backend/src/modules/policies/policies.schema.ts`
- Modify: `backend/src/modules/policies/policies.service.ts`

**Interfaces:**
- Consumes: `Policy.memoNumber`/`memoDate`/`publishDate`/`description` (nullable) from Task 1.
- Produces: `CreatePolicyInput`/`UpdatePolicyInput` now include `memoNumber: string`, `memoDate: Date`, `publishDate: Date`, `description: string | null | undefined`. `listPolicies`/`getPolicy` responses include `memoNumber`, `memoDate`, `publishDate` (used by Task 5's frontend `Policy` type).

- [ ] **Step 1: Update `createPolicySchema` and `updatePolicySchema`**

In `backend/src/modules/policies/policies.schema.ts`, replace the `createPolicySchema` definition:

```ts
export const createPolicySchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1),
    type: policyTypeSchema,
    category: z.string().optional(),
    targetScope: targetScopeSchema.default('ALL'),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
  .refine(hasAtLeastOneTarget, {
    message: 'At least one department or branch must be selected for a specific-scope policy',
    path: ['targetDepartmentIds'],
  });
```

with:

```ts
export const createPolicySchema = z
  .object({
    title: z.string().min(1),
    description: z.string().min(1).nullable().optional(),
    type: policyTypeSchema,
    category: z.string().optional(),
    memoNumber: z.string().min(1),
    memoDate: z.coerce.date(),
    publishDate: z.coerce.date(),
    targetScope: targetScopeSchema.default('ALL'),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
  .refine(hasAtLeastOneTarget, {
    message: 'At least one department or branch must be selected for a specific-scope policy',
    path: ['targetDepartmentIds'],
  });
```

And replace the `updatePolicySchema` object body (keep the `.refine(...)` call below it unchanged):

```ts
export const updatePolicySchema = z
  .object({
    title: z.string().min(1).optional(),
    description: z.string().min(1).optional(),
    type: policyTypeSchema.optional(),
    category: z.string().optional(),
    targetScope: targetScopeSchema.optional(),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
```

with:

```ts
export const updatePolicySchema = z
  .object({
    title: z.string().min(1).optional(),
    description: z.string().min(1).nullable().optional(),
    type: policyTypeSchema.optional(),
    category: z.string().optional(),
    memoNumber: z.string().min(1).optional(),
    memoDate: z.coerce.date().optional(),
    publishDate: z.coerce.date().optional(),
    targetScope: targetScopeSchema.optional(),
    targetDepartmentIds: z.array(z.number().int()).optional(),
    targetBranchIds: z.array(z.number().int()).optional(),
  })
```

- [ ] **Step 2: Add the new fields to the select projection**

In `backend/src/modules/policies/policies.service.ts`, in `policySelectForActor`, replace:

```ts
    id: true,
    title: true,
    description: true,
    type: true,
    category: true,
    version: true,
    groupId: true,
    status: true,
    targetScope: true,
    publishedAt: true,
```

with:

```ts
    id: true,
    title: true,
    description: true,
    type: true,
    category: true,
    memoNumber: true,
    memoDate: true,
    publishDate: true,
    descriptionImageUrl: true,
    version: true,
    groupId: true,
    status: true,
    targetScope: true,
    publishedAt: true,
```

(`descriptionImageMimeType` is deliberately not selected here — it's only needed server-side when serving the image file in Task 3, not in the general policy payload.)

- [ ] **Step 3: Wire the fields into `createPolicy`**

In `createPolicy`, replace:

```ts
    const created = await tx.policy.create({
      data: {
        title: input.title,
        description: input.description,
        type: input.type,
        category: input.category,
        targetScope: input.targetScope,
        createdById: actorId,
        groupId: 0,
      },
    });
```

with:

```ts
    const created = await tx.policy.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        type: input.type,
        category: input.category,
        memoNumber: input.memoNumber,
        memoDate: input.memoDate,
        publishDate: input.publishDate,
        targetScope: input.targetScope,
        createdById: actorId,
        groupId: 0,
      },
    });
```

- [ ] **Step 4: Wire the fields into `updatePolicy`**

In `updatePolicy`, replace:

```ts
  const policy = await prisma.policy.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      category: input.category,
      targetScope: input.targetScope,
    },
  });
```

with:

```ts
  const policy = await prisma.policy.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      category: input.category,
      memoNumber: input.memoNumber,
      memoDate: input.memoDate,
      publishDate: input.publishDate,
      targetScope: input.targetScope,
    },
  });
```

(Prisma skips any key whose value is `undefined`, so omitted optional fields are left untouched; passing `description: null` explicitly clears it — this is how the frontend will clear text when switching to image mode in Task 8.)

- [ ] **Step 5: Carry the fields into `createNewVersion`**

In `createNewVersion`, replace:

```ts
  const draft = await prisma.policy.create({
    data: {
      title: source.title,
      description: source.description,
      type: source.type,
      category: source.category,
      targetScope: source.targetScope,
      groupId: source.groupId,
      version: (maxVersion._max.version ?? source.version) + 1,
      createdById: actorId,
      status: 'DRAFT',
    },
  });
```

with:

```ts
  const draft = await prisma.policy.create({
    data: {
      title: source.title,
      description: source.description,
      type: source.type,
      category: source.category,
      memoNumber: source.memoNumber,
      memoDate: source.memoDate,
      publishDate: source.publishDate,
      targetScope: source.targetScope,
      groupId: source.groupId,
      version: (maxVersion._max.version ?? source.version) + 1,
      createdById: actorId,
      status: 'DRAFT',
    },
  });
```

(No `descriptionImageUrl`/`descriptionImageMimeType` here — per the Global Constraints, the image is not carried to a new version, same as attachments.)

- [ ] **Step 6: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add backend/src/modules/policies/policies.schema.ts backend/src/modules/policies/policies.service.ts
git commit -m "Task 2: wire memo number/date and publish date through policy create/update/new-version"
```

---

### Task 3: Backend — description-image upload/delete/serve endpoints

**Files:**
- Modify: `backend/src/middleware/upload.ts`
- Modify: `backend/src/modules/policies/policies.service.ts`
- Modify: `backend/src/modules/policies/policies.controller.ts`
- Modify: `backend/src/modules/policies/policies.routes.ts`

**Interfaces:**
- Consumes: `POLICY_UPLOAD_ROOT`, `PolicyServiceError`, `UploadedFile` (already defined in `policies.service.ts` above `addAttachment`), `handleServiceError` (already defined in `policies.controller.ts`).
- Produces: `uploadPolicyDescriptionImage` (multer instance, exported from `upload.ts`); `setDescriptionImage(policyId, file, actorId, ipAddress)`, `removeDescriptionImage(policyId, actorId, ipAddress)`, `getDescriptionImageForServe(policyId)` (exported from `policies.service.ts`); `uploadDescriptionImage`, `deleteDescriptionImage`, `downloadDescriptionImage` controller handlers; routes `POST/DELETE/GET /api/policies/:id/description-image`.

- [ ] **Step 1: Add the image-only multer instance**

In `backend/src/middleware/upload.ts`, rename the existing `storage` const used by policy attachments to `policyStorage` (it's referenced once, by `uploadPolicyAttachment`) and add a second multer instance that reuses it with an image-only file filter. Replace:

```ts
const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const policyId = String(req.params.id);
    const dir = path.join(POLICY_UPLOAD_ROOT, policyId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    cb(null, `${randomUUID()}-${file.originalname}`);
  },
});

export const uploadPolicyAttachment = multer({
  storage,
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

with:

```ts
const policyStorage = multer.diskStorage({
  destination(req, _file, cb) {
    const policyId = String(req.params.id);
    const dir = path.join(POLICY_UPLOAD_ROOT, policyId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    cb(null, `${randomUUID()}-${file.originalname}`);
  },
});

export const uploadPolicyAttachment = multer({
  storage: policyStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type'));
      return;
    }
    cb(null, true);
  },
});

const DESCRIPTION_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg']);

export const uploadPolicyDescriptionImage = multer({
  storage: policyStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!DESCRIPTION_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Description image must be PNG or JPEG'));
      return;
    }
    cb(null, true);
  },
});
```

- [ ] **Step 2: Add the service functions**

In `backend/src/modules/policies/policies.service.ts`, add the following after `removeAttachment` (i.e. right before `getAttachmentForDownload`), reusing the `UploadedFile` interface already declared above `addAttachment`:

```ts
export async function setDescriptionImage(
  policyId: number,
  file: UploadedFile,
  actorId: number,
  ipAddress: string | null
) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (policy.status !== 'DRAFT') {
    fs.unlinkSync(path.join(POLICY_UPLOAD_ROOT, String(policyId), file.filename));
    throw new PolicyServiceError('The description image can only be set on a draft policy', 409);
  }

  if (policy.descriptionImageUrl) {
    const previousPath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
    if (fs.existsSync(previousPath)) {
      fs.unlinkSync(previousPath);
    }
  }

  const updated = await prisma.policy.update({
    where: { id: policyId },
    data: {
      descriptionImageUrl: path.join(String(policyId), file.filename),
      descriptionImageMimeType: file.mimetype,
    },
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'DESCRIPTION_IMAGE_UPLOAD',
    recordId: String(policyId),
    description: `Set description image on policy "${policy.title}"`,
    ipAddress,
  });

  return { descriptionImageUrl: updated.descriptionImageUrl, descriptionImageMimeType: updated.descriptionImageMimeType };
}

export async function removeDescriptionImage(policyId: number, actorId: number, ipAddress: string | null) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (policy.status !== 'DRAFT') {
    throw new PolicyServiceError('The description image can only be removed from a draft policy', 409);
  }
  if (!policy.descriptionImageUrl) {
    return;
  }

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  await prisma.policy.update({
    where: { id: policyId },
    data: { descriptionImageUrl: null, descriptionImageMimeType: null },
  });

  await logAction({
    userId: actorId,
    module: 'policies',
    action: 'DESCRIPTION_IMAGE_DELETE',
    recordId: String(policyId),
    description: `Removed description image from policy "${policy.title}"`,
    ipAddress,
  });
}

export async function getDescriptionImageForServe(policyId: number) {
  const policy = await prisma.policy.findUniqueOrThrow({ where: { id: policyId } });
  if (!policy.descriptionImageUrl) {
    throw new PolicyServiceError('This policy has no description image', 404);
  }

  const absolutePath = path.join(POLICY_UPLOAD_ROOT, policy.descriptionImageUrl);
  if (!fs.existsSync(absolutePath)) {
    throw new PolicyServiceError('Description image file is missing on disk', 404);
  }

  return { absolutePath, mimeType: policy.descriptionImageMimeType };
}
```

- [ ] **Step 3: Add the controller handlers**

In `backend/src/modules/policies/policies.controller.ts`, add after `deleteAttachment` (before `downloadAttachment`):

```ts
export async function uploadDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No image uploaded' });
    return;
  }
  try {
    const result = await policiesService.setDescriptionImage(
      Number(req.params.id),
      file,
      getAuthUserId(req),
      req.ip ?? null
    );
    res.status(201).json(result);
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function deleteDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    await policiesService.removeDescriptionImage(Number(req.params.id), getAuthUserId(req), req.ip ?? null);
    res.status(204).send();
  } catch (err) {
    if (handleServiceError(err, res)) return;
    throw err;
  }
}

export async function downloadDescriptionImage(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { absolutePath, mimeType } = await policiesService.getDescriptionImageForServe(Number(req.params.id));
    res.setHeader('Content-Type', mimeType ?? 'application/octet-stream');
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
```

- [ ] **Step 4: Add the routes**

In `backend/src/modules/policies/policies.routes.ts`, replace the `import` line:

```ts
import { uploadPolicyAttachment } from '../../middleware/upload.js';
```

with:

```ts
import { uploadPolicyAttachment, uploadPolicyDescriptionImage } from '../../middleware/upload.js';
```

Then add, after the existing `attachments/:attachmentId/download` route at the end of the file:

```ts
policiesRouter.post(
  '/policies/:id/description-image',
  requirePermission('policies.upload_document'),
  uploadPolicyDescriptionImage.single('image'),
  policiesController.uploadDescriptionImage
);
policiesRouter.delete(
  '/policies/:id/description-image',
  requirePermission('policies.upload_document'),
  policiesController.deleteDescriptionImage
);
policiesRouter.get(
  '/policies/:id/description-image',
  requirePermission('policies.view'),
  policiesController.downloadDescriptionImage
);
```

- [ ] **Step 5: Type-check**

Run from `backend/`:

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Manual smoke test of the new endpoints**

Start the backend dev server (`npm run dev` from `backend/`, checking `Get-NetTCPConnection -LocalPort 4000` first per this repo's known port-collision issue — use an alternate port via `backend/.env` `PORT`/`CORS_ORIGIN` if occupied by an unrelated process). Log in as `admin@grc.local` / `Admin@12345` through the frontend (or a PowerShell `Invoke-WebRequest -SessionVariable`), create a draft policy, then confirm:
- `POST /api/policies/:id/description-image` with a small PNG returns 201 and the file appears under `backend/uploads/policies/<id>/`.
- `GET /api/policies/:id/description-image` returns the image bytes with `Content-Type: image/png`.
- `DELETE /api/policies/:id/description-image` returns 204 and the file is removed from disk.

- [ ] **Step 7: Commit**

```bash
git add backend/src/middleware/upload.ts backend/src/modules/policies/policies.service.ts backend/src/modules/policies/policies.controller.ts backend/src/modules/policies/policies.routes.ts
git commit -m "Task 3: add policy description-image upload/delete/serve endpoints"
```

---

### Task 4: Frontend — `Policy` type

**Files:**
- Modify: `frontend/src/pages/policies/types.ts`

**Interfaces:**
- Produces: `Policy.memoNumber: string | null`, `Policy.memoDate: string | null`, `Policy.publishDate: string | null`, `Policy.descriptionImageUrl: string | null`, `Policy.description: string | null` (now nullable) — consumed by Tasks 5–9.

- [ ] **Step 1: Update the `Policy` interface**

In `frontend/src/pages/policies/types.ts`, replace:

```ts
export interface Policy {
  id: number
  title: string
  description: string
  type: PolicyType
  category: string | null
  version: number
  groupId: number
  status: PolicyStatus
  targetScope: PolicyTargetScope
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  createdBy: { id: number; fullName: string }
  targets: PolicyTargetRef[]
  attachments: PolicyAttachment[]
  _count: { acknowledgements: number }
  myAcknowledgedAt: string | null
  needsMyAcknowledgement: boolean
}
```

with:

```ts
export interface Policy {
  id: number
  title: string
  description: string | null
  type: PolicyType
  category: string | null
  memoNumber: string | null
  memoDate: string | null
  publishDate: string | null
  descriptionImageUrl: string | null
  version: number
  groupId: number
  status: PolicyStatus
  targetScope: PolicyTargetScope
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  createdBy: { id: number; fullName: string }
  targets: PolicyTargetRef[]
  attachments: PolicyAttachment[]
  _count: { acknowledgements: number }
  myAcknowledgedAt: string | null
  needsMyAcknowledgement: boolean
}
```

- [ ] **Step 2: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: fails — `PolicyDetail.tsx` renders `policy.description` as a plain string in a `Typography` child, which is fine with `string | null` (React renders `null` as nothing), so this alone shouldn't break; but `PolicyForm.tsx`'s `setForm` call assigns `data.description` (now `string | null`) into `PolicyFormState.description: string`, which will error. That's expected and fixed in Task 8 — confirm the *only* new errors are in `PolicyForm.tsx` before moving on.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/policies/types.ts
git commit -m "Task 4: add memo/description-image fields to the Policy type"
```

---

### Task 5: Frontend — `PolicyFormState`

**Files:**
- Modify: `frontend/src/pages/policies/policyFormState.ts`

**Interfaces:**
- Produces: `PolicyDescriptionMode = 'TEXT' | 'IMAGE'`, `PolicyFormState` with new fields `descriptionMode`, `descriptionImageFile: File | null`, `existingDescriptionImageUrl: string | null`, `memoNumber: string`, `memoDate: string`, `publishDate: string` — consumed by Tasks 6–8.

- [ ] **Step 1: Rewrite the file**

Replace the full contents of `frontend/src/pages/policies/policyFormState.ts` with:

```ts
import type { PolicyTargetScope, PolicyType } from './types'

export type PolicyDescriptionMode = 'TEXT' | 'IMAGE'

export interface PolicyFormState {
  title: string
  descriptionMode: PolicyDescriptionMode
  description: string
  descriptionImageFile: File | null
  existingDescriptionImageUrl: string | null
  type: PolicyType
  category: string
  memoNumber: string
  memoDate: string
  publishDate: string
  targetScope: PolicyTargetScope
  targetDepartmentIds: number[]
  targetBranchIds: number[]
}

export const emptyPolicyForm: PolicyFormState = {
  title: '',
  descriptionMode: 'TEXT',
  description: '',
  descriptionImageFile: null,
  existingDescriptionImageUrl: null,
  type: 'POLICY',
  category: '',
  memoNumber: '',
  memoDate: '',
  publishDate: '',
  targetScope: 'ALL',
  targetDepartmentIds: [],
  targetBranchIds: [],
}
```

- [ ] **Step 2: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: new errors in `PolicyFormFields.tsx` (still references old `form.description` unconditionally — fixed in Task 6), `PolicyCreateModal.tsx`/`PolicyForm.tsx` (payload/setForm shape — fixed in Tasks 7–8). Confirm no errors outside those 3 files.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/policies/policyFormState.ts
git commit -m "Task 5: add memo fields and description-mode toggle to PolicyFormState"
```

---

### Task 6: Frontend — `PolicyFormFields` new inputs + Text/Image toggle

**Files:**
- Modify: `frontend/src/pages/policies/PolicyFormFields.tsx`

**Interfaces:**
- Consumes: `PolicyFormState` (Task 5).
- Produces: no new exports — same `PolicyFormFields(props)` signature, now rendering `memoNumber`/`memoDate`/`publishDate` inputs and the description Text/Image toggle.

- [ ] **Step 1: Update imports**

Replace:

```tsx
import { Box, Checkbox, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, Typography } from '@mui/material'
import type { PolicyFormState } from './policyFormState'
import type { PolicyTargetScope, PolicyType } from './types'
```

with:

```tsx
import { useEffect, useState } from 'react'
import { Box, Button, Checkbox, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import type { PolicyDescriptionMode, PolicyFormState } from './policyFormState'
import type { PolicyTargetScope, PolicyType } from './types'
```

- [ ] **Step 2: Add the image-preview effect**

Replace the start of the component:

```tsx
export function PolicyFormFields({ form, setForm, departments, branches }: PolicyFormFieldsProps) {
  function toggleDepartment(departmentId: number): void {
```

with:

```tsx
export function PolicyFormFields({ form, setForm, departments, branches }: PolicyFormFieldsProps) {
  const [descriptionImagePreviewUrl, setDescriptionImagePreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!form.descriptionImageFile) {
      setDescriptionImagePreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(form.descriptionImageFile)
    setDescriptionImagePreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [form.descriptionImageFile])

  function toggleDepartment(departmentId: number): void {
```

- [ ] **Step 3: Replace the Description field with the memo fields + toggle**

Replace:

```tsx
      <TextField
        fullWidth
        multiline
        rows={5}
        sx={{ mb: 3 }}
        label="Description"
        value={form.description}
        onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
        required
      />
```

with:

```tsx
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField
          fullWidth
          label="Ref / Memo No."
          value={form.memoNumber}
          onChange={(e) => setForm((prev) => ({ ...prev, memoNumber: e.target.value }))}
          required
        />
        <TextField
          fullWidth
          type="date"
          label="Memo Date"
          slotProps={{ inputLabel: { shrink: true } }}
          value={form.memoDate}
          onChange={(e) => setForm((prev) => ({ ...prev, memoDate: e.target.value }))}
          required
        />
        <TextField
          fullWidth
          type="date"
          label="Publish Date"
          slotProps={{ inputLabel: { shrink: true } }}
          value={form.publishDate}
          onChange={(e) => setForm((prev) => ({ ...prev, publishDate: e.target.value }))}
          required
        />
      </Box>

      <ToggleButtonGroup
        exclusive
        size="small"
        sx={{ mb: 1.5 }}
        value={form.descriptionMode}
        onChange={(_e, next: PolicyDescriptionMode | null) => {
          if (next === null) return
          setForm((prev) => ({ ...prev, descriptionMode: next, descriptionImageFile: null }))
        }}
      >
        <ToggleButton value="TEXT">Text</ToggleButton>
        <ToggleButton value="IMAGE">Image</ToggleButton>
      </ToggleButtonGroup>

      {form.descriptionMode === 'TEXT' ? (
        <TextField
          fullWidth
          multiline
          rows={5}
          sx={{ mb: 3 }}
          label="Description"
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          required
        />
      ) : (
        <Box sx={{ mb: 3, border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
          <Button component="label" size="small" variant="outlined">
            Browse image
            <input
              hidden
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => setForm((prev) => ({ ...prev, descriptionImageFile: e.target.files?.[0] ?? null }))}
            />
          </Button>
          {(descriptionImagePreviewUrl ?? form.existingDescriptionImageUrl) && (
            <Box
              component="img"
              src={descriptionImagePreviewUrl ?? form.existingDescriptionImageUrl ?? undefined}
              alt="Description"
              sx={{
                display: 'block',
                mt: 1.25,
                maxWidth: '100%',
                maxHeight: 220,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
              }}
            />
          )}
        </Box>
      )}
```

- [ ] **Step 4: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: remaining errors only in `PolicyCreateModal.tsx`/`PolicyForm.tsx` (fixed in Tasks 7–8).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/policies/PolicyFormFields.tsx
git commit -m "Task 6: add Ref/Memo Date/Publish Date fields and description Text/Image toggle"
```

---

### Task 7: Frontend — `PolicyCreateModal` submit wiring

**Files:**
- Modify: `frontend/src/pages/policies/PolicyCreateModal.tsx`

**Interfaces:**
- Consumes: `PolicyFormState` (Task 5), `POST /api/policies` (Task 2), `POST /api/policies/:id/description-image` (Task 3).

- [ ] **Step 1: Update `handleSubmit`**

Replace:

```tsx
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
      const { data } = await api.post<Policy>('/api/policies', payload)
      showSuccess('Policy created successfully')
      onClose()
      navigate(`/policies/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }
```

with:

```tsx
  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    const descriptionMissing =
      form.descriptionMode === 'TEXT' ? form.description.trim().length === 0 : !form.descriptionImageFile
    if (descriptionMissing) {
      setError(form.descriptionMode === 'TEXT' ? 'Description is required' : 'A description image is required')
      return
    }

    setSubmitting(true)

    const payload = {
      title: form.title,
      description: form.descriptionMode === 'TEXT' ? form.description : null,
      type: form.type,
      category: form.category || undefined,
      memoNumber: form.memoNumber,
      memoDate: form.memoDate,
      publishDate: form.publishDate,
      targetScope: form.targetScope,
      targetDepartmentIds: form.targetScope === 'SPECIFIC' ? form.targetDepartmentIds : undefined,
      targetBranchIds: form.targetScope === 'SPECIFIC' ? form.targetBranchIds : undefined,
    }

    try {
      const { data } = await api.post<Policy>('/api/policies', payload)
      if (form.descriptionMode === 'IMAGE' && form.descriptionImageFile) {
        const imageForm = new FormData()
        imageForm.append('image', form.descriptionImageFile)
        await api.post(`/api/policies/${data.id}/description-image`, imageForm)
      }
      showSuccess('Policy created successfully')
      onClose()
      navigate(`/policies/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }
```

- [ ] **Step 2: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: remaining errors only in `PolicyForm.tsx` (fixed in Task 8).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/policies/PolicyCreateModal.tsx
git commit -m "Task 7: wire memo fields and description-image upload into policy creation"
```

---

### Task 8: Frontend — `PolicyForm` (edit page) load + submit wiring

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `PolicyFormState` (Task 5), `Policy` type (Task 4), `PATCH /api/policies/:id` (Task 2), `POST`/`DELETE /api/policies/:id/description-image` (Task 3).

- [ ] **Step 1: Update the load effect**

Replace:

```tsx
      const data = policyRes.data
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
```

with:

```tsx
      const data = policyRes.data
      setForm({
        title: data.title,
        descriptionMode: data.descriptionImageUrl ? 'IMAGE' : 'TEXT',
        description: data.description ?? '',
        descriptionImageFile: null,
        existingDescriptionImageUrl: data.descriptionImageUrl
          ? `${import.meta.env.VITE_API_URL}/api/policies/${id}/description-image`
          : null,
        type: data.type,
        category: data.category ?? '',
        memoNumber: data.memoNumber ?? '',
        memoDate: data.memoDate ? data.memoDate.slice(0, 10) : '',
        publishDate: data.publishDate ? data.publishDate.slice(0, 10) : '',
        targetScope: data.targetScope,
        targetDepartmentIds: data.targets.filter((t) => t.department).map((t) => t.department!.id),
        targetBranchIds: data.targets.filter((t) => t.branch).map((t) => t.branch!.id),
      })
      setLoading(false)
```

- [ ] **Step 2: Update `handleSubmit`**

Replace:

```tsx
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
      await api.patch(`/api/policies/${id}`, payload)
      showSuccess('Policy updated successfully')
      navigate(`/policies/${id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }
```

with:

```tsx
  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    const descriptionMissing =
      form.descriptionMode === 'TEXT'
        ? form.description.trim().length === 0
        : !form.descriptionImageFile && !form.existingDescriptionImageUrl
    if (descriptionMissing) {
      setError(form.descriptionMode === 'TEXT' ? 'Description is required' : 'A description image is required')
      return
    }

    setSubmitting(true)

    const payload = {
      title: form.title,
      description: form.descriptionMode === 'TEXT' ? form.description : null,
      type: form.type,
      category: form.category || undefined,
      memoNumber: form.memoNumber,
      memoDate: form.memoDate,
      publishDate: form.publishDate,
      targetScope: form.targetScope,
      targetDepartmentIds: form.targetScope === 'SPECIFIC' ? form.targetDepartmentIds : undefined,
      targetBranchIds: form.targetScope === 'SPECIFIC' ? form.targetBranchIds : undefined,
    }

    try {
      await api.patch(`/api/policies/${id}`, payload)

      if (form.descriptionMode === 'IMAGE' && form.descriptionImageFile) {
        const imageForm = new FormData()
        imageForm.append('image', form.descriptionImageFile)
        await api.post(`/api/policies/${id}/description-image`, imageForm)
      } else if (form.descriptionMode === 'TEXT' && form.existingDescriptionImageUrl) {
        await api.delete(`/api/policies/${id}/description-image`)
      }

      showSuccess('Policy updated successfully')
      navigate(`/policies/${id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }
```

- [ ] **Step 3: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: no errors anywhere in `frontend/`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyForm.tsx
git commit -m "Task 8: wire memo fields and description-image swap into policy editing"
```

---

### Task 9: Frontend — `PolicyDetail` display + end-to-end verification

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `Policy` type (Task 4), `GET /api/policies/:id/description-image` (Task 3).

- [ ] **Step 1: Render the image-or-text description and the new info line**

Replace:

```tsx
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>

          <Box sx={{ mt: 2 }}>
```

with:

```tsx
          {policy.descriptionImageUrl ? (
            <Box
              component="img"
              src={`${import.meta.env.VITE_API_URL}/api/policies/${policy.id}/description-image`}
              alt="Policy description"
              sx={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: 480,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
              }}
            />
          ) : (
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>
          )}

          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mt: 2 }}>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Ref:{' '}
              </Typography>
              {policy.memoNumber ?? '—'}
            </Box>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Memo date:{' '}
              </Typography>
              {policy.memoDate ? new Date(policy.memoDate).toLocaleDateString() : '—'}
            </Box>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Publish date:{' '}
              </Typography>
              {policy.publishDate ? new Date(policy.publishDate).toLocaleDateString() : '—'}
            </Box>
          </Box>

          <Box sx={{ mt: 2 }}>
```

(The existing "Target audience" block that starts with `<Typography component="span" sx={{ fontWeight: 700 }}>Target audience: </Typography>` stays exactly as-is inside that final `<Box sx={{ mt: 2 }}>` — only the opening of that `Box` moved down past the new Ref/date row.)

- [ ] **Step 2: Type-check**

Run from `frontend/`:

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 9: show Ref/Memo Date/Publish Date and image-or-text description on Policy Detail"
```

- [ ] **Step 4: End-to-end manual verification**

Start both dev servers (checking for port collisions first per this repo's known quirk: `Get-NetTCPConnection -LocalPort 4000,5173`; use alternate ports via `.env`/`--port` if occupied by an unrelated process). Log in as `admin@grc.local` / `Admin@12345` and, on the Policies section:

1. Create a new policy with the Description toggle left on **Text**, filling in Ref/Memo No., Memo Date, and Publish Date. Save, and confirm the Detail page shows the typed description plus the Ref/Memo date/Publish date row.
2. Create another policy, switch the toggle to **Image**, and upload a PNG. Confirm the create form shows a live thumbnail before saving, and that the Detail page renders the uploaded image instead of text.
3. Edit the draft from step 2: confirm the edit form loads with the toggle already on **Image** and the existing image shown, then switch it to **Text**, type a description, and save — confirm the Detail page now shows text (and that the old image was deleted: check `backend/uploads/policies/<id>/` no longer has it).
4. Attempt to submit the create form with Text mode selected and the description left blank (and separately, Image mode with no file selected) — confirm the form blocks submission with the inline error message from Task 7/8.

If any step fails, stop and fix before considering this plan complete — do not report success without having actually driven these flows in the browser.
