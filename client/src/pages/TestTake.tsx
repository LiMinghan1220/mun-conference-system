import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { testsAPI } from '../services/api'
import { ArrowLeft } from 'lucide-react'

export default function TestTake() {
  const { id } = useParams()
  const { user, isChairOrAbove } = useAuth()
  const [test, setTest] = useState<any>(null)
  const [questions, setQuestions] = useState<any[]>([])
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  const fetchTest = () => {
    setLoading(true)
    testsAPI.get(Number(id))
      .then(res => {
        const t = res.data.test
        setTest(t)
        if (t.status === 'not_started' && user?.role === 'delegate') {
          // Start the test
          return testsAPI.start(Number(id))
        }
        return null
      })
      .then(startRes => {
        if (startRes && startRes.data) {
          setQuestions(startRes.data.questions || [])
          const ansMap: Record<number, string> = {}
          ;(startRes.data.answers || []).forEach((a: any) => { ansMap[a.id] = a.answer || '' })
          setAnswers(ansMap)
        } else {
          // Reload to get answers
          return testsAPI.get(Number(id))
        }
      })
      .then(reloadRes => {
        if (reloadRes && reloadRes.data) {
          const t = reloadRes.data.test
          setTest(t)
          setQuestions(t.answers?.map((a: any) => ({ id: a.question_id, question: a.question, question_type: a.question_type, options: a.options, points: a.points, answer_id: a.id, answer: a.answer, score: a.score, is_correct: a.is_correct })) || [])
          const ansMap: Record<number, string> = {}
          const isGrading = t.status === 'submitted' && (user?.role === 'chair' || user?.role === 'admin' || user?.role === 'secretariat')
          ;(t.answers || []).forEach((a: any) => {
            ansMap[a.id] = isGrading ? String(a.score || 0) : (a.answer || '')
          })
          setAnswers(ansMap)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchTest() }, [id])

  const handleSubmit = async () => {
    if (!confirm('确定提交测试？提交后无法修改。')) return
    setSubmitting(true)
    try {
      const answerList = Object.entries(answers).map(([ansId, answer]) => ({ id: Number(ansId), answer: answer || '' }))
      await testsAPI.submit(Number(id), answerList)
      alert('测试已提交！')
      navigate(`/dashboard/tests`)
    } catch (err: any) {
      alert(err.response?.data?.error || '提交失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleGrade = async () => {
    setSubmitting(true)
    try {
      const answerList = Object.entries(answers).map(([ansId, score]) => ({ id: Number(ansId), is_correct: Number(score) > 0, score: Number(score) || 0 }))
      await testsAPI.grade(Number(id), answerList)
      alert('评分完成！')
      fetchTest()
    } catch (err: any) {
      alert(err.response?.data?.error || '评分失败')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>
  if (!test) return <div className="text-center py-12 text-text-tertiary">测试不存在</div>

  const isDelegate = user?.role === 'delegate'
  const isGrader = isChairOrAbove && test.status === 'submitted'
  const isViewing = test.status === 'graded' || test.status === 'submitted'

  return (
    <div className="animate-fade-in space-y-6 max-w-3xl mx-auto">
      <button onClick={() => navigate('/dashboard/tests')} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text">
        <ArrowLeft className="w-[15px] h-[15px]" /> 返回
      </button>

      <div className="card p-6">
        <h1 className="text-xl font-bold text-text">
          {test.committee_name ? `${test.committee_name} - 学术测试` : '学术测试'}
        </h1>
        <div className="mt-2 flex items-center gap-4 text-sm text-text-secondary">
          <span>状态: {{ not_started: '未开始', in_progress: '进行中', submitted: '已提交', graded: '已评分' }[test.status]}</span>
          {test.total_score !== null && <span>得分: {test.total_score} / {test.max_score}</span>}
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="card p-6 text-center text-text-tertiary">该测试暂无题目</div>
      ) : (
        <div className="space-y-4">
          {questions.map((q: any, idx: number) => (
            <div key={q.id || q.answer_id} className="card p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <span className="text-sm font-medium text-text-tertiary mr-2">#{idx + 1}</span>
                  <span className="font-medium text-text">{q.question}</span>
                </div>
                <span className="text-xs text-text-tertiary ml-4 whitespace-nowrap">{q.points || 0}分</span>
              </div>

              {q.question_type === 'multiple_choice' && q.options && (
                <div className="space-y-2">
                  {Array.isArray(q.options) ? q.options.map((opt: string, oi: number) => {
                    const optKey = String.fromCharCode(97 + oi) // a, b, c, d
                    return (
                      <label key={oi} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        answers[q.answer_id || q.id] === optKey
                          ? 'border-[#0071e3] bg-accent/10'
                          : 'border-black/5 hover:border-black/[0.1]'
                      }`}>
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          value={optKey}
                          checked={answers[q.answer_id || q.id] === optKey}
                          onChange={() => isDelegate && !isViewing && setAnswers({ ...answers, [q.answer_id || q.id]: optKey })}
                          disabled={!isDelegate || isViewing}
                          className="w-4 h-4 text-accent"
                        />
                        <span className="text-sm text-text">{opt}</span>
                      </label>
                    )
                  }) : <p className="text-sm text-text-tertiary">选项格式错误</p>}
                </div>
              )}

              {(q.question_type === 'short_answer' || q.question_type === 'essay') && (
                <textarea
                  value={answers[q.answer_id || q.id] || ''}
                  onChange={e => setAnswers({ ...answers, [q.answer_id || q.id]: e.target.value })}
                  disabled={!isDelegate || isViewing}
                  rows={q.question_type === 'essay' ? 6 : 3}
                  className="textarea disabled:bg-surface/70 disabled:text-text-secondary"
                  placeholder={isDelegate && !isViewing ? '请输入你的答案...' : ''}
                />
              )}

              {q.question_type === 'true_false' && (
                <div className="flex gap-4">
                  {['true', 'false'].map(val => (
                    <label key={val} className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer ${
                      answers[q.answer_id || q.id] === val ? 'border-[#0071e3] bg-accent/10' : 'border-black/5'
                    }`}>
                      <input type="radio" name={`tf_${q.id}`} value={val}
                        checked={answers[q.answer_id || q.id] === val}
                        onChange={() => isDelegate && !isViewing && setAnswers({ ...answers, [q.answer_id || q.id]: val })}
                        disabled={!isDelegate || isViewing}
                        className="w-4 h-4 text-accent" />
                      <span className="text-sm">{val === 'true' ? '正确' : '错误'}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Display score/grading for staff */}
              {isGrader && (q.question_type === 'short_answer' || q.question_type === 'essay') && (
                <div className="mt-3 pt-3 border-t border-black/5">
                  <label className="text-xs text-text-secondary mr-2">评分 (满分{q.points}分):</label>
                  <input type="number" min="0" max={q.points}
                    value={answers[q.answer_id || q.id] || '0'}
                    onChange={e => setAnswers({ ...answers, [q.answer_id || q.id]: e.target.value })}
                    className="input w-20" />
                </div>
              )}

              {isViewing && q.is_correct !== null && (
                <div className="mt-2 text-xs">
                  {q.is_correct ? (
                    <span className="text-success">✓ 正确 (+{q.score || q.points}分)</span>
                  ) : (
                    <span className="text-danger">✗ 错误 (得分: {q.score || 0})</span>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Actions */}
          <div className="flex justify-end gap-3">
            {isDelegate && test.status === 'in_progress' && (
              <button onClick={handleSubmit} disabled={submitting} className="btn-primary disabled:opacity-50">
                {submitting ? '提交中...' : '提交测试'}
              </button>
            )}
            {isGrader && (
              <button onClick={handleGrade} disabled={submitting} className="px-6 py-2.5 bg-success text-white rounded-lg font-medium hover:bg-[#25b94d] disabled:opacity-50">
                {submitting ? '评分中...' : '完成评分'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
