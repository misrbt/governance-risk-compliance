import { useEffect, useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, Typography } from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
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

export function PolicyForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showSuccess } = useToast()

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [form, setForm] = useState<PolicyFormState>(emptyPolicyForm)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadReferenceData(): Promise<void> {
      const [departmentsRes, branchesRes, policyRes] = await Promise.all([
        api.get<DepartmentOption[]>('/api/departments'),
        api.get<BranchOption[]>('/api/branches'),
        api.get<Policy>(`/api/policies/${id}`),
      ])
      setDepartments(departmentsRes.data)
      setBranches(branchesRes.data)

      const data = policyRes.data
      setForm({
        title: data.title,
        descriptionMode: data.descriptionImageUrl ? 'IMAGE' : 'TEXT',
        description: data.description ?? '',
        descriptionImageFile: null,
        existingDescriptionImageUrl: data.descriptionImageUrl
          ? `${import.meta.env.VITE_API_URL}/api/policies/${id}/description-image`
          : null,
        type: data.type,
        category: data.category ?? '',
        memoNumber: data.memoNumber ?? '',
        memoDate: data.memoDate ? data.memoDate.slice(0, 10) : '',
        publishDate: data.publishDate ? data.publishDate.slice(0, 10) : '',
        targetScope: data.targetScope,
        targetDepartmentIds: data.targets.filter((t) => t.department).map((t) => t.department!.id),
        targetBranchIds: data.targets.filter((t) => t.branch).map((t) => t.branch!.id),
      })
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after awaits inside loadReferenceData(), not synchronously in the effect body.
    void loadReferenceData()
  }, [id])

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)

    const descriptionMissing =
      form.descriptionMode === 'TEXT'
        ? form.description.trim().length === 0
        : !form.descriptionImageFile && !form.existingDescriptionImageUrl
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
      await api.patch(`/api/policies/${id}`, payload)

      if (form.descriptionMode === 'IMAGE' && form.descriptionImageFile) {
        const imageForm = new FormData()
        imageForm.append('image', form.descriptionImageFile)
        await api.post(`/api/policies/${id}/description-image`, imageForm)
      } else if (form.descriptionMode === 'TEXT' && form.existingDescriptionImageUrl) {
        await api.delete(`/api/policies/${id}/description-image`)
      }

      showSuccess('Policy updated successfully')
      navigate(`/policies/${id}`)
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
      <PageHeader title="Edit Policy Draft" />
      <Card elevation={0} sx={{ maxWidth: 720, borderRadius: 3, boxShadow: '0 1px 3px rgba(11, 31, 58, 0.08)' }}>
        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box component="form" onSubmit={(e) => void handleSubmit(e)}>
            <PolicyFormFields form={form} setForm={setForm} departments={departments} branches={branches} />

            <Box sx={{ display: 'flex', gap: 1, mt: 3 }}>
              <Button type="submit" variant="contained" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save draft'}
              </Button>
              <Button onClick={() => navigate(-1)}>Cancel</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
