import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { conferencesAPI, committeesAPI, registrationsAPI } from '../services/api'
import Modal from '../components/ui/Modal'
import { Plus, Edit, Trash2, Users, Calendar, MapPin, Settings, ArrowLeft } from 'lucide-react'

const statusMap: Record<string, string> = { draft: '草稿', open: '开放报名', ongoing: '进行中', finished: '已结束', cancelled: '已取消' }
const diffMap: Record<string, string> = { beginner: '初级', intermediate: '中级', advanced: '高级' }

const emptyRegForm = {
  real_name: '', gender: '', phone: '', email: '', id_number: '',
  emergency_contact: '', emergency_contact_phone: '', qq: '', wechat: '',
  grade: '', institution: '', high_school: '', mun_experience: '', other_experience: '',
  first_choice: '', second_choice: '',
}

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
  const [showRegModal, setShowRegModal] = useState(false)
  const [regForm, setRegForm] = useState({ ...emptyRegForm })
  const [submitting, setSubmitting] = useState(false)
  const [regCommittees, setRegCommittees] = useState<any[]>([])
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    conferencesAPI.get(Number(id))
      .then(async (res) => {
        setConference(res.data.conference)
        // Pre-fill form from user data
        if (user?.role === 'delegate') {
          const cmRes = await committeesAPI.list({ conference_id: id }).catch(() => ({ data: { committees: [] } }))
          setRegCommittees(cmRes.data.committees || [])
          setRegForm(f => ({
            ...f,
            real_name: user.real_name || '',
            phone: user.phone || '',
            email: user.email || '',
            institution: user.institution || '',
          }))
          try {
            const regRes = await registrationsAPI.list({ conference_id: id })
            const myRegs = (regRes.data.registrations || []).filter((r: any) => r.status !== 'cancelled')
            setDelegateHasReg(myRegs.length > 0)
            const acceptedReg = myRegs.find((r: any) => r.status === 'accepted')
            setRegStatus(acceptedReg?.status || myRegs[0]?.status || null)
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!regForm.real_name || !regForm.phone || !regForm.email) {
      alert('请填写姓名、手机号和邮箱'); return
    }
    setSubmitting(true)
    try {
      const committee_preferences = []
      if (regForm.first_choice) committee_preferences.push({ committee_id: Number(regForm.first_choice), priority: 1 })
      if (regForm.second_choice) committee_preferences.push({ committee_id: Number(regForm.second_choice), priority: 2 })
      await registrationsAPI.create({
        conference_id: Number(id),
        gender: regForm.gender || undefined,
        id_number: regForm.id_number || undefined,
        emergency_contact: regForm.emergency_contact || undefined,
        emergency_contact_phone: regForm.emergency_contact_phone || undefined,
        qq: regForm.qq || undefined,
        wechat: regForm.wechat || undefined,
        grade: regForm.grade || undefined,
        institution: regForm.institution || undefined,
        high_school: regForm.high_school || undefined,
        experience: regForm.mun_experience || undefined,
        other_experience: regForm.other_experience || undefined,
        phone: regForm.phone || undefined,
        committee_preferences,
      })
      alert('报名成功！')
      setShowRegModal(false)
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '报名失败')
    } finally {
      setSubmitting(false)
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] sm:text-[28px] font-bold text-text tracking-[-0.02em] truncate">{conference.name}</h1>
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
              <button onClick={() => setShowRegModal(true)} className="inline-flex items-center gap-2 btn-primary">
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
                    <div className="flex flex-wrap gap-1.5 mt-1">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="col-span-2">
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

      {/* Registration Form Modal */}
      <Modal open={showRegModal} onClose={() => setShowRegModal(false)} title="报名表单" size="xl">
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">姓名 *</label>
              <input type="text" value={regForm.real_name} onChange={e => setRegForm({ ...regForm, real_name: e.target.value })} required className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">性别</label>
              <select value={regForm.gender} onChange={e => setRegForm({ ...regForm, gender: e.target.value })} className="select">
                <option value="">请选择</option>
                <option value="男">男</option>
                <option value="女">女</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">手机 *</label>
              <input type="text" value={regForm.phone} onChange={e => setRegForm({ ...regForm, phone: e.target.value })} required className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">邮箱 *</label>
              <input type="email" value={regForm.email} onChange={e => setRegForm({ ...regForm, email: e.target.value })} required className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">身份证号</label>
              <input type="text" value={regForm.id_number} onChange={e => setRegForm({ ...regForm, id_number: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">QQ</label>
              <input type="text" value={regForm.qq} onChange={e => setRegForm({ ...regForm, qq: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">微信号</label>
              <input type="text" value={regForm.wechat} onChange={e => setRegForm({ ...regForm, wechat: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">年级</label>
              <input type="text" value={regForm.grade} onChange={e => setRegForm({ ...regForm, grade: e.target.value })} placeholder="如: 高二" className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">学校</label>
              <input type="text" value={regForm.institution} onChange={e => setRegForm({ ...regForm, institution: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">高中（曾）所在学校</label>
              <input type="text" value={regForm.high_school} onChange={e => setRegForm({ ...regForm, high_school: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">紧急联系人</label>
              <input type="text" value={regForm.emergency_contact} onChange={e => setRegForm({ ...regForm, emergency_contact: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">紧急联系人电话</label>
              <input type="text" value={regForm.emergency_contact_phone} onChange={e => setRegForm({ ...regForm, emergency_contact_phone: e.target.value })} className="input" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">模联参会履历</label>
              <textarea value={regForm.mun_experience} onChange={e => setRegForm({ ...regForm, mun_experience: e.target.value })} rows={3} className="textarea" placeholder="请简述您的模联参会经历" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">其他经历</label>
              <textarea value={regForm.other_experience} onChange={e => setRegForm({ ...regForm, other_experience: e.target.value })} rows={2} className="textarea" placeholder="其他相关经历" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">第一志愿委员会</label>
              <select value={regForm.first_choice} onChange={e => setRegForm({ ...regForm, first_choice: e.target.value })} className="select">
                <option value="">请选择</option>
                {regCommittees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">第二志愿委员会</label>
              <select value={regForm.second_choice} onChange={e => setRegForm({ ...regForm, second_choice: e.target.value })} className="select">
                <option value="">请选择</option>
                {regCommittees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button type="button" onClick={() => setShowRegModal(false)} className="btn-secondary">取消</button>
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? '提交中...' : '提交报名'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
