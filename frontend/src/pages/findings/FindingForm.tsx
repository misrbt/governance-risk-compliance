import { useEffect, useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput, MDBRadio, MDBTextArea } from 'mdb-react-ui-kit'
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
      <MDBCard style={{ maxWidth: 720 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)}>
            <div className="mb-3">
              <label className="form-label" htmlFor="branch">Branch Concerned</label>
              <select
                id="branch"
                className="form-select"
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
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="personnel">Personnel</label>
              <select
                id="personnel"
                className="form-select"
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
              </select>
            </div>
            <MDBTextArea
              className="mb-3"
              label="Findings Description"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
            <MDBTextArea
              className="mb-3"
              label="Recommendation"
              rows={3}
              value={form.recommendation}
              onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
              required
            />
            <MDBInput
              className="mb-3"
              type="date"
              label="Deadline"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              required
            />
            <div className="mb-3">
              <label className="form-label" htmlFor="policy">Tag with Policy (optional)</label>
              <select
                id="policy"
                className="form-select"
                value={form.policyId}
                onChange={(e) => setForm({ ...form, policyId: e.target.value })}
              >
                <option value="">None</option>
                {policies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label">Owning Team</label>
              <div>
                <MDBRadio
                  inline
                  id="team-audit"
                  name="ownerTeam"
                  label="Audit"
                  checked={form.ownerTeam === 'AUDIT'}
                  onChange={() => setForm({ ...form, ownerTeam: 'AUDIT' })}
                />
                <MDBRadio
                  inline
                  id="team-compliance"
                  name="ownerTeam"
                  label="Compliance"
                  checked={form.ownerTeam === 'COMPLIANCE'}
                  onChange={() => setForm({ ...form, ownerTeam: 'COMPLIANCE' })}
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="assigned-officer">Assigned Officer</label>
              <select
                id="assigned-officer"
                className="form-select"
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
              </select>
            </div>

            <div className="d-flex gap-2">
              <MDBBtn type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </MDBBtn>
              <MDBBtn color="secondary" onClick={() => navigate(-1)}>
                Cancel
              </MDBBtn>
            </div>
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
