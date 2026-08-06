import { useEffect, useState, type FormEvent } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBCard,
  MDBCardBody,
  MDBInput,
  MDBListGroup,
  MDBListGroupItem,
  MDBRadio,
  MDBTextArea,
} from 'mdb-react-ui-kit'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Finding, FindingOwnerTeam, FindingStatus, ResponseComplianceStatus, ReviewVerdict } from './types'

type MDBBadgeColor = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark' | 'white' | 'transparent'

const STATUS_COLOR: Record<FindingStatus, MDBBadgeColor> = {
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
            <MDBBtn color="primary" outline onClick={() => setEditing(true)}>
              Edit
            </MDBBtn>
          ) : undefined
        }
      />

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="d-flex gap-2 align-items-center mb-3">
        <MDBBadge color={STATUS_COLOR[finding.status]}>{finding.status.replace('_', ' ')}</MDBBadge>
        <MDBBadge color="light" className="text-dark">
          {finding.ownerTeam}
        </MDBBadge>
        {finding.policy && <MDBBadge color="secondary">{finding.policy.title}</MDBBadge>}
      </div>

      {editing ? (
        <MDBCard className="mb-4" style={{ maxWidth: 720 }}>
          <MDBCardBody>
            <form onSubmit={(e) => void handleSaveEdit(e)}>
              <MDBTextArea
                className="mb-3"
                label="Findings Description"
                rows={4}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                required
              />
              <MDBTextArea
                className="mb-3"
                label="Recommendation"
                rows={3}
                value={editForm.recommendation}
                onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                required
              />
              <MDBInput
                className="mb-3"
                type="date"
                label="Deadline"
                value={editForm.deadline}
                onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                required
              />
              <div className="d-flex gap-2">
                <MDBBtn type="submit" disabled={busy}>
                  Save
                </MDBBtn>
                <MDBBtn color="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </MDBBtn>
              </div>
            </form>
          </MDBCardBody>
        </MDBCard>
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
      <MDBListGroup className="mb-4">
        {finding.responses.map((response) => (
          <MDBListGroupItem key={response.id}>
            <div className="d-flex justify-content-between">
              <strong>{response.submittedBy.fullName}</strong>
              <span className="text-muted">{new Date(response.createdAt).toLocaleString()}</span>
            </div>
            <MDBBadge color={response.complianceStatus === 'COMPLIED' ? 'info' : 'warning'} className="my-1">
              {response.complianceStatus}
            </MDBBadge>
            <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>
              {response.note}
            </p>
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
                <MDBBadge color={response.review.verdict === 'VERIFIED_COMPLIANCE' ? 'success' : 'danger'} className="my-1">
                  {response.review.verdict.replace('_', ' ')}
                </MDBBadge>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                  {response.review.note}
                </p>
              </div>
            )}
          </MDBListGroupItem>
        ))}
        {finding.responses.length === 0 && <MDBListGroupItem className="text-muted">No replies yet</MDBListGroupItem>}
      </MDBListGroup>

      {canReply && (
        <MDBCard style={{ maxWidth: 720 }} className="mb-4">
          <MDBCardBody>
            <h5>Submit Reply</h5>
            <form onSubmit={(e) => void handleSubmitReply(e)}>
              <MDBTextArea
                className="mb-3"
                label="Reply"
                rows={3}
                value={replyNote}
                onChange={(e) => setReplyNote(e.target.value)}
                required
              />
              <MDBInput
                className="mb-3"
                type="date"
                label="Target Compliance Date"
                value={replyTargetDate}
                onChange={(e) => setReplyTargetDate(e.target.value)}
                required
              />
              <div className="mb-3">
                <label className="form-label">Status</label>
                <div>
                  <MDBRadio
                    inline
                    id="reply-pending"
                    name="replyStatus"
                    label="Pending (still working)"
                    checked={replyStatus === 'PENDING'}
                    onChange={() => setReplyStatus('PENDING')}
                  />
                  <MDBRadio
                    inline
                    id="reply-complied"
                    name="replyStatus"
                    label="Complied"
                    checked={replyStatus === 'COMPLIED'}
                    onChange={() => setReplyStatus('COMPLIED')}
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor="reply-attachment">Proof of compliance (optional)</label>
                <input
                  id="reply-attachment"
                  type="file"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  className="form-control"
                />
              </div>
              <MDBBtn type="submit" disabled={busy}>
                Submit Reply
              </MDBBtn>
            </form>
          </MDBCardBody>
        </MDBCard>
      )}

      {canReview && latestResponse && (
        <MDBCard style={{ maxWidth: 720 }} className="mb-4">
          <MDBCardBody>
            <h5>Review Reply</h5>
            <form onSubmit={(e) => void handleSubmitReview(e)}>
              <div className="mb-3">
                <label className="form-label">Verdict</label>
                <div>
                  <MDBRadio
                    inline
                    id="verdict-verified"
                    name="reviewVerdict"
                    label="Verified Compliance"
                    checked={reviewVerdict === 'VERIFIED_COMPLIANCE'}
                    onChange={() => setReviewVerdict('VERIFIED_COMPLIANCE')}
                  />
                  <MDBRadio
                    inline
                    id="verdict-not-acceptable"
                    name="reviewVerdict"
                    label="Not Acceptable"
                    checked={reviewVerdict === 'NOT_ACCEPTABLE'}
                    onChange={() => setReviewVerdict('NOT_ACCEPTABLE')}
                  />
                </div>
              </div>
              <MDBTextArea
                className="mb-3"
                label="Note"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                required
              />
              <MDBBtn type="submit" disabled={busy}>
                Submit Review
              </MDBBtn>
            </form>
          </MDBCardBody>
        </MDBCard>
      )}

      <MDBBtn color="link" onClick={() => navigate('/findings')} className="ps-0">
        ← Back to Findings
      </MDBBtn>
    </div>
  )
}
