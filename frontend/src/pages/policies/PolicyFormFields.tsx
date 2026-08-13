import { useEffect, useState } from 'react'
import { Box, Button, Checkbox, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import type { PolicyDescriptionMode, PolicyFormState } from './policyFormState'
import type { PolicyTargetScope, PolicyType } from './types'

interface DepartmentOption {
  id: number
  name: string
}

interface BranchOption {
  id: number
  branchName: string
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

interface PolicyFormFieldsProps {
  form: PolicyFormState
  setForm: (updater: (prev: PolicyFormState) => PolicyFormState) => void
  departments: DepartmentOption[]
  branches: BranchOption[]
}

export function PolicyFormFields({ form, setForm, departments, branches }: PolicyFormFieldsProps) {
  const [descriptionImagePreviewUrl, setDescriptionImagePreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!form.descriptionImageFile) {
      setDescriptionImagePreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(form.descriptionImageFile)
    setDescriptionImagePreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [form.descriptionImageFile])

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

  return (
    <>
      <SectionLabel>Basic Information</SectionLabel>
      <TextField
        fullWidth
        sx={{ mb: 2 }}
        label="Title"
        value={form.title}
        onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
        required
      />
      <TextField
        select
        fullWidth
        sx={{ mb: 2 }}
        label="Type"
        value={form.type}
        onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value as PolicyType }))}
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
        onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
      />
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField
          fullWidth
          label="Ref / Memo No."
          value={form.memoNumber}
          onChange={(e) => setForm((prev) => ({ ...prev, memoNumber: e.target.value }))}
          required
        />
        <TextField
          fullWidth
          type="date"
          label="Memo Date"
          slotProps={{ inputLabel: { shrink: true } }}
          value={form.memoDate}
          onChange={(e) => setForm((prev) => ({ ...prev, memoDate: e.target.value }))}
          required
        />
        <TextField
          fullWidth
          type="date"
          label="Publish Date"
          slotProps={{ inputLabel: { shrink: true } }}
          value={form.publishDate}
          onChange={(e) => setForm((prev) => ({ ...prev, publishDate: e.target.value }))}
          required
        />
      </Box>

      <ToggleButtonGroup
        exclusive
        size="small"
        sx={{ mb: 1.5 }}
        value={form.descriptionMode}
        onChange={(_e, next: PolicyDescriptionMode | null) => {
          if (next === null) return
          setForm((prev) => ({ ...prev, descriptionMode: next, descriptionImageFile: null }))
        }}
      >
        <ToggleButton value="TEXT">Text</ToggleButton>
        <ToggleButton value="IMAGE">Image</ToggleButton>
      </ToggleButtonGroup>

      {form.descriptionMode === 'TEXT' ? (
        <TextField
          fullWidth
          multiline
          rows={5}
          sx={{ mb: 3 }}
          label="Description"
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          required
        />
      ) : (
        <Box sx={{ mb: 3, border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
          <Button component="label" size="small" variant="outlined">
            Browse image
            <input
              hidden
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => setForm((prev) => ({ ...prev, descriptionImageFile: e.target.files?.[0] ?? null }))}
            />
          </Button>
          {(descriptionImagePreviewUrl ?? form.existingDescriptionImageUrl) && (
            <Box
              component="img"
              src={descriptionImagePreviewUrl ?? form.existingDescriptionImageUrl ?? undefined}
              alt="Description"
              sx={{
                display: 'block',
                mt: 1.25,
                maxWidth: '100%',
                maxHeight: 220,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
              }}
            />
          )}
        </Box>
      )}

      <SectionLabel>Target Audience</SectionLabel>
      <RadioGroup
        row
        sx={{ mb: 2 }}
        value={form.targetScope}
        onChange={(e) => setForm((prev) => ({ ...prev, targetScope: e.target.value as PolicyTargetScope }))}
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
    </>
  )
}
