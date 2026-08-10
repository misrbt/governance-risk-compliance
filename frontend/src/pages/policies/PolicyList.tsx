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
