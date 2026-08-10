import { useEffect, useState, type FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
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

function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      sx={{
        fontSize: '0.7rem',
        fontWeight: 700,
        color: 'text.secondary',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        mb: 1.5,
      }}
    >
      {children}
    </Typography>
  )
}

export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showSuccess } = useToast()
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
        showSuccess('Policy updated successfully')
        navigate(`/policies/${id}`)
      } else {
        const { data } = await api.post<Policy>('/api/policies', payload)
        showSuccess('Policy created successfully')
        navigate(`/policies/${data.id}`)
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <Box sx={{ p: 5, textAlign: 'center' }}>
        <Typography color="text.secondary">Loading…</Typography>
      </Box>
    )
  }

  return (
    <div>
      <PageHeader title={isEditing ? 'Edit Policy Draft' : 'New Policy'} />
      <Card elevation={0} sx={{ maxWidth: 720, borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <SectionLabel>Basic Information</SectionLabel>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <TextField
              select
              fullWidth
              sx={{ mb: 2 }}
              label="Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PolicyType })}
            >
              <MenuItem value="POLICY">Policy</MenuItem>
              <MenuItem value="MEMORANDUM">Memorandum</MenuItem>
              <MenuItem value="CIRCULAR">Circular</MenuItem>
            </TextField>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label="Category (optional)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <TextField
              fullWidth
              multiline
              rows={5}
              sx={{ mb: 3 }}
              label="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <SectionLabel>Target Audience</SectionLabel>
            <RadioGroup
              row
              sx={{ mb: 2 }}
              value={form.targetScope}
              onChange={(e) => setForm({ ...form, targetScope: e.target.value as PolicyTargetScope })}
            >
              <FormControlLabel value="ALL" control={<Radio />} label="Whole organization" />
              <FormControlLabel value="SPECIFIC" control={<Radio />} label="Specific departments/branches" />
            </RadioGroup>

            {form.targetScope === 'SPECIFIC' && (
              <Box sx={{ display: 'flex', gap: 3, mb: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    Departments
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    {departments.map((department) => (
                      <FormControlLabel
                        key={department.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetDepartmentIds.includes(department.id)}
                            onChange={() => toggleDepartment(department.id)}
                          />
                        }
                        label={department.name}
                      />
                    ))}
                  </Box>
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    Branches
                  </Typography>
                  <Box sx={{ maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    {branches.map((branch) => (
                      <FormControlLabel
                        key={branch.id}
                        sx={{ display: 'flex' }}
                        control={
                          <Checkbox
                            checked={form.targetBranchIds.includes(branch.id)}
                            onChange={() => toggleBranch(branch.id)}
                          />
                        }
                        label={branch.branchName}
                      />
                    ))}
                  </Box>
                </Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1, mt: 3 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
            {!isEditing && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                You can attach documents and publish once the draft is saved.
              </Typography>
            )}
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
