# DataTable Pagination, Sorting, Search & Advanced Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add pagination, column sorting, text search, and page-appropriate advanced filters to all five list pages (Policies, Findings, Users, Departments, Branches), client-side, via one shared reusable hook rather than five duplicated implementations.

**Architecture:** A new `useDataTable` hook (`frontend/src/lib/useDataTable.ts`) owns search/sort/pagination *state and derivation* for any row array; each page supplies its own `filterFn` (composing that page's dropdown filters) and `sortComparators` (one per sortable column) and keeps its existing `<Table>` JSX, cell rendering, and dialogs untouched. A small shared `SortableTableCell` component (`frontend/src/components/SortableTableCell.tsx`) renders a clickable, arrow-indicating column header wired to the hook's `sortKey`/`handleSort`. MUI's own `TablePagination` renders the pagination control — no custom pagination UI is built.

**Tech Stack:** React 18 + TypeScript + Vite (existing). `@mui/material@9.3.0` (`TableSortLabel`, `TablePagination` — both already installed, confirmed via empirical `tsc` compile against the real package during design).

## Global Constraints

- **No backend changes.** Every page keeps its existing single `GET` fetch-on-mount; all pagination/sort/search/filter logic operates on the already-fetched array in the browser.
- **No business-logic changes.** Every existing `load()`/create/edit/delete/toggle-status handler, dialog, and permission check in all five files stays byte-for-byte identical — only new filter/search/sort/pagination state and UI are added.
- **Sort/filter key naming:** each page's `sortComparators` record keys match the field conceptually, not necessarily the exact prop name (e.g. Findings uses `"branch"` for `branch.branchName`) — see each task's exact key list, and use those exact strings in both the `sortComparators` record and the corresponding `SortableTableCell`'s `sortKey` prop.
- **Filter dropdown state is always a `string`** (with an `'ALL'` sentinel), and any `MenuItem` backed by a numeric `.id` uses `value={String(id)}` — MUI's `Select` compares by strict equality and does not string-coerce like a native `<select>` (documented gotcha from the earlier MUI migration phase, still applies here for the new Users filter dropdowns).
- **Every page-specific filter's `onChange` calls the hook's `resetPage()`** in addition to setting its own filter state — the hook only auto-resets the page on search/sort/rows-per-page changes (things it owns); it cannot detect a page's own filter state changing, so each filter dropdown must reset the page itself.
- **`TablePagination` is placed as a sibling immediately after `</TableContainer>`** (not nested inside it) in every page — keeps the pagination control outside the horizontally-scrollable table region.
- **No test framework in this project** — verification is `npx tsc --noEmit -p tsconfig.json`, `npx eslint .`, `npm run build` (all from `frontend/`), plus a manual browser check per task (log in as the seeded admin `admin@grc.local` / `Admin@12345`).
- **Commit-per-task**, following the `Task N: <summary>` convention already used across this repo's UI phases.
- **Prop-shape mismatches are expected and must not be forced through.** If `tsc` reports a prop-type error, open the real `.d.ts` under `frontend/node_modules/@mui/material/**` and correct the prop to match reality — never loosen a type or add `as any`.

---

### Task 1: `useDataTable` hook + `SortableTableCell` shared component

**Files:**
- Create: `frontend/src/lib/useDataTable.ts`
- Create: `frontend/src/components/SortableTableCell.tsx`

**Interfaces:**
- Consumes: nothing (foundation for every later task).
- Produces: `useDataTable<T>(rows, filterFn, sortComparators, options?)` returning `{ search, setSearch, sortKey, sortDirection, handleSort, page, rowsPerPage, handlePageChange, handleRowsPerPageChange, resetPage, pagedRows, filteredCount }`; `compareStrings`/`compareNumbers`/`compareDates` comparator helpers; `SortableTableCell({ label, sortKey, activeSortKey, direction, onSort, sx? })` — all consumed by Tasks 2–6.

- [ ] **Step 1: Create `frontend/src/lib/useDataTable.ts` in full**

```ts
import { useMemo, useState } from 'react'

export function compareStrings(a: string, b: string): number {
  return a.localeCompare(b)
}

export function compareNumbers(a: number, b: number): number {
  return a - b
}

export function compareDates(a: string | null, b: string | null): number {
  return new Date(a ?? 0).getTime() - new Date(b ?? 0).getTime()
}

export interface UseDataTableOptions<T> {
  searchFields?: (row: T) => string[]
  initialSort?: { key: string; direction: 'asc' | 'desc' }
  initialRowsPerPage?: number
}

export interface UseDataTableResult<T> {
  search: string
  setSearch: (value: string) => void
  sortKey: string | null
  sortDirection: 'asc' | 'desc'
  handleSort: (key: string) => void
  page: number
  rowsPerPage: number
  handlePageChange: (page: number) => void
  handleRowsPerPageChange: (rowsPerPage: number) => void
  resetPage: () => void
  pagedRows: T[]
  filteredCount: number
}

export function useDataTable<T>(
  rows: T[],
  filterFn: (row: T) => boolean,
  sortComparators: Record<string, (a: T, b: T) => number>,
  options?: UseDataTableOptions<T>,
): UseDataTableResult<T> {
  const [search, setSearchState] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(options?.initialSort?.key ?? null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(options?.initialSort?.direction ?? 'asc')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(options?.initialRowsPerPage ?? 10)

  function resetPage(): void {
    setPage(0)
  }

  function setSearch(value: string): void {
    setSearchState(value)
    resetPage()
  }

  function handleSort(key: string): void {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
    resetPage()
  }

  function handlePageChange(nextPage: number): void {
    setPage(nextPage)
  }

  function handleRowsPerPageChange(nextRowsPerPage: number): void {
    setRowsPerPage(nextRowsPerPage)
    resetPage()
  }

  const filteredSorted = useMemo(() => {
    const term = search.trim().toLowerCase()
    const result = rows.filter((row) => {
      if (!filterFn(row)) return false
      if (term && options?.searchFields) {
        return options.searchFields(row).some((field) => field.toLowerCase().includes(term))
      }
      return true
    })

    if (sortKey && sortComparators[sortKey]) {
      const comparator = sortComparators[sortKey]
      result.sort((a, b) => (sortDirection === 'asc' ? comparator(a, b) : comparator(b, a)))
    }

    return result
  }, [rows, search, sortKey, sortDirection, filterFn, sortComparators, options])

  const pagedRows = useMemo(
    () => filteredSorted.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [filteredSorted, page, rowsPerPage],
  )

  return {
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
    filteredCount: filteredSorted.length,
  }
}
```

`filterFn`/`sortComparators`/`options` are listed as `useMemo` dependencies even though every calling page passes a fresh closure/object on each render (this satisfies `react-hooks/exhaustive-deps` correctly and, more importantly, is the only way a page's own filter-dropdown state change is reflected — `rows` itself never changes when a filter changes, so excluding these would silently break filtering). The practical cost is that `filteredSorted` recomputes on every render rather than only when a meaningful input changes — acceptable given every page's dataset is at most a few dozen rows (confirmed in the design doc: ~21 users is the largest).

- [ ] **Step 2: Create `frontend/src/components/SortableTableCell.tsx` in full**

```tsx
import { TableCell, TableSortLabel, type SxProps, type Theme } from '@mui/material'

interface SortableTableCellProps {
  label: string
  sortKey: string
  activeSortKey: string | null
  direction: 'asc' | 'desc'
  onSort: (key: string) => void
  sx?: SxProps<Theme>
}

export function SortableTableCell({ label, sortKey, activeSortKey, direction, onSort, sx }: SortableTableCellProps) {
  return (
    <TableCell sx={sx}>
      <TableSortLabel active={activeSortKey === sortKey} direction={activeSortKey === sortKey ? direction : 'asc'} onClick={() => onSort(sortKey)}>
        {label}
      </TableSortLabel>
    </TableCell>
  )
}
```

The optional `sx` prop lets `PolicyList.tsx` (Task 2) keep its existing uppercase/muted header styling from the earlier premium redesign, while every other page (Tasks 3–6, out of scope for that visual redesign) omits `sx` and gets a plain default `TableCell`.

- [ ] **Step 3: Type-check, lint, and build**

```bash
cd "C:/www/project/grc-system/frontend"
npx tsc --noEmit -p tsconfig.json
npx eslint .
npm run build
```

Expected: all three exit 0. No manual browser check for this task alone — neither file is consumed by any page yet; verified once wired in Task 2.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/useDataTable.ts frontend/src/components/SortableTableCell.tsx
git commit -m "Task 1: useDataTable hook and SortableTableCell component"
```

---

### Task 2: `PolicyList.tsx` — sorting + pagination (filters/search already exist)

**Files:**
- Modify: `frontend/src/pages/policies/PolicyList.tsx`

**Interfaces:**
- Consumes: `useDataTable`, `compareStrings`, `compareNumbers`, `compareDates` (Task 1), `SortableTableCell` (Task 1).
- Produces: `PolicyList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/policies/PolicyList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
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
  TablePagination,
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
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { compareDates, compareNumbers, compareStrings, useDataTable } from '../../lib/useDataTable'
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

const headerSx = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export function PolicyList() {
  const { permissions } = useAuth()
  const [policies, setPolicies] = useState<Policy[]>([])
  const [typeFilter, setTypeFilter] = useState<PolicyType | 'ALL'>('ALL')
  const [statusFilter, setStatusFilter] = useState<PolicyStatus | 'ALL'>('ALL')
  const [needsAckOnly, setNeedsAckOnly] = useState(false)

  async function load(): Promise<void> {
    const { data } = await api.get<Policy[]>('/api/policies')
    setPolicies(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filterFn = (policy: Policy): boolean => {
    if (typeFilter !== 'ALL' && policy.type !== typeFilter) return false
    if (statusFilter !== 'ALL' && policy.status !== statusFilter) return false
    if (needsAckOnly && !policy.needsMyAcknowledgement) return false
    return true
  }

  const sortComparators: Record<string, (a: Policy, b: Policy) => number> = {
    title: (a, b) => compareStrings(a.title, b.title),
    type: (a, b) => compareStrings(a.type, b.type),
    version: (a, b) => compareNumbers(a.version, b.version),
    status: (a, b) => compareStrings(a.status, b.status),
    category: (a, b) => compareStrings(a.category ?? '', b.category ?? ''),
    published: (a, b) => compareDates(a.publishedAt, b.publishedAt),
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
  } = useDataTable(policies, filterFn, sortComparators, {
    searchFields: (policy) => [policy.title, policy.category ?? ''],
  })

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
          label="Type"
          sx={{ minWidth: 160 }}
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as PolicyType | 'ALL')
            resetPage()
          }}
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
          onChange={(e) => {
            setStatusFilter(e.target.value as PolicyStatus | 'ALL')
            resetPage()
          }}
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
          control={
            <Switch
              checked={needsAckOnly}
              onChange={(e) => {
                setNeedsAckOnly(e.target.checked)
                resetPage()
              }}
            />
          }
          label="Needs my acknowledgement"
        />
      </Paper>

      <Card elevation={0} sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <SortableTableCell label="Title" sortKey="title" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Type" sortKey="type" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Version" sortKey="version" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Category" sortKey="category" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <SortableTableCell label="Published" sortKey="published" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
                <TableCell sx={headerSx}>My acknowledgement</TableCell>
                <TableCell sx={headerSx}></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagedRows.map((policy) => {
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
              {filteredCount === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography color="text.secondary">No policies match the current filters.</Typography>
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

Notes: the old `search`/`filtered` local state and `useMemo` are gone — `search` now comes from the hook, and `pagedRows`/`filteredCount` replace the manual `filtered` array. `typeFilter`/`statusFilter`/`needsAckOnly` stay local `useState` (page-specific filter inputs feeding `filterFn`) but each `onChange` now also calls `resetPage()`.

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

Go to `/policies`. Confirm: clicking any column header (Title/Type/Version/Status/Category/Published) sorts ascending, clicking again sorts descending, arrow indicator shows the active column/direction; a pagination control appears below the table with a working rows-per-page selector and page navigation; changing any filter, the search box, or sort resets to page 1; existing Type/Status/search/"needs my acknowledgement" filters still narrow results correctly and combine with sorting/pagination; "View" still navigates correctly. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/policies/PolicyList.tsx
git commit -m "Task 2: PolicyList sorting and pagination"
```

---

### Task 3: `FindingList.tsx` — Owner Team filter, broadened search, sorting, pagination

**Files:**
- Modify: `frontend/src/pages/findings/FindingList.tsx`

**Interfaces:**
- Consumes: `useDataTable`, `compareStrings`, `compareDates` (Task 1), `SortableTableCell` (Task 1).
- Produces: `FindingList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/findings/FindingList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  MenuItem,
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
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { SortableTableCell } from '../../components/SortableTableCell'
import { api } from '../../lib/api'
import { compareDates, compareStrings, useDataTable } from '../../lib/useDataTable'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<FindingStatus, ChipColor> = {
  PENDING: 'warning',
  COMPLIED: 'info',
  VERIFIED_COMPLIANCE: 'success',
}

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

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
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
        />
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <SortableTableCell label="Code" sortKey="code" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Branch" sortKey="branch" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Personnel" sortKey="personnel" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Owner Team" sortKey="ownerTeam" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Deadline" sortKey="deadline" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((finding) => (
              <TableRow key={finding.id} hover>
                <TableCell>{finding.code}</TableCell>
                <TableCell>{finding.branch.branchName}</TableCell>
                <TableCell>{finding.personnel.fullName}</TableCell>
                <TableCell>{finding.ownerTeam}</TableCell>
                <TableCell>
                  <Chip label={finding.status.replace('_', ' ')} color={STATUS_COLOR[finding.status]} size="small" />
                </TableCell>
                <TableCell>{new Date(finding.deadline).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Button component={Link} to={`/findings/${finding.id}`} size="small" variant="outlined">
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {filteredCount === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center">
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
    </div>
  )
}
```

Note: the previous dedicated free-text "Branch" filter is generalized into the shared "Search" box (now matching code/branch/personnel, per the design doc's search-field matrix) — searching a branch name still works exactly as before, just from a relabeled, broader field.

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

Go to `/findings`. Confirm: Status filter still works, new Owner Team filter narrows to Audit/Compliance correctly, Search matches by code/branch/personnel, every column header sorts asc/desc with an arrow indicator, pagination control works and rows-per-page changes take effect, "View" still navigates correctly. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/findings/FindingList.tsx
git commit -m "Task 3: FindingList Owner Team filter, sorting, and pagination"
```

---

### Task 4: `UserList.tsx` — search, Department/Branch/Role/Status filters, sorting, pagination

**Files:**
- Modify: `frontend/src/pages/users/UserList.tsx`

**Interfaces:**
- Consumes: `useDataTable`, `compareStrings` (Task 1), `SortableTableCell` (Task 1).
- Produces: `UserList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/users/UserList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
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

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          sx={{ minWidth: 220 }}
          label="Search"
          placeholder="Name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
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
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <SortableTableCell label="Name" sortKey="fullName" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Email" sortKey="email" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Position" sortKey="position" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Department" sortKey="department" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Branch" sortKey="branch" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Role" sortKey="role" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((user) => (
              <TableRow key={user.id} hover>
                <TableCell>{user.fullName}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.position}</TableCell>
                <TableCell>{user.department.name}</TableCell>
                <TableCell>{user.branch?.branchName ?? '—'}</TableCell>
                <TableCell>{user.role.name}</TableCell>
                <TableCell>
                  <Chip label={user.status} color={user.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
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
                <TableCell colSpan={8} align="center">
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

Notes: `departmentFilter`/`branchFilter`/`roleFilter` reuse the same `departments`/`branches`/`roles` arrays already fetched for the Add/Edit dialog's selects — no new API calls. Every filter value is a `String(id)` (or the `'ALL'` sentinel), matching the dialog's own existing `departmentId`/`branchId`/`roleId` string-state convention and MUI `Select`'s strict-equality comparison. The dialog (`show`/`editing`/`form`/`handleSubmit`/`openCreate`/`openEdit`/`toggleStatus`) is untouched.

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

Go to `/users`. Confirm: Search matches by name/email, Department/Branch/Role/Status filters each narrow the list correctly and combine with each other and with search, every column header sorts asc/desc, pagination works (21 seeded users is enough to see a second page at the default 10-per-page), "Add User" dialog still opens/creates, "Edit" still pre-fills and saves (including the department/role/branch dropdown pre-fill behavior), "Deactivate"/"Activate" still toggles status. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/users/UserList.tsx
git commit -m "Task 4: UserList search, filters, sorting, and pagination"
```

---

### Task 5: `DepartmentList.tsx` — search, Status filter, sorting, pagination

**Files:**
- Modify: `frontend/src/pages/departments/DepartmentList.tsx`

**Interfaces:**
- Consumes: `useDataTable`, `compareStrings` (Task 1), `SortableTableCell` (Task 1).
- Produces: `DepartmentList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/departments/DepartmentList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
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

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField sx={{ minWidth: 220 }} label="Search" placeholder="Name" value={search} onChange={(e) => setSearch(e.target.value)} />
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
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <SortableTableCell label="Name" sortKey="name" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((department) => (
              <TableRow key={department.id} hover>
                <TableCell>{department.name}</TableCell>
                <TableCell>
                  <Chip
                    label={department.status}
                    color={department.status === 'ACTIVE' ? 'success' : 'default'}
                    size="small"
                  />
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
                <TableCell colSpan={3} align="center">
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

Go to `/departments`. Confirm: Search matches by name, Status filter narrows correctly, Name/Status headers sort asc/desc, pagination control renders and works, Add/Edit dialog and Activate/Deactivate still work unchanged. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/departments/DepartmentList.tsx
git commit -m "Task 5: DepartmentList search, filter, sorting, and pagination"
```

---

### Task 6: `BranchList.tsx` — search, Status filter, sorting, pagination

**Files:**
- Modify: `frontend/src/pages/branches/BranchList.tsx`

**Interfaces:**
- Consumes: `useDataTable`, `compareStrings` (Task 1), `SortableTableCell` (Task 1).
- Produces: `BranchList()`, unchanged external usage.

- [ ] **Step 1: Replace `frontend/src/pages/branches/BranchList.tsx` in full**

```tsx
import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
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

      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          sx={{ minWidth: 240 }}
          label="Search"
          placeholder="Name, code, or address"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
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
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <SortableTableCell label="Name" sortKey="branchName" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Code" sortKey="branchCode" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Address" sortKey="address" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <SortableTableCell label="Status" sortKey="status" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} />
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((branch) => (
              <TableRow key={branch.id} hover>
                <TableCell>{branch.branchName}</TableCell>
                <TableCell>{branch.branchCode}</TableCell>
                <TableCell>{branch.address ?? '—'}</TableCell>
                <TableCell>
                  <Chip label={branch.status} color={branch.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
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
                <TableCell colSpan={5} align="center">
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

Go to `/branches`. Confirm: Search matches by name/code/address, Status filter narrows correctly, every header sorts asc/desc, pagination control renders and works, Add/Edit dialog and Activate/Deactivate still work unchanged. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/branches/BranchList.tsx
git commit -m "Task 6: BranchList search, filter, sorting, and pagination"
```

---

### Task 7: Final verification — full manual pass, no files modified

**Files:**
- None (verification only).

**Interfaces:**
- Consumes: all five redesigned list pages (Tasks 2–6) built on the shared `useDataTable`/`SortableTableCell` infrastructure (Task 1).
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

Log in as `admin@grc.local` / `Admin@12345` and walk all five list pages:
- `/policies`: sorting, pagination, and all existing filters/search work together.
- `/findings`: Status + new Owner Team filters, broadened search, sorting, pagination.
- `/users`: new search + Department/Branch/Role/Status filters, sorting, pagination, Add/Edit dialog and Activate/Deactivate unaffected.
- `/departments`: new search + Status filter, sorting, pagination, Add/Edit dialog and Activate/Deactivate unaffected.
- `/branches`: new search + Status filter, sorting, pagination, Add/Edit dialog and Activate/Deactivate unaffected.

On each page: confirm changing a filter/search/sort resets to page 1, combining multiple filters + search + sort produces the correct intersection, the empty-state message appears when a filter combination matches nothing, and no console errors or page-level horizontal overflow appear anywhere.

Stop the dev server.

- [ ] **Step 3: Confirm the working tree is clean**

```bash
cd "C:/www/project/grc-system"
git status --porcelain
```

Expected: no output — every task's changes are already committed. This task makes no commit of its own.

---

<!-- APPEND-MARKER -->
