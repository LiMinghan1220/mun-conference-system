import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { registrationsAPI, conferencesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import { Trash2, Eye } from 'lucide-react'

const statusMap: Record<string, { label: string; color: string }> = {
  pending: { label: '待审核', color: 'bg-yellow-100 text-yellow-800' },
  academic_test: { label: '学测中', color: 'bg-blue-100 text-blue-800' },
  under_review: { label: '审核中', color: 'bg-purple-100 text-purple-800' },
  accepted: { label: '已录取', color: 'bg-green-100 text-green-800' },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-800' },
  waitlisted: { label: '候补', color: 'bg-orange-100 text-orange-800' },
  cancelled: { label: '已取消', color: 'bg-gray-100 text-gray-800' },
}

const badgeStatusMap: Record<string, string> = {
  pending: 'badge badge-orange',
  academic_test: 'badge badge-blue',
  under_review: 'badge badge-purple',
  accepted: 'badge badge-green',
  rejected: 'badge badge-red',
  waitlisted: 'badge badge-orange',
  cancelled: 'badge badge-gray',
}

export default function RegistrationList() {
  const { isAdminOrSecretariat } = useAuth()
  const [registrations, setRegistrations] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [conferences, setConferences] = useState<any[]>([])
  const [filterStatus, setFilterStatus] = useState('')
  const [filterConf, setFilterConf] = useState('')
  const [searchText, setSearchText] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const searchTimer = useRef<ReturnType<typeof setTimeout>>()
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '20' }
    if (filterStatus) params.status = filterStatus
    if (filterConf) params.conference_id = filterConf
    if (debouncedSearch) params.search = debouncedSearch
    registrationsAPI.list(params)
      .then(res => { setRegistrations(res.data.registrations); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [page, filterStatus, filterConf, debouncedSearch])
  useEffect(() => { conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {}) }, [])

  const columns = [
    { key: 'id', label: 'ID', className: 'w-14' },
    {
      key: 'delegate', label: '代表',
      render: (row: any) => (
        <button onClick={() => navigate(`/dashboard/registrations/${row.id}`)} className="text-accent hover:text-accent text-left max-w-[200px]">
          <div className="font-medium truncate">{row.real_name}</div>
          <div className="text-xs text-text-tertiary truncate">{row.username}</div>
        </button>
      ),
    },
    { key: 'institution', label: '院校' },
    { key: 'conference_name', label: '会议' },
    {
      key: 'status', label: '状态',
      render: (row: any) => (
        <span className={badgeStatusMap[row.status] || 'badge badge-gray'}>
          {statusMap[row.status]?.label || row.status}
        </span>
      ),
    },
    {
      key: 'assignments', label: '分配',
      render: (row: any) => (
        <span className="text-xs text-text-secondary">
          {row.country_assignments?.length > 0
            ? row.country_assignments.slice(0, 3).map((a: any) => a.country_name).join('、') + (row.country_assignments.length > 3 ? ` +${row.country_assignments.length - 3}` : '')
            : '-'}
        </span>
      ),
    },
    {
      key: 'tests', label: '学测',
      render: (row: any) => (
        <span className="text-xs text-text-secondary">
          {row.academic_tests?.length > 0
            ? row.academic_tests.map((t: any) => `${t.committee_name || ''}: ${t.total_score || 0}/${t.max_score || 0} (${t.status})`).join(', ')
            : '未分配'}
        </span>
      ),
    },
    {
      key: 'date', label: '提交时间',
      render: (row: any) => <span className="text-xs text-text-secondary">{row.submitted_at ? new Date(row.submitted_at).toLocaleDateString() : '-'}</span>,
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => (
        <button onClick={() => navigate(`/dashboard/registrations/${row.id}`)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150">
          <Eye className="w-[18px] h-[18px]" />
        </button>
      ),
    },
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">报名管理</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text" value={searchText} onChange={e => { setSearchText(e.target.value); setPage(1); clearTimeout(searchTimer.current); searchTimer.current = setTimeout(() => setDebouncedSearch(e.target.value), 300); }}
          placeholder="搜索代表姓名/用户名..."
          className="input w-64"
        />
        <select value={filterConf} onChange={e => { setFilterConf(e.target.value); setPage(1); }} className="select w-auto">
          <option value="">全部会议</option>
          {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }} className="select w-auto">
          <option value="">全部状态</option>
          {Object.entries(statusMap).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={registrations} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无报名记录" />
    </div>
  )
}
