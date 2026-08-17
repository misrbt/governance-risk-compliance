import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useAuth } from '../../lib/auth-context'
import { useToast } from '../../lib/ToastContext'
import type { Finding, FindingOwnerTeam, FindingTargetType, OfficerOption, PersonnelOption } from './types'

interface BranchOption {
  id: number
  branchName: string
}

interface PolicyOption {
  id: number
  title: string
  status: string
}

interface NamedOption {
  id: number
  name: string
}

const emptyForm = {
  branchId: '',
  targetType: 'USER' as FindingTargetType,
  targetRefId: '',
  description: '',
  recommendation: '',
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

const TARGET_TYPE_OPTIONS: { value: FindingTargetType; label: string }[] = [
  { value: 'DEPARTMENT', label: 'Department' },
  { value: 'BRANCH', label: 'Branch' },
  { value: 'POSITION', label: 'Position' },
  { value: 'USER', label: 'Specific Person' },
  { value: 'ORGANIZATION', label: 'Entire Organization' },
]

interface FindingCreateModalProps {
  open: boolean
  onClose: () => void
}

export function FindingCreateModal({ open, onClose }: FindingCreateModalProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showSuccess } = useToast()

  // An Audit/Compliance officer's own team assignment is fixed for internal-control
  // reasons (see backend createFinding) — they can't raise a finding owned by the other
  // team or hand it off to a colleague. Only Admin (or any other non-team-member role
  // holding `findings.create`) gets the full Owner Team + Assigned Officer picker.
  const lockedOwnerTeam: FindingOwnerTeam | null =
    user?.role.name === 'Audit' ? 'AUDIT' : user?.role.name === 'Compliance' ? 'COMPLIANCE' : null
  const isTeamOfficer = lockedOwnerTeam !== null

  const [branches, setBranches] = useState<BranchOption[]>([])
  const [departments, setDepartments] = useState<NamedOption[]>([])
  const [positions, setPositions] = useState<NamedOption[]>([])
  const [policies, setPolicies] = useState<PolicyOption[]>([])
  const [personnel, setPersonnel] = useState<PersonnelOption[]>([])
  const [officers, setOfficers] = useState<OfficerOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm({
      ...emptyForm,
      ownerTeam: lockedOwnerTeam ?? emptyForm.ownerTeam,
      assignedOfficerId: isTeamOfficer && user ? String(user.id) : '',
    })
    setError(null)

    async function loadReferenceData(): Promise<void> {
      const [branchesRes, departmentsRes, positionsRes, policiesRes, personnelRes] = await Promise.all([
        api.get<BranchOption[]>('/api/branches'),
        api.get<NamedOption[]>('/api/departments'),
        api.get<NamedOption[]>('/api/positions'),
        api.get<PolicyOption[]>('/api/policies'),
        api.get<PersonnelOption[]>('/api/findings/lookup/personnel'),
      ])
      setBranches(branchesRes.data)
      setDepartments(departmentsRes.data)
      setPositions(positionsRes.data)
      setPolicies(policiesRes.data.filter((p) => p.status === 'PUBLISHED'))
      setPersonnel(personnelRes.data)
    }
    void loadReferenceData()
  }, [open, isTeamOfficer, lockedOwnerTeam, user])

  useEffect(() => {
    if (!open || isTeamOfficer) return
    async function loadOfficers(): Promise<void> {
      const { data } = await api.get<OfficerOption[]>('/api/findings/lookup/officers', {
        params: { team: form.ownerTeam },
      })
      setOfficers(data)
      setForm((prev) => ({ ...prev, assignedOfficerId: '' }))
    }
    void loadOfficers()
  }, [open, form.ownerTeam, isTeamOfficer])

  function handleTargetTypeChange(targetType: FindingTargetType): void {
    setForm((prev) => ({
      ...prev,
      targetType,
      targetRefId: '',
      branchId: targetType === 'USER' ? prev.branchId : '',
    }))
  }

  function handleTargetRefChange(targetRefId: string): void {
    setForm((prev) => {
      if (prev.targetType === 'BRANCH') {
        return { ...prev, targetRefId, branchId: targetRefId }
      }
      if (prev.targetType === 'USER') {
        const selected = personnel.find((p) => String(p.id) === targetRefId)
        return { ...prev, targetRefId, branchId: selected?.branch ? String(selected.branch.id) : prev.branchId }
      }
      return { ...prev, targetRefId }
    })
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const payload = {
      branchId: form.branchId ? Number(form.branchId) : undefined,
      target: {
        type: form.targetType,
        refId: form.targetType === 'ORGANIZATION' ? undefined : Number(form.targetRefId),
      },
      description: form.description,
      recommendation: form.recommendation || undefined,
      policyId: Number(form.policyId),
      ownerTeam: form.ownerTeam,
      assignedOfficerId: Number(form.assignedOfficerId),
    }

    try {
      const { data } = await api.post<Finding>('/api/findings', payload)
      showSuccess(
        `Finding created for ${data.assignees.length} ${data.assignees.length === 1 ? 'person' : 'people'} (${data.target.label})`
      )
      onClose()
      navigate(`/findings/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const showBranchField = form.targetType === 'BRANCH' || form.targetType === 'USER'

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        New Finding
        <IconButton size="small" onClick={onClose} disabled={submitting}>
          <CloseOutlinedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
        <DialogContent dividers sx={{ pt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <SectionLabel>Target</SectionLabel>
          <RadioGroup
            row
            sx={{ mb: 2 }}
            value={form.targetType}
            onChange={(e) => handleTargetTypeChange(e.target.value as FindingTargetType)}
          >
            {TARGET_TYPE_OPTIONS.map((option) => (
              <FormControlLabel key={option.value} value={option.value} control={<Radio />} label={option.label} />
            ))}
          </RadioGroup>

          {form.targetType === 'DEPARTMENT' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Department"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select department…</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={String(d.id)}>
                  {d.name}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'BRANCH' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((b) => (
                <MenuItem key={b.id} value={String(b.id)}>
                  {b.branchName}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'POSITION' && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Position"
              value={form.targetRefId}
              onChange={(e) => handleTargetRefChange(e.target.value)}
              required
            >
              <MenuItem value="">Select position…</MenuItem>
              {positions.map((p) => (
                <MenuItem key={p.id} value={String(p.id)}>
                  {p.name}
                </MenuItem>
              ))}
            </TextField>
          )}

          {form.targetType === 'USER' && (
            <Autocomplete
              fullWidth
              sx={{ mb: 2 }}
              options={personnel}
              getOptionLabel={(p) => `${p.fullName}${p.branch ? ` (${p.branch.branchName})` : ''}`}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              value={personnel.find((p) => String(p.id) === form.targetRefId) ?? null}
              onChange={(_e, value) => handleTargetRefChange(value ? String(value.id) : '')}
              renderInput={(params) => <TextField {...params} label="Personnel" placeholder="Search personnel…" required />}
            />
          )}

          {form.targetType === 'ORGANIZATION' && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              This will target every active user in the organization.
            </Typography>
          )}

          {showBranchField && (
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Branch Concerned"
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              disabled={form.targetType === 'BRANCH'}
              required
            >
              <MenuItem value="">Select branch…</MenuItem>
              {branches.map((branch) => (
                <MenuItem key={branch.id} value={String(branch.id)}>
                  {branch.branchName}
                </MenuItem>
              ))}
            </TextField>
          )}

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
            label="Recommendation (optional)"
            value={form.recommendation}
            onChange={(e) => setForm({ ...form, recommendation: e.target.value })}
          />
          <TextField
            select
            fullWidth
            sx={{ mb: 3 }}
            label="Tag with Policy"
            value={form.policyId}
            onChange={(e) => setForm({ ...form, policyId: e.target.value })}
            required
          >
            <MenuItem value="">Select policy…</MenuItem>
            {policies.map((policy) => (
              <MenuItem key={policy.id} value={String(policy.id)}>
                {policy.title}
              </MenuItem>
            ))}
          </TextField>

          {!isTeamOfficer && (
            <>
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
            </>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            The assigned officer sets the deadline after the finding is created.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Saving…' : 'Create Finding'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
