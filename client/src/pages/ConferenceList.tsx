import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { conferencesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, Eye, Edit, Trash2, Globe } from 'lucide-react'

const statusMap: Record<string, string> = { draft: '草稿', open: '开放报名', ongoing: '进行中', finished: '已结束', cancelled: '已取消' }

export default function ConferenceList() {
  const { isAdminOrSecretariat } = useAuth()
  const [conferences, setConferences] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form, setForm] = useState({ name: '', theme: '', description: '', start_date: '', end_date: '', location: '', registration_deadline: '', max_delegates: '', status: 'draft', registration_open: false })
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    conferencesAPI.list({ page: String(page), limit: '20', status: 'all' })
      .then(res => { setConferences(res.data.conferences); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [page])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editing) {
        await conferencesAPI.update(editing.id, form as any)
      } else {
        await conferencesAPI.create(form as any)
      }
      setShowModal(false); setEditing(null)
      setForm({ name: '', theme: '', description: '', start_date: '', end_date: '', location: '', registration_deadline: '', max_delegates: '', status: 'draft' })
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    }
  }

  const handleEdit = (conf: any) => {
    setEditing(conf)
    setForm({ name: conf.name, theme: conf.theme || '', description: conf.description || '', start_date: conf.start_date, end_date: conf.end_date, location: conf.location || '', registration_deadline: conf.registration_deadline || '', max_delegates: conf.max_delegates || '', status: conf.status, registration_open: !!conf.registration_open })
    setShowModal(true)
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此会议？')) return
    try {
      await conferencesAPI.delete(id)
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败')
    }
  }

  const columns = [
    { key: 'id', label: 'ID', className: 'w-16' },
    {
      key: 'name', label: '会议名称',
      render: (row: any) => (
        <button onClick={() => navigate(`/dashboard/conferences/${row.id}`)} className="text-accent hover:text-accent font-medium text-left">
          {row.name}
        </button>
      ),
    },
    { key: 'theme', label: '主题' },
    {
      key: 'date', label: '日期',
      render: (row: any) => <span className="text-sm">{row.start_date} ~ {row.end_date}</span>,
    },
    { key: 'location', label: '地点' },
    {
      key: 'status', label: '状态',
      render: (row: any) => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
          row.status === 'open' ? 'badge badge-green' :
          row.status === 'draft' ? 'badge badge-gray' :
          row.status === 'ongoing' ? 'badge badge-blue' :
          'badge badge-gray'
        }`}>{statusMap[row.status] || row.status}</span>
      ),
    },
    {
      key: 'counts', label: '统计',
      render: (row: any) => <span className="text-xs text-text-secondary">{row.committee_count} 委 · {row.registration_count} 人报名</span>,
    },
    {
      key: 'actions', label: '操作',
      render: (row: any) => isAdminOrSecretariat ? (
        <div className="flex items-center gap-1">
          <button onClick={() => navigate(`/dashboard/conferences/${row.id}`)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150" title="查看"><Eye className="w-[15px] h-[15px]" /></button>
          <button onClick={() => handleEdit(row)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150" title="编辑"><Edit className="w-[15px] h-[15px]" /></button>
          <button onClick={() => handleDelete(row.id)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150" title="删除"><Trash2 className="w-[15px] h-[15px]" /></button>
        </div>
      ) : (
        <button onClick={() => navigate(`/dashboard/conferences/${row.id}`)} className="text-accent hover:text-accent text-sm">查看详情</button>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] sm:text-[28px] font-bold text-text tracking-[-0.02em]">会议管理</h1>
        {isAdminOrSecretariat && (
          <button onClick={() => { setEditing(null); setForm({ name: '', theme: '', description: '', start_date: '', end_date: '', location: '', registration_deadline: '', max_delegates: '', status: 'draft', registration_open: false }); setShowModal(true); }}
            className="inline-flex items-center gap-2 btn-primary">
            <Plus className="w-[18px] h-[18px]" /> 创建会议
          </button>
        )}
      </div>

      <DataTable columns={columns} data={conferences} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无会议" />

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? '编辑会议' : '创建新会议'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">会议名称 *</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required className="input" />
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">主题</label>
              <input type="text" value={form.theme} onChange={e => setForm({ ...form, theme: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">开始日期 *</label>
              <input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} required className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">结束日期 *</label>
              <input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} required className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">地点</label>
              <input type="text" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">报名截止日期</label>
              <input type="date" value={form.registration_deadline} onChange={e => setForm({ ...form, registration_deadline: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">最大代表数</label>
              <input type="number" value={form.max_delegates} onChange={e => setForm({ ...form, max_delegates: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">状态</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="select">
                <option value="draft">草稿</option>
                <option value="open">开放报名</option>
                <option value="ongoing">进行中</option>
                <option value="finished">已结束</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.registration_open}
                  onChange={e => setForm({ ...form, registration_open: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 text-accent focus:ring-accent"
                />
                <span className="text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase">开放报名</span>
              </label>
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">会议描述</label>
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} className="textarea" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">取消</button>
            <button type="submit" className="btn-primary">{editing ? '保存' : '创建'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
