# Policy Memo Fields + Description Image — Design

## Context

The Policy create/edit form currently captures: Title, Type, Category, Description (text), Target audience. The user wants to add memo-related fields (used for policies that originate as a formal memo/circular): a reference/memo number, a memo date, and a publish date. They also want the Description to optionally be an image (e.g. a scanned copy of the memo) instead of typed text.

"Ref" and "Memo Number" are the same value — there is only one field/column; anywhere the UI needs to show "Ref" it reads the memo number.

## Data model

Add four nullable columns to `Policy` (`backend/prisma/schema.prisma`). Nullable so existing rows need no backfill — same treatment `category` already gets:

```prisma
model Policy {
  ...
  description          String?   @db.Text   // was required String
  memoNumber            String?              // also serves as "Ref"
  memoDate               DateTime?
  publishDate            DateTime?            // distinct from publishedAt (see below)
  descriptionImageUrl     String?
  descriptionImageMimeType String?
  ...
}
```

`publishDate` is a manually-entered date (e.g. the date printed on the memo). It is separate from the existing `publishedAt` column, which continues to be auto-set by the existing draft→published workflow action (`POST /api/policies/:id/publish`) and is not touched by this feature.

A new migration adds these columns (all nullable — no data migration needed).

## Backend

### Validation (`policies.schema.ts`)

- `createPolicySchema`: `description` becomes optional (`z.string().min(1).optional()`); add required `memoNumber: z.string().min(1)`, `memoDate: z.coerce.date()`, `publishDate: z.coerce.date()`. These are required at the application/validation layer for all *new* policies, even though the DB columns are nullable (to accommodate old rows).
- `updatePolicySchema`: same three fields added as optional (consistent with the rest of that schema being partial).

### Endpoints

Existing endpoints (`POST /api/policies`, `PATCH /api/policies/:id`) stay JSON-only and gain the three new fields in their payload — no change to request shape/content-type.

Two new endpoints, following the exact pattern already used for `PolicyAttachment` uploads (multer + `POLICY_UPLOAD_ROOT`, draft-only, audit-logged):

- `POST /api/policies/:id/description-image` — multipart, one file field. Validates the policy is `DRAFT` (matches `addAttachment`'s rule). Stores the file on disk under `POLICY_UPLOAD_ROOT/:id/`, sets `descriptionImageUrl` (relative path) and `descriptionImageMimeType` on the policy row (overwriting any previous image + deleting the old file).
- `DELETE /api/policies/:id/description-image` — clears both columns and removes the file from disk. Used when the user switches a draft from image mode back to text mode.
- Serving the image for display reuses the existing attachment download route pattern: `GET /api/policies/:id/description-image` streams the file (same auth/cookie model as attachment downloads), so the frontend can point an `<img src>` straight at it, exactly like `FindingDetail` already does for image attachments.

Create/edit-with-image is therefore two calls from the frontend: create/update the policy (JSON) first, then upload the image against its id — the same shape the UI already uses for attachments, so no new multipart-form complexity on the main create/update path.

## Frontend

### Types (`policies/types.ts`)

Add to `Policy`: `memoNumber: string | null`, `memoDate: string | null`, `publishDate: string | null`, `descriptionImageUrl: string | null` (only presence is used to know whether an image exists — no need to expose the raw path since the frontend just builds the download URL from the policy id).

### Form state (`policyFormState.ts`)

```ts
export interface PolicyFormState {
  title: string
  descriptionMode: 'TEXT' | 'IMAGE'
  description: string
  descriptionImage: File | null       // newly-selected file, cleared on submit
  existingDescriptionImage: boolean   // true when editing a draft that already has one
  type: PolicyType
  category: string
  memoNumber: string
  memoDate: string   // yyyy-mm-dd
  publishDate: string
  targetScope: PolicyTargetScope
  targetDepartmentIds: number[]
  targetBranchIds: number[]
}
```

### `PolicyFormFields`

- New "Ref / Memo No." text field (stores into `memoNumber`), "Memo Date" and "Publish Date" date fields, all required, placed in the "Basic Information" section alongside Title/Type/Category.
- Description becomes a small Text/Image toggle (MUI `ToggleButtonGroup` or two `RadioGroup` options) above the field:
  - **Text** (default): today's multiline text box.
  - **Image**: a file picker (accept `image/*`) showing the selected/existing image as a thumbnail with a remove button. Switching away from Image clears the pending file selection (and, on save, triggers the delete-image call if there was an existing server-side image).
- Client-side validation: exactly one of (non-empty description text) / (an image selected or already present) is required to submit.

### `PolicyCreateModal` / `PolicyForm` (edit page)

- On submit: send the JSON payload (including `memoNumber`, `memoDate`, `publishDate`, and `description` only when in Text mode) to the existing create/update call, then:
  - if in Image mode with a newly-selected file → `POST` it to `/description-image`
  - if in Text mode and the draft previously had a server-side image → `DELETE /description-image`
- `PolicyForm`'s load effect populates `descriptionMode`/`existingDescriptionImage` from the fetched policy (`IMAGE` if `descriptionImageUrl` is present, else `TEXT`).

### `PolicyDetail`

- Where the description paragraph is rendered today, render the image (`<img>` pointing at `GET /api/policies/:id/description-image`) instead when `descriptionImageUrl` is present.
- Add "Ref", "Memo Date", and "Publish Date" to the info display near the existing status/category chips (dash `—` when null, for pre-existing policies).

## Out of scope

- No new "Ref"/memo columns on the `PolicyList` table.
- No cross-field validation (e.g. `publishDate` vs `memoDate` ordering).
- No changes to the existing draft→published workflow or `publishedAt`.
