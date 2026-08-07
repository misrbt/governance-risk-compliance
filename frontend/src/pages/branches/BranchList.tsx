import { useEffect, useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'

interface BranchRow {
  id: number
  branchName: string
  branchCode: string
  address: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

const emptyForm = { branchName: '', branchCode: '', address: '' }

export function BranchList() {
  const [branches, setBranches] = useState<BranchRow[]>([])
  const [show, setShow] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  async function load(): Promise<void> {
    const { data } = await api.get('/api/branches')
    setBranches(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditingId(null)
    setForm(emptyForm)
    setError(null)
    setShow(true)
  }

  function openEdit(branch: BranchRow): void {
    setEditingId(branch.id)
    setForm({ branchName: branch.branchName, branchCode: branch.branchCode, address: branch.address ?? '' })
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editingId !== null) {
        await api.patch(`/api/branches/${editingId}`, form)
      } else {
        await api.post('/api/branches', form)
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(branch: BranchRow): Promise<void> {
    const nextStatus = branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/branches/${branch.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <PageHeader
        title="Branches"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add Branch
          </Button>
        }
      />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Address</TableCell>
              <TableCell>Status</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {branches.map((branch) => (
              <TableRow key={branch.id} hover>
                <TableCell>{branch.branchName}</TableCell>
                <TableCell>{branch.branchCode}</TableCell>
                <TableCell>{branch.address ?? '—'}</TableCell>
                <TableCell>
                  <Chip label={branch.status} color={branch.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(branch)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(branch)}>
                    {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editingId !== null ? 'Edit Branch' : 'Add Branch'}
          <IconButton aria-label="close" onClick={() => setShow(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            fullWidth
            sx={{ mb: 2, mt: 1 }}
            label="Branch name"
            value={form.branchName}
            onChange={(e) => setForm({ ...form, branchName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Branch code"
            value={form.branchCode}
            onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
          />
          <TextField
            fullWidth
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShow(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void handleSubmit()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
