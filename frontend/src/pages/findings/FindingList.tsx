import { useEffect, useMemo, useState } from 'react'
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
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingStatus } from './types'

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
  const [branchFilter, setBranchFilter] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding[]>('/api/findings')
    setFindings(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  const filtered = useMemo(() => {
    const term = branchFilter.trim().toLowerCase()
    return findings.filter((finding) => {
      if (statusFilter !== 'ALL' && finding.status !== statusFilter) return false
      if (term && !finding.branch.branchName.toLowerCase().includes(term)) return false
      return true
    })
  }, [findings, statusFilter, branchFilter])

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
          onChange={(e) => setStatusFilter(e.target.value as FindingStatus | 'ALL')}
        >
          <MenuItem value="ALL">All statuses</MenuItem>
          <MenuItem value="PENDING">Pending</MenuItem>
          <MenuItem value="COMPLIED">Complied</MenuItem>
          <MenuItem value="VERIFIED_COMPLIANCE">Verified Compliance</MenuItem>
        </TextField>
        <TextField
          sx={{ minWidth: 220 }}
          label="Branch"
          placeholder="Branch name"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        />
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Branch</TableCell>
              <TableCell>Personnel</TableCell>
              <TableCell>Owner Team</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Deadline</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((finding) => (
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
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography color="text.secondary">No findings match the current filters.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  )
}
