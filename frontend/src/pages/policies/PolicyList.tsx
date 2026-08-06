import { useEffect, useMemo, useState } from 'react'
import { MDBBadge, MDBBtn, MDBInput, MDBSwitch, MDBTable, MDBTableBody, MDBTableHead } from 'mdb-react-ui-kit'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

type MDBBadgeColor = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark' | 'white' | 'transparent'

const STATUS_COLOR: Record<PolicyStatus, MDBBadgeColor> = {
  DRAFT: 'secondary',
  PUBLISHED: 'success',
  ARCHIVED: 'dark',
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
            <MDBBtn tag={Link} to="/policies/new">
              New Policy
            </MDBBtn>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <div>
          <label className="form-label mb-1" htmlFor="type-filter">Type</label>
          <select
            id="type-filter"
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as PolicyType | 'ALL')}
          >
            <option value="ALL">All types</option>
            <option value="POLICY">Policy</option>
            <option value="MEMORANDUM">Memorandum</option>
            <option value="CIRCULAR">Circular</option>
          </select>
        </div>
        <div>
          <label className="form-label mb-1" htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PolicyStatus | 'ALL')}
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        <MDBInput
          style={{ minWidth: '220px' }}
          label="Search"
          placeholder="Title or category"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <MDBSwitch
          id="needs-ack-only"
          label="Needs my acknowledgement"
          checked={needsAckOnly}
          onChange={(e) => setNeedsAckOnly(e.target.checked)}
        />
      </div>

      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Title</th>
            <th>Type</th>
            <th>Version</th>
            <th>Status</th>
            <th>Category</th>
            <th>Published</th>
            <th>My acknowledgement</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {filtered.map((policy) => (
            <tr key={policy.id}>
              <td>{policy.title}</td>
              <td>{policy.type}</td>
              <td>v{policy.version}</td>
              <td>
                <MDBBadge color={STATUS_COLOR[policy.status]}>{policy.status}</MDBBadge>
              </td>
              <td>{policy.category ?? '—'}</td>
              <td>{policy.publishedAt ? new Date(policy.publishedAt).toLocaleDateString() : '—'}</td>
              <td>
                {policy.status !== 'PUBLISHED' ? (
                  '—'
                ) : policy.myAcknowledgedAt ? (
                  <MDBBadge color="success">Acknowledged</MDBBadge>
                ) : policy.needsMyAcknowledgement ? (
                  <MDBBadge color="warning" className="text-dark">
                    Pending
                  </MDBBadge>
                ) : (
                  '—'
                )}
              </td>
              <td>
                <MDBBtn tag={Link} to={`/policies/${policy.id}`} size="sm" color="primary" outline>
                  View
                </MDBBtn>
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={8} className="text-center text-muted">
                No policies match the current filters.
              </td>
            </tr>
          )}
        </MDBTableBody>
      </MDBTable>
    </div>
  )
}
