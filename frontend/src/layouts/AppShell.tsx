import { AppBar, Box, Drawer, Toolbar } from '@mui/material'
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

const DRAWER_WIDTH = 240

interface NavItem {
  to: string
  label: string
  permission?: string | string[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/policies', label: 'Policies', permission: 'policies.view' },
  {
    to: '/findings',
    label: 'Findings',
    permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'],
  },
  { to: '/users', label: 'Users', permission: 'users.manage' },
  { to: '/departments', label: 'Departments', permission: 'users.manage' },
  { to: '/branches', label: 'Branches', permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', permission: 'system.admin' },
]

function hasNavPermission(item: NavItem, permissions: string[]): boolean {
  if (!item.permission) return true
  const required = Array.isArray(item.permission) ? item.permission : [item.permission]
  return required.some((key) => permissions.includes(key))
}

export function AppShell() {
  const { permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        <Toolbar sx={{ fontWeight: 700, fontSize: '1.25rem' }}>GRC System</Toolbar>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, px: 1 }}>
          {visibleItems.map((item) => (
            <Box
              key={item.to}
              component={NavLink}
              to={item.to}
              sx={{
                display: 'block',
                px: 2,
                py: 1,
                borderRadius: 1,
                color: 'text.primary',
                textDecoration: 'none',
                '&.active': { bgcolor: 'action.selected', fontWeight: 600 },
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              {item.label}
            </Box>
          ))}
        </Box>
      </Drawer>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar position="static" color="default" elevation={1}>
          <Toolbar sx={{ justifyContent: 'flex-end' }}>
            <UserMenu />
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: 3 }}>
          <Outlet />
        </Box>
        <Box
          component="footer"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            px: 3,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
            fontSize: '0.85rem',
            color: 'text.secondary',
          }}
        >
          <span>© 2026 RBT Bank — GRC System</span>
          <span>v0.1.0</span>
          <Box component="a" href="mailto:support@rbtbank.com" sx={{ color: 'primary.main' }}>
            Support
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
