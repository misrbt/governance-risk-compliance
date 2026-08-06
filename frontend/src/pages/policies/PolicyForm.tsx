import { useEffect, useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBCheckbox, MDBInput, MDBRadio, MDBTextArea } from 'mdb-react-ui-kit'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Policy, PolicyTargetScope, PolicyType } from './types'

interface DepartmentOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

const emptyForm = {
  title: '',
  description: '',
  type: 'POLICY' as PolicyType,
  category: '',
  targetScope: 'ALL' as PolicyTargetScope,
  targetDepartmentIds: [] as number[],
  targetBranchIds: [] as number[],
}

export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditing = id !== undefined

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(isEditing)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [departmentsRes, branchesRes] = await Promise.all([
        api.get<DepartmentOption[]>('/api/departments'),
        api.get<BranchOption[]>('/api/branches'),
      ])
      setDepartments(departmentsRes.data)
      setBranches(branchesRes.data)

      if (isEditing) {
        const { data } = await api.get<Policy>(`/api/policies/${id}`)
        setForm({
          title: data.title,
          description: data.description,
          type: data.type,
          category: data.category ?? '',
          targetScope: data.targetScope,
          targetDepartmentIds: data.targets.filter((t) => t.department).map((t) => t.department!.id),
          targetBranchIds: data.targets.filter((t) => t.branch).map((t) => t.branch!.id),
        })
        setLoading(false)
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
    void loadReferenceData()
  }, [id, isEditing])

  function toggleDepartment(departmentId: number): void {
    setForm((prev) => ({
      ...prev,
      targetDepartmentIds: prev.targetDepartmentIds.includes(departmentId)
        ? prev.targetDepartmentIds.filter((d) => d !== departmentId)
        : [...prev.targetDepartmentIds, departmentId],
    }))
  }

  function toggleBranch(branchId: number): void {
    setForm((prev) => ({
      ...prev,
      targetBranchIds: prev.targetBranchIds.includes(branchId)
        ? prev.targetBranchIds.filter((b) => b !== branchId)
        : [...prev.targetBranchIds, branchId],
    }))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      title: form.title,
      description: form.description,
      type: form.type,
      category: form.category || undefined,
      targetScope: form.targetScope,
      targetDepartmentIds: form.targetScope === 'SPECIFIC' ? form.targetDepartmentIds : undefined,
      targetBranchIds: form.targetScope === 'SPECIFIC' ? form.targetBranchIds : undefined,
    }

    try {
      if (isEditing) {
        await api.patch(`/api/policies/${id}`, payload)
        navigate(`/policies/${id}`)
      } else {
        const { data } = await api.post<Policy>('/api/policies', payload)
        navigate(`/policies/${data.id}`)
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="p-5 text-center text-muted">Loading…</div>
  }

  return (
    <div>
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)}>
            <MDBInput
              className="mb-3"
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <div className="mb-3">
              <label className="form-label" htmlFor="type">Type</label>
              <select
                id="type"
                className="form-select"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
              >
                <option value="POLICY">Policy</option>
                <option value="MEMORANDUM">Memorandum</option>
                <option value="CIRCULAR">Circular</option>
              </select>
            </div>
            <MDBInput
              className="mb-3"
              label="Category (optional)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <MDBTextArea
              className="mb-3"
              label="Description"
              rows={5}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <div className="mb-3">
              <label className="form-label">Target audience</label>
              <div>
                <MDBRadio
                  inline
                  id="scope-all"
                  name="targetScope"
                  label="Whole organization"
                  checked={form.targetScope === 'ALL'}
                  onChange={() => setForm({ ...form, targetScope: 'ALL' })}
                />
                <MDBRadio
                  inline
                  id="scope-specific"
                  name="targetScope"
                  label="Specific departments/branches"
                  checked={form.targetScope === 'SPECIFIC'}
                  onChange={() => setForm({ ...form, targetScope: 'SPECIFIC' })}
                />
              </div>
            </div>

            {form.targetScope === 'SPECIFIC' && (
              <div className="d-flex gap-4 mb-3">
                <div>
                  <label className="form-label">Departments</label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {departments.map((department) => (
                      <MDBCheckbox
                        key={department.id}
                        id={`dept-${department.id}`}
                        label={department.name}
                        checked={form.targetDepartmentIds.includes(department.id)}
                        onChange={() => toggleDepartment(department.id)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="form-label">Branches</label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {branches.map((branch) => (
                      <MDBCheckbox
                        key={branch.id}
                        id={`branch-${branch.id}`}
                        label={branch.branchName}
                        checked={form.targetBranchIds.includes(branch.id)}
                        onChange={() => toggleBranch(branch.id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="d-flex gap-2">
              <MDBBtn type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </MDBBtn>
              <MDBBtn color="secondary" onClick={() => navigate(-1)}>
                Cancel
              </MDBBtn>
            </div>
            {!isEditing && (
              <p className="text-muted mt-3 mb-0">You can attach documents and publish once the draft is saved.</p>
            )}
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
