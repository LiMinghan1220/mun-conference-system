import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homepageAPI } from '../services/api'
import { Globe, Calendar, MapPin, ArrowRight, ChevronRight, Users, BookOpen, Mail, Phone, ExternalLink, Shield, Flag, Menu, X } from 'lucide-react'

const navItems = [
  { key: 'about', label: '关于' },
  { key: 'schedule', label: '会议' },
  { key: 'committees', label: '委员会' },
  { key: 'contact', label: '联系' },
]

export default function Homepage() {
  const { user } = useAuth()
  const [sections, setSections] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [scrolled, setScrolled] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    homepageAPI.getSections()
      .then(res => setSections(res.data.sections || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  const heroSection = sections.find(s => s.section_key === 'hero')

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-2xl bg-accent flex items-center justify-center animate-pulse-soft">
            <Globe className="w-5 h-5 text-white" strokeWidth={2} />
          </div>
          <div className="text-[15px] text-text-secondary tracking-[-0.01em]">Loading...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* Navigation */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'bg-white/80 backdrop-blur-xl border-b border-black/[0.06] shadow-[0_1px_3px_rgba(0,0,0,0.02)]'
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-accent rounded-[12px] flex items-center justify-center shadow-[0_2px_6px_rgba(0,113,227,0.25)]">
                <Globe className="w-[18px] h-[18px] text-white" strokeWidth={2} />
              </div>
              <span className={`font-semibold tracking-[-0.02em] transition-colors duration-300 ${
                scrolled ? 'text-text' : heroSection ? 'text-white/90' : 'text-text'
              }`}>
                MUN Conference
              </span>
            </div>

            <div className={`hidden md:flex items-center gap-1 text-[13px] font-medium transition-colors duration-300 ${
              scrolled || !heroSection ? 'text-text' : 'text-white/80'
            }`}>
              {navItems.map(item => (
                <a key={item.key} href={`#${item.key}`} className="px-3 py-2 rounded-lg hover:bg-white/10 transition-all duration-150">
                  {item.label}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {user ? (
                <button
                  onClick={() => navigate('/dashboard')}
                  className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all duration-300 ${
                    scrolled || !heroSection
                      ? 'bg-accent text-white hover:shadow-[0_2px_8px_rgba(0,113,227,0.3)]'
                      : 'bg-white/20 backdrop-blur text-white hover:bg-white/30'
                  }`}
                >
                  进入系统
                </button>
              ) : (
                <>
                  <Link to="/login" className={`px-4 py-2 rounded-xl text-[13px] font-medium transition-all duration-300 ${
                    scrolled || !heroSection ? 'text-text hover:bg-black/[0.04]' : 'text-white/80 hover:text-white'
                  }`}>
                    登录
                  </Link>
                  <Link to="/register" className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all duration-300 ${
                    scrolled || !heroSection
                      ? 'bg-accent text-white hover:shadow-[0_2px_8px_rgba(0,113,227,0.3)]'
                      : 'bg-white/20 backdrop-blur text-white hover:bg-white/30'
                  }`}>
                    注册
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button onClick={() => setMobileNav(!mobileNav)} className="md:hidden p-2 rounded-lg hover:bg-black/5">
              {mobileNav ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Mobile nav panel */}
          {mobileNav && (
            <div className="md:hidden pb-3 border-t border-black/5 mt-2">
              {navItems.map(item => (
                <a key={item.key} href={`#${item.key}`} onClick={() => setMobileNav(false)}
                  className="block px-3 py-2.5 rounded-lg text-[14px] font-medium hover:bg-black/[0.04] transition-colors">
                  {item.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Sections */}
      <div>
        {sections.map((section, idx) => {
          switch (section.section_key) {
            case 'hero':
              return <HeroSection key={section.id} section={section} user={user} navigate={navigate} />
            case 'about':
              return <AboutSection key={section.id} section={section} />
            case 'schedule':
              return <ScheduleSection key={section.id} section={section} />
            case 'committee_intro':
              return <CommitteesSection key={section.id} section={section} />
            case 'contact':
              return <ContactSection key={section.id} section={section} />
            case 'faq':
              return <FAQSection key={section.id} section={section} />
            default:
              return <CustomSection key={section.id} section={section} />
          }
        })}

        {!sections.find(s => s.section_key === 'contact') && (
          <ContactSection section={{ title: '联系我们', content: '如有任何疑问，请联系大会秘书处', settings: {} }} />
        )}
      </div>

      {/* Footer */}
      <footer className="bg-text text-text-secondary py-16">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8">
          <div className="grid md:grid-cols-3 gap-12">
            <div>
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-8 h-8 bg-white/10 rounded-xl flex items-center justify-center">
                  <Globe className="w-[18px] h-[18px] text-white" strokeWidth={1.5} />
                </div>
                <span className="font-semibold text-white text-[15px] tracking-[-0.01em]">MUN Conference</span>
              </div>
              <p className="text-[13px] leading-relaxed">汇聚青年智慧，共议全球议题。<br />Model United Nations Conference System</p>
            </div>
            <div>
              <h4 className="text-white text-[13px] font-semibold mb-4 tracking-[-0.01em]">快速链接</h4>
              <div className="space-y-2.5 text-[13px]">
                <div><a href="#about" className="hover:text-white transition-colors duration-150">关于模联</a></div>
                <div><a href="#schedule" className="hover:text-white transition-colors duration-150">近期会议</a></div>
                <div><a href="#committees" className="hover:text-white transition-colors duration-150">委员会</a></div>
                {user && <div><Link to="/dashboard" className="hover:text-white transition-colors duration-150">管理系统</Link></div>}
              </div>
            </div>
            <div>
              <h4 className="text-white text-[13px] font-semibold mb-4 tracking-[-0.01em]">加入我们</h4>
              <div className="space-y-2.5 text-[13px]">
                {!user && <div><Link to="/register" className="hover:text-white transition-colors duration-150">代表注册</Link></div>}
                <div><Link to="/login" className="hover:text-white transition-colors duration-150">用户登录</Link></div>
              </div>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px]">
            <span>&copy; {new Date().getFullYear()} MUN Conference Management System.</span>
            <span className="flex items-center gap-1.5 text-white/40">
              <Shield className="w-3.5 h-3.5" strokeWidth={1.5} /> All rights reserved.
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

/* ===== Section Components ===== */

function HeroSection({ section, user, navigate }: { section: any; user: any; navigate: any }) {
  const s = section.settings || {}
  return (
    <section className="relative min-h-[92vh] flex items-center bg-text overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0071e3]/20 via-[#1d1d1f] to-[#af52de]/10" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMiI+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
        {/* Gradient orb */}
        <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-accent opacity-[0.06] blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] rounded-full bg-purple opacity-[0.04] blur-[100px]" />
      </div>

      <div className="relative w-full max-w-[1200px] mx-auto px-5 md:px-8 py-24 md:py-32">
        <div className="max-w-[640px]">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-white/70 text-[12px] font-medium mb-8 backdrop-blur">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse-soft" />
            {s.showConferences !== false ? `${new Date().getFullYear()} 年度会议报名进行中` : '欢迎来到模拟联合国'}
          </div>
          <h1 className="text-[42px] md:text-[56px] lg:text-[64px] font-bold text-white leading-[1.05] tracking-[-0.03em]">
            {section.title || '欢迎来到模拟联合国'}
          </h1>
          <p className="mt-6 text-[17px] md:text-[19px] text-white/60 leading-relaxed tracking-[-0.01em] max-w-[520px]">
            {section.content || '汇聚青年智慧，共议全球议题'}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            {(!user && s.showRegisterButton !== false) && (
              <button
                onClick={() => navigate('/register')}
                className="px-7 py-3.5 bg-accent text-white rounded-2xl text-[15px] font-semibold tracking-[-0.01em] hover:bg-accent-hover hover:shadow-[0_4px_16px_rgba(0,113,227,0.35)] transition-all duration-300 active:scale-[0.98]"
              >
                立即报名
              </button>
            )}
            {s.showConferences !== false && (
              <button
                onClick={() => document.getElementById('schedule')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="px-7 py-3.5 bg-white/10 text-white rounded-2xl text-[15px] font-medium tracking-[-0.01em] backdrop-blur hover:bg-white/15 transition-all duration-300 border border-white/10"
              >
                查看会议
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom scroll hint */}
      <div className="absolute bottom-10 inset-x-0 flex justify-center">
        <div className="w-6 h-10 rounded-full border-2 border-white/20 flex items-start justify-center p-1.5">
          <div className="w-1 h-2.5 bg-white/40 rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  )
}

function AboutSection({ section }: { section: any }) {
  return (
    <section id="about" className="py-28 md:py-36 bg-white">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="max-w-[680px] mx-auto text-center">
          <span className="text-[12px] font-semibold text-accent tracking-[0.04em] uppercase">About MUN</span>
          <h2 className="mt-4 text-[36px] md:text-[44px] font-bold text-text tracking-[-0.02em] leading-[1.15]">
            {section.title || '关于模拟联合国'}
          </h2>
          <p className="mt-6 text-[17px] text-text-secondary leading-relaxed tracking-[-0.01em] whitespace-pre-wrap">
            {section.content || '模拟联合国（Model United Nations，简称MUN）是对联合国及其他多边机构的仿真学术模拟。青年学生们扮演不同国家的外交官，参与国际热点问题的讨论。'}
          </p>
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { icon: Users, title: '学术交流', desc: '与来自各地的优秀代表同台辩论，碰撞思想火花' },
              { icon: Globe, title: '国际视野', desc: '深入了解全球热点议题，拓展世界格局' },
              { icon: BookOpen, title: '能力提升', desc: '锻炼公共演讲、辩论谈判与外交决策技巧' },
            ].map((f, i) => (
              <div key={i} className="card p-8 text-center group" style={{ animationDelay: `${i * 100 + 200}ms` }}>
                <div className="w-14 h-14 rounded-[18px] bg-accent-light flex items-center justify-center mx-auto mb-5 group-hover:scale-110 transition-transform duration-300">
                  <f.icon className="w-7 h-7 text-accent" strokeWidth={1.5} />
                </div>
                <h3 className="text-[17px] font-semibold text-text tracking-[-0.01em] mb-2">{f.title}</h3>
                <p className="text-[14px] text-text-secondary leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function ScheduleSection({ section }: { section: any }) {
  const conferences = section._conferences || []
  return (
    <section id="schedule" className="py-28 md:py-36 bg-surface">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="text-center mb-16">
          <span className="text-[12px] font-semibold text-accent tracking-[0.04em] uppercase">Upcoming</span>
          <h2 className="mt-4 text-[36px] md:text-[44px] font-bold text-text tracking-[-0.02em] leading-[1.15]">
            {section.title || '近期会议'}
          </h2>
          {section.content && <p className="mt-3 text-[17px] text-text-secondary tracking-[-0.01em]">{section.content}</p>}
        </div>

        {conferences.length === 0 ? (
          <div className="card p-16 text-center text-text-secondary text-[15px]">暂无开放会议，请关注后续通知</div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {conferences.map((conf: any, idx: number) => (
              <div key={conf.id} className="card card-interactive p-6 group animate-fade-in" style={{ animationDelay: `${idx * 80 + 100}ms` }}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[17px] font-semibold text-text tracking-[-0.01em] group-hover:text-accent transition-colors duration-200">
                      {conf.name}
                    </h3>
                    {conf.theme && <p className="mt-1.5 text-[14px] text-text-secondary">{conf.theme}</p>}
                  </div>
                  <span className={`badge ml-3 shrink-0 ${conf.status === 'open' ? 'badge-green' : 'badge-blue'}`}>
                    {{ open: '报名中', ongoing: '进行中' }[conf.status] || conf.status}
                  </span>
                </div>
                <div className="space-y-2.5 mt-5 pt-5 border-t border-black/[0.04]">
                  <div className="flex items-center gap-2.5 text-[13px] text-text-secondary">
                    <Calendar className="w-[15px] h-[15px]" strokeWidth={1.5} />
                    {conf.start_date} — {conf.end_date}
                  </div>
                  <div className="flex items-center gap-2.5 text-[13px] text-text-secondary">
                    <MapPin className="w-[15px] h-[15px]" strokeWidth={1.5} />
                    {conf.location || '地点待定'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function CommitteesSection({ section }: { section: any }) {
  const committees = section._committees || []
  if (committees.length === 0) return null
  return (
    <section id="committees" className="py-28 md:py-36 bg-white">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="text-center mb-16">
          <span className="text-[12px] font-semibold text-purple tracking-[0.04em] uppercase">Committees</span>
          <h2 className="mt-4 text-[36px] md:text-[44px] font-bold text-text tracking-[-0.02em] leading-[1.15]">
            {section.title || '委员会简介'}
          </h2>
          {section.content && <p className="mt-3 text-[17px] text-text-secondary tracking-[-0.01em]">{section.content}</p>}
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {committees.map((cm: any, idx: number) => (
            <div key={cm.id} className="card p-6 group animate-fade-in" style={{ animationDelay: `${idx * 80 + 100}ms` }}>
              <div className="w-10 h-10 rounded-[14px] bg-purple/[0.08] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <Flag className="w-5 h-5 text-purple" strokeWidth={1.5} />
              </div>
              <h3 className="text-[17px] font-semibold text-text tracking-[-0.01em] mb-1.5">{cm.name}</h3>
              {cm.topic && <p className="text-[14px] text-accent font-medium mb-3">{cm.topic}</p>}
              {cm.description && <p className="text-[13px] text-text-secondary mb-4 leading-relaxed">{cm.description}</p>}
              <div className="flex flex-wrap gap-2">
                <span className="badge badge-gray">{{ beginner: '入门', intermediate: '进阶', advanced: '高阶' }[cm.difficulty] || cm.difficulty}</span>
                <span className="badge badge-gray">{cm.language}</span>
                {cm.capacity > 0 && <span className="badge badge-gray">{cm.capacity} 席位</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ContactSection({ section }: { section: any }) {
  return (
    <section id="contact" className="py-28 md:py-36 bg-surface">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="max-w-[680px] mx-auto text-center">
          <span className="text-[12px] font-semibold text-success tracking-[0.04em] uppercase">Contact</span>
          <h2 className="mt-4 text-[36px] md:text-[44px] font-bold text-text tracking-[-0.02em] leading-[1.15]">
            {section.title || '联系我们'}
          </h2>
          {section.content && <p className="mt-3 text-[17px] text-text-secondary tracking-[-0.01em]">{section.content}</p>}
          <div className="mt-12 grid sm:grid-cols-3 gap-5">
            {[
              { icon: Mail, title: '邮箱', desc: 'secretariat@mun.org' },
              { icon: Phone, title: '电话', desc: '+86 10-1234-5678' },
              { icon: ExternalLink, title: '微信', desc: 'MUN_Conference' },
            ].map((c, i) => (
              <div key={i} className="card p-6 text-center group">
                <div className="w-12 h-12 rounded-2xl bg-surface flex items-center justify-center mx-auto mb-3 group-hover:bg-accent-light transition-colors duration-300">
                  <c.icon className="w-6 h-6 text-accent" strokeWidth={1.5} />
                </div>
                <h4 className="text-[14px] font-semibold text-text tracking-[-0.01em]">{c.title}</h4>
                <p className="text-[13px] text-text-secondary mt-1">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function FAQSection({ section }: { section: any }) {
  return (
    <section className="py-28 md:py-36 bg-white">
      <div className="max-w-[720px] mx-auto px-5 md:px-8">
        <h2 className="text-[36px] font-bold text-text tracking-[-0.02em] text-center mb-12">{section.title}</h2>
        <div className="text-[15px] text-text leading-relaxed whitespace-pre-wrap">{section.content}</div>
      </div>
    </section>
  )
}

function CustomSection({ section }: { section: any }) {
  const s = section.settings || {}
  const isDark = s.bgColor === 'dark'
  return (
    <section className={`py-24 md:py-32 ${isDark ? 'bg-text text-white' : 'bg-white'}`}>
      <div className="max-w-[720px] mx-auto px-5 md:px-8">
        {section.title && (
          <h2 className={`text-[36px] font-bold tracking-[-0.02em] mb-8 text-center ${isDark ? 'text-white' : 'text-text'}`}>
            {section.title}
          </h2>
        )}
        <div className={`text-[15px] leading-relaxed whitespace-pre-wrap ${isDark ? 'text-white/60' : 'text-text-secondary'}`}>
          {section.content}
        </div>
      </div>
    </section>
  )
}
