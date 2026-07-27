import { useEffect, useMemo, useState } from 'react'
import { Badge, Form, Table } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus, PolicyType } from './types'

const STATUS_VARIANT: Record<PolicyStatus, string> = {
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
            <Link to="/policies/new" className="btn btn-primary">
              New Policy
            </Link>
          ) : undefined
        }
      />

      <div className="d-flex gap-3 mb-3 flex-wrap align-items-end">
        <Form.Group>
          <Form.Label className="mb-1">Type</Form.Label>
          <Form.Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as PolicyType | 'ALL')}>
            <option value="ALL">All types</option>
            <option value="POLICY">Policy</option>
            <option value="MEMORANDUM">Memorandum</option>
            <option value="CIRCULAR">Circular</option>
          </Form.Select>
        </Form.Group>
        <Form.Group>
          <Form.Label className="mb-1">Status</Form.Label>
          <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as PolicyStatus | 'ALL')}>
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </Form.Select>
        </Form.Group>
        <Form.Group style={{ minWidth: '220px' }}>
          <Form.Label className="mb-1">Search</Form.Label>
          <Form.Control
            placeholder="Title or category"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Form.Group>
        <Form.Check
          type="switch"
          id="needs-ack-only"
          label="Needs my acknowledgement"
          checked={needsAckOnly}
          onChange={(e) => setNeedsAckOnly(e.target.checked)}
        />
      </div>

      <Table striped bordered hover>
        <thead>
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
        </thead>
        <tbody>
          {filtered.map((policy) => (
            <tr key={policy.id}>
              <td>{policy.title}</td>
              <td>{policy.type}</td>
              <td>v{policy.version}</td>
              <td>
                <Badge bg={STATUS_VARIANT[policy.status]}>{policy.status}</Badge>
              </td>
              <td>{policy.category ?? '—'}</td>
              <td>{policy.publishedAt ? new Date(policy.publishedAt).toLocaleDateString() : '—'}</td>
              <td>
                {policy.status !== 'PUBLISHED' ? (
                  '—'
                ) : policy.myAcknowledgedAt ? (
                  <Badge bg="success">Acknowledged</Badge>
                ) : policy.needsMyAcknowledgement ? (
                  <Badge bg="warning" text="dark">
                    Pending
                  </Badge>
                ) : (
                  '—'
                )}
              </td>
              <td>
                <Link to={`/policies/${policy.id}`} className="btn btn-sm btn-outline-primary">
                  View
                </Link>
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
        </tbody>
      </Table>
    </div>
  )
}
