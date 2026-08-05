import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput } from 'mdb-react-ui-kit'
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
    <div>
      <PageHeader title="Change Password" subtitle="Update the password for your account" />
      <MDBCard style={{ maxWidth: 480 }}>
        <MDBCardBody>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success" role="alert">
              Password changed successfully.
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <MDBInput
              className="mb-3"
              type="password"
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <MDBBtn type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change password'}
            </MDBBtn>
          </form>
        </MDBCardBody>
      </MDBCard>
    </div>
  )
}
