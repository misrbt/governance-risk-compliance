import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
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

function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      sx={{ fontSize: '0.7rem', fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', mb: 1.5 }}
    >
      {children}
    </Typography>
  )
}

export function FindingForm() {
  const navigate = useNavigate()
  const { showSuccess } = useToast()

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
      showSuccess('Finding created successfully')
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
      <Card elevation={0} sx={{ maxWidth: 720, borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <SectionLabel>Finding Details</SectionLabel>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch Concerned"
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((branch) => (
                <MenuItem key={branch.id} value={String(branch.id)}>
                  {branch.branchName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Personnel"
              value={form.personnelId}
              onChange={(e) => setForm({ ...form, personnelId: e.target.value })}
              required
            >
              <MenuItem value="">Select personnel…</MenuItem>
              {personnel.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.fullName} {p.branch ? `(${p.branch.branchName})` : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              rows={4}
              sx={{ mb: 2 }}
              label="Findings Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
            <TextField
              fullWidth
              multiline
              rows={3}
              sx={{ mb: 2 }}
              label="Recommendation"
              value={form.recommendation}
              onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="date"
              label="Deadline"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              select
              fullWidth
              sx={{ mb: 3 }}
              label="Tag with Policy (optional)"
              value={form.policyId}
              onChange={(e) => setForm({ ...form, policyId: e.target.value })}
            >
              <MenuItem value="">None</MenuItem>
              {policies.map((policy) => (
                <MenuItem key={policy.id} value={String(policy.id)}>
                  {policy.title}
                </MenuItem>
              ))}
            </TextField>

            <SectionLabel>Assignment</SectionLabel>
            <RadioGroup
              row
              sx={{ mb: 2 }}
              value={form.ownerTeam}
              onChange={(e) => setForm({ ...form, ownerTeam: e.target.value as FindingOwnerTeam })}
            >
              <FormControlLabel value="AUDIT" control={<Radio />} label="Audit" />
              <FormControlLabel value="COMPLIANCE" control={<Radio />} label="Compliance" />
            </RadioGroup>
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Assigned Officer"
              value={form.assignedOfficerId}
              onChange={(e) => setForm({ ...form, assignedOfficerId: e.target.value })}
              required
            >
              <MenuItem value="">Select officer…</MenuItem>
              {officers.map((officer) => (
                <MenuItem key={officer.id} value={String(officer.id)}>
                  {officer.fullName}
                </MenuItem>
              ))}
            </TextField>

            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Create Finding'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
