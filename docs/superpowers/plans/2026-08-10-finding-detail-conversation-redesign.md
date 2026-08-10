# Finding Detail Conversation Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `frontend/src/pages/findings/FindingDetail.tsx` so the deadline reads as tracked (color-coded urgency badge), the reply/review history reads as a real conversation thread between personnel and the Audit/Compliance officer, and a reply can carry multiple images/PDFs shown inline (image thumbnails, PDF chips).

**Architecture:** Frontend-only change to a single page component. No backend/schema changes — the attachment data model already supports many attachments per response, and multi-file upload is achieved by looping the existing single-file upload endpoint once per selected file.

**Tech Stack:** React 18 + TypeScript, MUI (`@mui/material`, `@mui/icons-material`), axios (`api` client in `frontend/src/lib/api.ts`).

## Global Constraints

- Reuse the existing `CHIP_STYLE`/`OWNER_TEAM_ICON` maps already defined in this file — do not duplicate their color values elsewhere.
- Elevated-card convention: `elevation={0}` + `boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)'` + `borderRadius: 3` (the existing `cardSx` constant already encodes this — reuse it except where the spec calls for the gold-tinted composer variant).
- No changes to `canEdit`/`canReply`/`canReview` permission logic.
- No changes to `frontend/src/pages/findings/FindingList.tsx`, backend routes, or `frontend/src/pages/findings/types.ts`.
- Verify every task with: `cd frontend && npx tsc --noEmit -p tsconfig.json && npx eslint . && npm run build` — this codebase has no unit test suite; compilation + lint + build is the verification bar used throughout this project, followed by a manual browser check.
- Confirmed empirically before writing this plan: `AccessTimeOutlined`, `AttachFileOutlined`, `PictureAsPdfOutlined`, `ImageOutlined`, `InsertDriveFileOutlined`, `ForumOutlined` all exist in the installed `@mui/icons-material` package.

---

### Task 1: Header redesign — chips row + deadline urgency badge + info-grid details card

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Produces: `getDeadlineUrgency(deadline: string): { tone: 'safe' | 'warning' | 'overdue'; label: string }`, `URGENCY_TONE: Record<'safe' | 'warning' | 'overdue', { bgcolor: string; color: string }>`, `fieldLabelSx` (sx object) — all consumed only within this file.
- Consumes: existing `CHIP_STYLE`, `OWNER_TEAM_ICON`, `cardSx`, `finding` state — unchanged shapes.

This task touches only the imports, the two new constants/helper, and the JSX from `<PageHeader ...>` down through the end of the "Finding Details" `Card` (i.e. everything before the Timeline `Card`). The Timeline and composer cards are untouched in this task (still their current implementation) — the file must still compile and render correctly after this task alone.

- [ ] **Step 1: Add new imports**

In `frontend/src/pages/findings/FindingDetail.tsx`, replace the import block:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
```

with:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
```

(`List`/`ListItem` stay imported for now — Task 2 removes them once the old Timeline JSX that uses them is deleted.)

- [ ] **Step 2: Add urgency helpers and field-label style, after `formatBytes`**

Insert after the existing `formatBytes` function (currently ends at line 54, right before `export function FindingDetail()`):

```tsx
type UrgencyTone = 'safe' | 'warning' | 'overdue'

const URGENCY_TONE: Record<UrgencyTone, { bgcolor: string; color: string }> = {
  safe: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  warning: { bgcolor: '#fff4e0', color: '#a15c00' },
  overdue: { bgcolor: '#fdecea', color: '#c62828' },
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

function DeadlineBadge({ deadline }: { deadline: string }) {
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
```

- [ ] **Step 3: Replace the `PageHeader` call to add the urgency badge next to Edit**

Replace:

```tsx
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch.branchName} · ${finding.personnel.fullName}`}
        action={
          canEdit && !editing ? (
            <Button variant="outlined" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : undefined
        }
      />
```

with:

```tsx
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch.branchName} · ${finding.personnel.fullName}`}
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
```

- [ ] **Step 4: Move the chips row out of the details card into its own row, and turn the details card into an info-grid**

Replace the entire first `Card` block (from `<Card elevation={0} sx={cardSx}>` right after the header through its matching `</Card>` — this is the block containing the icon+chips `Box` and the description/recommendation/deadline display) with:

```tsx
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
                <Typography color="text.secondary">{new Date(finding.deadline).toLocaleDateString()}</Typography>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
```

- [ ] **Step 5: Verify**

