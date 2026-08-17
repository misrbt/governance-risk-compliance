import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined'
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, FindingResponseAttachment, ResponseStatus, ReviewVerdict } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
  COMPLIED: { bgcolor: '#e8f0fe', color: '#1a56db' },
  VERIFIED_COMPLIANCE: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  NOT_ACCEPTABLE: { bgcolor: '#fdecea', color: '#c62828' },
  AUDIT: { bgcolor: '#eef2ff', color: '#4f5fd1' },
  COMPLIANCE: { bgcolor: '#e6f7f5', color: '#0f8f7f' },
  POLICY_TAG: { bgcolor: '#f0eeff', color: '#4636d6' },
  IN_PROGRESS: { bgcolor: '#fff4e0', color: '#a15c00' },
  NOT_APPLICABLE: { bgcolor: '#eef0f4', color: '#6b7280' },
}

const RESPONSE_STATUS_LABEL: Record<ResponseStatus, string> = {
  COMPLIED: 'Complied',
  IN_PROGRESS: 'In Progress',
  NOT_APPLICABLE: 'Not Applicable',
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
  safe: CHIP_STYLE.VERIFIED_COMPLIANCE,
  warning: CHIP_STYLE.PENDING,
  overdue: CHIP_STYLE.NOT_ACCEPTABLE,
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

function DeadlineBadge({ deadline }: { deadline: string | null }) {
  if (deadline === null) {
    return (
      <Chip
        icon={<AccessTimeOutlinedIcon sx={{ fontSize: '15px !important' }} />}
        label="No deadline set"
        size="small"
        sx={{ fontWeight: 700, bgcolor: '#eef0f4', color: '#6b7280' }}
      />
    )
  }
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

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + second).toUpperCase()
}

function isImageAttachment(mimeType: string | null): boolean {
  return mimeType !== null && mimeType.startsWith('image/')
}

interface ConversationBubbleProps {
  align: 'left' | 'right'
  name: string
  timestamp: string
  statusLabel?: string
  statusStyle?: { bgcolor: string; color: string }
  note: string
  metaLine?: string
  attachments?: FindingResponseAttachment[]
  attachmentUrl?: (attachmentId: number) => string
}

