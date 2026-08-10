# Policies Module Premium Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Policies module (List, Detail, Form) the same premium visual treatment as the navigation bar — elevated cards, soft pastel status chips, type icons — without touching business logic, routes, or the API layer.

**Architecture:** Each file gets a local chip-color map (`{ bgcolor, color }` pairs) and, where relevant, a type-icon map — both scoped to that file, not shared, matching the codebase's existing per-file-constant convention. The filter bar and table in `PolicyList.tsx` move into elevated `Card`/`Paper` wrappers; `PolicyDetail.tsx`'s flat sequence of `Typography`/`List`/`Table` blocks becomes a sequence of `Card`-wrapped sections; `PolicyForm.tsx` keeps its existing single `Card` but gains section labels and a bordered checkbox picker.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0`, `@mui/icons-material@9.3.0` (already installed — icons for this plan confirmed present: `DescriptionOutlined`, `StickyNote2Outlined`, `CampaignOutlined`, `SearchOutlined`, `AttachFileOutlined`).

## Global Constraints

- **No business-logic changes.** `load()`, `handleSubmit()`, filtering (`useMemo` in `PolicyList`), permission checks (`canEdit`/`canPublish`/etc.), and all API calls stay byte-for-byte identical in every task — only JSX structure/styling changes.
- **No global theme changes.** Chip colors are applied via local `sx` per `Chip`, not `theme.ts` or MUI component overrides — other pages' chips (Users, Findings, etc.) are untouched.
- **Chip color map (exact values, used in Tasks 1 and 2):**
  ```ts
  const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
    PUBLISHED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
    DRAFT: { bgcolor: '#eef0f4', color: '#6b7280' },
    ARCHIVED: { bgcolor: '#eef0f4', color: '#6b7280' },
    CATEGORY: { bgcolor: '#f0eeff', color: '#4636d6' },
    ACKNOWLEDGED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
    PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
  }
  ```
- **Type icon map (exact values, used in Tasks 1 and 2):**
  ```tsx
  const TYPE_ICON: Record<PolicyType, { Icon: typeof DescriptionOutlinedIcon; bg: string; color: string }> = {
    POLICY: { Icon: DescriptionOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
    MEMORANDUM: { Icon: StickyNote2OutlinedIcon, bg: '#fef3e2', color: '#b8720a' },
    CIRCULAR: { Icon: CampaignOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
  }
  ```
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Commit-per-task**, following the `Task N: <summary>` convention already used across this repo's UI phases.
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports a prop-type error, open the real `.d.ts` under `frontend/node_modules/@mui/material/**` and correct the prop to match reality — never loosen a type or add `as any`.

---

### Task 1: `PolicyList.tsx` — elevated filter bar, refined table, soft chips, type icons

**Files:**
- Modify: `frontend/src/pages/policies/PolicyList.tsx`

**Interfaces:**
- Consumes: `PageHeader` (unchanged), `api`, `useAuth()` (unchanged), `Policy`/`PolicyStatus`/`PolicyType` types (unchanged).
- Produces: `PolicyList()`, unchanged external usage (routed in `App.tsx`, not modified here).

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyList.tsx` in full**

```tsx
import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Button,
  Card,
  Chip,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PUBLISHED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  DRAFT: { bgcolor: '#eef0f4', color: '#6b7280' },
  ARCHIVED: { bgcolor: '#eef0f4', color: '#6b7280' },
  CATEGORY: { bgcolor: '#f0eeff', color: '#4636d6' },
  ACKNOWLEDGED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
}

const TYPE_ICON: Record<PolicyType, { Icon: typeof DescriptionOutlinedIcon; bg: string; color: string }> = {
  POLICY: { Icon: DescriptionOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  MEMORANDUM: { Icon: StickyNote2OutlinedIcon, bg: '#fef3e2', color: '#b8720a' },
  CIRCULAR: { Icon: CampaignOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

export function PolicyList() {
  const { permissions } = useAuth()
  const [policies, setPolicies] = useState<Policy[]>([])
  const [typeFilter, setTypeFilter] = useState<PolicyType | 'ALL'>('ALL')
  const [statusFilter, setStatusFilter] = useState<PolicyStatus | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [needsAckOnly, setNeedsAckOnly] = useState(false)

  async function load(): Promise<void> {
    const { data } = await api.get<Policy[]>('/api/policies')
    setPolicies(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return policies.filter((policy) => {
      if (typeFilter !== 'ALL' && policy.type !== typeFilter) return false
      if (statusFilter !== 'ALL' && policy.status !== statusFilter) return false
      if (needsAckOnly && !policy.needsMyAcknowledgement) return false
      if (term && !policy.title.toLowerCase().includes(term) && !(policy.category ?? '').toLowerCase().includes(term)) {
        return false
      }
      return true
    })
  }, [policies, typeFilter, statusFilter, needsAckOnly, search])

  return (
    <div>
      <PageHeader
        title="Policies"
        subtitle="Policy, memorandum, and circular repository"
        action={
          permissions.includes('policies.create') ? (
            <Button variant="contained" component={Link} to="/policies/new">
              New Policy
            </Button>
          ) : undefined
        }
      />

      <Paper
        elevation={0}
        sx={{ display: 'flex', gap: 2, mb: 3, p: 2, flexWrap: 'wrap', alignItems: 'center', borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}
      >
        <TextField
          select
          label="Type"
          sx={{ minWidth: 160 }}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as PolicyType | 'ALL')}
        >
          <MenuItem value="ALL">All types</MenuItem>
          <MenuItem value="POLICY">Policy</MenuItem>
          <MenuItem value="MEMORANDUM">Memorandum</MenuItem>
          <MenuItem value="CIRCULAR">Circular</MenuItem>
        </TextField>
        <TextField
          select
          label="Status"
          sx={{ minWidth: 160 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PolicyStatus | 'ALL')}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="DRAFT">Draft</MenuItem>
          <MenuItem value="PUBLISHED">Published</MenuItem>
          <MenuItem value="ARCHIVED">Archived</MenuItem>
        </TextField>
        <TextField
          sx={{ minWidth: 240 }}
          label="Search"
          placeholder="Title or category"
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
        <FormControlLabel
          control={<Switch checked={needsAckOnly} onChange={(e) => setNeedsAckOnly(e.target.checked)} />}
          label="Needs my acknowledgement"
        />
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                {['Title', 'Type', 'Version', 'Status', 'Category', 'Published', 'My acknowledgement', ''].map((head) => (
                  <TableCell
                    key={head}
                    sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em' }}
                  >
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((policy) => {
                const typeMeta = TYPE_ICON[policy.type]
                const TypeIcon = typeMeta.Icon
                return (
                  <TableRow key={policy.id} hover>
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
                            bgcolor: typeMeta.bg,
                          }}
                        >
                          <TypeIcon sx={{ fontSize: 16, color: typeMeta.color }} />
                        </Box>
                        <Typography sx={{ fontWeight: 600, color: '#0b1f3a' }}>{policy.title}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{policy.type}</TableCell>
                    <TableCell>v{policy.version}</TableCell>
                    <TableCell>
                      <Chip label={policy.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[policy.status] }} />
                    </TableCell>
                    <TableCell>
                      {policy.category ? (
                        <Chip label={policy.category} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.CATEGORY }} />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>{policy.publishedAt ? new Date(policy.publishedAt).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>
                      {policy.status !== 'PUBLISHED' ? (
                        '—'
                      ) : policy.myAcknowledgedAt ? (
                        <Chip label="Acknowledged" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.ACKNOWLEDGED }} />
                      ) : policy.needsMyAcknowledgement ? (
                        <Chip label="Pending" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.PENDING }} />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <Button component={Link} to={`/policies/${policy.id}`} size="small" variant="outlined">
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No policies match the current filters.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </div>
  )
}
```

Notes:
- `Paper elevation={0}` + an explicit `boxShadow` (rather than MUI's numbered `elevation` shadows) gives a softer, more deliberate shadow than the default Material elevation scale — same technique used for `AppBar` in the nav redesign (`elevation={0}` + custom border/shadow).
- `TableCell` header styling is applied via `sx` per-cell, not a `components.MuiTableCell` override in `theme.ts` — keeps this scoped to `PolicyList`, per the design's explicit decision not to touch the global theme.
- `Chip`'s `sx={{ ...CHIP_STYLE[...] }}` spread overrides MUI's default filled-chip background/text color while keeping every other `Chip` default (size, border-radius, font) — no `color` prop is passed anymore since the custom `bgcolor`/`color` replace it.
- The `TYPE_ICON` record's value type `typeof DescriptionOutlinedIcon` types every icon component consistently (all three imports share the same `OverridableComponent<SvgIconTypeMap>` shape, confirmed in the earlier nav-bar plan's icon-typing verification).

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

Log in as the seeded admin, go to `/policies`. Confirm: filter bar renders as an elevated card with a search icon inside the search field, the table renders inside its own elevated card with uppercase muted column headers, each row shows a colored type-icon swatch next to the title, status/category/acknowledgement chips render as soft pastel pills (not MUI's bold solid chips), row hover still highlights, all filters (type, status, search, "needs my acknowledgement" switch) still filter the list correctly, "New Policy" button still navigates to `/policies/new`, "View" still navigates to the policy detail page. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyList.tsx
git commit -m "Task 1: PolicyList premium redesign"
```

---

### Task 2: `PolicyDetail.tsx` — card-sectioned layout, soft chips, type icon, refined tables

**Files:**
- Modify: `frontend/src/pages/policies/PolicyDetail.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage`, `useAuth()` (all unchanged). `Policy`/`PolicyStatus` types (unchanged).
- Produces: `PolicyDetail()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyDetail.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined'
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PUBLISHED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  DRAFT: { bgcolor: '#eef0f4', color: '#6b7280' },
  ARCHIVED: { bgcolor: '#eef0f4', color: '#6b7280' },
  CATEGORY: { bgcolor: '#f0eeff', color: '#4636d6' },
  ACKNOWLEDGED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
}

const TYPE_ICON: Record<PolicyType, { Icon: typeof DescriptionOutlinedIcon; bg: string; color: string }> = {
  POLICY: { Icon: DescriptionOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  MEMORANDUM: { Icon: StickyNote2OutlinedIcon, bg: '#fef3e2', color: '#b8720a' },
  CIRCULAR: { Icon: CampaignOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

const cardSx = { borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }

interface AcknowledgementRow {
  id: number
  fullName: string
  email: string
  department: { name: string } | null
  branch: { branchName: string } | null
  acknowledgedAt: string | null
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { permissions } = useAuth()

  const [policy, setPolicy] = useState<Policy | null>(null)
  const [versions, setVersions] = useState<Policy[]>([])
  const [ackStatus, setAckStatus] = useState<AcknowledgementRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)

  const isOfficer = permissions.includes('policies.publish') || permissions.includes('policies.create')

  async function load(): Promise<void> {
    const { data } = await api.get<Policy>(`/api/policies/${id}`)
    setPolicy(data)

    const { data: all } = await api.get<Policy[]>('/api/policies')
    setVersions(all.filter((p) => p.groupId === data.groupId).sort((a, b) => b.version - a.version))

    if (isOfficer) {
      const { data: status } = await api.get<AcknowledgementRow[]>(`/api/policies/${id}/acknowledgements`)
      setAckStatus(status)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside load(), not synchronously in the effect body.
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handlePublish(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/policies/${policy.id}/publish`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to publish'))
    } finally {
      setBusy(false)
    }
  }

  async function handleNewVersion(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post<Policy>(`/api/policies/${policy.id}/new-version`)
      navigate(`/policies/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to start a new version'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!policy) return
    if (!window.confirm('Delete this draft policy? This cannot be undone.')) return
    setBusy(true)
    setError(null)
    try {
      await api.delete(`/api/policies/${policy.id}`)
      navigate('/policies')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to delete'))
      setBusy(false)
    }
  }

  async function handleAcknowledge(): Promise<void> {
    if (!policy) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/policies/${policy.id}/acknowledge`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to acknowledge'))
    } finally {
      setBusy(false)
    }
  }

  async function handleUpload(): Promise<void> {
    if (!policy || !selectedFile) return
    setUploading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', selectedFile)
      await api.post(`/api/policies/${policy.id}/attachments`, form)
      setSelectedFile(null)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to upload attachment'))
    } finally {
      setUploading(false)
    }
  }

  async function handleRemoveAttachment(attachmentId: number): Promise<void> {
    if (!policy) return
    if (!window.confirm('Remove this attachment?')) return
    setError(null)
    try {
      await api.delete(`/api/policies/${policy.id}/attachments/${attachmentId}`)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to remove attachment'))
    }
  }

  function downloadUrl(attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/policies/${id}/attachments/${attachmentId}/download`
  }

  if (!policy) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const canEdit = policy.status === 'DRAFT' && permissions.includes('policies.edit')
  const canPublish = policy.status === 'DRAFT' && permissions.includes('policies.publish')
  const canDelete = policy.status === 'DRAFT' && permissions.includes('policies.delete')
  const canNewVersion = policy.status !== 'DRAFT' && permissions.includes('policies.edit')
  const canUpload = policy.status === 'DRAFT' && permissions.includes('policies.upload_document')
  const canAcknowledge = policy.needsMyAcknowledgement && permissions.includes('policies.acknowledge')

  const typeMeta = TYPE_ICON[policy.type]
  const TypeIcon = typeMeta.Icon

  return (
    <div>
      <PageHeader
        title={policy.title}
        subtitle={`${policy.type} · v${policy.version}`}
        action={
          <Box sx={{ display: 'flex', gap: 1 }}>
            {canEdit && (
              <Button component={Link} to={`/policies/${policy.id}/edit`} variant="outlined">
                Edit
              </Button>
            )}
            {canPublish && (
              <Button variant="contained" onClick={() => void handlePublish()} disabled={busy}>
                Publish
              </Button>
            )}
            {canNewVersion && (
              <Button variant="outlined" onClick={() => void handleNewVersion()} disabled={busy}>
                Start New Version
              </Button>
            )}
            {canDelete && (
              <Button variant="outlined" color="error" onClick={() => void handleDelete()} disabled={busy}>
                Delete
              </Button>
            )}
            {canAcknowledge && (
              <Button variant="contained" color="success" onClick={() => void handleAcknowledge()} disabled={busy}>
                Acknowledge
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
                bgcolor: typeMeta.bg,
              }}
            >
              <TypeIcon sx={{ fontSize: 18, color: typeMeta.color }} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip label={policy.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[policy.status] }} />
              {policy.category && (
                <Chip label={policy.category} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.CATEGORY }} />
              )}
              {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && (
                <Chip label="You acknowledged this" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.ACKNOWLEDGED }} />
              )}
            </Box>
          </Box>

          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>

          <Box sx={{ mt: 2 }}>
            <Typography component="span" sx={{ fontWeight: 700 }}>
              Target audience:{' '}
            </Typography>
            {policy.targetScope === 'ALL' ? (
              'Whole organization'
            ) : policy.targets.length === 0 ? (
              '—'
            ) : (
              policy.targets
                .map((t) => t.department?.name ?? t.branch?.branchName ?? '')
                .filter(Boolean)
                .join(', ')
            )}
          </Box>
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Attachments
          </Typography>
          <List sx={{ mb: canUpload ? 1 : 0 }}>
            {policy.attachments.map((attachment) => (
              <ListItem
                key={attachment.id}
                sx={{ display: 'flex', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider', px: 0 }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AttachFileOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  <Box component="a" href={downloadUrl(attachment.id)}>
                    {attachment.fileName}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    {formatBytes(attachment.fileSize)}
                  </Typography>
                  {canUpload && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      onClick={() => void handleRemoveAttachment(attachment.id)}
                    >
                      Remove
                    </Button>
                  )}
                </Box>
              </ListItem>
            ))}
            {policy.attachments.length === 0 && (
              <ListItem sx={{ px: 0 }}>
                <Typography color="text.secondary">No attachments</Typography>
              </ListItem>
            )}
          </List>

          {canUpload && (
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
              <Button variant="contained" onClick={() => void handleUpload()} disabled={!selectedFile || uploading}>
                {uploading ? 'Uploading…' : 'Upload'}
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Version history
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Version', 'Status', 'Published', ''].map((head) => (
                    <TableCell
                      key={head}
                      sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em' }}
                    >
                      {head}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {versions.map((v) => (
                  <TableRow key={v.id} hover>
                    <TableCell>v{v.version}</TableCell>
                    <TableCell>
                      <Chip label={v.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[v.status] }} />
                    </TableCell>
                    <TableCell>{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>
                      {v.id === policy.id ? (
                        <Typography variant="body2" color="text.secondary">
                          Current view
                        </Typography>
                      ) : (
                        <Link to={`/policies/${v.id}`}>View</Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {isOfficer && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 1 }}>
              Acknowledgement status ({policy._count.acknowledgements} acknowledged)
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {['Name', 'Department / Branch', 'Acknowledged'].map((head) => (
                      <TableCell
                        key={head}
                        sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em' }}
                      >
                        {head}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(ackStatus ?? []).map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        {row.fullName}{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          ({row.email})
                        </Typography>
                      </TableCell>
                      <TableCell>{row.department?.name ?? row.branch?.branchName ?? '—'}</TableCell>
                      <TableCell>
                        {row.acknowledgedAt ? (
                          new Date(row.acknowledgedAt).toLocaleString()
                        ) : (
                          <Chip label="Pending" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.PENDING }} />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(ackStatus ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 3 }}>
                        <Typography color="text.secondary">No targeted users</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
```

Notes:
- `cardSx` is a small local constant (not exported) shared by the four `Card`s in this one file only — keeps the repeated `{ borderRadius: 3, boxShadow: ..., mb: 3 }` DRY within the file without creating a cross-file shared module, per the design's explicit "keep local per-file constants" decision.
- Every conditional (`canEdit`, `canPublish`, `canDelete`, `canNewVersion`, `canUpload`, `canAcknowledge`, `isOfficer`) and every handler (`handlePublish`, `handleNewVersion`, `handleDelete`, `handleAcknowledge`, `handleUpload`, `handleRemoveAttachment`) is copied verbatim from the current file — only the JSX wrapping/styling around them changed.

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

Open a published policy's detail page as the seeded admin. Confirm: the main info card shows the type-icon swatch + soft pastel status/category chips + description + target audience, the attachments card shows a paperclip icon per file and (since the admin isn't the DRAFT-status assignee) no upload/remove controls on a published policy, version-history and acknowledgement-status render as their own cards with refined tables and soft chips. Open a DRAFT policy the admin can act on (or create one via "New Policy") and confirm Edit/Publish/Delete buttons still appear and function, and the file upload control appears in the attachments card. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyDetail.tsx
git commit -m "Task 2: PolicyDetail premium redesign"
```

---

### Task 3: `PolicyForm.tsx` — section labels, bordered checkbox picker, refined card

**Files:**
- Modify: `frontend/src/pages/policies/PolicyForm.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `api`, `getApiErrorMessage` (unchanged). `Policy`/`PolicyTargetScope`/`PolicyType` types (unchanged).
- Produces: `PolicyForm()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyForm.tsx` in full**

```tsx
import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Policy, PolicyTargetScope, PolicyType } from './types'

interface DepartmentOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  title: '',
  description: '',
  type: 'POLICY' as PolicyType,
  category: '',
  targetScope: 'ALL' as PolicyTargetScope,
  targetDepartmentIds: [] as number[],
  targetBranchIds: [] as number[],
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

export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditing = id !== undefined

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(isEditing)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [departmentsRes, branchesRes] = await Promise.all([
        api.get<DepartmentOption[]>('/api/departments'),
        api.get<BranchOption[]>('/api/branches'),
      ])
      setDepartments(departmentsRes.data)
      setBranches(branchesRes.data)

      if (isEditing) {
        const { data } = await api.get<Policy>(`/api/policies/${id}`)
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
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
    void loadReferenceData()
  }, [id, isEditing])

  function toggleDepartment(departmentId: number): void {
    setForm((prev) => ({
      ...prev,
      targetDepartmentIds: prev.targetDepartmentIds.includes(departmentId)
        ? prev.targetDepartmentIds.filter((d) => d !== departmentId)
        : [...prev.targetDepartmentIds, departmentId],
    }))
  }

  function toggleBranch(branchId: number): void {
    setForm((prev) => ({
      ...prev,
      targetBranchIds: prev.targetBranchIds.includes(branchId)
        ? prev.targetBranchIds.filter((b) => b !== branchId)
        : [...prev.targetBranchIds, branchId],
    }))
  }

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
      if (isEditing) {
        await api.patch(`/api/policies/${id}`, payload)
        navigate(`/policies/${id}`)
      } else {
        const { data } = await api.post<Policy>('/api/policies', payload)
        navigate(`/policies/${data.id}`)
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  return (
    <div>
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <Card elevation={0} sx={{ maxWidth: 720, borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <SectionLabel>Basic Information</SectionLabel>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
            >
              <MenuItem value="POLICY">Policy</MenuItem>
              <MenuItem value="MEMORANDUM">Memorandum</MenuItem>
              <MenuItem value="CIRCULAR">Circular</MenuItem>
            </TextField>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Category (optional)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <TextField
              fullWidth
              multiline
              rows={5}
              sx={{ mb: 3 }}
              label="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <SectionLabel>Target Audience</SectionLabel>
            <RadioGroup
              row
              sx={{ mb: 2 }}
              value={form.targetScope}
              onChange={(e) => setForm({ ...form, targetScope: e.target.value as PolicyTargetScope })}
            >
              <FormControlLabel value="ALL" control={<Radio />} label="Whole organization" />
              <FormControlLabel value="SPECIFIC" control={<Radio />} label="Specific departments/branches" />
            </RadioGroup>

            {form.targetScope === 'SPECIFIC' && (
              <Box sx={{ display: 'flex', gap: 3, mb: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    Departments
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    {departments.map((department) => (
                      <FormControlLabel
                        key={department.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetDepartmentIds.includes(department.id)}
                            onChange={() => toggleDepartment(department.id)}
                          />
                        }
                        label={department.name}
                      />
                    ))}
                  </Box>
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    Branches
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    {branches.map((branch) => (
                      <FormControlLabel
                        key={branch.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetBranchIds.includes(branch.id)}
                            onChange={() => toggleBranch(branch.id)}
                          />
                        }
                        label={branch.branchName}
                      />
                    ))}
                  </Box>
                </Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1, mt: 3 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
            {!isEditing && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                You can attach documents and publish once the draft is saved.
              </Typography>
            )}
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
```

Notes:
- `SectionLabel` is a tiny local component (not exported, defined and used only in this file) replacing the two previous ad-hoc bold-`Typography` section headers — same uppercase/muted/letter-spaced style as the refined table headers in Tasks 1–2, for visual consistency across the module without introducing a shared cross-file component (the design doc's explicit "keep local, don't extract to shared module" decision extends naturally to this small presentational helper).
- All form state (`form`, `departments`, `branches`, `error`, `loading`, `submitting`), `toggleDepartment`/`toggleBranch`, and `handleSubmit` are copied verbatim — only JSX structure/styling changed.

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

Go to `/policies/new` as the seeded admin. Confirm: the card shows a refined shadow, "Basic Information" and "Target Audience" appear as small uppercase section labels, selecting "Specific departments/branches" shows the department/branch checkbox lists inside bordered boxes, checking/unchecking items still works, submitting creates a new draft policy and navigates to its detail page. Open that new draft's edit page and confirm the form pre-fills correctly and saving updates it. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyForm.tsx
git commit -m "Task 3: PolicyForm premium redesign"
```

---

### Task 4: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: the fully redesigned Policies module (Tasks 1–3).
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

Log in as `admin@grc.local` / `Admin@12345` and walk the Policies module end-to-end:
- `/policies`: elevated filter card, elevated table card, type icons, soft pastel chips, all filters work, "New Policy" navigates correctly.
- A published policy's detail page: card-sectioned layout, correct chip colors, version history and (if applicable) acknowledgement status render correctly.
- A draft policy's detail page (or create one): Edit/Publish/Delete buttons work, attachment upload/remove works.
- `/policies/new` and editing an existing draft: section labels render, department/branch pickers work inside their bordered boxes, save/cancel both work.
- Confirm other pages (Users, Findings, Dashboard) are unaffected — their chips still render in MUI's original solid style, not the new soft-pastel style, since chip styling in this plan is local to the three Policies files only.
- No console errors, no page-level horizontal overflow.

Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
