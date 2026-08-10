import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, ResponseComplianceStatus, ReviewVerdict } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
  COMPLIED: { bgcolor: '#e8f0fe', color: '#1a56db' },
  VERIFIED_COMPLIANCE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  NOT_ACCEPTABLE: { bgcolor: '#fdecea', color: '#c62828' },
  AUDIT: { bgcolor: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { bgcolor: '#e6f7f5', color: '#0f8f7f' },
  POLICY_TAG: { bgcolor: '#f0eeff', color: '#4636d6' },
}

const OWNER_TEAM_ICON: Record<FindingOwnerTeam, { Icon: typeof FactCheckOutlinedIcon; bg: string; color: string }> = {
  AUDIT: { Icon: FactCheckOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { Icon: GavelOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

const OWNER_TEAM_ROLE_NAME: Record<FindingOwnerTeam, string> = {
  AUDIT: 'Audit',
  COMPLIANCE: 'Compliance',
}

const cardSx = { borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }

function formatBytes(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type UrgencyTone = 'safe' | 'warning' | 'overdue'

const URGENCY_TONE: Record<UrgencyTone, { bgcolor: string; color: string }> = {
  safe: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  warning: { bgcolor: '#fff4e0', color: '#a15c00' },
  overdue: { bgcolor: '#fdecea', color: '#c62828' },
}

function getDeadlineUrgency(deadline: string): { tone: UrgencyTone; label: string } {
  const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000)
  if (daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft)
    return { tone: 'overdue', label: `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}` }
  }
  if (daysLeft === 0) return { tone: 'overdue', label: 'Due today' }
  if (daysLeft <= 7) return { tone: 'warning', label: `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` }
  return { tone: 'safe', label: `${daysLeft} days left` }
}

function DeadlineBadge({ deadline }: { deadline: string }) {
  const { tone, label } = getDeadlineUrgency(deadline)
  return (
    <Chip
      icon={<AccessTimeOutlinedIcon sx={{ fontSize: '15px !important' }} />}
      label={label}
      size="small"
      sx={{ fontWeight: 700, ...URGENCY_TONE[tone] }}
    />
  )
}

const fieldLabelSx = {
  display: 'block',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'text.secondary',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.5,
} as const

export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()
  const { showSuccess } = useToast()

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
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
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
      showSuccess('Finding updated successfully')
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
      showSuccess('Reply submitted successfully')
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
      showSuccess('Review submitted successfully')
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

  const teamMeta = OWNER_TEAM_ICON[finding.ownerTeam]
  const TeamIcon = teamMeta.Icon

  return (
    <div>
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch.branchName} · ${finding.personnel.fullName}`}
        action={
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            <DeadlineBadge deadline={finding.deadline} />
            {canEdit && !editing && (
              <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
          </Box>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 3 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: teamMeta.bg,
          }}
        >
          <TeamIcon sx={{ fontSize: 18, color: teamMeta.color }} />
        </Box>
        <Chip
          label={finding.status.replace('_', ' ')}
          size="small"
          sx={{ fontWeight: 700, ...CHIP_STYLE[finding.status] }}
        />
        <Chip label={finding.ownerTeam} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[finding.ownerTeam] }} />
        {finding.policy && (
          <Chip label={finding.policy.title} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.POLICY_TAG }} />
        )}
      </Box>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          {editing ? (
            <Box component="form" onSubmit={(e) => void handleSaveEdit(e)}>
              <TextField
                fullWidth
                multiline
                rows={4}
                sx={{ mb: 2 }}
                label="Findings Description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                required
              />
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Recommendation"
                value={editForm.recommendation}
                onChange={(e) => setEditForm({ ...editForm, recommendation: e.target.value })}
                required
              />
              <TextField
                fullWidth
                sx={{ mb: 2 }}
                type="date"
                label="Deadline"
                value={editForm.deadline}
                onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                required
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button type="submit" variant="contained" disabled={busy}>
                  Save
                </Button>
                <Button onClick={() => setEditing(false)}>Cancel</Button>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography component="span" sx={fieldLabelSx}>
                  Description
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{finding.description}</Typography>
              </Box>
              <Box>
                <Typography component="span" sx={fieldLabelSx}>
                  Recommendation
                </Typography>
                <Typography color="text.secondary">{finding.recommendation}</Typography>
              </Box>
              <Box>
                <Typography component="span" sx={fieldLabelSx}>
                  Deadline
                </Typography>
                <Typography color="text.secondary">{new Date(finding.deadline).toLocaleDateString()}</Typography>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Timeline
          </Typography>
          <List>
            {finding.responses.map((response) => (
              <ListItem key={response.id} sx={{ display: 'block', borderBottom: 1, borderColor: 'divider', py: 2, px: 0 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontWeight: 700 }}>{response.submittedBy.fullName}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {new Date(response.createdAt).toLocaleString()}
                  </Typography>
                </Box>
                <Chip
                  label={response.complianceStatus}
                  size="small"
                  sx={{ fontWeight: 700, my: 1, ...CHIP_STYLE[response.complianceStatus] }}
                />
                <Typography sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{response.note}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Target compliance date: {new Date(response.targetComplianceDate).toLocaleDateString()}
                </Typography>
                {response.attachments.length > 0 && (
                  <Box component="ul" sx={{ mb: 1, pl: 3 }}>
                    {response.attachments.map((a) => (
                      <li key={a.id}>
                        <a href={downloadUrl(response.id, a.id)}>{a.fileName}</a>{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          {formatBytes(a.fileSize)}
                        </Typography>
                      </li>
                    ))}
                  </Box>
                )}
                {response.review && (
                  <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1, mt: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography sx={{ fontWeight: 700 }}>{response.review.reviewedBy.fullName} reviewed</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(response.review.createdAt).toLocaleString()}
                      </Typography>
                    </Box>
                    <Chip
                      label={response.review.verdict.replace('_', ' ')}
                      size="small"
                      sx={{ fontWeight: 700, my: 1, ...CHIP_STYLE[response.review.verdict] }}
                    />
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{response.review.note}</Typography>
                  </Box>
                )}
              </ListItem>
            ))}
            {finding.responses.length === 0 && (
              <ListItem sx={{ px: 0 }}>
                <Typography color="text.secondary">No replies yet</Typography>
              </ListItem>
            )}
          </List>
        </CardContent>
      </Card>

      {canReply && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Submit Reply
            </Typography>
            <Box component="form" onSubmit={(e) => void handleSubmitReply(e)}>
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Reply"
                value={replyNote}
                onChange={(e) => setReplyNote(e.target.value)}
                required
              />
              <TextField
                fullWidth
                sx={{ mb: 2 }}
                type="date"
                label="Target Compliance Date"
                value={replyTargetDate}
                onChange={(e) => setReplyTargetDate(e.target.value)}
                required
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Status
              </Typography>
              <RadioGroup
                row
                sx={{ mb: 2 }}
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value as ResponseComplianceStatus)}
              >
                <FormControlLabel value="PENDING" control={<Radio />} label="Pending (still working)" />
                <FormControlLabel value="COMPLIED" control={<Radio />} label="Complied" />
              </RadioGroup>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  Proof of compliance (optional)
                </Typography>
                <input type="file" onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)} />
              </Box>
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Reply
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {canReview && latestResponse && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Review Reply
            </Typography>
            <Box component="form" onSubmit={(e) => void handleSubmitReview(e)}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Verdict
              </Typography>
              <RadioGroup
                row
                sx={{ mb: 2 }}
                value={reviewVerdict}
                onChange={(e) => setReviewVerdict(e.target.value as ReviewVerdict)}
              >
                <FormControlLabel value="VERIFIED_COMPLIANCE" control={<Radio />} label="Verified Compliance" />
                <FormControlLabel value="NOT_ACCEPTABLE" control={<Radio />} label="Not Acceptable" />
              </RadioGroup>
              <TextField
                fullWidth
                multiline
                rows={3}
                sx={{ mb: 2 }}
                label="Note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                required
              />
              <Button type="submit" variant="contained" disabled={busy}>
                Submit Review
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      <Button onClick={() => navigate('/findings')} sx={{ pl: 0 }}>
        ← Back to Findings
      </Button>
    </div>
  )
}
