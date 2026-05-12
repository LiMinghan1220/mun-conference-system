import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { testsAPI, conferencesAPI, committeesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Plus, Eye, Edit2, Trash2, Play } from 'lucide-react'

export default function TestList() {
  const { isAdminOrSecretariat, isChairOrAbove } = useAuth()
  const [tests, setTests] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [questions, setQuestions] = useState<any[]>([])
  const [conferences, setConferences] = useState<any[]>([])
  const [committees, setCommittees] = useState<any[]>([])
  const [showQModal, setShowQModal] = useState(false)
  const [editingQ, setEditingQ] = useState<any>(null)
  const [qForm, setQForm] = useState<any>({ question: '', question_type: 'multiple_choice', options: '', correct_answer: '', points: '1', committee_id: '', conference_id: '' })
  const [filterConf, setFilterConf] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const navigate = useNavigate()

  const loadCommittees = (cid: string) => {
    if (cid) {
      committeesAPI.list({ conference_id: cid }).then(res => setCommittees(res.data.committees || [])).catch(() => {})
    } else {
      setCommittees([])
    }
  }

  const openAddModal = () => {
    setEditingQ(null)
    const cid = String(filterConf)
    setQForm({ question: '', question_type: 'multiple_choice', options: '', correct_answer: '', points: '1', committee_id: '', conference_id: cid })
    loadCommittees(cid)
    setShowQModal(true)
  }

  const openEditModal = (q: any) => {
    setEditingQ(q)
    const cid = q.conference_id || ''
    setQForm({ question: q.question, question_type: q.question_type, options: q.options ? JSON.stringify(q.options) : '', correct_answer: q.correct_answer || '', points: String(q.points || 1), committee_id: q.committee_id || '', conference_id: cid })
    loadCommittees(cid)
    setShowQModal(true)
  }

  const fetchTests = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '20' }
    testsAPI.list(params)
      .then(res => { setTests(res.data.tests); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  const fetchQuestions = () => {
    testsAPI.getQuestions(filterConf ? { conference_id: filterConf } : {})
      .then(res => setQuestions(res.data.questions || []))
      .catch(() => {})
  }

  useEffect(() => { fetchTests() }, [page])
  useEffect(() => { fetchQuestions() }, [filterConf])
  useEffect(() => { conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {}) }, [])

  const handleSaveQuestion = async () => {
    try {
      const optionsValue = qForm.question_type === 'multiple_choice' ? (() => { try { return JSON.parse(qForm.options || '[]') } catch { alert('选项格式错误'); return null } })() : null
      if (qForm.question_type === 'multiple_choice' && optionsValue === null) return
      const data = {
        ...qForm,
        points: Number(qForm.points),
        options: optionsValue,
        committee_id: qForm.committee_id ? Number(qForm.committee_id) : null,
        conference_id: qForm.conference_id ? Number(qForm.conference_id) : null,
      }
      if (editingQ) {
        await testsAPI.updateQuestion(editingQ.id, data)
      } else {
        await testsAPI.createQuestion(data)
      }
      setShowQModal(false); setEditingQ(null)
      setQForm({ question: '', question_type: 'multiple_choice', options: '', correct_answer: '', points: '1', committee_id: '', conference_id: '' })
      fetchQuestions()
    } catch (err: any) { alert(err.response?.data?.error || '操作失败') }
  }

  const handleDeleteQ = async (qId: number) => {
    if (!confirm('确定删除此题？')) return
    try { await testsAPI.deleteQuestion(qId); fetchQuestions() } catch { /* ignore */ }
  }

  const columns = [
    { key: 'id', label: 'ID', className: 'w-14' },
    { key: 'delegate', label: '代表', render: (row: any) => <span className="font-medium text-sm">{row.delegate_name}</span> },
    { key: 'committee_name', label: '委员会' },
    {
      key: 'status', label: '状态',
      render: (row: any) => <span className={`badge ${row.status === 'graded' ? 'badge-green' : row.status === 'submitted' ? 'badge-blue' : row.status === 'in_progress' ? 'badge-orange' : 'badge-gray'}`}>{{ not_started: '未开始', in_progress: '进行中', submitted: '待评分', graded: '已评分' }[row.status]}</span>,
    },
    { key: 'score', label: '得分', render: (row: any) => <span className="text-sm">{row.total_score || 0} / {row.max_score || 0}</span> },
    {
      key: 'action', label: '操作',
      render: (row: any) => (
        <div className="flex items-center gap-1">
          {isChairOrAbove && row.status === 'submitted' && (
            <button onClick={() => navigate(`/dashboard/tests/${row.id}/take`)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title="评分"><Edit2 className="w-[18px] h-[18px]" /></button>
          )}
          <button onClick={() => navigate(`/dashboard/tests/${row.id}/take`)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title={row.status === 'not_started' ? '开始测试' : '查看'}>
            {row.status === 'not_started' ? <Play className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">学术测试管理</h1>

      <div className="card">
        <div className="px-6 py-4 border-b border-black/5"><h2 className="font-semibold text-text">测试记录</h2></div>
        <DataTable columns={columns} data={tests} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无测试记录" />
      </div>

      {(isAdminOrSecretariat || isChairOrAbove) && (
        <div className="card">
          <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between">
            <h2 className="font-semibold text-text">题库管理</h2>
            <button onClick={openAddModal} className="inline-flex items-center gap-1 btn-primary">
              <Plus className="w-[15px] h-[15px]" /> 添加题目
            </button>
          </div>
          <div className="p-4">
            <div className="mb-3">
              <select value={filterConf} onChange={e => setFilterConf(e.target.value)} className="select w-auto">
                <option value="">全部会议</option>
                {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            {questions.length === 0 ? (
              <div className="text-center py-4 text-text-tertiary text-sm">暂无题目</div>
            ) : (
              <div className="space-y-2">
                {questions.map((q: any) => (
                  <div key={q.id} className="flex items-start justify-between p-3 bg-surface/70 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{q.question}</div>
                      <div className="text-xs text-text-secondary mt-1">
                        {{ multiple_choice: '选择题', short_answer: '简答题', essay: '论述题', true_false: '判断题' }[q.question_type]} · {q.points}分
                        {q.options && ` · 选项: ${JSON.stringify(q.options)}`}
                      </div>
                    </div>
                    {isAdminOrSecretariat && (
                      <div className="flex items-center gap-1 ml-4">
                        <button onClick={() => openEditModal(q)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150"><Edit2 className="w-[18px] h-[18px]" /></button>
                        <button onClick={() => handleDeleteQ(q.id)} className="p-2 rounded-xl hover:bg-surface text-danger hover:text-danger transition-all duration-150"><Trash2 className="w-[18px] h-[18px]" /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={showQModal} onClose={() => setShowQModal(false)} title={editingQ ? '编辑题目' : '添加题目'} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">题目内容 *</label>
              <textarea value={qForm.question} onChange={e => setQForm({ ...qForm, question: e.target.value })} rows={2} required className="textarea" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">题型</label>
              <select value={qForm.question_type} onChange={e => setQForm({ ...qForm, question_type: e.target.value })} className="select">
                <option value="multiple_choice">选择题</option>
                <option value="true_false">判断题</option>
                <option value="short_answer">简答题</option>
                <option value="essay">论述题</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">分值</label>
              <input type="number" value={qForm.points} onChange={e => setQForm({ ...qForm, points: e.target.value })} className="input" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">所属会议</label>
              <select value={qForm.conference_id} onChange={e => {
                const cid = e.target.value
                setQForm({ ...qForm, conference_id: cid, committee_id: '' })
                loadCommittees(cid)
              }} className="select">
                <option value="">通用</option>
                {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">所属委员会</label>
              <select value={qForm.committee_id} onChange={e => setQForm({ ...qForm, committee_id: e.target.value })} className="select">
                <option value="">通用</option>
                {committees.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          {(qForm.question_type === 'multiple_choice' || qForm.question_type === 'true_false') && (
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">正确选项/答案 (选择题用a/b/c/d, 判断题用true/false)</label>
              <input type="text" value={qForm.correct_answer} onChange={e => setQForm({ ...qForm, correct_answer: e.target.value })} className="input" placeholder="a" />
            </div>
          )}
          {qForm.question_type === 'multiple_choice' && (
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选项 (JSON数组格式)</label>
              <input type="text" value={qForm.options} onChange={e => setQForm({ ...qForm, options: e.target.value })} className="input" placeholder='["A. 选项1", "B. 选项2", "C. 选项3", "D. 选项4"]' />
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowQModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleSaveQuestion} className="btn-primary">{editingQ ? '保存' : '创建'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
