import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import StickyNote2OutlinedIcon from '@mui/icons-material/StickyNote2Outlined'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Policy, PolicyType } from './types'

const CHIP_STYLE: Record<string, { bgcolor: string; color: string }> = {
  PUBLISHED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  DRAFT: { bgcolor: '#eef0f4', color: '#6b7280' },
  ARCHIVED: { bgcolor: '#eef0f4', color: '#6b7280' },
  CATEGORY: { bgcolor: '#f0eeff', color: '#4636d6' },
  ACKNOWLEDGED: { bgcolor: '#e8f5ee', color: '#1e7d4e' },
  PENDING: { bgcolor: '#fff4e0', color: '#a15c00' },
}

const TYPE_ICON: Record<PolicyType, { Icon: typeof DescriptionOutlinedIcon; bg: string; color: string }> = {
  POLICY: { Icon: DescriptionOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' },
  MEMORANDUM: { Icon: StickyNote2OutlinedIcon, bg: '#fef3e2', color: '#b8720a' },
  CIRCULAR: { Icon: CampaignOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' },
}

const cardSx = { borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)', mb: 3 }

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

function attachmentMeta(mimeType: string | null): { Icon: typeof InsertDriveFileOutlinedIcon; bg: string; color: string } {
  if (mimeType?.startsWith('image/')) return { Icon: ImageOutlinedIcon, bg: '#e6f7f5', color: '#0f8f7f' }
  if (mimeType === 'application/pdf') return { Icon: PictureAsPdfOutlinedIcon, bg: '#fdecea', color: '#c62828' }
  return { Icon: InsertDriveFileOutlinedIcon, bg: '#eef2ff', color: '#4f5fd1' }
}

export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { permissions } = useAuth()
  const { showSuccess } = useToast()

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
      showSuccess('Policy published successfully')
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
      showSuccess('New version created')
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
      showSuccess('Policy deleted successfully')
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
      showSuccess('Policy acknowledged')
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
      showSuccess('Attachment uploaded successfully')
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
      showSuccess('Attachment removed successfully')
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to remove attachment'))
    }
  }

  function downloadUrl(attachmentId: number): string {
    return `${import.meta.env.VITE_API_URL}/api/policies/${id}/attachments/${attachmentId}/download`
  }

  if (!policy) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  const canEdit = policy.status === 'DRAFT' && permissions.includes('policies.edit')
  const canPublish = policy.status === 'DRAFT' && permissions.includes('policies.publish')
  const canDelete = policy.status === 'DRAFT' && permissions.includes('policies.delete')
  const canNewVersion = policy.status !== 'DRAFT' && permissions.includes('policies.edit')
  const canUpload = policy.status === 'DRAFT' && permissions.includes('policies.upload_document')
  const canAcknowledge = policy.needsMyAcknowledgement && permissions.includes('policies.acknowledge')

  const typeMeta = TYPE_ICON[policy.type]
  const TypeIcon = typeMeta.Icon

  return (
    <div>
      <PageHeader
        title={policy.title}
        subtitle={`${policy.type} · v${policy.version}`}
        action={
          <Box sx={{ display: 'flex', gap: 1 }}>
            {canEdit && (
              <Button component={Link} to={`/policies/${policy.id}/edit`} variant="outlined">
                Edit
              </Button>
            )}
            {canPublish && (
              <Button variant="contained" onClick={() => void handlePublish()} disabled={busy}>
                Publish
              </Button>
            )}
            {canNewVersion && (
              <Button variant="outlined" onClick={() => void handleNewVersion()} disabled={busy}>
                Start New Version
              </Button>
            )}
            {canDelete && (
              <Button variant="outlined" color="error" onClick={() => void handleDelete()} disabled={busy}>
                Delete
              </Button>
            )}
            {canAcknowledge && (
              <Button variant="contained" color="success" onClick={() => void handleAcknowledge()} disabled={busy}>
                Acknowledge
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

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mb: 2 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 1.5,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: typeMeta.bg,
              }}
            >
              <TypeIcon sx={{ fontSize: 18, color: typeMeta.color }} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip label={policy.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[policy.status] }} />
              {policy.category && (
                <Chip label={policy.category} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.CATEGORY }} />
              )}
              {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && (
                <Chip label="You acknowledged this" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.ACKNOWLEDGED }} />
              )}
            </Box>
          </Box>

          {policy.descriptionImageUrl ? (
            <Box
              component="img"
              src={`${import.meta.env.VITE_API_URL}/api/policies/${policy.id}/description-image`}
              alt="Policy description"
              sx={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: 480,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
              }}
            />
          ) : (
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>
          )}

          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mt: 2 }}>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Ref:{' '}
              </Typography>
              {policy.memoNumber ?? '—'}
            </Box>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Memo date:{' '}
              </Typography>
              {policy.memoDate ? new Date(policy.memoDate).toLocaleDateString() : '—'}
            </Box>
            <Box>
              <Typography component="span" sx={{ fontWeight: 700 }}>
                Publish date:{' '}
              </Typography>
              {policy.publishDate ? new Date(policy.publishDate).toLocaleDateString() : '—'}
            </Box>
          </Box>

          <Box sx={{ mt: 2 }}>
            <Typography component="span" sx={{ fontWeight: 700 }}>
              Target audience:{' '}
            </Typography>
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
          </Box>
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Attachments{policy.attachments.length > 0 && ` (${policy.attachments.length})`}
          </Typography>

          {policy.attachments.length === 0 ? (
            <Box
              sx={{
                textAlign: 'center',
                py: 4,
                mb: canUpload ? 2 : 0,
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 2,
              }}
            >
              <InsertDriveFileOutlinedIcon sx={{ fontSize: 28, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary">
                No attachments yet
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: canUpload ? 2 : 0 }}>
              {policy.attachments.map((attachment) => {
                const { Icon, bg, color } = attachmentMeta(attachment.mimeType)
                return (
                  <Box
                    key={attachment.id}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      p: 1.25,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      transition: 'border-color 0.15s, background-color 0.15s',
                      '&:hover': { bgcolor: '#fafbfc', borderColor: '#d7dce3' },
                    }}
                  >
                    <Box
                      sx={{
                        width: 36,
                        height: 36,
                        borderRadius: 1.5,
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: bg,
                      }}
                    >
                      <Icon sx={{ fontSize: 18, color }} />
                    </Box>
                    <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                      <Typography
                        sx={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {attachment.fileName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatBytes(attachment.fileSize)}
                        {attachment.fileSize !== null && ' · '}
                        Uploaded {new Date(attachment.uploadedAt).toLocaleDateString()}
                      </Typography>
                    </Box>
                    <Tooltip title="Download">
                      <IconButton
                        size="small"
                        component="a"
                        href={downloadUrl(attachment.id)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <DownloadOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {canUpload && (
                      <Tooltip title="Remove">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => void handleRemoveAttachment(attachment.id)}
                        >
                          <DeleteOutlineOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                )
              })}
            </Box>
          )}

          {canUpload && (
            <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <Button component="label" size="small" variant="outlined" startIcon={<UploadFileOutlinedIcon />}>
                  Browse files
                  <input
                    hidden
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  />
                </Button>
                {selectedFile && (
                  <Chip
                    size="small"
                    label={selectedFile.name}
                    onDelete={() => setSelectedFile(null)}
                    deleteIcon={<CloseOutlinedIcon />}
                  />
                )}
                <Button
                  variant="contained"
                  size="small"
                  onClick={() => void handleUpload()}
                  disabled={!selectedFile || uploading}
                  sx={{ ml: 'auto' }}
                >
                  {uploading ? 'Uploading…' : 'Upload'}
                </Button>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card elevation={0} sx={cardSx}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Version history
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Version', 'Status', 'Published', ''].map((head) => (
                    <TableCell
                      key={head}
                      sx={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: 'text.secondary',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {head}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {versions.map((v) => (
                  <TableRow key={v.id} hover>
                    <TableCell>v{v.version}</TableCell>
                    <TableCell>
                      <Chip label={v.status} size="small" sx={{ fontWeight: 700, ...CHIP_STYLE[v.status] }} />
                    </TableCell>
                    <TableCell>{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '—'}</TableCell>
                    <TableCell>
                      {v.id === policy.id ? (
                        <Typography variant="body2" color="text.secondary">
                          Current view
                        </Typography>
                      ) : (
                        <Link to={`/policies/${v.id}`}>View</Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {isOfficer && (
        <Card elevation={0} sx={cardSx}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 1 }}>
              Acknowledgement status ({policy._count.acknowledgements} acknowledged)
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {['Name', 'Department / Branch', 'Acknowledged'].map((head) => (
                      <TableCell
                        key={head}
                        sx={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: 'text.secondary',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {head}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(ackStatus ?? []).map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        {row.fullName}{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          ({row.email})
                        </Typography>
                      </TableCell>
                      <TableCell>{row.department?.name ?? row.branch?.branchName ?? '—'}</TableCell>
                      <TableCell>
                        {row.acknowledgedAt ? (
                          new Date(row.acknowledgedAt).toLocaleString()
                        ) : (
                          <Chip label="Pending" size="small" sx={{ fontWeight: 700, ...CHIP_STYLE.PENDING }} />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(ackStatus ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 3 }}>
                        <Typography color="text.secondary">No targeted users</Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
