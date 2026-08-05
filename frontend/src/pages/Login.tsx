import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBCardTitle, MDBContainer, MDBInput } from 'mdb-react-ui-kit'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch {
      setError('Invalid email or password')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <MDBContainer className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <MDBCard style={{ width: 380 }}>
        <MDBCardBody>
          <MDBCardTitle className="mb-3">GRC System Login</MDBCardTitle>
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <MDBInput
              className="mb-3"
              type="email"
              label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <MDBInput
              className="mb-3"
              type="password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <MDBBtn type="submit" className="w-100" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </MDBBtn>
          </form>
        </MDBCardBody>
      </MDBCard>
    </MDBContainer>
  )
}
