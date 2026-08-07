import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  List,
  ListItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import type { Policy, PolicyStatus } from './types'

type ChipColor = 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'

const STATUS_COLOR: Record<PolicyStatus, ChipColor> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  ARCHIVED: 'default',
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

      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
        <Chip label={policy.status} color={STATUS_COLOR[policy.status]} size="small" />
        {policy.category && <Chip label={policy.category} variant="outlined" size="small" />}
        {policy.status === 'PUBLISHED' && policy.myAcknowledgedAt && (
          <Chip label="You acknowledged this" color="success" size="small" />
        )}
      </Box>

      <Typography sx={{ whiteSpace: 'pre-wrap' }}>{policy.description}</Typography>

      <Box sx={{ my: 2 }}>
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

      <Typography variant="h6" sx={{ mt: 3 }}>
        Attachments
      </Typography>
      <List sx={{ mb: 1 }}>
        {policy.attachments.map((attachment) => (
          <ListItem
            key={attachment.id}
            sx={{ display: 'flex', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider' }}
          >
            <Box component="a" href={downloadUrl(attachment.id)}>
              {attachment.fileName}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {formatBytes(attachment.fileSize)}
              </Typography>
              {canUpload && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  onClick={() => void handleRemoveAttachment(attachment.id)}
                >
                  Remove
                </Button>
              )}
            </Box>
          </ListItem>
        ))}
        {policy.attachments.length === 0 && (
          <ListItem>
            <Typography color="text.secondary">No attachments</Typography>
          </ListItem>
        )}
      </List>

      {canUpload && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 3 }}>
          <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
          <Button variant="contained" onClick={() => void handleUpload()} disabled={!selectedFile || uploading}>
            {uploading ? 'Uploading…' : 'Upload'}
          </Button>
        </Box>
      )}

      <Typography variant="h6">Version history</Typography>
      <TableContainer sx={{ mb: 3 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Published</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {versions.map((v) => (
              <TableRow key={v.id}>
                <TableCell>v{v.version}</TableCell>
                <TableCell>
                  <Chip label={v.status} color={STATUS_COLOR[v.status]} size="small" />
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

      {isOfficer && (
        <>
          <Typography variant="h6">Acknowledgement status ({policy._count.acknowledgements} acknowledged)</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Department / Branch</TableCell>
                  <TableCell>Acknowledged</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(ackStatus ?? []).map((row) => (
                  <TableRow key={row.id}>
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
                        <Chip label="Pending" color="warning" size="small" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {(ackStatus ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Typography color="text.secondary">No targeted users</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </div>
  )
}
