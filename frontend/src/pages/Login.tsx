import { useState, type FormEvent } from 'react'
import { MDBBtn, MDBCard, MDBCardBody, MDBInput } from 'mdb-react-ui-kit'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'
import { FadeIn } from '../lib/motion/FadeIn'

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
    <div
      className="d-flex"
      style={{ minHeight: '100vh', background: 'linear-gradient(135deg, var(--grc-navy) 0%, var(--grc-navy-light) 100%)' }}
    >
      <div className="d-none d-lg-flex flex-column justify-content-center flex-grow-1 p-5" style={{ color: '#ffffff' }}>
        <h1 style={{ fontFamily: 'var(--grc-font-serif)', maxWidth: 480 }}>Governance, Risk &amp; Compliance System</h1>
        <p className="text-white-50" style={{ maxWidth: 440 }}>
          Securely manage governance, risk, compliance, audits, and internal controls from one centralized platform.
        </p>
      </div>
      <div className="d-flex align-items-center justify-content-center flex-grow-1 p-4" style={{ backgroundColor: '#ffffff' }}>
        <FadeIn className="w-100" delayMs={80}>
          <MDBCard style={{ width: 380, maxWidth: '100%' }}>
            <MDBCardBody>
              <h4 className="mb-1" style={{ fontFamily: 'var(--grc-font-serif)' }}>
                Welcome back
              </h4>
              <p className="text-muted mb-3">Sign in to access your account</p>
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}
              <form onSubmit={handleSubmit}>
                <FadeIn delayMs={140}>
                  <MDBInput
                    className="mb-3"
                    type="email"
                    label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FadeIn>
                <FadeIn delayMs={200}>
                  <MDBInput
                    className="mb-3"
                    type="password"
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </FadeIn>
                <MDBBtn type="submit" className="w-100" disabled={submitting}>
                  {submitting ? 'Signing in…' : 'Sign in'}
                </MDBBtn>
              </form>
            </MDBCardBody>
          </MDBCard>
        </FadeIn>
      </div>
    </div>
  )
}
