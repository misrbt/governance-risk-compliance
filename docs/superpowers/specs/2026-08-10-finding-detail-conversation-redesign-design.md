# Finding Detail Conversation Redesign — Design

## Context

`frontend/src/pages/findings/FindingDetail.tsx` (the page shown when clicking "View" on a finding, e.g. `/findings/10`) already has the soft-chip/icon polish from the app-wide premium redesign, but the page reads as flat and generic: plain white cards, a bare-text "No replies yet" empty state, no visual urgency around the deadline, and the reply/review history is a plain bulleted list rather than something that reads as a conversation between the assigned personnel and the Audit/Compliance officer.

The user wants the page to feel professional and "attract attention" — specifically calling out:
- the deadline should read as something being tracked, not a buried date
- replies and reviews should feel like a back-and-forth conversation/chat between personnel and the compliance/audit officer, with status changes visible inline
- personnel should be able to attach multiple images and/or PDFs to a single reply, and those should be viewable by compliance/audit inline (images as previews, not just filenames)

This was worked through with mockups (`compact-bar` layout option, refined into a conversation-thread timeline, then extended to multi-file attachments) — all approved.

## Scope

Frontend-only. Confirmed during research:
- `FindingResponseAttachment.mimeType` is already returned by the API, enough to distinguish images (`image/png`, `image/jpeg`) from PDFs (`application/pdf`) client-side.
- The attachment download endpoint (`GET /api/findings/:id/responses/:responseId/attachments/:attachmentId/download`) is cookie-authenticated (`withCredentials: true`, JWT read from cookie in `verifyJwt`) and streams the file with a `Content-Disposition: attachment` header — browsers still render `<img src>` subresource requests against this URL even with that header (it only forces a "Save As" on top-level navigation), so thumbnails can point directly at it with no backend change.
- The upload endpoint (`POST /api/findings/:id/responses/:responseId/attachments`, `uploadFindingAttachment.single('file')`) only accepts one file per request. Multi-file support is achieved by looping the existing endpoint once per selected file after the response is created — no backend/schema change needed. `ALLOWED_MIME_TYPES` on the backend already includes `application/pdf`, `image/png`, `image/jpeg`.
- `FindingResponse.attachments` is already an array — the data model already supports many attachments per reply.

No backend, schema, or route changes are in scope.

## Layout

Replaces the current stacked-cards layout with a **compact info bar + conversation timeline**:

1. **Title bar** (top of the page, replacing the current plain `PageHeader` title/subtitle): finding code + branch/personnel subtitle on the left, chips row underneath (status, owner team, policy tag — reusing the existing `CHIP_STYLE`/`OWNER_TEAM_ICON` maps), and a **deadline urgency badge** on the right showing days-remaining with color coding:
   - green/neutral (`CHIP_STYLE`-style success tone) when more than 7 days remain
   - amber (existing PENDING tone) when 1–7 days remain
   - red (existing NOT_ACCEPTABLE tone) when overdue (deadline in the past) or due today
   Computed client-side from `finding.deadline` vs `new Date()`; purely presentational, no new field.

2. **Finding Details card**: description, recommendation, and deadline reorganized into a labeled info-grid (label above value, muted uppercase label like the existing `SectionLabel`/`headerSx` convention) instead of plain paragraphs — same content, denser and more scannable.

3. **Timeline card, rendered as a conversation thread**:
   - Each `FindingResponse` renders as a chat bubble aligned **left** (submitted by personnel).
   - Its nested `FindingReview` (if present) renders as a reply bubble aligned **right**, visually attributed to the reviewing officer — same conversational thread, not a separate section.
   - Each bubble shows: avatar (initials) + name + timestamp, an inline status pill (`COMPLIED`/`PENDING` on reply bubbles, `VERIFIED COMPLIANCE`/`NOT ACCEPTABLE` on review bubbles, reusing existing `CHIP_STYLE` colors), the note text, and — if attachments exist — a thumbnail grid.
   - Attachments: entries whose `mimeType` starts with `image/` render as an actual `<img>` thumbnail (fixed aspect box, `object-fit: cover`) pointing at the existing download URL; anything else (PDF, Word, Excel) renders as a small file chip with a document icon, filename, and size, linking to the same download URL. Clicking either opens the file in a new tab (existing download behavior, unchanged).
   - Empty state (no responses yet): centered icon + short muted caption instead of the current bare "No replies yet" text.

4. **Reply composer** (only shown when `canReply`, same permission gate as today): visually distinct card (subtle gold-tinted background/border, consistent with the toast system's gold accent already established) containing the note field, target compliance date, status radio (unchanged fields/behavior), and a drag-and-drop-styled multi-file picker. Selected files show as removable chips (image files get an image-color dot, PDFs get a red "PDF" dot) before submitting — mirrors the existing single-file `<input type="file">` but with `multiple` and `File[]` state instead of `File | null`.

5. **Review composer** (only shown when `canReview`, unchanged permission gate): same visual treatment as today's card, kept as-is functionally (verdict radio + note) — no attachment support here since reviews don't currently accept them and that wasn't requested.

## Data / State Changes

- `replyFile: File | null` → `replyFiles: File[]`, initialized to `[]`.
- File `<input>` gains the `multiple` attribute; `onChange` appends newly picked files to `replyFiles` (does not replace) and dedupes by name+size so re-opening the picker doesn't double-add.
- Each file in `replyFiles` gets a small "✕" remove chip.
- `handleSubmitReply` after creating the response: loop over `replyFiles` and `await api.post(...)` the existing single-file attachment endpoint once per file, sequentially (keeps upload order stable and reuses the existing endpoint as-is — no `Promise.all` needed since these are small counts and sequential failure handling is simpler to reason about).
- On success: `showSuccess('Reply submitted successfully')` (unchanged from the toast plan), reset `replyFiles` to `[]` alongside the existing field resets.
- No new types needed beyond what's in `types.ts` already; `mimeType` is used for the image/PDF branch.

## Visual Language

Reuses established tokens rather than inventing new ones:
- Elevated-card convention (`elevation={0}` + `boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)'`, `borderRadius: 3`).
- Existing `CHIP_STYLE`/`OWNER_TEAM_ICON` maps in `FindingDetail.tsx` — extended with one addition: a `NOT ACCEPTABLE`-toned "overdue" urgency badge already exists in the map (`NOT_ACCEPTABLE: '#fdecea'/'#c62828'`), reused rather than duplicated; a new small map for the three urgency tiers (safe/warning/overdue) keyed off day-count, not finding status.
- Gold-tinted composer card echoes the toast system's gold accent (`#c9a227` family) already used elsewhere in the app (nav active state, top bar seam), giving the "next action" a consistent accent color across the app rather than a one-off.
- Personnel bubble: light gray-blue fill (`#f1f3f8`), officer/reviewer bubble: navy fill (`#0b1f3a`) with white text — mirrors the AppShell's navy brand color, making officer responses visually authoritative.

## Out of Scope

- No changes to permissions/business rules (`canEdit`/`canReply`/`canReview` logic untouched).
- No backend changes (upload endpoint, schema, or attachment storage).
- No changes to the Findings **list** page (`FindingList.tsx`) — already redesigned in a prior phase.
- No image lightbox/full-screen preview — clicking a thumbnail opens the existing download URL in a new tab, same as today's file links.
- No drag-and-drop *implementation* (actual `ondrop` handling) unless trivial — the composer is styled to look like a drop zone, but if real drag-and-drop turns out non-trivial with the existing file input pattern, a plain "Browse files" click-to-upload is an acceptable fallback; visual styling should not overpromise if the interaction isn't wired up.
