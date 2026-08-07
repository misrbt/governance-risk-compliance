import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, TextField } from '@mui/material'
import { PageHeader } from '../components/PageHeader'
import { api } from '../lib/api'
import { getApiErrorMessage } from '../lib/getApiErrorMessage'

export function ChangePassword() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }

    setSubmitting(true)
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword })
      setSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to change password'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box>
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <Card sx={{ maxWidth: 480 }}>
        <CardContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Password changed successfully.
            </Alert>
          )}
          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <TextField
              fullWidth
              sx={{ mb: 2 }}
              type="password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change password'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  )
}
