import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { registrationsAPI, committeesAPI, testsAPI, usersAPI, interviewsAPI } from '../services/api'
import Modal from '../components/ui/Modal'
import { ArrowLeft, BookOpen, Flag } from 'lucide-react'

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

const allowedTransitions: Record<string, string[]> = {
  pending: ['academic_test', 'under_review', 'rejected', 'cancelled'],
  academic_test: ['under_review', 'rejected', 'cancelled'],
  under_review: ['accepted', 'rejected', 'waitlisted', 'cancelled'],
  accepted: ['cancelled'],
  rejected: ['pending'],
  waitlisted: ['accepted', 'rejected', 'cancelled'],
  cancelled: ['pending'],
}

export default function RegistrationDetail() {
  const { id } = useParams()
  const { isAdminOrSecretariat, isChairOrAbove } = useAuth()
  const [reg, setReg] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showReviewModal, setShowReviewModal] = useState(false)
  const [showTestModal, setShowTestModal] = useState(false)
  const [newStatus, setNewStatus] = useState('')
  const [reviewNotes, setReviewNotes] = useState('')
  const [testCommitteeId, setTestCommitteeId] = useState('')
  const [committees, setCommittees] = useState<any[]>([])
  const [interview, setInterview] = useState<any>(null)
  const [chairs, setChairs] = useState<any[]>([])
  const [selectedInterviewer, setSelectedInterviewer] = useState('')
  const [assigningInterview, setAssigningInterview] = useState(false)
  const navigate = useNavigate()

  const fetchData = () => {
    setLoading(true)
    registrationsAPI.get(Number(id))
      .then(async res => {
        setReg(res.data.registration)
        // Load conference committees + interview info + chairs
        const [cmRes, ivRes, chairRes] = await Promise.all([
          committeesAPI.list({ conference_id: String(res.data.registration.conference_id) }),
          interviewsAPI.list({}).catch(() => ({ data: { interviews: [] } })),
          usersAPI.getChairs().catch(() => ({ data: { users: [] } })),
        ])
        setCommittees(cmRes.data.committees || [])
        const myInterview = (ivRes.data.interviews || []).find((iv: any) => iv.registration_id === Number(id))
        setInterview(myInterview || null)
        setChairs(chairRes.data.chairs || [])
        if (myInterview) setSelectedInterviewer(String(myInterview.interviewer_id))
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [id])

  const handleStatusChange = async () => {
    if (!newStatus) return
    if (newStatus === 'academic_test' && !testCommitteeId) {
      alert('请选择委员会以创建学术测试'); return
    }
    try {
      const body: any = { status: newStatus, review_notes: reviewNotes }
      if (newStatus === 'academic_test' && testCommitteeId) {
        body.committee_id = Number(testCommitteeId)
      }
      await registrationsAPI.updateStatus(Number(id), body)
      setShowReviewModal(false)
      setTestCommitteeId('')
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    }
  }

  const handleAssignTest = async () => {
    if (!testCommitteeId) return
    try {
      await testsAPI.assign({ registration_id: Number(id), committee_id: Number(testCommitteeId) })
      setShowTestModal(false)
      fetchData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>
  if (!reg) return <div className="text-center py-12 text-text-tertiary">报名记录不存在</div>

  return (
    <div className="animate-fade-in space-y-6">
      <button onClick={() => navigate('/dashboard/registrations')} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text">
        <ArrowLeft className="w-[15px] h-[15px]" /> 返回报名列表
      </button>

      {/* Main info */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] sm:text-[28px] font-bold text-text tracking-[-0.02em] truncate">{reg.real_name}</h1>
            <p className="text-text-secondary mt-1">{reg.conference_name}</p>
          </div>
          <span className={`shrink-0 ${badgeStatusMap[reg.status] || 'badge badge-gray'}`}>
            {statusMap[reg.status]?.label || reg.status}
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6 text-sm">
          <div><span className="text-text-secondary">用户名:</span> <span className="font-medium ml-1">{reg.username}</span></div>
          <div><span className="text-text-secondary">邮箱:</span> <span className="font-medium ml-1">{reg.email}</span></div>
          <div><span className="text-text-secondary">手机:</span> <span className="font-medium ml-1">{reg.phone || '-'}</span></div>
          <div><span className="text-text-secondary">院校:</span> <span className="font-medium ml-1">{reg.institution || '-'}</span></div>
          <div><span className="text-text-secondary">报名类型:</span> <span className="font-medium ml-1">{{ individual: '个人', delegation_leader: '代表团领队', delegation_member: '代表团成员' }[reg.delegate_type] || reg.delegate_type}</span></div>
          <div><span className="text-text-secondary">提交时间:</span> <span className="font-medium ml-1">{reg.submitted_at ? new Date(reg.submitted_at).toLocaleString() : '-'}</span></div>
        </div>
        {reg.experience && (
          <div className="mt-4 pt-4 border-t border-black/5">
            <div className="text-sm text-text-secondary mb-1">参会经历:</div>
            <p className="text-sm text-text">{reg.experience}</p>
          </div>
        )}
        {reg.review_notes && (
          <div className="mt-4 pt-4 border-t border-black/5">
            <div className="text-sm text-text-secondary mb-1">审核备注:</div>
            <p className="text-sm text-text">{reg.review_notes}</p>
          </div>
        )}
      </div>

      {/* Academic Tests */}
      <div className="card">
        <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
          <h2 className="font-semibold text-text">学术测试</h2>
          {isAdminOrSecretariat && reg.academic_tests?.length === 0 && (
            <button onClick={() => setShowTestModal(true)} className="inline-flex items-center gap-1 btn-primary">
              <BookOpen className="w-[15px] h-[15px]" /> 分配测试
            </button>
          )}
        </div>
        <div className="p-4">
          {(!reg.academic_tests || reg.academic_tests.length === 0) ? (
            <div className="text-center py-4 text-text-tertiary text-sm">暂无学术测试</div>
          ) : (
            <div className="space-y-3">
              {reg.academic_tests.map((test: any) => (
                <div key={test.id} className="flex items-center justify-between p-3 bg-surface/70 rounded-lg">
                  <div>
                    <div className="font-medium text-sm">{test.committee_name || `测试 #${test.id}`}</div>
                    <div className="text-xs text-text-secondary">
                      状态: {{ not_started: '未开始', in_progress: '进行中', submitted: '已提交', graded: '已评分' }[test.status]} · 得分: {test.total_score || 0}/{test.max_score || 0}
                    </div>
                  </div>
                  <span className={`badge ${
                    test.status === 'graded' ? 'badge-green' :
                    test.status === 'submitted' ? 'badge-blue' :
                    'badge-gray'
                  }`}>
                    {{ not_started: '未开始', in_progress: '进行中', submitted: '待评分', graded: '已评分' }[test.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Country Assignments */}
      <div className="card">
        <div className="px-6 py-4 border-b border-black/5">
          <h2 className="font-semibold text-text">国家分配</h2>
        </div>
        <div className="p-4">
          {(!reg.country_assignments || reg.country_assignments.length === 0) ? (
            <div className="text-center py-4 text-text-tertiary text-sm">暂无国家分配</div>
          ) : (
            <div className="space-y-2">
              {reg.country_assignments.map((a: any) => (
                <div key={a.id} className="flex items-center gap-2 p-2 bg-surface/70 rounded-lg">
                  <Flag className="w-[15px] h-[15px] text-accent" />
                  <span className="font-medium text-sm">{a.country_name}</span>
                  <span className="text-xs text-text-tertiary">({a.committee_name})</span>
                  {a.flag_emoji && <span>{a.flag_emoji}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interview assignment */}
      {isAdminOrSecretariat && reg.status === 'accepted' && (
        <div className="mt-4 pt-4 border-t border-black/5">
          <h3 className="text-[13px] font-semibold text-text mb-3">面试分配</h3>
          {interview ? (
            <div className="flex items-center justify-between p-3 bg-surface/70 rounded-lg">
              <div>
                <span className="text-sm font-medium text-text">{interview.interviewer_name}</span>
                <span className="text-xs text-text-secondary ml-2">{interview.interviewer_email}</span>
                {interview.committee_name && <span className="text-xs text-text-tertiary ml-2">· {interview.committee_name}</span>}
              </div>
              <button onClick={async () => { await interviewsAPI.delete(interview.id); fetchData(); }} className="text-xs text-danger hover:text-danger/80">取消分配</button>
            </div>
          ) : (
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择面试官</label>
                <select value={selectedInterviewer} onChange={e => setSelectedInterviewer(e.target.value)} className="select">
                  <option value="">请选择主席...</option>
                  {chairs.map((c: any) => <option key={c.id} value={c.id}>{c.real_name} ({c.username})</option>)}
                </select>
              </div>
              <button
                onClick={async () => {
                  if (!selectedInterviewer) { alert('请选择面试官'); return }
                  setAssigningInterview(true)
                  try { await interviewsAPI.assign({ registration_id: Number(id), interviewer_id: Number(selectedInterviewer) }); fetchData(); } catch (e: any) { alert(e.response?.data?.error || '分配失败') }
                  setAssigningInterview(false)
                }}
                disabled={assigningInterview}
                className="btn-primary shrink-0"
              >{assigningInterview ? '分配中...' : '分配面试官'}</button>
            </div>
          )}
        </div>
      )}

      {/* Show interviewer info for the delegate who owns this registration */}
      {reg?.role === 'delegate' && interview && (
        <div className="mt-4 pt-4 border-t border-black/5">
          <h3 className="text-[13px] font-semibold text-text mb-2">您的面试官</h3>
          <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                <span className="text-sm font-semibold text-accent">{interview.interviewer_name?.[0]}</span>
              </div>
              <div>
                <div className="font-medium text-text text-sm">{interview.interviewer_name}</div>
                <div className="text-xs text-text-secondary">{interview.interviewer_email}</div>
                {interview.interviewer_phone && <div className="text-xs text-text-secondary">电话: {interview.interviewer_phone}</div>}
              </div>
            </div>
            <p className="text-xs text-text-tertiary mt-2">请主动联系面试官安排面试时间</p>
          </div>
        </div>
      )}
      {isChairOrAbove && reg.status !== 'cancelled' && (
        <div className="flex flex-wrap gap-3">
          {allowedTransitions[reg.status]?.map(s => (
            <button key={s} onClick={() => { setNewStatus(s); setShowReviewModal(true); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                s === 'accepted' ? 'bg-success text-white hover:bg-[#25b94d]' :
                s === 'rejected' ? 'bg-danger text-white hover:bg-[#d63029]' :
                s === 'waitlisted' ? 'bg-[#ff9500] text-white hover:bg-[#e68600]' :
                'bg-accent text-white hover:bg-[#0066cc]'
              }`}>
              {{ accepted: '录取', rejected: '拒绝', waitlisted: '候补', pending: '重置为待审核', under_review: '转为审核中', academic_test: '转为学测中', cancelled: '取消报名' }[s] || s}
            </button>
          ))}
        </div>
      )}

      <Modal open={showReviewModal} onClose={() => setShowReviewModal(false)} title="确认操作" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">确定要将状态更改为「{statusMap[newStatus]?.label || newStatus}」?</p>
          {newStatus === 'academic_test' && (
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择委员会（将自动创建学测）</label>
              <select value={testCommitteeId} onChange={e => setTestCommitteeId(e.target.value)} className="select">
                <option value="">请选择...</option>
                {committees.map((cm: any) => (
                  <option key={cm.id} value={cm.id}>{cm.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">审核备注</label>
            <textarea value={reviewNotes} onChange={e => setReviewNotes(e.target.value)} rows={3} className="textarea" placeholder="可选" />
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowReviewModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleStatusChange} className="btn-primary">确认</button>
          </div>
        </div>
      </Modal>

      <Modal open={showTestModal} onClose={() => setShowTestModal(false)} title="分配学术测试" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择委员会</label>
            <select value={testCommitteeId} onChange={e => setTestCommitteeId(e.target.value)} className="select">
              <option value="">请选择...</option>
              {committees.map((cm: any) => (
                <option key={cm.id} value={cm.id}>{cm.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowTestModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleAssignTest} className="btn-primary">分配</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