function ConversationBubble({
  align,
  name,
  timestamp,
  statusLabel,
  statusStyle,
  note,
  metaLine,
  attachments,
  attachmentUrl,
}: ConversationBubbleProps) {
  const isRight = align === 'right'
  return (
    <Box sx={{ display: 'flex', justifyContent: isRight ? 'flex-end' : 'flex-start' }}>
      <Box sx={{ maxWidth: '78%' }}>
        <Box
          sx={{
            display: 'flex',
            gap: 0.75,
            alignItems: 'center',
            mb: 0.5,
            flexDirection: isRight ? 'row-reverse' : 'row',
          }}
        >
          <Avatar
            sx={{
              width: 22,
              height: 22,
              fontSize: '0.65rem',
              bgcolor: isRight ? CHIP_STYLE.COMPLIANCE.bgcolor : CHIP_STYLE.AUDIT.bgcolor,
              color: isRight ? CHIP_STYLE.COMPLIANCE.color : CHIP_STYLE.AUDIT.color,
            }}
          >
            {initials(name)}
          </Avatar>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            {name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {new Date(timestamp).toLocaleString()}
          </Typography>
        </Box>
        <Box
          sx={{
            borderRadius: 3,
            ...(isRight ? { borderTopRightRadius: 4 } : { borderTopLeftRadius: 4 }),
            bgcolor: isRight ? '#0b1f3a' : '#f1f3f8',
            color: isRight ? '#fff' : 'text.primary',
            p: 1.5,
          }}
        >
          {statusLabel && statusStyle && (
            <Chip label={statusLabel} size="small" sx={{ fontWeight: 700, mb: 0.75, ...statusStyle }} />
          )}
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {note}
          </Typography>
          {metaLine && (
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.5, color: isRight ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}
            >
              {metaLine}
            </Typography>
          )}
          {attachments && attachments.length > 0 && attachmentUrl && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 0.75, mt: 1.25 }}>
              {attachments.map((a) =>
                isImageAttachment(a.mimeType) ? (
                  <Box
                    key={a.id}
                    component="a"
                    href={attachmentUrl(a.id)}
                    target="_blank"
                    rel="noreferrer"
                    sx={{
                      display: 'block',
                      borderRadius: 1.5,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: isRight ? 'rgba(255,255,255,0.2)' : 'divider',
                    }}
                  >
                    <Box
                      component="img"
                      src={attachmentUrl(a.id)}
                      alt={a.fileName}
                      sx={{ width: '100%', height: 64, objectFit: 'cover', display: 'block' }}
                    />
                  </Box>
                ) : (
                  <Box
                    key={a.id}
                    component="a"
                    href={attachmentUrl(a.id)}
                    target="_blank"
                    rel="noreferrer"
                    sx={{
                      gridColumn: '1 / -1',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      bgcolor: isRight ? 'rgba(255,255,255,0.08)' : '#fff',
                      border: '1px solid',
                      borderColor: isRight ? 'rgba(255,255,255,0.2)' : 'divider',
                      borderRadius: 1.5,
                      p: 1,
                      textDecoration: 'none',
                    }}
                  >
                    <InsertDriveFileOutlinedIcon fontSize="small" sx={{ color: isRight ? '#fff' : '#c62828' }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        sx={{
                          display: 'block',
                          color: isRight ? '#fff' : 'text.primary',
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {a.fileName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: isRight ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}>
                        {formatBytes(a.fileSize)}
                      </Typography>
                    </Box>
                  </Box>
                ),
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export function FindingDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, permissions } = useAuth()
  const { showSuccess } = useToast()

  const [finding, setFinding] = useState<Finding | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ description: '', recommendation: '' })
  const editingRef = useRef(editing)
  editingRef.current = editing

  const [deadlineEditing, setDeadlineEditing] = useState(false)
  const [deadlineDraft, setDeadlineDraft] = useState('')

  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number | null>(null)

  const [replyNote, setReplyNote] = useState('')
  const [responseStatus, setResponseStatus] = useState<ResponseStatus>('COMPLIED')
  const [replyFiles, setReplyFiles] = useState<File[]>([])
  const [replyPreviewUrls, setReplyPreviewUrls] = useState<Map<File, string>>(new Map())

  const [reviewVerdict, setReviewVerdict] = useState<ReviewVerdict>('VERIFIED_COMPLIANCE')
  const [reviewNote, setReviewNote] = useState('')

  async function load(): Promise<void> {
    const { data } = await api.get<Finding>(`/api/findings/${id}`)
    setFinding(data)
    if (!editingRef.current) {
      setEditForm({
        description: data.description,
        recommendation: data.recommendation,
      })
    }
  }

  function handleFilesSelected(e: ChangeEvent<HTMLInputElement>): void {
    const picked = Array.from(e.target.files ?? [])
    setReplyFiles((prev) => {
      const merged = [...prev]
      for (const file of picked) {
        if (!merged.some((existing) => existing.name === file.name && existing.size === file.size)) {
          merged.push(file)
        }
      }
      return merged
    })
    e.target.value = ''
  }

  function removeReplyFile(index: number): void {
    setReplyFiles((prev) => prev.filter((_, i) => i !== index))
  }

  useEffect(() => {
    setSelectedAssigneeId(null)
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Poll for new replies/reviews so the conversation updates live, like a chat.
  useEffect(() => {
    const interval = setInterval(() => void load(), 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Keep local image-preview object URLs in sync with the selected files, revoking
  // any that are no longer selected so we don't leak blob URLs.
  useEffect(() => {
    setReplyPreviewUrls((prev) => {
      const next = new Map<File, string>()
      for (const file of replyFiles) {
        if (prev.has(file)) {
          next.set(file, prev.get(file) as string)
        } else if (file.type.startsWith('image/')) {
          next.set(file, URL.createObjectURL(file))
        }
      }
      for (const [file, url] of prev) {
        if (!next.has(file)) URL.revokeObjectURL(url)
      }
      return next
    })
  }, [replyFiles])

  useEffect(() => {
    return () => {
      for (const url of replyPreviewUrls.values()) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!finding || !user) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const userId = user.id
  const isAssignedOfficer = finding.assignedOfficer.id === userId
  const isOwningTeamOfficer = user.role.name === OWNER_TEAM_ROLE_NAME[finding.ownerTeam]

  const myAssignee = finding.assignees.find((a) => a.user.id === userId) ?? null
  // Whether the backend sent the full roster (broad-visibility viewers, e.g. Admin or the
  // owning-team officer) rather than just the caller's own row (regular targeted users always
  // get exactly 1) — see getFinding's hasBroadVisibility check. Deliberately not role-based:
  // a broad-visibility viewer who isn't literally the owning-team role (e.g. Admin) should
  // still see the roster, even though only the owning-team role can submit a review (canReview,
  // below, correctly stays role-gated to match the backend's submitReview authorization).
  const showSwitcher = finding.assignees.length > 1
  const activeAssignee = showSwitcher
    ? (finding.assignees.find((a) => a.id === selectedAssigneeId) ?? finding.assignees[0])
    : (myAssignee ?? finding.assignees[0])

  const canEdit = isAssignedOfficer && finding.status === 'PENDING' && permissions.includes('findings.edit_own')
  const canReply =
    myAssignee !== null && myAssignee.status !== 'VERIFIED_COMPLIANCE' && permissions.includes('findings.submit_response')
  const awaitingReview = myAssignee !== null && myAssignee.status === 'COMPLIED'
  const canSetDeadline = myAssignee !== null && myAssignee.status === 'PENDING' && permissions.includes('findings.submit_response')

  const activeLatestResponse = activeAssignee
    ? ([...activeAssignee.responses].reverse().find((r) => r.responseStatus === 'COMPLIED') ?? null)
    : null

  const canReview =
    isOwningTeamOfficer &&
    activeAssignee !== null &&
    (activeAssignee.status === 'PENDING' || activeAssignee.status === 'COMPLIED') &&
    activeLatestResponse !== null &&
    activeLatestResponse.review === null &&
    (permissions.includes('findings.verify') || permissions.includes('findings.reject'))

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

  function openDeadlineEditor(): void {
    setDeadlineDraft(finding?.deadline ? finding.deadline.slice(0, 10) : '')
    setDeadlineEditing(true)
  }

  async function handleSetDeadline(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.patch(`/api/findings/${id}/deadline`, { deadline: deadlineDraft })
      showSuccess('Deadline updated successfully')
      setDeadlineEditing(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to update deadline'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReply(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const effectiveStatus = awaitingReview && responseStatus === 'COMPLIED' ? 'IN_PROGRESS' : responseStatus
    try {
      await api.post(`/api/findings/${id}/responses`, {
        note: replyNote,
        status: effectiveStatus,
      })
      if (replyFiles.length > 0) {
        const { data: refreshed } = await api.get<Finding>(`/api/findings/${id}`)
        const myRefreshedAssignee = refreshed.assignees.find((a) => a.user.id === userId)
        const newResponseId = myRefreshedAssignee?.responses[myRefreshedAssignee.responses.length - 1]?.id
        if (newResponseId) {
          for (const file of replyFiles) {
            const uploadForm = new FormData()
            uploadForm.append('file', file)
            await api.post(`/api/findings/${id}/responses/${newResponseId}/attachments`, uploadForm)
          }
        }
      }
      showSuccess(effectiveStatus === 'COMPLIED' ? 'Reply submitted successfully' : 'Update posted successfully')
      setReplyNote('')
      setResponseStatus('COMPLIED')
      setReplyFiles([])
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to submit reply'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (!activeAssignee) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/findings/${id}/reviews`, {
        assigneeId: activeAssignee.id,
        verdict: reviewVerdict,
        note: reviewNote,
      })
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
  const verifiedCount = finding.assignees.filter((a) => a.status === 'VERIFIED_COMPLIANCE').length

  return (
    <div>
      <PageHeader
        title={finding.code}
        subtitle={`${finding.branch ? finding.branch.branchName + ' · ' : ''}${finding.target.label}`}
        action={
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            {deadlineEditing ? (
              <Box
                component="form"
                onSubmit={(e) => void handleSetDeadline(e)}
                sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
              >
                <TextField
                  size="small"
                  type="date"
                  value={deadlineDraft}
                  onChange={(e) => setDeadlineDraft(e.target.value)}
                  required
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <Button type="submit" variant="contained" size="small" disabled={busy}>
                  Save
                </Button>
                <Button size="small" onClick={() => setDeadlineEditing(false)}>
                  Cancel
                </Button>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DeadlineBadge deadline={finding.deadline} />
                {canSetDeadline && (
                  <Button variant="text" size="small" onClick={openDeadlineEditor}>
                    {finding.deadline ? 'Change' : 'Set deadline'}
                  </Button>
                )}
              </Box>
            )}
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
        {finding.assignees.length > 1 && (
          <Typography variant="body2" color="text.secondary">
            {verifiedCount}/{finding.assignees.length} verified
          </Typography>
        )}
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
                <Typography color="text.secondary">
                  {finding.deadline ? new Date(finding.deadline).toLocaleDateString() : 'Not set yet'}
                </Typography>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {showSwitcher && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Targeted People ({finding.assignees.length})
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {finding.assignees.map((assignee) => (
                <Box
                  key={assignee.id}
                  onClick={() => setSelectedAssigneeId(assignee.id)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1.5,
                    py: 1,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    bgcolor: activeAssignee?.id === assignee.id ? '#f1f3f8' : 'transparent',
                    '&:hover': { bgcolor: '#f7f8fb' },
                  }}
                >
                  <Typography sx={{ fontWeight: activeAssignee?.id === assignee.id ? 700 : 500 }}>
                    {assignee.user.fullName}
                  </Typography>
                  <Chip
                    label={assignee.status.replace('_', ' ')}
                    size="small"
                    sx={{ fontWeight: 700, ...CHIP_STYLE[assignee.status] }}
                  />
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Timeline{showSwitcher && activeAssignee ? ` — ${activeAssignee.user.fullName}` : ''}
          </Typography>
          {!activeAssignee || activeAssignee.responses.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <ForumOutlinedIcon sx={{ fontSize: 28, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                No replies yet — waiting on {activeAssignee ? activeAssignee.user.fullName : 'the targeted people'}
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {activeAssignee.responses.map((response) => (
                <Box key={response.id} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <ConversationBubble
                    align="left"
                    name={response.submittedBy.fullName}
                    timestamp={response.createdAt}
                    statusLabel={RESPONSE_STATUS_LABEL[response.responseStatus]}
                    statusStyle={CHIP_STYLE[response.responseStatus]}
                    note={response.note}
                    metaLine={
                      response.targetComplianceDate
                        ? `Target date: ${new Date(response.targetComplianceDate).toLocaleDateString()}`
                        : undefined
                    }
                    attachments={response.attachments}
                    attachmentUrl={(attachmentId) => downloadUrl(response.id, attachmentId)}
                  />
                  {response.review && (
                    <ConversationBubble
                      align="right"
                      name={response.review.reviewedBy.fullName}
                      timestamp={response.review.createdAt}
                      statusLabel={response.review.verdict.replace('_', ' ')}
                      statusStyle={CHIP_STYLE[response.review.verdict]}
                      note={response.review.note}
                    />
                  )}
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {canReply && (
        <Card
          elevation={0}
          sx={{
            borderRadius: 3,
            mb: 3,
            border: '1px solid #f0dfa8',
            background: 'linear-gradient(180deg, #fffdf6, #fff)',
          }}
        >
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              {awaitingReview ? 'Add an Update' : 'Submit Reply'}
            </Typography>
            {awaitingReview && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Your compliance claim is awaiting officer review. You can keep adding notes or evidence below —
                they'll be posted as updates and won't change your status.
              </Alert>
            )}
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
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ mb: 0.75 }}>
                  Supporting evidence (optional — images or PDF, multiple allowed)
                </Typography>
                <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Button component="label" size="small" variant="outlined" startIcon={<AttachFileOutlinedIcon />}>
                    Browse files
                    <input
                      hidden
                      type="file"
                      accept="image/png,image/jpeg,application/pdf"
                      multiple
                      onChange={handleFilesSelected}
                    />
                  </Button>
                  {replyFiles.length > 0 && (
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
                        gap: 1,
                        mt: 1.25,
                      }}
                    >
                      {replyFiles.map((file, index) => {
                        const previewUrl = replyPreviewUrls.get(file)
                        return (
                          <Box key={`${file.name}-${file.size}`} sx={{ position: 'relative' }}>
                            {previewUrl ? (
                              <Box
                                component="img"
                                src={previewUrl}
                                alt={file.name}
                                sx={{
                                  width: '100%',
                                  height: 72,
                                  objectFit: 'cover',
                                  display: 'block',
                                  borderRadius: 1.5,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                }}
                              />
                            ) : (
                              <Box
                                sx={{
                                  height: 72,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 0.5,
                                  bgcolor: '#fff',
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: 1.5,
                                  px: 0.5,
                                }}
                              >
                                <PictureAsPdfOutlinedIcon fontSize="small" sx={{ color: '#c62828' }} />
                                <Typography
                                  variant="caption"
                                  sx={{
                                    maxWidth: '100%',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {file.name}
                                </Typography>
                              </Box>
                            )}
                            <IconButton
                              size="small"
                              onClick={() => removeReplyFile(index)}
                              sx={{
                                position: 'absolute',
                                top: -8,
                                right: -8,
                                width: 20,
                                height: 20,
                                bgcolor: 'background.paper',
                                boxShadow: '0 1px 3px rgba(11, 31, 58, 0.3)',
                                '&:hover': { bgcolor: 'background.paper' },
                              }}
                            >
                              <CloseOutlinedIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Box>
                        )
                      })}
                    </Box>
                  )}
                </Box>
              </Box>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Status
                </Typography>
                <RadioGroup
                  value={awaitingReview && responseStatus === 'COMPLIED' ? 'IN_PROGRESS' : responseStatus}
                  onChange={(e) => setResponseStatus(e.target.value as ResponseStatus)}
                >
                  {!awaitingReview && (
                    <FormControlLabel
                      value="COMPLIED"
                      control={<Radio size="small" />}
                      label={
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            Complied
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Submits this as your formal reply — sent to the reviewing officer for a verdict.
                          </Typography>
                        </Box>
                      }
                      sx={{ alignItems: 'flex-start', mb: 1 }}
                    />
                  )}
                  <FormControlLabel
                    value="IN_PROGRESS"
                    control={<Radio size="small" />}
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          In Progress
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          You're working on it — post a status note without claiming compliance yet.
                        </Typography>
                      </Box>
                    }
                    sx={{ alignItems: 'flex-start', mb: 1 }}
                  />
                  <FormControlLabel
                    value="NOT_APPLICABLE"
                    control={<Radio size="small" />}
                    label={
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          Not Applicable
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Flag that this finding doesn't apply to you, with an explanation for the officer.
                        </Typography>
                      </Box>
                    }
                    sx={{ alignItems: 'flex-start' }}
                  />
                </RadioGroup>
              </Box>
              <Button type="submit" variant="contained" disabled={busy}>
                {!awaitingReview && responseStatus === 'COMPLIED' ? 'Submit Reply' : 'Post Update'}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {canReview && activeAssignee && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Review Reply{showSwitcher ? ` — ${activeAssignee.user.fullName}` : ''}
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
