import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { statsAPI, conferencesAPI } from '../services/api'
import { BarChart3, Users, ClipboardList, BookOpen, Flag, Download } from 'lucide-react'

const statusMapColor: Record<string, string> = {
  pending: 'badge badge-orange', academic_test: 'badge badge-blue',
  under_review: 'badge badge-purple', accepted: 'badge badge-green',
  rejected: 'badge badge-red', waitlisted: 'badge badge-orange',
  cancelled: 'badge badge-gray',
}
const statusMapLabel: Record<string, string> = {
  pending: '待审核', academic_test: '学测中', under_review: '审核中', accepted: '已录取',
  rejected: '已拒绝', waitlisted: '候补', cancelled: '已取消',
}

export default function StatsPage() {
  const [overview, setOverview] = useState<any>(null)
  const [conferences, setConferences] = useState<any[]>([])
  const [selectedConf, setSelectedConf] = useState('')
  const [confStats, setConfStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    statsAPI.overview().then(res => setOverview(res.data)).catch(() => {})
    conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {})
    setLoading(false)
  }, [])

  useEffect(() => {
    if (selectedConf) {
      setLoading(true)
      statsAPI.conference(Number(selectedConf))
        .then(res => setConfStats(res.data))
        .catch(() => {})
        .finally(() => setLoading(false))
    } else {
      setConfStats(null)
    }
  }, [selectedConf])

  const handleExport = async () => {
    if (!selectedConf) { alert('请选择会议'); return }
    try {
      const res = await statsAPI.exportRegistrations({ conference_id: selectedConf })
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = 'registrations_export.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('导出失败') }
  }

  if (loading && !overview) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">数据统计</h1>

      {/* Overview */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard icon={Users} label="活跃用户" value={overview.totalUsers} accent="#0071e3" />
          <StatCard icon={BarChart3} label="进行中会议" value={overview.totalConferences} accent="#30d158" />
          <StatCard icon={Flag} label="委员会数" value={overview.totalCommittees} accent="#af52de" />
          <StatCard icon={ClipboardList} label="有效报名" value={overview.totalRegistrations} accent="#5856d6" />
          <StatCard icon={Users} label="待审核" value={overview.pendingRegistrations} accent="#ff9f0a" />
          <StatCard icon={BookOpen} label="已录取" value={overview.acceptedRegistrations} accent="#5ac8fa" />
        </div>
      )}

      {/* Conference selector */}
      <div className="flex items-center gap-3">
        <select value={selectedConf} onChange={e => setSelectedConf(e.target.value)} className="select">
          <option value="">选择会议查看详情</option>
          {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {selectedConf && (
          <button onClick={handleExport} className="btn-primary inline-flex items-center gap-2 bg-success hover:bg-success/90">
            <Download className="w-[15px] h-[15px]" /> 导出报名数据
          </button>
        )}
      </div>

      {/* Conference stats */}
      {confStats && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Registration stats */}
          <div className="card p-6">
            <h2 className="font-semibold text-text mb-4">报名状态分布</h2>
            <div className="space-y-3">
              {(confStats.registrationStats || []).map((s: any) => (
                <div key={s.status} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${statusMapColor[s.status] || 'badge badge-gray'}`}>
                      {statusMapLabel[s.status] || s.status}
                    </span>
                  </div>
                  <div className="flex-1 mx-4">
                    <div className="h-4 bg-surface rounded-full overflow-hidden">
                      <div className="h-full bg-accent rounded-full" style={{
                        width: `${Math.max(5, (s.cnt / Math.max(1, confStats.registrationStats.reduce((sum: number, st: any) => sum + st.cnt, 0))) * 100)}%`
                      }} />
                    </div>
                  </div>
                  <span className="text-sm font-medium text-text">{s.cnt}</span>
                </div>
              ))}
              {(!confStats.registrationStats || confStats.registrationStats.length === 0) && (
                <div className="text-center text-text-tertiary text-sm py-4">暂无数据</div>
              )}
            </div>
          </div>

          {/* Committee stats */}
          <div className="card p-6">
            <h2 className="font-semibold text-text mb-4">委员会席位概况</h2>
            <div className="space-y-3">
              {(confStats.committeeStats || []).map((cm: any) => (
                <div key={cm.id} className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text w-1/3 truncate">{cm.name}</span>
                  <div className="flex-1 mx-4">
                    <div className="h-4 bg-surface rounded-full overflow-hidden">
                      <div className="h-full bg-success rounded-full" style={{
                        width: `${cm.total_countries > 0 ? (cm.assigned_countries / cm.total_countries * 100) : 0}%`
                      }} />
                    </div>
                  </div>
                  <span className="text-sm text-text-secondary">{cm.assigned_countries}/{cm.total_countries}</span>
                </div>
              ))}
              {(!confStats.committeeStats || confStats.committeeStats.length === 0) && (
                <div className="text-center text-text-tertiary text-sm py-4">暂无数据</div>
              )}
            </div>
          </div>

          {/* Daily registrations */}
          <div className="card p-6 lg:col-span-2">
            <h2 className="font-semibold text-text mb-4">每日报名趋势（近30天）</h2>
            {(!confStats.dailyRegistrations || confStats.dailyRegistrations.length === 0) ? (
              <div className="text-center text-text-tertiary text-sm py-8">暂无数据</div>
            ) : (
              <div className="flex items-end gap-1 h-40">
                {confStats.dailyRegistrations.map((d: any) => {
                  const maxCount = Math.max(...confStats.dailyRegistrations.map((x: any) => x.cnt), 1)
                  const height = (d.cnt / maxCount) * 100
                  return (
                    <div key={d.day} className="flex-1 flex flex-col items-center justify-end h-full" title={`${d.day}: ${d.cnt}人`}>
                      <span className="text-xs text-text-secondary mb-1">{d.cnt}</span>
                      <div className="w-full bg-accent rounded-t" style={{ height: `${Math.max(height, 2)}%` }} />
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Test score distribution */}
          <div className="card p-6 lg:col-span-2">
            <h2 className="font-semibold text-text mb-4">学术测试成绩分布</h2>
            {(!confStats.testScores || confStats.testScores.length === 0) ? (
              <div className="text-center text-text-tertiary text-sm py-8">暂无数据</div>
            ) : (
              <div className="flex items-end gap-2 h-32">
                {(() => {
                  const scores = confStats.testScores.map((s: any) => s.total_score || 0)
                  const maxScore = Math.max(...scores, 1)
                  const buckets: Record<string, number> = {}
                  scores.forEach((s: number) => {
                    const bucket = `${Math.floor(s / 10) * 10}-${Math.floor(s / 10) * 10 + 9}`
                    buckets[bucket] = (buckets[bucket] || 0) + 1
                  })
                  const maxBucket = Math.max(...Object.values(buckets), 1)
                  return Object.entries(buckets).sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([range, count]) => (
                    <div key={range} className="flex-1 flex flex-col items-center justify-end h-full">
                      <span className="text-xs text-text-secondary mb-1">{count}</span>
                      <div className="w-full bg-success rounded-t" style={{ height: `${(count / maxBucket) * 100}%` }} />
                      <span className="text-xs text-text-tertiary mt-1">{range}</span>
                    </div>
                  ))
                })()}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon: Icon, label, value, accent }: { icon: any; label: string; value: number; accent: string }) {
  return (
    <div className="card p-5 flex items-center gap-4 group">
      <div className="w-11 h-11 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300" style={{backgroundColor: accent + '10'}}>
        <Icon className="w-[22px] h-[22px]" style={{color: accent}} strokeWidth={1.5} />
      </div>
      <div>
        <div className="text-[24px] font-bold text-text tracking-[-0.02em] leading-none">{value}</div>
        <div className="text-[12px] text-text-secondary mt-1">{label}</div>
      </div>
    </div>
  )
}
