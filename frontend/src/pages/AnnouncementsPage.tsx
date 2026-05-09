import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { announcementsAPI, conferencesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, Trash2, Pin } from 'lucide-react'

export default function AnnouncementsPage() {
  const { isChairOrAbove } = useAuth()
  const [announcements, setAnnouncements] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [conferences, setConferences] = useState<any[]>([])
  const [filterConf, setFilterConf] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ conference_id: '', title: '', content: '', is_pinned: false })
  const canManage = isChairOrAbove

  const fetchData = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '20' }
    if (filterConf) params.conference_id = filterConf
    announcementsAPI.list(params)
      .then(res => { setAnnouncements(res.data.announcements); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [page, filterConf])
  useEffect(() => { conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {}) }, [])

  const handleCreate = async () => {
    if (!form.conference_id || !form.title || !form.content) {
      alert('请填写完整信息'); return
    }
    try {
      await announcementsAPI.create({ ...form, is_pinned: form.is_pinned ? 1 : 0 })
      setShowModal(false)
      setForm({ conference_id: '', title: '', content: '', is_pinned: false })
      fetchData()
    } catch (err: any) { alert(err.response?.data?.error || '创建失败') }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此公告？')) return
    try { await announcementsAPI.delete(id); fetchData() } catch { /* ignore */ }
  }

  const columns = [
    {
      key: 'title', label: '标题',
      render: (row: any) => (
        <div>
          <div className="font-medium text-sm inline-flex items-center gap-1">
            {row.is_pinned ? <Pin className="w-3.5 h-3.5 text-danger" /> : null}
            {row.title}
          </div>
          <div className="text-xs text-text-tertiary mt-0.5 line-clamp-1">{row.content?.substring(0, 100)}</div>
        </div>
      ),
    },
    { key: 'conference_name', label: '会议' },
    { key: 'creator_name', label: '发布者' },
    {
      key: 'created_at', label: '发布时间',
      render: (row: any) => <span className="text-xs text-text-secondary">{new Date(row.created_at).toLocaleString()}</span>,
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => canManage ? (
        <button onClick={() => handleDelete(row.id)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150"><Trash2 className="w-[18px] h-[18px]" /></button>
      ) : null,
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">公告管理</h1>
        {canManage && (
          <button onClick={() => { setForm({ conference_id: filterConf, title: '', content: '', is_pinned: false }); setShowModal(true); }}
            className="btn-primary inline-flex items-center gap-2">
            <Plus className="w-[15px] h-[15px]" /> 发布公告
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <select value={filterConf} onChange={e => { setFilterConf(e.target.value); setPage(1); }} className="select">
          <option value="">全部会议</option>
          {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={announcements} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无公告" />

      <Modal open={showModal} onClose={() => setShowModal(false)} title="发布公告" size="lg">
        <div className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">所属会议 *</label>
            <select value={form.conference_id} onChange={e => setForm({ ...form, conference_id: e.target.value })} className="select w-full">
              <option value="">请选择...</option>
              {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">标题 *</label>
            <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input w-full" />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">内容 *</label>
            <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} rows={6} className="textarea w-full" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="pin" checked={form.is_pinned} onChange={e => setForm({ ...form, is_pinned: e.target.checked })} className="w-4 h-4 text-accent" />
            <label htmlFor="pin" className="text-sm text-text">置顶公告</label>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-black/5">
            <button onClick={() => setShowModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleCreate} className="btn-primary">发布</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
