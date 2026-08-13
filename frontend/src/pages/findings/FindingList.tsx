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
import { FindingCreateModal } from './FindingCreateModal'
import type { FindingListItem, FindingOwnerTeam, FindingStatus } from './types'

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
  const [findings, setFindings] = useState<FindingListItem[]>([])
  const [statusFilter, setStatusFilter] = useState<FindingStatus | 'ALL'>('ALL')
  const [ownerTeamFilter, setOwnerTeamFilter] = useState<FindingOwnerTeam | 'ALL'>('ALL')
  const [createOpen, setCreateOpen] = useState(false)

  async function load(): Promise<void> {
    const { data } = await api.get<FindingListItem[]>('/api/findings')
    setFindings(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filterFn = (finding: FindingListItem): boolean => {
    if (statusFilter !== 'ALL' && finding.status !== statusFilter) return false
    if (ownerTeamFilter !== 'ALL' && finding.ownerTeam !== ownerTeamFilter) return false
    return true
  }

  const sortComparators: Record<string, (a: FindingListItem, b: FindingListItem) => number> = {
    code: (a, b) => compareStrings(a.code, b.code),
    branch: (a, b) => compareStrings(a.branch?.branchName ?? '', b.branch?.branchName ?? ''),
    target: (a, b) => compareStrings(a.target.label, b.target.label),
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
    searchFields: (finding) => [finding.code, finding.branch?.branchName ?? '', finding.target.label],
  })

  return (
    <div>
      <PageHeader
        title="Findings"
        subtitle="Audit and Compliance findings monitoring"
        action={
          permissions.includes('findings.create') ? (
            <Button variant="contained" onClick={() => setCreateOpen(true)}>
              New Finding
            </Button>
          ) : undefined
        }
      />

      <FindingCreateModal open={createOpen} onClose={() => setCreateOpen(false)} />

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
          placeholder="Code, branch, or target"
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
                <SortableTableCell label="Target" sortKey="target" activeSortKey={sortKey} direction={sortDirection} onSort={handleSort} sx={headerSx} />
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
                    <TableCell>{finding.branch?.branchName ?? '—'}</TableCell>
                    <TableCell>{finding.target.label}</TableCell>
                    <TableCell>{finding.ownerTeam}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Chip
                          label={finding.status.replace('_', ' ')}
                          size="small"
                          sx={{ fontWeight: 700, ...CHIP_STYLE[finding.status] }}
                        />
                        {finding.assigneeSummary.total > 1 && (
                          <Typography variant="caption" color="text.secondary">
                            {finding.assigneeSummary.verified}/{finding.assigneeSummary.total} verified
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>{finding.deadline ? new Date(finding.deadline).toLocaleDateString() : '—'}</TableCell>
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
