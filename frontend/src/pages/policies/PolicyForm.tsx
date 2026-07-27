import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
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
      <Card style={{ maxWidth: 720 }}>
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={(e) => void handleSubmit(e)}>
            <Form.Group className="mb-3" controlId="title">
              <Form.Label>Title</Form.Label>
              <Form.Control
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="type">
              <Form.Label>Type</Form.Label>
              <Form.Select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
              >
                <option value="POLICY">Policy</option>
                <option value="MEMORANDUM">Memorandum</option>
                <option value="CIRCULAR">Circular</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="category">
              <Form.Label>Category (optional)</Form.Label>
              <Form.Control value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="description">
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={5}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Target audience</Form.Label>
              <div>
                <Form.Check
                  inline
                  type="radio"
                  id="scope-all"
                  name="targetScope"
                  label="Whole organization"
                  checked={form.targetScope === 'ALL'}
                  onChange={() => setForm({ ...form, targetScope: 'ALL' })}
                />
                <Form.Check
                  inline
                  type="radio"
                  id="scope-specific"
                  name="targetScope"
                  label="Specific departments/branches"
                  checked={form.targetScope === 'SPECIFIC'}
                  onChange={() => setForm({ ...form, targetScope: 'SPECIFIC' })}
                />
              </div>
            </Form.Group>

            {form.targetScope === 'SPECIFIC' && (
              <div className="d-flex gap-4 mb-3">
                <div>
                  <Form.Label>Departments</Form.Label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {departments.map((department) => (
                      <Form.Check
                        key={department.id}
                        type="checkbox"
                        id={`dept-${department.id}`}
                        label={department.name}
                        checked={form.targetDepartmentIds.includes(department.id)}
                        onChange={() => toggleDepartment(department.id)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <Form.Label>Branches</Form.Label>
                  <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {branches.map((branch) => (
                      <Form.Check
                        key={branch.id}
                        type="checkbox"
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
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </Button>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
            </div>
            {!isEditing && (
              <p className="text-muted mt-3 mb-0">
                You can attach documents and publish once the draft is saved.
              </p>
            )}
          </Form>
        </Card.Body>
      </Card>
    </div>
  )
}
