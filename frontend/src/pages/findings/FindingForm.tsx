import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import type { Finding, FindingOwnerTeam, OfficerOption, PersonnelOption } from './types'

interface BranchOption {
  id: number
  branchName: string
}

interface PolicyOption {
  id: number
  title: string
  status: string
}

const emptyForm = {
  branchId: '',
  personnelId: '',
  description: '',
  recommendation: '',
  deadline: '',
  policyId: '',
  ownerTeam: 'AUDIT' as FindingOwnerTeam,
  assignedOfficerId: '',
}

export function FindingForm() {
  const navigate = useNavigate()

  const [branches, setBranches] = useState<BranchOption[]>([])
  const [policies, setPolicies] = useState<PolicyOption[]>([])
  const [personnel, setPersonnel] = useState<PersonnelOption[]>([])
  const [officers, setOfficers] = useState<OfficerOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [branchesRes, policiesRes, personnelRes] = await Promise.all([
        api.get<BranchOption[]>('/api/branches'),
        api.get<PolicyOption[]>('/api/policies'),
        api.get<PersonnelOption[]>('/api/findings/lookup/personnel'),
      ])
      setBranches(branchesRes.data)
      setPolicies(policiesRes.data.filter((p) => p.status === 'PUBLISHED'))
      setPersonnel(personnelRes.data)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
    void loadReferenceData()
  }, [])

  useEffect(() => {
    async function loadOfficers(): Promise<void> {
      const { data } = await api.get<OfficerOption[]>('/api/findings/lookup/officers', {
        params: { team: form.ownerTeam },
      })
      setOfficers(data)
      setForm((prev) => ({ ...prev, assignedOfficerId: '' }))
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reloads whenever ownerTeam changes; setState happens after an await, not synchronously.
    void loadOfficers()
  }, [form.ownerTeam])

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      branchId: Number(form.branchId),
      personnelId: Number(form.personnelId),
      description: form.description,
      recommendation: form.recommendation,
      deadline: form.deadline,
      policyId: form.policyId ? Number(form.policyId) : undefined,
      ownerTeam: form.ownerTeam,
      assignedOfficerId: Number(form.assignedOfficerId),
    }

    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader title="New Finding" />
      <Card style={{ maxWidth: 720 }}>
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={(e) => void handleSubmit(e)}>
            <Form.Group className="mb-3" controlId="branch">
              <Form.Label>Branch Concerned</Form.Label>
              <Form.Select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                required
              >
                <option value="">Select branch…</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.branchName}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="personnel">
              <Form.Label>Personnel</Form.Label>
              <Form.Select
                value={form.personnelId}
                onChange={(e) => setForm({ ...form, personnelId: e.target.value })}
                required
              >
                <option value="">Select personnel…</option>
                {personnel.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="description">
              <Form.Label>Findings Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="recommendation">
              <Form.Label>Recommendation</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.recommendation}
                onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="deadline">
              <Form.Label>Deadline</Form.Label>
              <Form.Control
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="policy">
              <Form.Label>Tag with Policy (optional)</Form.Label>
              <Form.Select value={form.policyId} onChange={(e) => setForm({ ...form, policyId: e.target.value })}>
                <option value="">None</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.title}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Owning Team</Form.Label>
              <div>
                <Form.Check
                  inline
                  type="radio"
                  id="team-audit"
                  name="ownerTeam"
                  label="Audit"
                  checked={form.ownerTeam === 'AUDIT'}
                  onChange={() => setForm({ ...form, ownerTeam: 'AUDIT' })}
                />
                <Form.Check
                  inline
                  type="radio"
                  id="team-compliance"
                  name="ownerTeam"
                  label="Compliance"
                  checked={form.ownerTeam === 'COMPLIANCE'}
                  onChange={() => setForm({ ...form, ownerTeam: 'COMPLIANCE' })}
                />
              </div>
            </Form.Group>
            <Form.Group className="mb-3" controlId="assignedOfficer">
              <Form.Label>Assigned Officer</Form.Label>
              <Form.Select
                value={form.assignedOfficerId}
                onChange={(e) => setForm({ ...form, assignedOfficerId: e.target.value })}
                required
              >
                <option value="">Select officer…</option>
                {officers.map((officer) => (
                  <option key={officer.id} value={officer.id}>
                    {officer.fullName}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <div className="d-flex gap-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </Button>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </div>
  )
}
