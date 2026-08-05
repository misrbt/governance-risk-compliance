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

interface DepartmentRow {
  id: number
  name: string
  status: 'ACTIVE' | 'INACTIVE'
}

export function DepartmentList() {
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState<DepartmentRow | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function load(): Promise<void> {
    const { data } = await api.get('/api/departments')
    setDepartments(data)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
  }, [])

  function openCreate(): void {
    setEditing(null)
    setName('')
    setError(null)
    setShow(true)
  }

  function openEdit(department: DepartmentRow): void {
    setEditing(department)
    setName(department.name)
    setError(null)
    setShow(true)
  }

  async function handleSubmit(): Promise<void> {
    setError(null)
    try {
      if (editing) {
        await api.patch(`/api/departments/${editing.id}`, { name })
      } else {
        await api.post('/api/departments', { name })
      }
      setShow(false)
      await load()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    }
  }

  async function toggleStatus(department: DepartmentRow): Promise<void> {
    const nextStatus = department.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/departments/${department.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <PageHeader title="Departments" action={<MDBBtn onClick={openCreate}>Add Department</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {departments.map((department) => (
            <tr key={department.id}>
              <td>{department.name}</td>
              <td>
                <MDBBadge color={department.status === 'ACTIVE' ? 'success' : 'secondary'}>
                  {department.status}
                </MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(department)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(department)}>
                  {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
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
              <MDBModalTitle>{editing ? 'Edit Department' : 'Add Department'}</MDBModalTitle>
              <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)}></button>
            </MDBModalHeader>
            <MDBModalBody>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <MDBInput label="Name" value={name} onChange={(e) => setName(e.target.value)} />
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
