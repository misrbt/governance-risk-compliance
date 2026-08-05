import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Form, ListGroup } from 'react-bootstrap'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus, ResponseComplianceStatus, ReviewVerdict } from './types'

const STATUS_VARIANT: Record<FindingStatus, string> = {
  PENDING: 'warning',
  COMPLIED: 'info',
  VERIFIED_COMPLIANCE: 'success',
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()

  const [finding, setFinding] = useState<Finding | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ description: '', recommendation: '', deadline: '' })

  const [replyNote, setReplyNote] = useState('')
  const [replyTargetDate, setReplyTargetDate] = useState('')
  const [replyStatus, setReplyStatus] = useState<ResponseComplianceStatus>('PENDING')
  const [replyFile, setReplyFile] = useState<File | null>(null)

  const [reviewVerdict, setReviewVerdict] = useState<ReviewVerdict>('VERIFIED_COMPLIANCE')
  const [reviewNote, setReviewNote] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding>(`/api/findings/${id}`)
    setFinding(data)
    setEditForm({
      description: data.description,
      recommendation: data.recommendation,
      deadline: data.deadline.slice(0, 10),
    })
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!finding || !user) {
    return <div className="p-5 text-center text-muted">Loading…</div>
  }

  const isAssignedOfficer = finding.assignedOfficer.id === user.id
  const isPersonnel = finding.personnel.id === user.id
  const isOwningTeamOfficer = user.role.name === OWNER_TEAM_ROLE_NAME[finding.ownerTeam]

  const canEdit = isAssignedOfficer && finding.status === 'PENDING' && permissions.includes('findings.edit_own')
  const canReply = isPersonnel && finding.status === 'PENDING' && permissions.includes('findings.submit_response')
  const canReview =
    isOwningTeamOfficer &&
    finding.status === 'COMPLIED' &&
    (permissions.includes('findings.verify') || permissions.includes('findings.reject'))

  const latestResponse = finding.responses[finding.responses.length - 1] ?? null

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.patch(`/api/findings/${id}`, editForm)
      setEditing(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to save changes'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReply(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/responses`, {
        note: replyNote,
        targetComplianceDate: replyTargetDate,
        complianceStatus: replyStatus,
      })
      if (replyFile) {
        const { data: refreshed } = await api.get<Finding>(`/api/findings/${id}`)
        const newResponseId = refreshed.responses[refreshed.responses.length - 1]?.id
        if (newResponseId) {
          const uploadForm = new FormData()
          uploadForm.append('file', replyFile)
          await api.post(`/api/findings/${id}/responses/${newResponseId}/attachments`, uploadForm)
        }
      }
      setReplyNote('')
      setReplyTargetDate('')
      setReplyStatus('PENDING')
      setReplyFile(null)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit reply'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/reviews`, { verdict: reviewVerdict, note: reviewNote })
      setReviewNote('')
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit review'))
    } finally {
      setBusy(false)
    }
  }

  function downloadUrl(responseId: number, attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/findings/${id}/responses/${responseId}/attachments/${attachmentId}/download`
  }

  return (
    <div>
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch.branchName} · ${finding.personnel.fullName}`}
        action={
          canEdit && !editing ? (
            <Button variant="outline-primary" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : undefined
        }
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="d-flex gap-2 align-items-center mb-3">
        <Badge bg={STATUS_VARIANT[finding.status]}>{finding.status.replace('_', ' ')}</Badge>
        <Badge bg="light" text="dark">{finding.ownerTeam}</Badge>
        {finding.policy && <Badge bg="secondary">{finding.policy.title}</Badge>}
      </div>

      {editing ? (
        <Card className="mb-4" style={{ maxWidth: 720 }}>
          <Card.Body>
            <Form onSubmit={(e) => void handleSaveEdit(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Findings Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Recommendation</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={editForm.recommendation}
                  onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Deadline</Form.Label>
                <Form.Control
                  type="date"
                  value={editForm.deadline}
                  onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                  required
                />
              </Form.Group>
              <div className="d-flex gap-2">
                <Button type="submit" disabled={busy}>
                  Save
                </Button>
                <Button variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </Form>
          </Card.Body>
        </Card>
      ) : (
        <>
          <p style={{ whiteSpace: 'pre-wrap' }}>{finding.description}</p>
          <p className="text-muted">
            <strong>Recommendation: </strong>
            {finding.recommendation}
          </p>
          <p className="text-muted">
            <strong>Deadline: </strong>
            {new Date(finding.deadline).toLocaleDateString()}
          </p>
        </>
      )}

      <h5>Timeline</h5>
      <ListGroup className="mb-4">
        {finding.responses.map((response) => (
          <ListGroup.Item key={response.id}>
            <div className="d-flex justify-content-between">
              <strong>{response.submittedBy.fullName}</strong>
              <span className="text-muted">{new Date(response.createdAt).toLocaleString()}</span>
            </div>
            <Badge bg={response.complianceStatus === 'COMPLIED' ? 'info' : 'warning'} className="my-1">
              {response.complianceStatus}
            </Badge>
            <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>{response.note}</p>
            <p className="text-muted mb-1">
              Target compliance date: {new Date(response.targetComplianceDate).toLocaleDateString()}
            </p>
            {response.attachments.length > 0 && (
              <ul className="mb-2">
                {response.attachments.map((a) => (
                  <li key={a.id}>
                    <a href={downloadUrl(response.id, a.id)}>{a.fileName}</a>{' '}
                    <span className="text-muted">{formatBytes(a.fileSize)}</span>
                  </li>
                ))}
              </ul>
            )}
            {response.review && (
              <div className="border-top pt-2 mt-2">
                <div className="d-flex justify-content-between">
                  <strong>{response.review.reviewedBy.fullName} reviewed</strong>
                  <span className="text-muted">{new Date(response.review.createdAt).toLocaleString()}</span>
                </div>
                <Badge bg={response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'danger'} className="my-1">
                  {response.review.verdict.replace('_', ' ')}
                </Badge>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{response.review.note}</p>
              </div>
            )}
          </ListGroup.Item>
        ))}
        {finding.responses.length === 0 && <ListGroup.Item className="text-muted">No replies yet</ListGroup.Item>}
      </ListGroup>

      {canReply && (
        <Card style={{ maxWidth: 720 }} className="mb-4">
          <Card.Body>
            <h5>Submit Reply</h5>
            <Form onSubmit={(e) => void handleSubmitReply(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Reply</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Target Compliance Date</Form.Label>
                <Form.Control
                  type="date"
                  value={replyTargetDate}
                  onChange={(e) => setReplyTargetDate(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Status</Form.Label>
                <div>
                  <Form.Check
                    inline
                    type="radio"
                    id="reply-pending"
                    name="replyStatus"
                    label="Pending (still working)"
                    checked={replyStatus === 'PENDING'}
                    onChange={() => setReplyStatus('PENDING')}
                  />
                  <Form.Check
                    inline
                    type="radio"
                    id="reply-complied"
                    name="replyStatus"
                    label="Complied"
                    checked={replyStatus === 'COMPLIED'}
                    onChange={() => setReplyStatus('COMPLIED')}
                  />
                </div>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Proof of compliance (optional)</Form.Label>
                <input
                  type="file"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  className="form-control"
                />
              </Form.Group>
              <Button type="submit" disabled={busy}>
                Submit Reply
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      {canReview && latestResponse && (
        <Card style={{ maxWidth: 720 }} className="mb-4">
          <Card.Body>
            <h5>Review Reply</h5>
            <Form onSubmit={(e) => void handleSubmitReview(e)}>
              <Form.Group className="mb-3">
                <Form.Label>Verdict</Form.Label>
                <div>
                  <Form.Check
                    inline
                    type="radio"
                    id="verdict-verified"
                    name="reviewVerdict"
                    label="Verified Compliance"
                    checked={reviewVerdict === 'VERIFIED_COMPLIANCE'}
                    onChange={() => setReviewVerdict('VERIFIED_COMPLIANCE')}
                  />
                  <Form.Check
                    inline
                    type="radio"
                    id="verdict-not-acceptable"
                    name="reviewVerdict"
                    label="Not Acceptable"
                    checked={reviewVerdict === 'NOT_ACCEPTABLE'}
                    onChange={() => setReviewVerdict('NOT_ACCEPTABLE')}
                  />
                </div>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Note</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  required
                />
              </Form.Group>
              <Button type="submit" disabled={busy}>
                Submit Review
              </Button>
            </Form>
          </Card.Body>
        </Card>
      )}

      <Button variant="link" onClick={() => navigate('/findings')} className="ps-0">
        ← Back to Findings
      </Button>
    </div>
  )
}
