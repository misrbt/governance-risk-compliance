import { useEffect, useState } from 'react'
import { Badge, Button, Form, Modal, Table } from 'react-bootstrap'
import { api } from '../../lib/api'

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
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Save failed'
      setError(message)
    }
  }

  async function toggleStatus(branch: BranchRow): Promise<void> {
    const nextStatus = branch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    await api.patch(`/api/branches/${branch.id}`, { status: nextStatus })
    await load()
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3>Branches</h3>
        <Button onClick={openCreate}>Add Branch</Button>
      </div>
      <Table striped bordered hover>
        <thead>
          <tr>
            <th>Name</th>
            <th>Code</th>
            <th>Address</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {branches.map((branch) => (
            <tr key={branch.id}>
              <td>{branch.branchName}</td>
              <td>{branch.branchCode}</td>
              <td>{branch.address ?? '—'}</td>
              <td>
                <Badge bg={branch.status === 'ACTIVE' ? 'success' : 'secondary'}>{branch.status}</Badge>
              </td>
              <td>
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openEdit(branch)}>
                  Edit
                </Button>
                <Button size="sm" variant="outline-danger" onClick={() => void toggleStatus(branch)}>
                  {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={show} onHide={() => setShow(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editingId !== null ? 'Edit Branch' : 'Add Branch'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <div className="alert alert-danger">{error}</div>}
          <Form.Group className="mb-2">
            <Form.Label>Branch name</Form.Label>
            <Form.Control value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Branch code</Form.Label>
            <Form.Control value={form.branchCode} onChange={(e) => setForm({ ...form, branchCode: e.target.value })} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Address</Form.Label>
            <Form.Control value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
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
