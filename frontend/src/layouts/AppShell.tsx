import { useState, type ComponentType, type ReactNode } from 'react'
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
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined'
import { NavLink, Outlet } from 'react-router-dom'
import bankLogo from '../assets/logos.png'
import { FooterCredit } from '../components/Footer'
import { NotificationBell } from '../components/NotificationBell'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../lib/auth-context'

const EXPANDED_WIDTH = 240
const COLLAPSED_WIDTH = 72
const SIDEBAR_ROLE = 'Admin'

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

function Brand({ compact = false, large = false }: { compact?: boolean; large?: boolean }) {
  const boxSize = large ? 56 : 40
  const titleSize = large ? '1.15rem' : '0.85rem'
  const subtitleSize = large ? '0.72rem' : '0.6rem'

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: large ? 1.75 : 1.25 }}>
      <Box
        component="img"
        src={bankLogo}
        alt="RBT Bank"
        sx={{
          width: boxSize,
          height: boxSize,
          flexShrink: 0,
          objectFit: 'contain',
          borderRadius: '50%',
          border: '1px solid #fff',
        }}
      />
      {!compact && (
        <Box sx={{ overflow: 'hidden' }}>
          <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: titleSize, lineHeight: 1.2 }}>
            GRC System
          </Typography>
          {!large && (
            <Typography
              sx={{
                color: '#9fb2cf',
                fontSize: subtitleSize,
                fontWeight: 400,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              RBT Bank
            </Typography>
          )}
        </Box>
      )}
    </Box>
  )
}

function AppFooter() {
  return (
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <FooterCredit />
        <span>v0.1.0</span>
      </Box>
    </Box>
  )
}

function ContentArea({ children, centered = false }: { children: ReactNode; centered?: boolean }) {
  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
      <Box component="main" sx={{ flex: 1, p: 3, overflowY: 'auto', minHeight: 0 }}>
        {centered ? <Box sx={{ maxWidth: 1400, mx: 'auto' }}>{children}</Box> : children}
      </Box>
      <AppFooter />
    </Box>
  )
}

function SidebarShell({ visibleItems }: { visibleItems: NavItem[] }) {
  const [collapsed, setCollapsed] = useState(false)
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
          <Brand compact={collapsed} />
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <NotificationBell />
              <UserMenu />
            </Box>
          </Toolbar>
        </AppBar>
        <ContentArea>
          <Outlet />
        </ContentArea>
      </Box>
    </Box>
  )
}

function TopNavShell({ visibleItems }: { visibleItems: NavItem[] }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{
          background: 'linear-gradient(90deg, #0b1f3a, #0d2445)',
          borderBottom: '2px solid #c9a227',
        }}
      >
        <Toolbar sx={{ gap: 4, py: 2, minHeight: { xs: 88, sm: 96 }, flexWrap: 'wrap' }}>
          <Brand large />
          <Box component="nav" sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1 }}>
            {visibleItems.map((item) => {
              const Icon = item.icon
              return (
                <Box
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    pl: 2.25,
                    pr: 3.5,
                    py: 1.25,
                    borderRadius: 1.5,
                    color: '#9fb2cf',
                    textDecoration: 'none',
                    '&.active': {
                      color: '#fff',
                      fontWeight: 600,
                      bgcolor: 'rgba(201, 162, 39, 0.14)',
                      '& .MuiSvgIcon-root': { color: '#e8c765' },
                    },
                    '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.06)' },
                  }}
                >
                  <Icon sx={{ fontSize: 24, flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '1rem', whiteSpace: 'nowrap' }}>{item.label}</Typography>
                </Box>
              )
            })}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <NotificationBell />
            <UserMenu />
          </Box>
        </Toolbar>
      </AppBar>
      <ContentArea centered>
        <Outlet />
      </ContentArea>
    </Box>
  )
}

export function AppShell() {
  const { user, permissions } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => hasNavPermission(item, permissions))
  const isSidebarRole = user?.role.name === SIDEBAR_ROLE

  return isSidebarRole ? <SidebarShell visibleItems={visibleItems} /> : <TopNavShell visibleItems={visibleItems} />
}
