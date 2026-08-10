import { useState, type MouseEvent } from 'react'
import { Avatar, Box, ButtonBase, Menu, MenuItem, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  if (!user) {
    return null
  }

  async function handleLogout(): Promise<void> {
    setAnchorEl(null)
    await logout()
    navigate('/login', { replace: true })
  }

  function handleChangePassword(): void {
    setAnchorEl(null)
    navigate('/change-password')
  }

  return (
    <Box>
      <ButtonBase
        onClick={(e: MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          borderRadius: 1,
          px: 1,
          py: 0.5,
          '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
        }}
      >
        <Avatar
          sx={{
            width: 36,
            height: 36,
            fontSize: '0.85rem',
            bgcolor: '#c9a227',
            color: '#0b1f3a',
            border: '1px solid rgba(255, 255, 255, 0.2)',
          }}
        >
          {getInitials(user.fullName)}
        </Avatar>
        <Box sx={{ textAlign: 'left' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2, color: '#fff' }}>
            {user.fullName}
          </Typography>
          <Typography variant="caption" sx={{ lineHeight: 1.2, display: 'block', color: '#9fb2cf' }}>
            {user.role.name}
          </Typography>
        </Box>
      </ButtonBase>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem onClick={handleChangePassword}>Change Password</MenuItem>
        <MenuItem onClick={() => void handleLogout()}>Logout</MenuItem>
      </Menu>
    </Box>
  )
}
