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
      <PageHeader title="Branches" action={<MDBBtn onClick={openCreate}>Add Branch</MDBBtn>} />
      <MDBTable striped bordered hover>
        <MDBTableHead>
          <tr>
            <th>Name</th>
            <th>Code</th>
            <th>Address</th>
            <th>Status</th>
            <th></th>
          </tr>
        </MDBTableHead>
        <MDBTableBody>
          {branches.map((branch) => (
            <tr key={branch.id}>
              <td>{branch.branchName}</td>
              <td>{branch.branchCode}</td>
              <td>{branch.address ?? '—'}</td>
              <td>
                <MDBBadge color={branch.status === 'ACTIVE' ? 'success' : 'secondary'}>{branch.status}</MDBBadge>
              </td>
              <td>
                <MDBBtn size="sm" color="primary" outline className="me-2" onClick={() => openEdit(branch)}>
                  Edit
                </MDBBtn>
                <MDBBtn size="sm" color="danger" outline onClick={() => void toggleStatus(branch)}>
                  {branch.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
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
              <MDBModalTitle>{editingId !== null ? 'Edit Branch' : 'Add Branch'}</MDBModalTitle>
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
                label="Branch name"
                value={form.branchName}
                onChange={(e) => setForm({ ...form, branchName: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Branch code"
                value={form.branchCode}
                onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
              />
              <MDBInput
                className="mb-2"
                label="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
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
