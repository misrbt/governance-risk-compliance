import { useEffect, useState, type MouseEvent } from 'react'
import { Badge, Box, Divider, IconButton, Menu, MenuItem, Typography } from '@mui/material'
import DoneAllOutlinedIcon from '@mui/icons-material/DoneAllOutlined'
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import type { NotificationItem, NotificationsResponse } from '../lib/notifications'

function timeAgo(isoDate: string): string {
  const seconds = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function NotificationBell() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  async function load(): Promise<void> {
    const { data } = await api.get<NotificationsResponse>('/api/notifications')
    setNotifications(data.notifications)
    setUnreadCount(data.unreadCount)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-mount; setState happens after an await inside load(), not synchronously in the effect body.
    void load()
    const interval = setInterval(() => void load(), 5000)
    return () => clearInterval(interval)
  }, [])

  async function handleOpen(notification: NotificationItem): Promise<void> {
    setAnchorEl(null)
    if (!notification.read) {
      await api.post(`/api/notifications/${notification.id}/read`)
      void load()
    }
    if (notification.link) navigate(notification.link)
  }

  async function handleMarkAllRead(): Promise<void> {
    await api.post('/api/notifications/read-all')
    void load()
  }

  return (
    <Box>
      <IconButton
        onClick={(e: MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)}
        size="small"
        aria-label="Notifications"
        sx={{ color: '#e8c765', '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' } }}
      >
        <Badge badgeContent={unreadCount} color="error">
          <NotificationsOutlinedIcon />
        </Badge>
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 340, maxHeight: 420 } } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Notifications
          </Typography>
          {unreadCount > 0 && (
            <IconButton size="small" onClick={() => void handleMarkAllRead()} aria-label="Mark all as read">
              <DoneAllOutlinedIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
        <Divider />
        {notifications.length === 0 && (
          <Box sx={{ px: 2, py: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No notifications yet
            </Typography>
          </Box>
        )}
        {notifications.map((notification) => (
          <MenuItem
            key={notification.id}
            onClick={() => void handleOpen(notification)}
            sx={{
              whiteSpace: 'normal',
              alignItems: 'flex-start',
              gap: 1,
              py: 1.25,
              bgcolor: notification.read ? 'transparent' : '#f0f4ff',
            }}
          >
            <Box
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                mt: 0.75,
                flexShrink: 0,
                bgcolor: notification.read ? 'transparent' : '#4f5fd1',
              }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: notification.read ? 400 : 600 }}>
                {notification.message}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {timeAgo(notification.createdAt)}
              </Typography>
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </Box>
  )
}
