import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { statsAPI, registrationsAPI, conferencesAPI, notificationsAPI, interviewsAPI } from '../services/api'
import { Globe, Users, ClipboardList, BookOpen, Bell, ArrowRight, TrendingUp, CheckCircle2, Clock, ChevronRight, MessageSquare } from 'lucide-react'
import StatCard from '../components/ui/StatCard'

export default function Dashboard() {
  const { user, isAdminOrSecretariat } = useAuth()
  const [stats, setStats] = useState<any>(null)
  const [recentRegs, setRecentRegs] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [conferences, setConferences] = useState<any[]>([])
  const [interviews, setInterviews] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([
      isAdminOrSecretariat ? statsAPI.overview() : Promise.resolve(null),
      registrationsAPI.list({ limit: '5' }),
      notificationsAPI.list({ limit: '5', is_read: '0' }),
      conferencesAPI.list({ limit: '6' }),
      interviewsAPI.list({}).catch(() => ({ data: { interviews: [] } })),
    ]).then(([statsRes, regRes, notifRes, confRes, interviewRes]) => {
      if (statsRes) setStats(statsRes.data)
      setRecentRegs(regRes.data.registrations || [])
      setNotifications(notifRes.data.notifications || [])
      setConferences(confRes.data.conferences || [])
      setInterviews((interviewRes as any)?.data?.interviews || [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [isAdminOrSecretariat])

  const statusBadge = (status: string) => {
    const m: Record<string, { label: string; cls: string }> = {
      pending: { label: '待审核', cls: 'badge-orange' },
      academic_test: { label: '学测中', cls: 'badge-blue' },
      under_review: { label: '审核中', cls: 'badge-purple' },
      accepted: { label: '已录取', cls: 'badge-green' },
      rejected: { label: '已拒绝', cls: 'badge-red' },
      waitlisted: { label: '候补', cls: 'badge-orange' },
      cancelled: { label: '已取消', cls: 'badge-gray' },
    }
    return m[status] || { label: status, cls: 'badge-gray' }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-9 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="skeleton h-24 rounded-2xl" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <div className="animate-fade-in">
        <h1 className="section-title">
          {new Date().getHours() < 12 ? '早上好' : new Date().getHours() < 18 ? '下午好' : '晚上好'}，{user?.real_name}
        </h1>
        <p className="section-subtitle">欢迎回到模拟联合国报名与会务管理系统</p>
      </div>

      {/* Stats row (admin only) */}
      {isAdminOrSecretariat && stats && (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 animate-fade-in" style={{ animationDelay: '100ms' }}>
          <StatCard icon={Users} label="活跃用户" value={stats.totalUsers} accent="#0071e3" />
          <StatCard icon={Globe} label="进行中会议" value={stats.totalConferences} accent="#30d158" />
          <StatCard icon={FlagIcon} label="委员会" value={stats.totalCommittees} accent="#af52de" />
          <StatCard icon={ClipboardList} label="有效报名" value={stats.totalRegistrations} accent="#ff9f0a" />
          <StatCard icon={Clock} label="待审核" value={stats.pendingRegistrations} accent="#ff3b30" />
          <StatCard icon={CheckCircle2} label="已录取" value={stats.acceptedRegistrations} accent="#30d158" />
        </div>
      )}

      {/* Two-column layout */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Conference cards */}
          {conferences.length > 0 && (
            <div className="card p-0 overflow-hidden animate-fade-in" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.04]">
                <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">开放会议</h2>
                <button onClick={() => navigate('/dashboard/conferences')} className="btn-ghost py-1.5 text-[12px]">
                  查看全部 <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </div>
              <div className="divide-y divide-black/[0.03]">
                {conferences.slice(0, 4).map((conf: any) => (
                  <div
                    key={conf.id}
                    onClick={() => navigate(`/dashboard/conferences/${conf.id}`)}
                    className="flex items-center justify-between px-6 py-4 hover:bg-surface/70 transition-colors duration-150 cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1 mr-4">
                      <div className="text-[14px] font-medium text-text group-hover:text-accent transition-colors duration-200 truncate tracking-[-0.01em]">
                        {conf.name}
                      </div>
                      <div className="text-[12px] text-text-secondary mt-0.5">
                        {conf.start_date} — {conf.end_date} · {conf.location || '地点待定'}
                      </div>
                    </div>
                    <span className={`badge shrink-0 ${
                      conf.status === 'open' ? 'badge-green' :
                      conf.status === 'draft' ? 'badge-gray' :
                      conf.status === 'ongoing' ? 'badge-blue' : 'badge-gray'
                    }`}>
                      {{ open: '开放报名', draft: '草稿', ongoing: '进行中', finished: '已结束' }[conf.status] || conf.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent registrations */}
          <div className="card p-0 overflow-hidden animate-fade-in" style={{ animationDelay: '200ms' }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.04]">
              <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">最近报名</h2>
              <button onClick={() => navigate('/dashboard/registrations')} className="btn-ghost py-1.5 text-[12px]">
                查看全部 <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
            {recentRegs.length === 0 ? (
              <div className="px-6 py-12 text-center text-[14px] text-text-secondary">暂无报名记录</div>
            ) : (
              <div className="divide-y divide-black/[0.03]">
                {recentRegs.map((reg: any) => {
                  const sb = statusBadge(reg.status)
                  return (
                    <div
                      key={reg.id}
                      onClick={() => navigate(`/dashboard/registrations/${reg.id}`)}
                      className="flex items-center justify-between px-6 py-3.5 hover:bg-surface/70 transition-colors duration-150 cursor-pointer"
                    >
                      <div>
                        <div className="text-[14px] font-medium text-text tracking-[-0.01em]">{reg.conference_name}</div>
                        <div className="text-[12px] text-text-secondary mt-0.5">{reg.real_name} · {reg.institution || '未知院校'}</div>
                      </div>
                      <span className={`badge ${sb.cls}`}>{sb.label}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Side column */}
        <div className="space-y-5">
          {/* Notifications */}
          <div className="card p-0 overflow-hidden animate-fade-in" style={{ animationDelay: '250ms' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.04]">
              <h2 className="text-[15px] font-semibold text-text tracking-[-0.01em]">通知</h2>
              <button onClick={() => navigate('/dashboard/notifications')} className="btn-ghost py-1.5 text-[12px]">
                全部 <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center text-[13px] text-text-secondary">暂无新通知</div>
            ) : (
              <div className="divide-y divide-black/[0.03]">
                {notifications.map((n: any) => (
                  <div key={n.id} className="px-5 py-3.5 hover:bg-surface/70 transition-colors duration-150">
                    <div className="flex items-start gap-2.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
                      <div>
                        <div className="text-[13px] font-medium text-text tracking-[-0.01em] line-clamp-1">{n.title}</div>
                        <div className="text-[12px] text-text-secondary mt-1 line-clamp-2 leading-relaxed">{n.content}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick actions */}
          <div className="card p-5 animate-fade-in" style={{ animationDelay: '300ms' }}>
            <h3 className="text-[13px] font-semibold text-text tracking-[-0.01em] mb-3">快捷操作</h3>
            <div className="space-y-1.5">
              {user?.role === 'delegate' && (
                <button onClick={() => navigate('/dashboard/conferences')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] text-text hover:bg-surface transition-colors duration-150">
                  <Globe className="w-[16px] h-[16px] text-accent" strokeWidth={1.5} /> 浏览会议并报名
                </button>
              )}
              {user?.role === 'delegate' && (
                <button onClick={() => navigate('/dashboard/tests')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] text-text hover:bg-surface transition-colors duration-150">
                  <BookOpen className="w-[16px] h-[16px] text-purple" strokeWidth={1.5} /> 完成学术测试
                </button>
              )}
              {(isAdminOrSecretariat || user?.role === 'chair') && (
                <button onClick={() => navigate('/dashboard/registrations')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] text-text hover:bg-surface transition-colors duration-150">
                  <ClipboardList className="w-[16px] h-[16px] text-warning" strokeWidth={1.5} /> 审核报名申请
                </button>
              )}
              <button onClick={() => navigate('/dashboard/files')} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] text-text hover:bg-surface transition-colors duration-150">
                <FileIcon className="w-[16px] h-[16px] text-success" strokeWidth={1.5} /> 下载会议文件
              </button>
            </div>
          </div>

          {/* Interview queue for chairs */}
          {(user?.role === 'chair' || isAdminOrSecretariat) && interviews.length > 0 && (
            <div className="card p-5">
              <h3 className="text-[15px] font-semibold text-text mb-3 flex items-center gap-2">
                <MessageSquare className="w-[16px] h-[16px] text-accent" strokeWidth={1.5} />
                面试队列 ({interviews.length})
              </h3>
              <div className="divide-y divide-black/[0.04]">
                {interviews.filter(iv => iv.status === 'pending').slice(0, 10).map((iv: any) => (
                  <div key={iv.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <button onClick={() => navigate(`/dashboard/registrations/${iv.registration_id}`)} className="text-[13px] font-medium text-accent hover:text-accent/80">
                        {iv.delegate_name}
                      </button>
                      <div className="text-[11px] text-text-tertiary mt-0.5">
                        {iv.username} · {iv.institution || '无院校'}
                        {iv.committee_name && ` · ${iv.committee_name}`}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        try { await interviewsAPI.updateStatus(iv.id, 'completed'); setInterviews(prev => prev.map(i => i.id === iv.id ? { ...i, status: 'completed' } : i)); } catch {}
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-success/10 text-success hover:bg-success/20 transition-colors"
                    >完成</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interviewer info for delegates */}
          {user?.role === 'delegate' && interviews.length > 0 && interviews[0].interviewer_name && (
            <div className="card p-5">
              <h3 className="text-[15px] font-semibold text-text mb-3 flex items-center gap-2">
                <MessageSquare className="w-[16px] h-[16px] text-accent" strokeWidth={1.5} />
                您的面试官
              </h3>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                  <span className="text-sm font-semibold text-accent">{interviews[0].interviewer_name?.[0]}</span>
                </div>
                <div>
                  <div className="font-medium text-text text-sm">{interviews[0].interviewer_name}</div>
                  <div className="text-xs text-text-secondary">{interviews[0].interviewer_email}</div>
                  {interviews[0].interviewer_phone && <div className="text-xs text-text-secondary">电话: {interviews[0].interviewer_phone}</div>}
                </div>
              </div>
              <p className="text-xs text-text-tertiary mt-2">请主动联系面试官安排面试时间</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function FlagIcon(props: any) {
  return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
}

function FileIcon(props: any) {
  return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
}
