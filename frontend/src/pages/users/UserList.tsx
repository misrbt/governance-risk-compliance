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
  MenuItem,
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

interface UserRow {
  id: number
  fullName: string
  email: string
  position: string
  status: 'ACTIVE' | 'INACTIVE'
  department: { id: number; name: string }
  branch: { id: number; branchName: string } | null
  role: { id: number; name: string }
}

interface NamedOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  id: 0,
  fullName: '',
  email: '',
  password: '',
  position: '',
  departmentId: '',
  branchId: '',
  roleId: '',
}

export function UserList() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [departments, setDepartments] = useState<NamedOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [roles, setRoles] = useState<NamedOption[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  async function loadAll(): Promise<void> {
    const [usersRes, deptRes, branchRes, rolesRes] = await Promise.allSettled([
      api.get('/api/users'),
      api.get('/api/departments'),
      api.get('/api/branches'),
      api.get('/api/roles'),
    ])
    setUsers(usersRes.status === 'fulfilled' ? usersRes.value.data : [])
    setDepartments(deptRes.status === 'fulfilled' ? deptRes.value.data : [])
    setBranches(branchRes.status === 'fulfilled' ? branchRes.value.data : [])
    setRoles(rolesRes.status === 'fulfilled' ? rolesRes.value.data : [])
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside loadAll(), not synchronously in the effect body.
    void loadAll()
  }, [])

  function openCreate(): void {
    setForm(emptyForm)
    setEditing(false)
    setError(null)
    setShow(true)
  }

  function openEdit(user: UserRow): void {
    setForm({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      password: '',
      position: user.position,
      departmentId: String(user.department.id),
      branchId: user.branch ? String(user.branch.id) : '',
      roleId: String(user.role.id),
    })
    setEditing(true)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    const payload: Record<string, unknown> = {
      fullName: form.fullName,
      email: form.email,
      position: form.position,
      departmentId: Number(form.departmentId),
      roleId: Number(form.roleId),
      branchId: form.branchId ? Number(form.branchId) : undefined,
    }
    if (form.password) {
      payload.password = form.password
    }

    try {
      if (editing) {
        await api.patch(`/api/users/${form.id}`, payload)
      } else {
        await api.post('/api/users', payload)
      }
      setShow(false)
      await loadAll()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(user: UserRow): Promise<void> {
    const nextStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/users/${user.id}/status`, { status: nextStatus })
    await loadAll()
  }

  return (
    <div>
      <PageHeader
        title="Users"
        action={
          <Button variant="contained" onClick={openCreate}>
            Add User
          </Button>
        }
      />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Position</TableCell>
              <TableCell>Department</TableCell>
              <TableCell>Branch</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} hover>
                <TableCell>{user.fullName}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.position}</TableCell>
                <TableCell>{user.department.name}</TableCell>
                <TableCell>{user.branch?.branchName ?? '—'}</TableCell>
                <TableCell>{user.role.name}</TableCell>
                <TableCell>
                  <Chip label={user.status} color={user.status === 'ACTIVE' ? 'success' : 'default'} size="small" />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ mr: 1 }} onClick={() => openEdit(user)}>
                    Edit
                  </Button>
                  <Button size="small" variant="outlined" color="error" onClick={() => void toggleStatus(user)}>
                    {user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={show} onClose={() => setShow(false)} fullWidth maxWidth="sm">
        <DialogTitle>
          {editing ? 'Edit User' : 'Add User'}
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
            label="Full name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="email"
            label="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            type="password"
            label={editing ? 'New password (leave blank to keep current)' : 'Password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <TextField
            fullWidth
            sx={{ mb: 2 }}
            label="Position"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
          />
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Department"
            value={form.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={String(d.id)}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            sx={{ mb: 2 }}
            label="Role"
            value={form.roleId}
            onChange={(e) => setForm({ ...form, roleId: e.target.value })}
          >
            <MenuItem value="">Select…</MenuItem>
            {roles.map((r) => (
              <MenuItem key={r.id} value={String(r.id)}>
                {r.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            label="Branch (required for Users role)"
            value={form.branchId}
            onChange={(e) => setForm({ ...form, branchId: e.target.value })}
          >
            <MenuItem value="">None</MenuItem>
            {branches.map((b) => (
              <MenuItem key={b.id} value={String(b.id)}>
                {b.branchName}
              </MenuItem>
            ))}
          </TextField>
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
