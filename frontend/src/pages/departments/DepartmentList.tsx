import { useEffect, useState } from 'react'
import { Badge, Button, Form, Modal, Table } from 'react-bootstrap'
import { api } from '../../lib/api'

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
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Save failed'
      setError(message)
    }
  }

  async function toggleStatus(department: DepartmentRow): Promise<void> {
    const nextStatus = department.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/departments/${department.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3>Departments</h3>
        <Button onClick={openCreate}>Add Department</Button>
      </div>
      <Table striped bordered hover>
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {departments.map((department) => (
            <tr key={department.id}>
              <td>{department.name}</td>
              <td>
                <Badge bg={department.status === 'ACTIVE' ? 'success' : 'secondary'}>{department.status}</Badge>
              </td>
              <td>
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openEdit(department)}>
                  Edit
                </Button>
                <Button size="sm" variant="outline-danger" onClick={() => void toggleStatus(department)}>
                  {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={show} onHide={() => setShow(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editing ? 'Edit Department' : 'Add Department'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <div className="alert alert-danger">{error}</div>}
          <Form.Group>
            <Form.Label>Name</Form.Label>
            <Form.Control value={name} onChange={(e) => setName(e.target.value)} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShow(false)}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()}>Save</Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}