```bash
cd frontend
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

All three must pass with no new errors (the pre-existing `Unused eslint-disable directive` warnings in `PolicyDetail.tsx`/`PolicyForm.tsx` are unrelated and expected).

- [ ] **Step 6: Manual browser check**

Navigate to `/findings/10` (or any finding). Confirm:
- Title bar shows the finding code/subtitle on the left, a deadline badge (colored per how close the deadline is) and — if `canEdit` — the Edit button stacked on the right.
- Chips (status, owner team, policy tag if present) render in their own row below the title bar, with the team icon swatch.
- Finding Details card shows Description spanning full width, Recommendation and Deadline as two columns below it.
- Click Edit — the edit form still works and Save/Cancel behave as before.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 1: Finding Detail header, urgency badge, info-grid details"
```

---

### Task 2: Timeline as a conversation thread

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `CHIP_STYLE`, `formatBytes`, `finding.responses` (type `FindingResponse[]` from `./types`), `downloadUrl(responseId, attachmentId)` (existing function, unchanged signature).
- Produces: `initials(fullName: string): string`, `isImageAttachment(mimeType: string | null): boolean`, `ConversationBubble` component — consumed only within this file.

This task replaces the Timeline `Card`'s body (the `List`/`ListItem` block) with conversation bubbles, and removes the now-unused `List`/`ListItem` import.

- [ ] **Step 1: Remove `List`/`ListItem` from the imports**

Replace:

```tsx
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
```

with:

```tsx
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined'
```

Also change the `type` import line to bring in `FindingResponseAttachment`:

```tsx
import type { Finding, FindingOwnerTeam, ResponseComplianceStatus, ReviewVerdict } from './types'
```

becomes:

```tsx
import type { Finding, FindingOwnerTeam, FindingResponseAttachment, ResponseComplianceStatus, ReviewVerdict } from './types'
```

- [ ] **Step 2: Add `initials`, `isImageAttachment`, and `ConversationBubble` after `DeadlineBadge`/`fieldLabelSx` (from Task 1) and before `export function FindingDetail()`**

```tsx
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
  statusLabel: string
  statusStyle: { bgcolor: string; color: string }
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
              bgcolor: isRight ? '#e6f7f5' : '#eef2ff',
              color: isRight ? '#0f8f7f' : '#4f5fd1',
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
          <Chip label={statusLabel} size="small" sx={{ fontWeight: 700, mb: 0.75, ...statusStyle }} />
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
```

- [ ] **Step 3: Replace the Timeline `Card`'s body**

Replace the entire block from `<Card elevation={0} sx={cardSx}>` (the one containing `Timeline` heading and the `<List>`) through its matching `</Card>` with:

```tsx
      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Timeline
          </Typography>
          {finding.responses.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <ForumOutlinedIcon sx={{ fontSize: 28, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                No replies yet — waiting on {finding.personnel.fullName}
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {finding.responses.map((response) => (
                <Box key={response.id} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <ConversationBubble
                    align="left"
                    name={response.submittedBy.fullName}
                    timestamp={response.createdAt}
                    statusLabel={response.complianceStatus}
                    statusStyle={CHIP_STYLE[response.complianceStatus]}
                    note={response.note}
                    metaLine={`Target compliance date: ${new Date(response.targetComplianceDate).toLocaleDateString()}`}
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
```

- [ ] **Step 4: Verify**

```bash
cd frontend
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

- [ ] **Step 5: Manual browser check**

Navigate to a finding with no responses (empty state icon + message) and one with at least one reply (e.g. `/findings/10` after Task 1's manual check, or any finding with history). Confirm:
- Empty state shows the chat icon + "No replies yet — waiting on <name>" message.
- Each reply renders as a left-aligned bubble with avatar, name, timestamp, status pill, note, target-compliance-date caption, and — if it has attachments — either an image thumbnail or a file chip that opens the download in a new tab.
- If a reply has a review, the review renders as a right-aligned navy bubble directly under its reply.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 2: Finding Detail timeline as conversation thread"
```

---

### Task 3: Multi-file reply composer

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: `api` (existing axios client), `id` (route param), `Finding` type — unchanged.
- Produces: `replyFiles: File[]` state (replaces `replyFile: File | null`), `handleFilesSelected`, `removeReplyFile` — consumed only within this file.

- [ ] **Step 1: Add the `ChangeEvent` type import**

Replace:

```tsx
import { useEffect, useState, type FormEvent } from 'react'
```

with:

```tsx
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
```

- [ ] **Step 2: Add the remaining composer icons to the `@mui/icons-material` imports**

Add these two lines to the icon-import block (alphabetically, alongside the ones added in Tasks 1–2):

```tsx
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
```

- [ ] **Step 3: Replace the `replyFile` state with `replyFiles` and add file-management functions**

Replace:

```tsx
  const [replyNote, setReplyNote] = useState('')
  const [replyTargetDate, setReplyTargetDate] = useState('')
  const [replyStatus, setReplyStatus] = useState<ResponseComplianceStatus>('PENDING')
  const [replyFile, setReplyFile] = useState<File | null>(null)
```

