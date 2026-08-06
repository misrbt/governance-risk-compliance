import { useEffect, useMemo, useState } from 'react'
import { MDBBadge, MDBBtn, MDBInput, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingStatus } from './types'

type MDBBadgeColor = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark' | 'white' | 'transparent'

const STATUS_COLOR: Record<FindingStatus, MDBBadgeColor> = {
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
            <MDBBtn tag={Link} to="/findings/new">
              New Finding
            </MDBBtn>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <div>
          <label className="form-label mb-1" htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FindingStatus | 'ALL')}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLIED">Complied</option>
            <option value="VERIFIED_COMPLIANCE">Verified Compliance</option>
          </select>
        </div>
        <MDBInput
          style={{ minWidth: '220px' }}
          label="Branch"
          placeholder="Branch name"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
        />
      </div>

      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Code</th>
            <th>Branch</th>
            <th>Personnel</th>
            <th>Owner Team</th>
            <th>Status</th>
            <th>Deadline</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {filtered.map((finding) => (
            <tr key={finding.id}>
              <td>{finding.code}</td>
              <td>{finding.branch.branchName}</td>
              <td>{finding.personnel.fullName}</td>
              <td>{finding.ownerTeam}</td>
              <td>
                <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
              </td>
              <td>{new Date(finding.deadline).toLocaleDateString()}</td>
              <td>
                <MDBBtn tag={Link} to={`/findings/${finding.id}`} size="sm" color="primary" outline>
                  View
                </MDBBtn>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={7} className="text-center text-muted">
                No findings match the current filters.
              </td>
            </tr>
          )}
        </MDBTableBody>
      </MDBTable>
    </div>
  )
}
