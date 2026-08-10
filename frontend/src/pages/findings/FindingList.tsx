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
