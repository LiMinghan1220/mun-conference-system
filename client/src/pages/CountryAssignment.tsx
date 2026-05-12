import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { conferencesAPI, committeesAPI, countriesAPI, registrationsAPI, usersAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, Trash2, Sparkles } from 'lucide-react'

type AssignMode = 'delegate' | 'chair'

export default function CountryAssignment() {
  const { isAdminOrSecretariat, isChairOrAbove } = useAuth()
  const [assignments, setAssignments] = useState<any[]>([])
  const [conferences, setConferences] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filterConf, setFilterConf] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [assignMode, setAssignMode] = useState<AssignMode>('delegate')
  const [isCustom, setIsCustom] = useState(false)
  const [form, setForm] = useState({ registration_id: '', committee_id: '', country_id: '', country_name: '', user_id: '' })
  const [acceptedRegs, setAcceptedRegs] = useState<any[]>([])
  const [allUsers, setAllUsers] = useState<any[]>([])
  const [committees, setCommittees] = useState<any[]>([])
  const [availableCountries, setAvailableCountries] = useState<any[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const canManage = isChairOrAbove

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
      const [regRes, cmRes, userRes] = await Promise.all([
        registrationsAPI.list({ conference_id: filterConf, limit: '200' }),
        committeesAPI.list({ conference_id: filterConf }),
        isAdminOrSecretariat ? usersAPI.list({}) : Promise.resolve({ data: { users: [] } }),
      ])
      setAcceptedRegs(regRes.data.registrations || [])
      setCommittees(cmRes.data.committees || [])
      setAllUsers((userRes.data?.users || []).filter((u: any) => u.is_active))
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

  const getAssignablePeople = () => {
    if (assignMode === 'chair') return allUsers
    return acceptedRegs
  }

  const handleAssign = async () => {
    if (!form.committee_id || !form.country_name) {
      alert('请填写完整信息'); return
    }

    try {
      if (assignMode === 'chair') {
        if (!form.user_id) { alert('请选择主席'); return }
        await countriesAPI.assignChair({
          user_id: Number(form.user_id),
          committee_id: Number(form.committee_id),
          country_name: form.country_name,
          country_id: isCustom ? undefined : (form.country_id || undefined),
        })
      } else {
        if (!form.registration_id) { alert('请选择代表'); return }
        await countriesAPI.assign({
          registration_id: Number(form.registration_id),
          committee_id: Number(form.committee_id),
          country_name: form.country_name,
          country_id: isCustom ? undefined : (form.country_id || undefined),
        })
      }
      setShowModal(false)
      resetForm()
      fetchAssignments()
    } catch (err: any) { alert(err.response?.data?.error || '分配失败') }
  }

  const handleUnassign = async (id: number) => {
    if (!confirm('确定取消此分配？')) return
    try { await countriesAPI.unassign(id); fetchAssignments() } catch (err: any) { alert(err.response?.data?.error || '取消失败') }
  }

  const resetForm = () => {
    setForm({ registration_id: '', committee_id: '', country_id: '', country_name: '', user_id: '' })
    setIsCustom(false)
    setAssignMode('delegate')
    setAvailableCountries([])
  }

  const roleLabel: Record<string, string> = { admin: '管理员', secretariat: '秘书处', chair: '主席', delegate: '代表' }

  const columns = [
    { key: 'conference_name', label: '会议' },
    { key: 'committee_name', label: '委员会' },
    {
      key: 'country', label: '席位',
      render: (row: any) => (
        <span className="font-medium">
          {row.flag_emoji && <span className="mr-1">{row.flag_emoji}</span>}
          {row.country_name}
          {!row.country_id && <span className="ml-1.5 px-1.5 py-0.5 rounded-md bg-purple/8 text-[10px] font-medium text-purple align-middle">自定义</span>}
        </span>
      ),
    },
    {
      key: 'delegate', label: '分配对象',
      render: (row: any) => (
        <span>
          {row.delegate_name || '未知用户'}
          {row.username && <span className="text-xs text-text-tertiary ml-1">({row.username})</span>}
        </span>
      ),
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => canManage ? (
        <button onClick={() => handleUnassign(row.id)} className="p-2 rounded-xl hover:bg-surface text-danger hover:text-danger transition-all duration-150"><Trash2 className="w-[18px] h-[18px]" /></button>
      ) : null,
    },
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] sm:text-[28px] font-bold text-text tracking-[-0.02em]">席位分配管理</h1>
        {canManage && (
          <button onClick={onAddClick} className="inline-flex items-center gap-2 btn-primary">
            <Plus className="w-[18px] h-[18px]" /> 分配席位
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

      <Modal open={showModal} onClose={() => { setShowModal(false); resetForm(); }} title="分配席位" size="lg">
        <div className="space-y-4">
          {/* Assign mode toggle */}
          <div className="flex gap-2 p-1 bg-surface rounded-xl">
            <button
              onClick={() => { setAssignMode('delegate'); setForm({ ...form, user_id: '' }); }}
              className={`flex-1 py-2 rounded-lg text-[13px] font-medium transition-all duration-200 ${assignMode === 'delegate' ? 'bg-white text-text shadow-sm' : 'text-text-secondary hover:text-text'}`}
            >
              为代表分配
            </button>
            {isAdminOrSecretariat && (
              <button
                onClick={() => { setAssignMode('chair'); setForm({ ...form, registration_id: '' }); }}
                className={`flex-1 py-2 rounded-lg text-[13px] font-medium transition-all duration-200 ${assignMode === 'chair' ? 'bg-white text-text shadow-sm' : 'text-text-secondary hover:text-text'}`}
              >
                为主席分配
              </button>
            )}
          </div>

          {/* Assign to delegate */}
          {assignMode === 'delegate' && (
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择代表</label>
              <select value={form.registration_id} onChange={e => setForm({ ...form, registration_id: e.target.value })} className="select">
                <option value="">请选择...</option>
                {acceptedRegs.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.real_name} ({r.institution || '无院校'}) · {roleLabel[r.role] || r.role}
                    {r.status !== 'accepted' ? ' [待录取]' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Assign to chair (admin only) */}
          {assignMode === 'chair' && (
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择主席</label>
              <select value={form.user_id} onChange={e => setForm({ ...form, user_id: e.target.value })} className="select">
                <option value="">请选择...</option>
                {allUsers.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.real_name} ({u.username}) · {roleLabel[u.role] || u.role}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择委员会</label>
            <select value={form.committee_id} onChange={e => onCmChange(e.target.value)} className="select">
              <option value="">请选择...</option>
              {committees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {/* Country selection: toggle between pool and custom */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase">选择席位</label>
              <button
                onClick={() => setIsCustom(!isCustom)}
                className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${isCustom ? 'text-accent' : 'text-text-secondary hover:text-text'}`}
              >
                <Sparkles className="w-3 h-3" />
                {isCustom ? '从预设选择' : '自定义席位'}
              </button>
            </div>

            {!isCustom ? (
              <select value={form.country_id} onChange={e => {
                const c = availableCountries.find((c: any) => String(c.country_id) === e.target.value)
                setForm({ ...form, country_id: e.target.value, country_name: c?.country_name || '' })
              }} className="select">
                <option value="">从预设国家中选择...</option>
                {availableCountries.map((c: any) => (
                  <option key={c.id} value={c.country_id}>{c.flag_emoji || ''} {c.country_name}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={form.country_name}
                onChange={e => setForm({ ...form, country_name: e.target.value, country_id: '' })}
                placeholder="输入自定义席位名称..."
                className="input"
              />
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => { setShowModal(false); resetForm(); }} className="btn-secondary">取消</button>
            <button onClick={handleAssign} className="btn-primary">分配</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
