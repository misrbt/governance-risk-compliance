import { NavLink, Outlet } from 'react-router-dom'
import { Nav } from 'react-bootstrap'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

interface NavItem {
  to: string
  label: string
  permission?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/policies', label: 'Policies', permission: 'policies.view' },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission))

  return (
    <div className="grc-shell">
      <aside className="grc-sidebar">
        <div className="grc-sidebar__brand">GRC System</div>
        <Nav className="flex-column grc-sidebar__nav">
          {visibleItems.map((item) => (
            <Nav.Link key={item.to} as={NavLink} to={item.to} className="grc-sidebar__link">
              {item.label}
            </Nav.Link>
          ))}
        </Nav>
      </aside>
      <div className="grc-main">
        <header className="grc-topbar">
          <UserMenu />
        </header>
        <main className="grc-content">
          <Outlet />
        </main>
        <footer className="grc-footer">
          <span>© 2026 RBT Bank — GRC System</span>
          <span>v0.1.0</span>
          <a href="mailto:support@rbtbank.com" className="grc-footer__support">
            Support
          </a>
        </footer>
      </div>
    </div>
  )
}
