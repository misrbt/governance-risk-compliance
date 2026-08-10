# App-Wide Premium Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the premium visual language already shipped for Policies (elevated cards, soft pastel chips, colored icon swatches) to every remaining page: Findings (List/Detail/Form), Users, Departments, Branches, and Roles & Permissions.

**Architecture:** Each file gets a local `CHIP_STYLE` map (and, where a type/category concept exists, a local icon map) — same duplicated-per-file convention as Policies. Filter bars move from plain `Box` to elevated `Paper`; tables move from bare `TableContainer` to `TableContainer` wrapped in an elevated `Card`; header cells get the shared muted-uppercase `sx`. No business logic, filter/sort/search/pagination wiring, or dialog behavior changes anywhere.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0`, `@mui/icons-material@9.3.0` (new icons for this plan confirmed present: `FactCheckOutlined`, `GavelOutlined`; `SearchOutlined` already used by Policies).

## Global Constraints

- **No business-logic changes.** Every `load()`, create/edit/delete/toggle-status/publish/acknowledge/reply/review handler, dialog, permission check, and the entire `useDataTable` filter/sort/search/pagination wiring (from the prior phase) stays byte-for-byte identical in every task — only JSX structure/styling changes.
- **Shared card styling values** (reused verbatim across every task in this plan, matching Policies exactly):
  ```ts
  const cardSx = { borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' } // add mb: 3 where stacking multiple cards
  const headerSx = { fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em' } as const
  ```
- **Chip color values (exact, reused across tasks):**
  ```ts
  // success-like (ACTIVE / VERIFIED_COMPLIANCE / etc.)
  { bgcolor: '#e8f5ee', color: '#1e7d4e' }
  // default/gray-like (INACTIVE)
  { bgcolor: '#eef0f4', color: '#6b7280' }
  // warning-like (PENDING)
  { bgcolor: '#fff4e0', color: '#a15c00' }
  // info-like — new tone for this plan (COMPLIED)
  { bgcolor: '#e8f0fe', color: '#1a56db' }
  // error-like — new tone for this plan (NOT_ACCEPTABLE)
  { bgcolor: '#fdecea', color: '#c62828' }
  // tag/category-like (policy tag on a Finding)
  { bgcolor: '#f0eeff', color: '#4636d6' }
  ```
- **Icon swatch values (Findings' Owner Team, exact, reused in Tasks 1–2):**
  ```ts
  AUDIT: { bg: '#eef2ff', color: '#4f5fd1' }      // FactCheckOutlined
  COMPLIANCE: { bg: '#e6f7f5', color: '#0f8f7f' } // GavelOutlined
  ```
- **Every chip/icon/comparator map is a local, per-file constant** — never extracted to a shared module, matching the Policies precedent.
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Commit-per-task**, following the `Task N: <summary>` convention already used across this repo's UI phases.
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports a prop-type error, open the real `.d.ts` under `frontend/node_modules/@mui/material/**` and correct the prop to match reality — never loosen a type or add `as any`.

---

### Task 1: `FindingList.tsx` — elevated filter/table, soft chips, Owner Team icon

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: nothing new beyond what's already imported (existing `useDataTable`, `SortableTableCell`, `compareStrings`, `compareDates`).
- Produces: `FindingList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingList.tsx` in full**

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
import type { Finding, FindingOwnerTeam, FindingStatus } from './types'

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
  const [findings, setFindings] = useState<Finding[]>([])
  const [statusFilter, setStatusFilter] = useState<FindingStatus | 'ALL'>('ALL')
  const [ownerTeamFilter, setOwnerTeamFilter] = useState<FindingOwnerTeam | 'ALL'>('ALL')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding[]>('/api/findings')
    setFindings(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filterFn = (finding: Finding): boolean => {
    if (statusFilter !== 'ALL' && finding.status !== statusFilter) return false
    if (ownerTeamFilter !== 'ALL' && finding.ownerTeam !== ownerTeamFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: Finding, b: Finding) => number> = {
    code: (a, b) => compareStrings(a.code, b.code),
    branch: (a, b) => compareStrings(a.branch.branchName, b.branch.branchName),
    personnel: (a, b) => compareStrings(a.personnel.fullName, b.personnel.fullName),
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
    searchFields: (finding) => [finding.code, finding.branch.branchName, finding.personnel.fullName],
  })

  return (
    <div>
      <PageHeader
        title="Findings"
        subtitle="Audit and Compliance findings monitoring"
        action={
          permissions.includes('findings.create') ? (
            <Button variant="contained" component={Link} to="/findings/new">
              New Finding
            </Button>
          ) : undefined
        }
      />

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
          placeholder="Code, branch, or personnel"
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
                <SortableTableCell label="Personnel" sortKey="personnel" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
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
                    <TableCell>{finding.branch.branchName}</TableCell>
                    <TableCell>{finding.personnel.fullName}</TableCell>
                    <TableCell>{finding.ownerTeam}</TableCell>
                    <TableCell>
                      <Chip
                        label={finding.status.replace('_', ' ')}
                        size="small"
                        sx={{ fontWeight: 700, ...CHIP_STYLE[finding.status] }}
                      />
                    </TableCell>
                    <TableCell>{new Date(finding.deadline).toLocaleDateString()}</TableCell>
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

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/findings`. Confirm: elevated filter card and table card render, each row shows an Owner Team icon swatch (indigo checklist for Audit, teal gavel for Compliance) next to the code, status chips render as soft pastel pills, existing Status/Owner Team filters + Search + sorting + pagination all still work exactly as before. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 1: FindingList premium redesign"
```

---

### Task 2: `FindingDetail.tsx` — card-sectioned layout, soft chips, Owner Team icon

**Files:**
- Modify: `frontend/src/pages/findings/FindingDetail.tsx`

**Interfaces:**
- Consumes: nothing new (all existing imports).
- Produces: `FindingDetail()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingDetail.tsx` in full**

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
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, ResponseComplianceStatus, ReviewVerdict } from './types'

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
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!finding || !user) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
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

  const teamMeta = OWNER_TEAM_ICON[finding.ownerTeam]
  const TeamIcon = teamMeta.Icon

  return (
    <div>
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

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mb: 2 }}>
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
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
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
          </Box>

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
            <>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{finding.description}</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                <strong>Recommendation: </strong>
                {finding.recommendation}
              </Typography>
              <Typography color="text.secondary">
                <strong>Deadline: </strong>
                {new Date(finding.deadline).toLocaleDateString()}
              </Typography>
            </>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Timeline
          </Typography>
          <List>
            {finding.responses.map((response) => (
              <ListItem key={response.id} sx={{ display: 'block', borderBottom: 1, borderColor: 'divider', py: 2, px: 0 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 700 }}>{response.submittedBy.fullName}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {new Date(response.createdAt).toLocaleString()}
                  </Typography>
                </Box>
                <Chip
                  label={response.complianceStatus}
                  size="small"
                  sx={{ fontWeight: 700, my: 1, ...CHIP_STYLE[response.complianceStatus] }}
                />
                <Typography sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{response.note}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Target compliance date: {new Date(response.targetComplianceDate).toLocaleDateString()}
                </Typography>
                {response.attachments.length > 0 && (
                  <Box component="ul" sx={{ mb: 1, pl: 3 }}>
                    {response.attachments.map((a) => (
                      <li key={a.id}>
                        <a href={downloadUrl(response.id, a.id)}>{a.fileName}</a>{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          {formatBytes(a.fileSize)}
                        </Typography>
                      </li>
                    ))}
                  </Box>
                )}
                {response.review && (
                  <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1, mt: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography sx={{ fontWeight: 700 }}>{response.review.reviewedBy.fullName} reviewed</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(response.review.createdAt).toLocaleString()}
                      </Typography>
                    </Box>
                    <Chip
                      label={response.review.verdict.replace('_', ' ')}
                      size="small"
                      sx={{ fontWeight: 700, my: 1, ...CHIP_STYLE[response.review.verdict] }}
                    />
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{response.review.note}</Typography>
                  </Box>
                )}
              </ListItem>
            ))}
            {finding.responses.length === 0 && (
              <ListItem sx={{ px: 0 }}>
                <Typography color="text.secondary">No replies yet</Typography>
              </ListItem>
            )}
          </List>
        </CardContent>
      </Card>

      {canReply && (
        <Card elevation={0} sx={cardSx}>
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
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  Proof of compliance (optional)
                </Typography>
                <input type="file" onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)} />
              </Box>
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Reply
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {canReview && latestResponse && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Review Reply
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

Notes: `FindingStatus` is dropped from the type import (was only used to type the old `STATUS_COLOR` record; `CHIP_STYLE` is now `Record<string, ...>` to accommodate mixed status/team/tag keys, matching `PolicyDetail.tsx`'s own `CHIP_STYLE` shape). Every conditional (`canEdit`/`canReply`/`canReview`/`isOwningTeamOfficer` etc.) and every handler is copied verbatim — only the JSX wrapping changed. The `ownerTeam`/policy-tag/status/verdict chips all read from the same `CHIP_STYLE` map now instead of MUI's `color` prop.

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Open a finding's detail page as the seeded admin. Confirm: the info card shows the Owner Team icon swatch + soft status/owner-team/policy-tag chips, the Timeline card lists responses with soft compliance-status chips and nested soft review-verdict chips, attachments still download-link correctly. If a test account for the assigned officer/personnel/reviewing-team role is available, additionally verify Edit/Submit Reply/Review Reply still function (same behavior verified during the original MUI migration's Task 19). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingDetail.tsx
git commit -m "Task 2: FindingDetail premium redesign"
```

---

### Task 3: `FindingForm.tsx` — section labels, refined card

**Files:**
- Modify: `frontend/src/pages/findings/FindingForm.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `FindingForm()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingForm.tsx` in full**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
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

function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', mb: 1.5 }}
    >
      {children}
    </Typography>
  )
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
      <Card elevation={0} sx={{ maxWidth: 720, borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <SectionLabel>Finding Details</SectionLabel>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch Concerned"
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((branch) => (
                <MenuItem key={branch.id} value={String(branch.id)}>
                  {branch.branchName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Personnel"
              value={form.personnelId}
              onChange={(e) => setForm({ ...form, personnelId: e.target.value })}
              required
            >
              <MenuItem value="">Select personnel…</MenuItem>
              {personnel.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                </MenuItem>
              ))}
            </TextField>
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
              fullWidth
              sx={{ mb: 2 }}
              type="date"
              label="Deadline"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              required
              slotProps={{ inputLabel: { shrink: true } }}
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
              sx={{ mb: 2 }}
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

            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/findings/new`. Confirm: refined card shadow, "Finding Details" and "Assignment" section labels render, changing the Owner Team radio still reloads the Assigned Officer options for that team (existing `loadOfficers` effect), submitting still creates a finding and navigates to its detail page. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingForm.tsx
git commit -m "Task 3: FindingForm premium redesign"
```

---

### Task 4: `UserList.tsx` — elevated filter/table, soft chips, avatar initials

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `UserList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/users/UserList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { compareStrings, useDataTable } from '../../lib/useDataTable'

interface UserRow {
  id: number
  fullName: string
  email: string
  position: string
  status: 'ACTIVE' | 'INACTIVE'
  department: { id: number; name: string }
  branch: { id: number; branchName: string } | null
  role: { id: number; name: string }
}

interface NamedOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  id: 0,
  fullName: '',
  email: '',
  password: '',
  position: '',
  departmentId: '',
  branchId: '',
  roleId: '',
}

const CHIP_STYLE: Record<'ACTIVE' | 'INACTIVE', { bgcolor: string; color: string }> = {
  ACTIVE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  INACTIVE: { bgcolor: '#eef0f4', color: '#6b7280' },
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function UserList() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [departments, setDepartments] = useState<NamedOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [roles, setRoles] = useState<NamedOption[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  const [departmentFilter, setDepartmentFilter] = useState('ALL')
  const [branchFilter, setBranchFilter] = useState('ALL')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  async function loadAll(): Promise<void> {
    const [usersRes, deptRes, branchRes, rolesRes] = await Promise.allSettled([
      api.get('/api/users'),
      api.get('/api/departments'),
      api.get('/api/branches'),
      api.get('/api/roles'),
    ])
    setUsers(usersRes.status === 'fulfilled' ? usersRes.value.data : [])
    setDepartments(deptRes.status === 'fulfilled' ? deptRes.value.data : [])
    setBranches(branchRes.status === 'fulfilled' ? branchRes.value.data : [])
    setRoles(rolesRes.status === 'fulfilled' ? rolesRes.value.data : [])
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside loadAll(), not synchronously in the effect body.
    void loadAll()
  }, [])

  function openCreate(): void {
    setForm(emptyForm)
    setEditing(false)
    setError(null)
    setShow(true)
  }

  function openEdit(user: UserRow): void {
    setForm({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      password: '',
      position: user.position,
      departmentId: String(user.department.id),
      branchId: user.branch ? String(user.branch.id) : '',
      roleId: String(user.role.id),
    })
    setEditing(true)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    const payload: Record<string, unknown> = {
      fullName: form.fullName,
      email: form.email,
      position: form.position,
      departmentId: Number(form.departmentId),
      roleId: Number(form.roleId),
      branchId: form.branchId ? Number(form.branchId) : undefined,
    }
    if (form.password) {
      payload.password = form.password
    }

    try {
      if (editing) {
        await api.patch(`/api/users/${form.id}`, payload)
      } else {
        await api.post('/api/users', payload)
      }
      setShow(false)
      await loadAll()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(user: UserRow): Promise<void> {
    const nextStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/users/${user.id}/status`, { status: nextStatus })
    await loadAll()
  }

  const filterFn = (user: UserRow): boolean => {
    if (departmentFilter !== 'ALL' && String(user.department.id) !== departmentFilter) return false
    if (branchFilter !== 'ALL' && String(user.branch?.id ?? '') !== branchFilter) return false
    if (roleFilter !== 'ALL' && String(user.role.id) !== roleFilter) return false
    if (statusFilter !== 'ALL' && user.status !== statusFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: UserRow, b: UserRow) => number> = {
    fullName: (a, b) => compareStrings(a.fullName, b.fullName),
    email: (a, b) => compareStrings(a.email, b.email),
    position: (a, b) => compareStrings(a.position, b.position),
    department: (a, b) => compareStrings(a.department.name, b.department.name),
    branch: (a, b) => compareStrings(a.branch?.branchName ?? '', b.branch?.branchName ?? ''),
    role: (a, b) => compareStrings(a.role.name, b.role.name),
    status: (a, b) => compareStrings(a.status, b.status),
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
  } = useDataTable(users, filterFn, sortComparators, {
    searchFields: (user) => [user.fullName, user.email],
  })

  return (
    <div>
      <PageHeader
        title="Users"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add User
          </Button>
        }
      />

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
          sx={{ minWidth: 220 }}
          label="Search"
          placeholder="Name or email"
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
        <TextField
          select
          label="Department"
          sx={{ minWidth: 180 }}
          value={departmentFilter}
          onChange={(e) => {
            setDepartmentFilter(e.target.value)
            resetPage()
          }}
        >
          <MenuItem value="ALL">All departments</MenuItem>
          {departments.map((d) => (
            <MenuItem key={d.id} value={String(d.id)}>
              {d.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Branch"
          sx={{ minWidth: 180 }}
          value={branchFilter}
          onChange={(e) => {
            setBranchFilter(e.target.value)
            resetPage()
          }}
        >
          <MenuItem value="ALL">All branches</MenuItem>
          {branches.map((b) => (
            <MenuItem key={b.id} value={String(b.id)}>
              {b.branchName}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Role"
          sx={{ minWidth: 160 }}
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value)
            resetPage()
          }}
        >
          <MenuItem value="ALL">All roles</MenuItem>
          {roles.map((r) => (
            <MenuItem key={r.id} value={String(r.id)}>
              {r.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="INACTIVE">Inactive</MenuItem>
        </TextField>
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Name" sortKey="fullName" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Email" sortKey="email" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Position" sortKey="position" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Department" sortKey="department" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Branch" sortKey="branch" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Role" sortKey="role" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((user) => (
                <TableRow key={user.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 30, height: 30, fontSize: '0.75rem', bgcolor: '#eef2ff', color: '#4f5fd1' }}>
                        {getInitials(user.fullName)}
                      </Avatar>
                      <Typography sx={{ fontWeight: 600, color: '#0b1f3a' }}>{user.fullName}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.position}</TableCell>
                  <TableCell>{user.department.name}</TableCell>
                  <TableCell>{user.branch?.branchName ?? '—'}</TableCell>
                  <TableCell>{user.role.name}</TableCell>
                  <TableCell>
                    <Chip label={user.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[user.status] }} />
                  </TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(user)}>
                      Edit
                    </Button>
                    <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(user)}>
                      {user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredCount === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No users match the current filters.</Typography>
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

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit User' : 'Add User'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            sx={{ mb: 2, mt: 1 }}
            label="Full name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="email"
            label="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="password"
            label={editing ? 'New password (leave blank to keep current)' : 'Password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Position"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
          />
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Department"
            value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={String(d.id)}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Role"
            value={form.roleId}
            onChange={(e) => setForm({ ...form, roleId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {roles.map((r) => (
              <MenuItem key={r.id} value={String(r.id)}>
                {r.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            label="Branch (required for Users role)"
            value={form.branchId}
            onChange={(e) => setForm({ ...form, branchId: e.target.value })}
          >
            <MenuItem value="">None</MenuItem>
            {branches.map((b) => (
              <MenuItem key={b.id} value={String(b.id)}>
                {b.branchName}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/users`. Confirm: elevated filter card (with search icon) and table card render, each row shows an initials avatar next to the name, status chips render as soft pastel pills, all existing filters/search/sort/pagination still work, Add/Edit dialog (including the department/role/branch dropdown pre-fill on Edit) and Activate/Deactivate still work unchanged. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 4: UserList premium redesign"
```

---

### Task 5: `DepartmentList.tsx` — elevated filter/table, soft chips

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `DepartmentList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/departments/DepartmentList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import {
  Alert,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { compareStrings, useDataTable } from '../../lib/useDataTable'

interface DepartmentRow {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
}

const CHIP_STYLE: Record<'ACTIVE' | 'INACTIVE', { bgcolor: string; color: string }> = {
  ACTIVE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  INACTIVE: { bgcolor: '#eef0f4', color: '#6b7280' },
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function DepartmentList() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState<DepartmentRow | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  async function load(): Promise<void> {
    const { data } = await api.get('/api/departments')
    setDepartments(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditing(null)
    setName('')
    setError(null)
    setShow(true)
  }

  function openEdit(department: DepartmentRow): void {
    setEditing(department)
    setName(department.name)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editing) {
        await api.patch(`/api/departments/${editing.id}`, { name })
      } else {
        await api.post('/api/departments', { name })
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(department: DepartmentRow): Promise<void> {
    const nextStatus = department.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/departments/${department.id}`, { status: nextStatus })
    await load()
  }

  const filterFn = (department: DepartmentRow): boolean => {
    if (statusFilter !== 'ALL' && department.status !== statusFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: DepartmentRow, b: DepartmentRow) => number> = {
    name: (a, b) => compareStrings(a.name, b.name),
    status: (a, b) => compareStrings(a.status, b.status),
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
  } = useDataTable(departments, filterFn, sortComparators, {
    searchFields: (department) => [department.name],
  })

  return (
    <div>
      <PageHeader
        title="Departments"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Department
          </Button>
        }
      />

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
          sx={{ minWidth: 220 }}
          label="Search"
          placeholder="Name"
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
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="INACTIVE">Inactive</MenuItem>
        </TextField>
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Name" sortKey="name" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((department) => (
                <TableRow key={department.id} hover>
                  <TableCell>{department.name}</TableCell>
                  <TableCell>
                    <Chip label={department.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[department.status] }} />
                  </TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(department)}>
                      Edit
                    </Button>
                    <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(department)}>
                      {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredCount === 0 && (
                <TableRow>
                  <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No departments match the current filters.</Typography>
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

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit Department' : 'Add Department'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField fullWidth sx={{ mt: 1 }} label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/departments`. Confirm: elevated filter/table cards, soft status chips, existing search/filter/sort/pagination and Add/Edit/Activate/Deactivate all still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 5: DepartmentList premium redesign"
```

---

### Task 6: `BranchList.tsx` — elevated filter/table, soft chips

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `BranchList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/branches/BranchList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import {
  Alert,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { compareStrings, useDataTable } from '../../lib/useDataTable'

interface BranchRow {
  id: number
  branchName: string
  branchCode: string
  address: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

const emptyForm = { branchName: '', branchCode: '', address: '' }

const CHIP_STYLE: Record<'ACTIVE' | 'INACTIVE', { bgcolor: string; color: string }> = {
  ACTIVE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  INACTIVE: { bgcolor: '#eef0f4', color: '#6b7280' },
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function BranchList() {
  const [branches, setBranches] = useState<BranchRow[]>([])
  const [show, setShow] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  async function load(): Promise<void> {
    const { data } = await api.get('/api/branches')
    setBranches(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditingId(null)
    setForm(emptyForm)
    setError(null)
    setShow(true)
  }

  function openEdit(branch: BranchRow): void {
    setEditingId(branch.id)
    setForm({ branchName: branch.branchName, branchCode: branch.branchCode, address: branch.address ?? '' })
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editingId !== null) {
        await api.patch(`/api/branches/${editingId}`, form)
      } else {
        await api.post('/api/branches', form)
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(branch: BranchRow): Promise<void> {
    const nextStatus = branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/branches/${branch.id}`, { status: nextStatus })
    await load()
  }

  const filterFn = (branch: BranchRow): boolean => {
    if (statusFilter !== 'ALL' && branch.status !== statusFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: BranchRow, b: BranchRow) => number> = {
    branchName: (a, b) => compareStrings(a.branchName, b.branchName),
    branchCode: (a, b) => compareStrings(a.branchCode, b.branchCode),
    address: (a, b) => compareStrings(a.address ?? '', b.address ?? ''),
    status: (a, b) => compareStrings(a.status, b.status),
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
  } = useDataTable(branches, filterFn, sortComparators, {
    searchFields: (branch) => [branch.branchName, branch.branchCode, branch.address ?? ''],
  })

  return (
    <div>
      <PageHeader
        title="Branches"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Branch
          </Button>
        }
      />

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
          sx={{ minWidth: 240 }}
          label="Search"
          placeholder="Name, code, or address"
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
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            resetPage()
          }}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="ACTIVE">Active</MenuItem>
          <MenuItem value="INACTIVE">Inactive</MenuItem>
        </TextField>
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Name" sortKey="branchName" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Code" sortKey="branchCode" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Address" sortKey="address" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((branch) => (
                <TableRow key={branch.id} hover>
                  <TableCell>{branch.branchName}</TableCell>
                  <TableCell>{branch.branchCode}</TableCell>
                  <TableCell>{branch.address ?? '—'}</TableCell>
                  <TableCell>
                    <Chip label={branch.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[branch.status] }} />
                  </TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(branch)}>
                      Edit
                    </Button>
                    <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(branch)}>
                      {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filteredCount === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No branches match the current filters.</Typography>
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

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editingId !== null ? 'Edit Branch' : 'Add Branch'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            sx={{ mb: 2, mt: 1 }}
            label="Branch name"
            value={form.branchName}
            onChange={(e) => setForm({ ...form, branchName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Branch code"
            value={form.branchCode}
            onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
          />
          <TextField
            fullWidth
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/branches`. Confirm: elevated filter/table cards, soft status chips, existing search/filter/sort/pagination and Add/Edit/Activate/Deactivate all still work. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 6: BranchList premium redesign"
```

---

### Task 7: `RolePermissions.tsx` — elevated card, refined headers

**Files:**
- Modify: `frontend/src/pages/roles/RolePermissions.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `RolePermissions()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/roles/RolePermissions.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import { Box, Button, Card, Checkbox, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'

interface Permission {
  id: number
  key: string
  description: string | null
}

interface RolePermissionRow {
  permission: Permission
}

interface RoleRow {
  id: number
  name: string
  rolePermissions: RolePermissionRow[]
}

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function RolePermissions() {
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selected, setSelected] = useState<Record<number, Set<number>>>({})
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null)

  async function load(): Promise<void> {
    const [rolesRes, permsRes] = await Promise.all([api.get('/api/roles'), api.get('/api/permissions')])
    const rolesData: RoleRow[] = rolesRes.data
    setRoles(rolesData)
    setPermissions(permsRes.data)
    const nextSelected: Record<number, Set<number>> = {}
    for (const role of rolesData) {
      nextSelected[role.id] = new Set(role.rolePermissions.map((rp) => rp.permission.id))
    }
    setSelected(nextSelected)
  }

  useEffect(() => {
    void load()
  }, [])

  function toggle(roleId: number, permissionId: number): void {
    setSelected((prev) => {
      const next = new Set(prev[roleId])
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return { ...prev, [roleId]: next }
    })
  }

  async function save(roleId: number): Promise<void> {
    setSavingRoleId(roleId)
    try {
      await api.patch(`/api/roles/${roleId}/permissions`, {
        permissionIds: Array.from(selected[roleId] ?? []),
      })
      await load()
    } finally {
      setSavingRoleId(null)
    }
  }

  return (
    <div>
      <PageHeader title="Roles & Permissions" />
      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={headerSx}>Permission</TableCell>
                {roles.map((role) => (
                  <TableCell key={role.id} align="center" sx={headerSx}>
                    {role.name}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {permissions.map((permission) => (
                <TableRow key={permission.id} hover>
                  <TableCell>{permission.key}</TableCell>
                  {roles.map((role) => (
                    <TableCell key={role.id} align="center">
                      <Checkbox
                        checked={selected[role.id]?.has(permission.id) ?? false}
                        onChange={() => toggle(role.id, permission.id)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      <Box sx={{ display: 'flex', gap: 1.5 }}>
        {roles.map((role) => (
          <Button
            key={role.id}
            size="small"
            variant="contained"
            disabled={savingRoleId === role.id}
            onClick={() => void save(role.id)}
          >
            Save {role.name}
          </Button>
        ))}
      </Box>
    </div>
  )
}
```

- [ ] **Step 2: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0.

- [ ] **Step 3: Manual browser check**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Go to `/roles`. Confirm: the permission matrix renders inside an elevated card with muted uppercase headers, every checkbox still toggles and each role's "Save" button still persists that role's permission set (reload to confirm changes stick, then revert any accidental change). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/roles/RolePermissions.tsx
git commit -m "Task 7: RolePermissions premium redesign"
```

---

### Task 8: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: every page redesigned in Tasks 1–7, plus the already-shipped Policies/nav-bar premium redesigns.
- Produces: nothing — confirms the branch is ready to hand off.

- [ ] **Step 1: Full type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all exit 0.

- [ ] **Step 2: Full manual browser pass**

```bash
cd "C:/www/project/grc-system/frontend"
npm run dev
```

Log in as `admin@grc.local` / `Admin@12345` and walk every page: Dashboard, Policies (List/Detail/Form — unchanged, already premium), Findings (List/Detail/Form), Users, Departments, Branches, Roles & Permissions. Confirm the whole app now reads as one consistent visual system (navy/gold nav, elevated cards, soft pastel chips, icon swatches where applicable), every existing filter/search/sort/pagination/dialog/action across every page still functions exactly as before, no console errors, no page-level horizontal overflow anywhere.

Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
