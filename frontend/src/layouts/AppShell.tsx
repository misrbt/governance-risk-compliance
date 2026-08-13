import { useState, type ComponentType } from 'react'
import { AppBar, Box, Drawer, IconButton, Toolbar, Tooltip, Typography, type SvgIconProps } from '@mui/material'
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined'
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined'
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined'
import ChevronLeftOutlinedIcon from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined'
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined'
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

const EXPANDED_WIDTH = 240
const COLLAPSED_WIDTH = 72

interface NavItem {
  to: string
  label: string
  icon: ComponentType<SvgIconProps>
  permission?: string | string[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: DashboardOutlinedIcon },
  { to: '/policies', label: 'Policies', icon: DescriptionOutlinedIcon, permission: 'policies.view' },
  {
    to: '/findings',
    label: 'Findings',
    icon: ReportProblemOutlinedIcon,
    permission: ['findings.view.audit', 'findings.view.compliance', 'findings.submit_response'],
  },
  { to: '/users', label: 'Users', icon: PeopleAltOutlinedIcon, permission: 'users.manage' },
  { to: '/departments', label: 'Departments', icon: ApartmentOutlinedIcon, permission: 'users.manage' },
  { to: '/positions', label: 'Positions', icon: WorkOutlineOutlinedIcon, permission: 'users.manage' },
  { to: '/branches', label: 'Branches', icon: AccountBalanceOutlinedIcon, permission: 'branches.manage' },
  { to: '/roles', label: 'Roles & Permissions', icon: AdminPanelSettingsOutlinedIcon, permission: 'system.admin' },
]

function hasNavPermission(item: NavItem, permissions: string[]): boolean {
  if (!item.permission) return true
  const required = Array.isArray(item.permission) ? item.permission : [item.permission]
  return required.some((key) => permissions.includes(key))
}

export function AppShell() {
  const { permissions } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))
  const drawerWidth = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          whiteSpace: 'nowrap',
          transition: (theme) => theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            overflowX: 'hidden',
            background: 'linear-gradient(180deg, #0b1f3a, #0d2445)',
            borderRight: 'none',
            transition: (theme) =>
              theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
          },
        }}
      >
        <Toolbar
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            px: 2,
            justifyContent: collapsed ? 'center' : 'flex-start',
          }}
        >
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1.5,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: '#132a4d',
              border: '1px solid rgba(201, 162, 39, 0.35)',
            }}
          >
            <ShieldOutlinedIcon sx={{ fontSize: 18, color: '#c9a227' }} />
          </Box>
          {!collapsed && (
            <Box sx={{ overflow: 'hidden' }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.2 }}>
                GRC System
              </Typography>
              <Typography
                sx={{
                  color: '#9fb2cf',
                  fontSize: '0.6rem',
                  fontWeight: 400,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                RBT Bank
              </Typography>
            </Box>
          )}
        </Toolbar>
        <Box component="nav" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, px: 1.25, mt: 1 }}>
          {visibleItems.map((item) => {
            const Icon = item.icon
            const link = (
              <Box
                key={item.to}
                component={NavLink}
                to={item.to}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  px: collapsed ? 1.25 : 1.5,
                  py: 1.1,
                  borderRadius: 1.5,
                  position: 'relative',
                  color: '#9fb2cf',
                  textDecoration: 'none',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  '&.active': {
                    color: '#fff',
                    fontWeight: 600,
                    bgcolor: 'rgba(201, 162, 39, 0.12)',
                    '& .MuiSvgIcon-root': { color: '#e8c765' },
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      left: -10,
                      top: 6,
                      bottom: 6,
                      width: 3,
                      borderRadius: '0 3px 3px 0',
                      bgcolor: '#c9a227',
                    },
                  },
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
                }}
              >
                <Icon sx={{ fontSize: 20, flexShrink: 0 }} />
                {!collapsed && <Typography sx={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{item.label}</Typography>}
              </Box>
            )
            return collapsed ? (
              <Tooltip key={item.to} title={item.label} placement="right">
                {link}
              </Tooltip>
            ) : (
              link
            )
          })}
        </Box>
      </Drawer>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        <AppBar
          position="static"
          elevation={0}
          sx={{
            background: 'linear-gradient(90deg, #0b1f3a, #0d2445)',
            borderBottom: '2px solid #c9a227',
          }}
        >
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <IconButton
              onClick={() => setCollapsed((prev) => !prev)}
              size="small"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              sx={{ color: '#e8c765', '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' } }}
            >
              {collapsed ? <ChevronRightOutlinedIcon /> : <ChevronLeftOutlinedIcon />}
            </IconButton>
            <UserMenu />
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: 3, overflowY: 'auto', minHeight: 0 }}>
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
        </Box>
      </Box>
    </Box>
  )
}
