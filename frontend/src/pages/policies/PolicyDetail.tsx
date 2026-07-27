import { useEffect, useState } from 'react'
import { Alert, Badge, Button, ListGroup, Table } from 'react-bootstrap'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus } from './types'

const STATUS_VARIANT: Record<PolicyStatus, string> = {
  DRAFT: 'secondary',
  PUBLISHED: 'success',
  ARCHIVED: 'dark',
}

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
    return <div className="p-5 text-center text-muted">Loading…</div>
  }

  const canEdit = policy.status === 'DRAFT' && permissions.includes('policies.edit')
  const canPublish = policy.status === 'DRAFT' && permissions.includes('policies.publish')
  const canDelete = policy.status === 'DRAFT' && permissions.includes('policies.delete')
  const canNewVersion = policy.status !== 'DRAFT' && permissions.includes('policies.edit')
  const canUpload = policy.status === 'DRAFT' && permissions.includes('policies.upload_document')
  const canAcknowledge = policy.needsMyAcknowledgement && permissions.includes('policies.acknowledge')

  return (
    <div>
      <PageHeader
        title={policy.title}
        subtitle={`${policy.type} · v${policy.version}`}
        action={
          <div className="d-flex gap-2">
            {canEdit && (
              <Link to={`/policies/${policy.id}/edit`} className="btn btn-outline-primary">
                Edit
              </Link>
            )}
            {canPublish && (
              <Button onClick={() => void handlePublish()} disabled={busy}>
                Publish
              </Button>
            )}
            {canNewVersion && (
              <Button onClick={() => void handleNewVersion()} disabled={busy} variant="outline-secondary">
                Start New Version
              </Button>
            )}
            {canDelete && (
              <Button onClick={() => void handleDelete()} disabled={busy} variant="outline-danger">
                Delete
              </Button>
            )}
            {canAcknowledge && (
              <Button onClick={() => void handleAcknowledge()} disabled={busy} variant="success">
                Acknowledge
              </Button>
            )}
          </div>
        }
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="d-flex gap-2 align-items-center mb-3">
        <Badge bg={STATUS_VARIANT[policy.status]}>{policy.status}</Badge>
        {policy.category && <Badge bg="light" text="dark">{policy.category}</Badge>}
        {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && <Badge bg="success">You acknowledged this</Badge>}
      </div>

      <p style={{ whiteSpace: 'pre-wrap' }}>{policy.description}</p>

      <div className="mb-3">
        <strong>Target audience: </strong>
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
      </div>

      <h5>Attachments</h5>
      <ListGroup className="mb-2">
        {policy.attachments.map((attachment) => (
          <ListGroup.Item key={attachment.id} className="d-flex justify-content-between align-items-center">
            <a href={downloadUrl(attachment.id)}>{attachment.fileName}</a>
            <div className="d-flex align-items-center gap-2">
              <span className="text-muted">{formatBytes(attachment.fileSize)}</span>
              {canUpload && (
                <Button size="sm" variant="outline-danger" onClick={() => void handleRemoveAttachment(attachment.id)}>
                  Remove
                </Button>
              )}
            </div>
          </ListGroup.Item>
        ))}
        {policy.attachments.length === 0 && <ListGroup.Item className="text-muted">No attachments</ListGroup.Item>}
      </ListGroup>

      {canUpload && (
        <div className="d-flex gap-2 align-items-center mb-4">
          <input
            type="file"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="form-control"
            style={{ maxWidth: 320 }}
          />
          <Button onClick={() => void handleUpload()} disabled={!selectedFile || uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      )}

      <h5>Version history</h5>
      <Table striped bordered size="sm" className="mb-4">
        <thead>
          <tr>
            <th>Version</th>
            <th>Status</th>
            <th>Published</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {versions.map((v) => (
            <tr key={v.id}>
              <td>v{v.version}</td>
              <td>
                <Badge bg={STATUS_VARIANT[v.status]}>{v.status}</Badge>
              </td>
              <td>{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '—'}</td>
              <td>
                {v.id === policy.id ? (
                  <span className="text-muted">Current view</span>
                ) : (
                  <Link to={`/policies/${v.id}`}>View</Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {isOfficer && (
        <>
          <h5>Acknowledgement status ({policy._count.acknowledgements} acknowledged)</h5>
          <Table striped bordered size="sm">
            <thead>
              <tr>
                <th>Name</th>
                <th>Department / Branch</th>
                <th>Acknowledged</th>
              </tr>
            </thead>
            <tbody>
              {(ackStatus ?? []).map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.fullName} <span className="text-muted">({row.email})</span>
                  </td>
                  <td>{row.department?.name ?? row.branch?.branchName ?? '—'}</td>
                  <td>
                    {row.acknowledgedAt ? (
                      new Date(row.acknowledgedAt).toLocaleString()
                    ) : (
                      <Badge bg="warning" text="dark">
                        Pending
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
              {(ackStatus ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="text-center text-muted">
                    No targeted users
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </>
      )}
    </div>
  )
}
