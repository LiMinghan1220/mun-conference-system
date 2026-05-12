import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { committeesAPI, usersAPI, countriesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, X, ArrowLeft } from 'lucide-react'

export default function CommitteeDetail() {
  const { id } = useParams()
  const { isAdminOrSecretariat } = useAuth()
  const [committee, setCommittee] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [chairs, setChairs] = useState<any[]>([])
  const [allChairs, setAllChairs] = useState<any[]>([])
  const [allCountries, setAllCountries] = useState<any[]>([])
  const [showChairModal, setShowChairModal] = useState(false)
  const [showCountryModal, setShowCountryModal] = useState(false)
  const [selectedChair, setSelectedChair] = useState('')
  const [chairRole, setChairRole] = useState('co_chair')
  const [selectedCountries, setSelectedCountries] = useState<number[]>([])
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    committeesAPI.get(Number(id))
      .then(res => {
        setCommittee(res.data.committee)
        setChairs(res.data.committee.chairs || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))

    usersAPI.getChairs().then(res => setAllChairs(res.data.chairs || [])).catch(() => {})
    countriesAPI.list().then(res => setAllCountries(res.data.countries || [])).catch(() => {})
  }

  useEffect(() => { fetchData() }, [id])

  const addChair = async () => {
    if (!selectedChair) return
    try {
      await committeesAPI.addChair(Number(id), { user_id: Number(selectedChair), chair_role: chairRole })
      setShowChairModal(false)
      fetchData()
    } catch (err: any) { alert(err.response?.data?.error || '添加失败') }
  }

  const removeChair = async (userId: number) => {
    try { await committeesAPI.removeChair(Number(id), userId); fetchData() } catch { /* ignore */ }
  }

  const addCountries = async () => {
    if (selectedCountries.length === 0) return
    try {
      await committeesAPI.addCountries(Number(id), selectedCountries)
      setShowCountryModal(false); setSelectedCountries([])
      fetchData()
    } catch (err: any) { alert(err.response?.data?.error || '添加失败') }
  }

  const toggleCountry = (cid: number) => {
    setSelectedCountries(prev => prev.includes(cid) ? prev.filter(c => c !== cid) : [...prev, cid])
  }

  const removeCountry = async (countryId: number) => {
    try { await committeesAPI.removeCountry(Number(id), countryId); fetchData() } catch { /* ignore */ }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>
  if (!committee) return <div className="text-center py-12 text-text-tertiary">委员会不存在</div>

  return (
    <div className="space-y-6 animate-fade-in">
      <button onClick={() => navigate(`/dashboard/conferences/${committee.conference_id}`)} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text">
        <ArrowLeft className="w-[18px] h-[18px]" /> 返回会议
      </button>

      {/* Header */}
      <div className="card p-6">
        <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">{committee.name}</h1>
        <p className="text-text-secondary mt-1">所属会议: {committee.conference_name}</p>
        <div className="flex flex-wrap gap-3 mt-3 text-sm text-text-secondary">
          {committee.topic && <span>议题: {committee.topic}</span>}
          <span>难度: {{ beginner: '初级', intermediate: '中级', advanced: '高级' }[committee.difficulty]}</span>
          <span>语言: {committee.language}</span>
          <span>容量: {committee.capacity || '不限'}</span>
        </div>
      </div>

      {/* Chairs */}
      <div className="card">
        <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">主席团成员 ({chairs.length})</h2>
          {isAdminOrSecretariat && (
            <button onClick={() => setShowChairModal(true)} className="inline-flex items-center gap-1 btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> 添加成员
            </button>
          )}
        </div>
        <div className="p-4">
          {chairs.length === 0 ? (
            <div className="text-center py-4 text-text-tertiary text-sm">暂无主席团成员</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {chairs.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between p-3 bg-surface/70 rounded-lg">
                  <div>
                    <div className="font-medium text-sm">{c.real_name}</div>
                    <div className="text-xs text-text-secondary">{{ head_chair: '主席', co_chair: '副主席', rapporteur: '书记员', director: '学术总监' }[c.chair_role]}</div>
                  </div>
                  {isAdminOrSecretariat && (
                    <button onClick={() => removeChair(c.user_id)} className="text-danger hover:text-danger"><X className="w-[15px] h-[15px]" /></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Countries */}
      <div className="card">
        <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">候选国家 ({committee.countries?.length || 0})</h2>
          {isAdminOrSecretariat && (
            <button onClick={() => setShowCountryModal(true)} className="inline-flex items-center gap-1 btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> 添加国家
            </button>
          )}
        </div>
        <div className="p-4">
          {(!committee.countries || committee.countries.length === 0) ? (
            <div className="text-center py-4 text-text-tertiary text-sm">暂无候选国家</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {committee.countries.map((c: any) => (
                <span key={c.id} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm ${
                  c.is_assigned ? 'badge badge-green' : 'badge badge-gray'
                }`}>
                  {c.flag_emoji && <span>{c.flag_emoji}</span>}
                  {c.country_name}
                  {c.is_assigned && <span className="text-xs">· 已分配</span>}
                  {isAdminOrSecretariat && !c.is_assigned && (
                    <button onClick={() => removeCountry(c.country_id)} className="ml-1 hover:text-danger"><X className="w-3.5 h-3.5" /></button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Chair Modal */}
      <Modal open={showChairModal} onClose={() => setShowChairModal(false)} title="添加主席团成员" size="sm">
        <div className="space-y-3.5">
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择用户</label>
            <select value={selectedChair} onChange={e => setSelectedChair(e.target.value)} className="select">
              <option value="">请选择...</option>
              {allChairs.map(c => (
                <option key={c.id} value={c.id}>{c.real_name} ({c.institution || '-'})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">角色</label>
            <select value={chairRole} onChange={e => setChairRole(e.target.value)} className="select">
              <option value="head_chair">主席 (Head Chair)</option>
              <option value="co_chair">副主席 (Co-Chair)</option>
              <option value="rapporteur">书记员 (Rapporteur)</option>
              <option value="director">学术总监 (Director)</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowChairModal(false)} className="btn-secondary">取消</button>
            <button onClick={addChair} className="btn-primary">添加</button>
          </div>
        </div>
      </Modal>

      {/* Add Countries Modal */}
      <Modal open={showCountryModal} onClose={() => { setShowCountryModal(false); setSelectedCountries([]); }} title="添加候选国家" size="lg">
        <div className="space-y-3.5">
          <div className="max-h-80 overflow-y-auto grid grid-cols-3 gap-2">
            {allCountries.map((c: any) => (
              <button
                key={c.id}
                onClick={() => toggleCountry(c.id)}
                className={`px-3 py-2 rounded-lg text-sm text-left transition-colors ${
                  selectedCountries.includes(c.id) ? 'bg-blue-50 border-2 border-[#0071e3] text-accent' : 'bg-surface/70 border-2 border-transparent hover:bg-surface'
                }`}
              >
                {c.flag_emoji && <span className="mr-1">{c.flag_emoji}</span>}
                {c.name}
              </button>
            ))}
          </div>
          <div className="text-xs text-text-secondary">已选择 {selectedCountries.length} 个国家</div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => { setShowCountryModal(false); setSelectedCountries([]); }} className="btn-secondary">取消</button>
            <button onClick={addCountries} className="btn-primary">添加选中</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
