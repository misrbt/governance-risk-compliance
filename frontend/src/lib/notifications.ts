export interface NotificationItem {
  id: number
  type: string
  message: string
  link: string | null
  read: boolean
  createdAt: string
}

export interface NotificationsResponse {
  notifications: NotificationItem[]
  unreadCount: number
}
