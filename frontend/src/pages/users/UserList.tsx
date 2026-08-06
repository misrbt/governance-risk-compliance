import { useEffect, useState } from 'react'
import {
  MDBBadge,
  MDBBtn,
  MDBInput,
  MDBModal,
  MDBModalBody,
  MDBModalContent,
  MDBModalDialog,
  MDBModalFooter,
  MDBModalHeader,
  MDBModalTitle,
  MDBTable,
  MDBTableBody,
  MDBTableHead,
} from 'mdb-react-ui-kit'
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
      <PageHeader title="Users" action={<MDBBtn onClick={openCreate}>Add User</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Position</th>
            <th>Department</th>
            <th>Branch</th>
            <th>Role</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.fullName}</td>
              <td>{user.email}</td>
              <td>{user.position}</td>
              <td>{user.department.name}</td>
              <td>{user.branch?.branchName ?? '—'}</td>
              <td>{user.role.name}</td>
              <td>
                <MDBBadge color={user.status === 'ACTIVE' ? 'success' : 'secondary'}>{user.status}</MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(user)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(user)}>
                  {user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </MDBBtn>
              </td>
            </tr>
          ))}
        </MDBTableBody>
      </MDBTable>

      <MDBModal open={show} onClose={() => setShow(false)} tabIndex="-1">
        <MDBModalDialog>
          <MDBModalContent>
            <MDBModalHeader>
              <MDBModalTitle>{editing ? 'Edit User' : 'Add User'}</MDBModalTitle>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)}></button>
            </MDBModalHeader>
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput
                className="mb-2"
                label="Full name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                type="email"
                label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                type="password"
                label={editing ? 'New password (leave blank to keep current)' : 'Password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Position"
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              />
              <div className="mb-2">
                <label className="form-label" htmlFor="department">Department</label>
                <select
                  id="department"
                  className="form-select"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  <option value="">Select…</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label" htmlFor="role">Role</label>
                <select
                  id="role"
                  className="form-select"
                  value={form.roleId}
                  onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                >
                  <option value="">Select…</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label" htmlFor="branch">Branch (required for Users role)</label>
                <select
                  id="branch"
                  className="form-select"
                  value={form.branchId}
                  onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                >
                  <option value="">None</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.branchName}
                    </option>
                  ))}
                </select>
              </div>
            </MDBModalBody>
            <MDBModalFooter>
              <MDBBtn color="secondary" onClick={() => setShow(false)}>
                Cancel
              </MDBBtn>
              <MDBBtn onClick={() => void handleSubmit()}>Save</MDBBtn>
            </MDBModalFooter>
          </MDBModalContent>
        </MDBModalDialog>
      </MDBModal>
    </div>
  )
}
