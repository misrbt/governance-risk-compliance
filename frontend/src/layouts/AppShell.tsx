import { NavLink, Outlet } from 'react-router-dom'
import { Nav, Navbar, Container } from 'react-bootstrap'
import { useAuth } from '../lib/auth-context'

interface NavItem {
  to: string
  label: string
  permission: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

export function AppShell() {
  const { user, permissions, logout } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => permissions.includes(item.permission))

  return (
    <div className="d-flex" style={{ minHeight: '100vh' }}>
      <div className="bg-dark text-white p-3" style={{ width: 220 }}>
        <div className="fs-5 fw-bold mb-4">GRC System</div>
        <Nav className="flex-column">
          {visibleItems.map((item) => (
            <Nav.Link key={item.to} as={NavLink} to={item.to} className="text-white">
              {item.label}
            </Nav.Link>
          ))}
        </Nav>
      </div>
      <div className="flex-grow-1">
        <Navbar bg="light" className="border-bottom px-3">
          <Container fluid className="justify-content-end">
            <span className="me-3">
              {user?.fullName} ({user?.role.name})
            </span>
            <button className="btn btn-outline-secondary btn-sm" onClick={() => void logout()}>
              Logout
            </button>
          </Container>
        </Navbar>
        <div className="p-4">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
