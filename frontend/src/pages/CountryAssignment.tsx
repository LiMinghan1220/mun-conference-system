import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { conferencesAPI, committeesAPI, countriesAPI, registrationsAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, Trash2 } from 'lucide-react'

export default function CountryAssignment() {
  const { isAdminOrSecretariat } = useAuth()
  const [assignments, setAssignments] = useState<any[]>([])
  const [conferences, setConferences] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filterConf, setFilterConf] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ registration_id: '', committee_id: '', country_id: '', country_name: '' })
  const [acceptedRegs, setAcceptedRegs] = useState<any[]>([])
  const [committees, setCommittees] = useState<any[]>([])
  const [availableCountries, setAvailableCountries] = useState<any[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  const fetchAssignments = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '50' }
    if (filterConf) params.conference_id = filterConf
    countriesAPI.getAssignments(params)
      .then(res => { setAssignments(res.data.assignments || []); setTotal(res.data.assignments?.length || 0) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchAssignments() }, [page, filterConf])
  useEffect(() => {
    conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {})
  }, [])

  const onAddClick = async () => {
    if (!filterConf) { alert('请先选择会议'); return }
    try {
      const [regRes, cmRes] = await Promise.all([
        registrationsAPI.list({ conference_id: filterConf, status: 'accepted', limit: '200' }),
        committeesAPI.list({ conference_id: filterConf }),
      ])
      setAcceptedRegs(regRes.data.registrations || [])
      setCommittees(cmRes.data.committees || [])
      setShowModal(true)
    } catch { alert('加载数据失败') }
  }

  const onCmChange = async (cmId: string) => {
    setForm({ ...form, committee_id: cmId })
    if (cmId) {
      try {
        const res = await committeesAPI.get(Number(cmId))
        setAvailableCountries((res.data.committee.countries || []).filter((c: any) => !c.is_assigned))
      } catch { /* ignore */ }
    }
  }

  const handleAssign = async () => {
    if (!form.registration_id || !form.committee_id || !form.country_name) {
      alert('请填写完整信息'); return
    }
    try {
      await countriesAPI.assign(form as any)
      setShowModal(false)
      setForm({ registration_id: '', committee_id: '', country_id: '', country_name: '' })
      fetchAssignments()
    } catch (err: any) { alert(err.response?.data?.error || '分配失败') }
  }

  const handleUnassign = async (id: number) => {
    if (!confirm('确定取消此分配？')) return
    try { await countriesAPI.unassign(id); fetchAssignments() } catch { /* ignore */ }
  }

  const columns = [
    { key: 'conference_name', label: '会议' },
    { key: 'committee_name', label: '委员会' },
    {
      key: 'country', label: '国家',
      render: (row: any) => <span className="font-medium">{row.flag_emoji && <span className="mr-1">{row.flag_emoji}</span>}{row.country_name}</span>,
    },
    {
      key: 'delegate', label: '代表',
      render: (row: any) => <span>{row.delegate_name || '未分配'} {row.username && <span className="text-xs text-text-tertiary">({row.username})</span>}</span>,
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => isAdminOrSecretariat ? (
        <button onClick={() => handleUnassign(row.id)} className="p-2 rounded-xl hover:bg-surface text-danger hover:text-danger transition-all duration-150"><Trash2 className="w-[18px] h-[18px]" /></button>
      ) : null,
    },
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">国家分配管理</h1>
        {isAdminOrSecretariat && (
          <button onClick={onAddClick} className="inline-flex items-center gap-2 btn-primary">
            <Plus className="w-[18px] h-[18px]" /> 分配国家
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <select value={filterConf} onChange={e => { setFilterConf(e.target.value); setPage(1); }} className="select w-auto">
          <option value="">选择会议</option>
          {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={assignments} total={total} page={page} limit={50} onPageChange={setPage} loading={loading} emptyText="暂无分配记录" />

      <Modal open={showModal} onClose={() => setShowModal(false)} title="分配国家" size="lg">
        <div className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择代表 (已录取)</label>
            <select value={form.registration_id} onChange={e => setForm({ ...form, registration_id: e.target.value })} className="select">
              <option value="">请选择...</option>
              {acceptedRegs.map(r => <option key={r.id} value={r.id}>{r.real_name} ({r.institution || '-'})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择委员会</label>
            <select value={form.committee_id} onChange={e => onCmChange(e.target.value)} className="select">
              <option value="">请选择...</option>
              {committees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择国家</label>
            <select value={form.country_id} onChange={e => {
              const c = availableCountries.find((c: any) => String(c.country_id) === e.target.value)
              setForm({ ...form, country_id: e.target.value, country_name: c?.country_name || '' })
            }} className="select">
              <option value="">请选择...</option>
              {availableCountries.map((c: any) => <option key={c.id} value={c.country_id}>{c.flag_emoji} {c.country_name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleAssign} className="btn-primary">分配</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
