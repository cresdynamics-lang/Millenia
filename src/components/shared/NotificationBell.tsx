import { useState } from 'react'
import { Bell } from 'lucide-react'
import { mockNotifications } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'
import { cn } from '@/lib/utils'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState(mockNotifications)

  const unread = notifications.filter((n) => !n.read).length

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  return (
    <div className="relative">
      <button
        className="neu-nav-item relative rounded-xl p-2"
        onClick={() => setOpen(!open)}
      >
        <Bell className="h-5 w-5 text-neutral-600" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white shadow-sm">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="neu-dropdown right-0">
            <div className="flex items-center justify-between px-4 py-3 neu-inset-sm rounded-none border-0">
              <span className="text-sm font-semibold">Notifications</span>
              {unread > 0 && (
                <button className="text-xs font-medium text-primary hover:underline" onClick={markAllRead}>
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'border-b border-white/40 px-4 py-3 last:border-0',
                    !n.read && 'bg-primary/5',
                  )}
                >
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="text-xs text-neutral-500">{n.message}</p>
                  <p className="mt-1 text-xs text-neutral-400">{formatDate(n.createdAt, 'dd MMM HH:mm')}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
