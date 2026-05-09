import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { notificationsAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import { Bell, CheckCheck } from 'lucide-react'

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)

  const fetchData = () => {
    setLoading(true)
    notificationsAPI.list({ page: String(page), limit: '20' })
      .then(res => {
        setNotifications(res.data.notifications)
        setTotal(res.data.total)
        setUnreadCount(res.data.unreadCount || 0)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [page])

  const markRead = async (id: number) => {
    try { await notificationsAPI.markRead(id); fetchData() } catch { /* ignore */ }
  }

  const markAllRead = async () => {
    try { await notificationsAPI.markAllRead(); fetchData() } catch { /* ignore */ }
  }

  const columns = [
    {
      key: 'content', label: '通知',
      render: (row: any) => (
        <div className={`${!row.is_read ? 'font-semibold' : ''}`}>
          <div className="text-sm text-text">{row.title}</div>
          <div className="text-xs text-text-secondary mt-0.5">{row.content?.substring(0, 120)}</div>
        </div>
      ),
    },
    {
      key: 'type', label: '类型',
      render: (row: any) => (
        <span className="badge badge-gray">
          {{ system: '系统', registration: '报名', assignment: '分配', announcement: '公告', review: '审核', file: '文件' }[row.type] || row.type}
        </span>
      ),
    },
    {
      key: 'created_at', label: '时间',
      render: (row: any) => <span className="text-xs text-text-tertiary">{new Date(row.created_at).toLocaleString()}</span>,
    },
    {
      key: 'status', label: '状态',
      render: (row: any) => (
        <span className={`text-xs ${row.is_read ? 'text-text-tertiary' : 'text-accent font-medium'}`}>
          {row.is_read ? '已读' : '未读'}
        </span>
      ),
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => !row.is_read ? (
        <button onClick={() => markRead(row.id)} className="text-xs text-accent hover:text-accent/80">标记已读</button>
      ) : null,
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">通知中心</h1>
          {unreadCount > 0 && <p className="text-sm text-text-secondary mt-1">{unreadCount} 条未读通知</p>}
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary inline-flex items-center gap-2">
            <CheckCheck className="w-[15px] h-[15px]" /> 全部已读
          </button>
        )}
      </div>

      <DataTable columns={columns} data={notifications} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无通知" />
    </div>
  )
}