with:

```tsx
  const [replyNote, setReplyNote] = useState('')
  const [replyTargetDate, setReplyTargetDate] = useState('')
  const [replyStatus, setReplyStatus] = useState<ResponseComplianceStatus>('PENDING')
  const [replyFiles, setReplyFiles] = useState<File[]>([])
```

Then, immediately after the `load` function's closing brace (right before the `useEffect` that calls `load`), add:

```tsx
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
```

- [ ] **Step 4: Update `handleSubmitReply` to loop-upload every selected file**

Replace:

```tsx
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
      showSuccess('Reply submitted successfully')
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
```

with:

```tsx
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
      if (replyFiles.length > 0) {
        const { data: refreshed } = await api.get<Finding>(`/api/findings/${id}`)
        const newResponseId = refreshed.responses[refreshed.responses.length - 1]?.id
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
      setReplyTargetDate('')
      setReplyStatus('PENDING')
      setReplyFiles([])
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit reply'))
    } finally {
      setBusy(false)
    }
  }
```

- [ ] **Step 5: Restyle the Submit Reply card and replace the single-file input with the multi-file picker**

Replace the whole Submit Reply `Card` block (`{canReply && ( <Card elevation={0} sx={cardSx}> ... </Card> )}`) with:

```tsx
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
              <TextField
                fullWidth
                sx={{ mb: 2 }}
                type="date"
                label="Target Compliance Date"
                value={replyTargetDate}
                onChange={(e) => setReplyTargetDate(e.target.value)}
                required
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Status
              </Typography>
              <RadioGroup
                row
                sx={{ mb: 2 }}
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value as ResponseComplianceStatus)}
              >
                <FormControlLabel value="PENDING" control={<Radio />} label="Pending (still working)" />
                <FormControlLabel value="COMPLIED" control={<Radio />} label="Complied" />
              </RadioGroup>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.75 }}>
                  Proof of compliance (optional — images or PDF, multiple allowed)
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
                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1.25 }}>
                      {replyFiles.map((file, index) => (
                        <Chip
                          key={`${file.name}-${file.size}`}
                          size="small"
                          onDelete={() => removeReplyFile(index)}
                          icon={
                            file.type === 'application/pdf' ? (
                              <PictureAsPdfOutlinedIcon sx={{ fontSize: '14px !important' }} />
                            ) : (
                              <ImageOutlinedIcon sx={{ fontSize: '14px !important' }} />
                            )
                          }
                          label={file.name}
                        />
                      ))}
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
```

This introduces one more icon, `ImageOutlinedIcon` — add it to the icon imports alongside the others added in this task:

```tsx
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
```

- [ ] **Step 6: Verify**

```bash
cd frontend
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

- [ ] **Step 7: Manual browser check**

As a user with `findings.submit_response` permission on a `PENDING` finding assigned to them:
- Open the Submit Reply card — confirm it has the gold-tinted background/border.
- Click "Browse files", select two images and one PDF (or whatever's available) — confirm all three appear as removable chips (PDF gets a red PDF icon, images get the image icon).
- Remove one chip via its delete (✕) — confirm it disappears and the other two remain.
- Submit the reply — confirm the toast fires, the form resets (including the file chips clearing), and the new reply appears in the timeline (Task 2's bubble) with all remaining attachments visible as thumbnails/file chips.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 3: Finding Detail multi-file reply composer"
```

---

### Task 4: Final verification pass

**Files:** None (verification only).

- [ ] **Step 1: Full verification**

```bash
cd frontend
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expect zero new errors/warnings beyond the two pre-existing `Unused eslint-disable directive` warnings in `PolicyDetail.tsx`/`PolicyForm.tsx` (unrelated to this work).

- [ ] **Step 2: End-to-end manual browser pass**

Using the seeded accounts (or whichever are available):
- View a finding as the assigned officer (edit permission) — confirm Edit still works, urgency badge shows correctly for a near-term deadline.
- View a finding as the assigned personnel with `PENDING` status — submit a reply with multiple attachments (per Task 3's check) and confirm it moves to `COMPLIED` if that status was chosen.
- View the same finding as the owning-team officer — submit a review (Verified Compliance or Not Acceptable) — confirm it renders as the right-aligned bubble under the reply it responds to, and the finding's overall status chip updates after `load()` re-fetches.
- View a finding whose deadline has already passed — confirm the badge reads "Overdue by N days" in red.
- Confirm `git status --porcelain` is clean (all three tasks already committed individually — this step is verification only, no new commit).

- [ ] **Step 3: Report completion**

Summarize what changed and hand off to `finishing-a-development-branch` per the outer `executing-plans` flow (push to `origin/develop`, matching this session's established pattern, only after the user confirms).
