import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { getApiErrorMessage } from '../../lib/getApiErrorMessage'
import { useToast } from '../../lib/ToastContext'
import { PolicyFormFields } from './PolicyFormFields'
import { emptyPolicyForm, type PolicyFormState } from './policyFormState'
import type { Policy } from './types'

interface DepartmentOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
}

interface PolicyCreateModalProps {
  open: boolean
  onClose: () => void
}

export function PolicyCreateModal({ open, onClose }: PolicyCreateModalProps) {
  const navigate = useNavigate()
  const { showSuccess } = useToast()

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [form, setForm] = useState<PolicyFormState>(emptyPolicyForm)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(emptyPolicyForm)
    setError(null)

    async function loadReferenceData(): Promise<void> {
      const [departmentsRes, branchesRes] = await Promise.all([
        api.get<DepartmentOption[]>('/api/departments'),
        api.get<BranchOption[]>('/api/branches'),
      ])
      setDepartments(departmentsRes.data)
      setBranches(branchesRes.data)
    }
    void loadReferenceData()
  }, [open])

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    const descriptionMissing =
      form.descriptionMode === 'TEXT' ? form.description.trim().length === 0 : !form.descriptionImageFile
    if (descriptionMissing) {
      setError(form.descriptionMode === 'TEXT' ? 'Description is required' : 'A description image is required')
      return
    }

    setSubmitting(true)

    const payload = {
      title: form.title,
      description: form.descriptionMode === 'TEXT' ? form.description : null,
      type: form.type,
      category: form.category || undefined,
      memoNumber: form.memoNumber,
      memoDate: form.memoDate,
      publishDate: form.publishDate,
      targetScope: form.targetScope,
      targetDepartmentIds: form.targetScope === 'SPECIFIC' ? form.targetDepartmentIds : undefined,
      targetBranchIds: form.targetScope === 'SPECIFIC' ? form.targetBranchIds : undefined,
    }

    try {
      const { data } = await api.post<Policy>('/api/policies', payload)
      if (form.descriptionMode === 'IMAGE' && form.descriptionImageFile) {
        const imageForm = new FormData()
        imageForm.append('image', form.descriptionImageFile)
        await api.post(`/api/policies/${data.id}/description-image`, imageForm)
      }
      showSuccess('Policy created successfully')
      onClose()
      navigate(`/policies/${data.id}`)
    } catch (err: unknown) {
      setError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        New Policy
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
          <PolicyFormFields form={form} setForm={setForm} departments={departments} branches={branches} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            You can attach documents and publish once the draft is saved.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save draft'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
