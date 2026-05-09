import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { conferencesAPI, committeesAPI, registrationsAPI } from '../services/api'
import Modal from '../components/ui/Modal'
import { Plus, Edit, Trash2, Users, Calendar, MapPin, Settings, ArrowLeft } from 'lucide-react'

const statusMap: Record<string, string> = { draft: '草稿', open: '开放报名', ongoing: '进行中', finished: '已结束', cancelled: '已取消' }
const diffMap: Record<string, string> = { beginner: '初级', intermediate: '中级', advanced: '高级' }

export default function ConferenceDetail() {
  const { id } = useParams()
  const { isAdminOrSecretariat, isChairOrAbove, user } = useAuth()
  const [conference, setConference] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showCmModal, setShowCmModal] = useState(false)
  const [editingCm, setEditingCm] = useState<any>(null)
  const [cmForm, setCmForm] = useState({ name: '', topic: '', capacity: '', language: 'Chinese', difficulty: 'intermediate', description: '' })
  const [delegateHasReg, setDelegateHasReg] = useState(false)
  const [regStatus, setRegStatus] = useState<string | null>(null)
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    conferencesAPI.get(Number(id))
      .then(async (res) => {
        setConference(res.data.conference)
        // Check if current delegate has registered
        if (user?.role === 'delegate') {
          try {
            const regRes = await registrationsAPI.list({ conference_id: id })
            const myRegs = (regRes.data.registrations || []).filter((r: any) => r.status !== 'cancelled')
            setDelegateHasReg(myRegs.length > 0)
            setRegStatus(myRegs[0]?.status || null)
          } catch { /* ignore */ }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [id])

  const handleCreateCommittee = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingCm) {
        await committeesAPI.update(editingCm.id, { ...cmForm, capacity: Number(cmForm.capacity) })
      } else {
        await committeesAPI.create({ ...cmForm, conference_id: Number(id), capacity: Number(cmForm.capacity) })
      }
      setShowCmModal(false); setEditingCm(null)
      setCmForm({ name: '', topic: '', capacity: '', language: 'Chinese', difficulty: 'intermediate', description: '' })
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    }
  }

  const handleDeleteCm = async (cmId: number) => {
    if (!confirm('确定删除此委员会？')) return
    try { await committeesAPI.delete(cmId); fetchData() } catch (err: any) { alert(err.response?.data?.error || '删除失败') }
  }

  const handleRegister = async () => {
    if (!confirm('确定报名此会议？')) return
    try {
      await registrationsAPI.create({ conference_id: Number(id) })
      alert('报名成功！')
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '报名失败')
    }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>
  if (!conference) return <div className="text-center py-12 text-text-tertiary">会议不存在</div>

  return (
    <div className="space-y-6 animate-fade-in">
      <button onClick={() => navigate('/dashboard/conferences')} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text">
        <ArrowLeft className="w-[18px] h-[18px]" /> 返回会议列表
      </button>

      {/* Header */}
      <div className="card p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">{conference.name}</h1>
            {conference.theme && <p className="text-text-secondary mt-1">{conference.theme}</p>}
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            conference.status === 'open' ? 'badge badge-green' :
            conference.status === 'draft' ? 'badge badge-gray' :
            conference.status === 'ongoing' ? 'badge badge-blue' :
            'badge badge-gray'
          }`}>{statusMap[conference.status] || conference.status}</span>
        </div>

        <div className="flex flex-wrap gap-4 mt-4 text-sm text-text-secondary">
          <span className="inline-flex items-center gap-1"><Calendar className="w-[18px] h-[18px]" /> {conference.start_date} ~ {conference.end_date}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="w-[18px] h-[18px]" /> {conference.location || '待定'}</span>
          <span className="inline-flex items-center gap-1"><Users className="w-[18px] h-[18px]" /> 最大代表数: {conference.max_delegates || '不限'}</span>
        </div>

        {conference.description && <p className="mt-4 text-sm text-text-secondary">{conference.description}</p>}

        {/* Registration button for delegates */}
        {user?.role === 'delegate' && conference.status === 'open' && conference.registration_open && (
          <div className="mt-4 pt-4 border-t border-black/5">
            {delegateHasReg ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 badge badge-blue text-sm font-medium">
                已报名 · 状态: {statusMap[regStatus || 'pending'] || regStatus}
              </div>
            ) : (
              <button onClick={handleRegister} className="inline-flex items-center gap-2 btn-primary">
                立即报名
              </button>
            )}
          </div>
        )}
      </div>

      {/* Committees */}
      <div className="card">
        <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">委员会列表 ({conference.committees?.length || 0})</h2>
          {isAdminOrSecretariat && (
            <button onClick={() => { setEditingCm(null); setCmForm({ name: '', topic: '', capacity: '', language: 'Chinese', difficulty: 'intermediate', description: '' }); setShowCmModal(true); }}
              className="inline-flex items-center gap-1 btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> 添加委员会
            </button>
          )}
        </div>
        <div className="divide-y divide-black/[0.03]">
          {conference.committees?.length === 0 ? (
            <div className="px-6 py-8 text-center text-text-tertiary text-sm">暂无委员会</div>
          ) : (
            conference.committees?.map((cm: any) => (
              <div key={cm.id} className="px-6 py-4 hover:bg-surface/70 flex items-center justify-between">
                <div className="flex-1 cursor-pointer" onClick={() => navigate(`/dashboard/committees/${cm.id}`)}>
                  <div className="font-medium text-text">{cm.name}</div>
                  <div className="text-sm text-text-secondary mt-0.5">
                    {cm.topic && `${cm.topic} · `}{diffMap[cm.difficulty]} · {cm.language} · 容量: {cm.capacity || '不限'}
                  </div>
                  {cm.chairs?.length > 0 && (
                    <div className="flex gap-2 mt-1">
                      {cm.chairs.map((chair: any) => (
                        <span key={chair.id} className="badge badge-blue">{chair.real_name} ({chair.chair_role === 'head_chair' ? '主席' : chair.chair_role === 'co_chair' ? '副主席' : '主席团'})</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-sm text-text-secondary mr-4">
                  {cm.assigned_count || 0} / {cm.country_count || 0} 席位已分配
                </div>
                {isAdminOrSecretariat && (
                  <div className="flex items-center gap-1">
                    <button onClick={() => { setEditingCm(cm); setCmForm({ name: cm.name, topic: cm.topic || '', capacity: String(cm.capacity || ''), language: cm.language, difficulty: cm.difficulty, description: cm.description || '' }); setShowCmModal(true); }}
                      className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150"><Edit className="w-[15px] h-[15px]" /></button>
                    <button onClick={() => handleDeleteCm(cm.id)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150"><Trash2 className="w-[15px] h-[15px]" /></button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={showCmModal} onClose={() => setShowCmModal(false)} title={editingCm ? '编辑委员会' : '添加委员会'} size="lg">
        <form onSubmit={handleCreateCommittee} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">委员会名称 *</label>
              <input type="text" value={cmForm.name} onChange={e => setCmForm({ ...cmForm, name: e.target.value })} required className="input" />
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">议题</label>
              <input type="text" value={cmForm.topic} onChange={e => setCmForm({ ...cmForm, topic: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">容量</label>
              <input type="number" value={cmForm.capacity} onChange={e => setCmForm({ ...cmForm, capacity: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">语言</label>
              <select value={cmForm.language} onChange={e => setCmForm({ ...cmForm, language: e.target.value })} className="select">
                <option value="Chinese">中文</option>
                <option value="English">English</option>
                <option value="Bilingual">双语</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">难度</label>
              <select value={cmForm.difficulty} onChange={e => setCmForm({ ...cmForm, difficulty: e.target.value })} className="select">
                <option value="beginner">初级</option>
                <option value="intermediate">中级</option>
                <option value="advanced">高级</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">描述</label>
              <textarea value={cmForm.description} onChange={e => setCmForm({ ...cmForm, description: e.target.value })} rows={2} className="textarea" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button type="button" onClick={() => setShowCmModal(false)} className="btn-secondary">取消</button>
            <button type="submit" className="btn-primary">{editingCm ? '保存' : '创建'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
