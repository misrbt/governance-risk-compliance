import { MDBDropdown, MDBDropdownItem, MDBDropdownMenu, MDBDropdownToggle } from 'mdb-react-ui-kit'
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

  if (!user) {
    return null
  }

  async function handleLogout(): Promise<void> {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <MDBDropdown>
      <MDBDropdownToggle tag="button" type="button" className="grc-user-menu-toggle" id="grc-user-menu-toggle">
        <span className="grc-user-menu-avatar">{getInitials(user.fullName)}</span>
        <span className="grc-user-menu-info">
          <span className="grc-user-menu-name">{user.fullName}</span>
          <span className="grc-user-menu-role">{user.role.name}</span>
        </span>
      </MDBDropdownToggle>
      <MDBDropdownMenu responsive="end">
        <MDBDropdownItem link onClick={() => navigate('/change-password')}>
          Change Password
        </MDBDropdownItem>
        <MDBDropdownItem link onClick={() => void handleLogout()}>
          Logout
        </MDBDropdownItem>
      </MDBDropdownMenu>
    </MDBDropdown>
  )
}
