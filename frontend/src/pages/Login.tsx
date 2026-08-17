import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, IconButton, InputAdornment, TextField, Typography } from '@mui/material'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import { useNavigate } from 'react-router-dom'
import { FooterCredit } from '../components/Footer'
import { useAuth } from '../lib/auth-context'
import { FadeIn } from '../lib/motion/FadeIn'

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Box
        sx={{
          display: { xs: 'none', lg: 'flex' },
          flexDirection: 'column',
          justifyContent: 'center',
          flexGrow: 1,
          p: 5,
          color: '#ffffff',
          bgcolor: 'primary.dark',
        }}
      >
        <Typography variant="h3" sx={{ maxWidth: 480, mb: 2 }}>
          Governance, Risk &amp; Compliance System
        </Typography>
        <Typography sx={{ maxWidth: 440, color: 'rgba(255,255,255,0.75)' }}>
          Securely manage governance, risk, compliance, audits, and internal controls from one centralized platform.
        </Typography>
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flexGrow: 1,
          p: 4,
          bgcolor: '#ffffff',
        }}
      >
        <FadeIn delayMs={80}>
          <Card sx={{ width: 380, maxWidth: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 0.5 }}>
                Welcome back
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Sign in to access your account
              </Typography>
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}
              <Box component="form" onSubmit={handleSubmit}>
                <FadeIn delayMs={140}>
                  <TextField
                    fullWidth
                    sx={{ mb: 2 }}
                    type="email"
                    label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FadeIn>
                <FadeIn delayMs={200}>
                  <TextField
                    fullWidth
                    sx={{ mb: 2 }}
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    slotProps={{
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              onClick={() => setShowPassword((prev) => !prev)}
                              edge="end"
                              size="small"
                            >
                              {showPassword ? (
                                <VisibilityOffOutlinedIcon fontSize="small" />
                              ) : (
                                <VisibilityOutlinedIcon fontSize="small" />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </FadeIn>
                <Button type="submit" fullWidth variant="contained" disabled={submitting}>
                  {submitting ? 'Signing in…' : 'Sign in'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </FadeIn>
        <Box sx={{ mt: 3 }}>
          <FooterCredit />
        </Box>
      </Box>
    </Box>
  )
}
