import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useState, useEffect, useRef } from 'react'
import { notificationsAPI } from '../../services/api'
import {
  Globe, Users, FileText, Bell, BarChart3, Menu, X, LogOut, User, ChevronDown,
  ClipboardList, BookOpen, Flag, Home, Sparkles, Layout as LayoutIcon
} from 'lucide-react'

const roleLabel: Record<string, string> = {
  admin: 'Administrator', secretariat: '秘书处', chair: '主席团', delegate: '代表'
}

const navItems: Record<string, { to: string; label: string; icon: any }[]> = {
  admin: [
    { to: '/dashboard', label: '仪表盘', icon: BarChart3 },
    { to: '/dashboard/conferences', label: '会议管理', icon: Globe },
    { to: '/dashboard/registrations', label: '报名管理', icon: ClipboardList },
    { to: '/dashboard/tests', label: '学术测试', icon: BookOpen },
    { to: '/dashboard/assignments', label: '国家分配', icon: Flag },
    { to: '/dashboard/files', label: '文件管理', icon: FileText },
    { to: '/dashboard/announcements', label: '公告管理', icon: Bell },
    { to: '/dashboard/stats', label: '数据统计', icon: BarChart3 },
    { to: '/dashboard/users', label: '用户管理', icon: Users },
    { to: '/dashboard/homepage-editor', label: '主页编辑', icon: LayoutIcon },
  ],
  secretariat: [
    { to: '/dashboard', label: '仪表盘', icon: BarChart3 },
    { to: '/dashboard/conferences', label: '会议管理', icon: Globe },
    { to: '/dashboard/registrations', label: '报名管理', icon: ClipboardList },
    { to: '/dashboard/tests', label: '学术测试', icon: BookOpen },
    { to: '/dashboard/assignments', label: '国家分配', icon: Flag },
    { to: '/dashboard/files', label: '文件管理', icon: FileText },
    { to: '/dashboard/announcements', label: '公告管理', icon: Bell },
    { to: '/dashboard/stats', label: '数据统计', icon: BarChart3 },
    { to: '/dashboard/users', label: '用户管理', icon: Users },
  ],
  chair: [
    { to: '/dashboard', label: '仪表盘', icon: BarChart3 },
    { to: '/dashboard/conferences', label: '我的会议', icon: Globe },
    { to: '/dashboard/registrations', label: '代表管理', icon: ClipboardList },
    { to: '/dashboard/tests', label: '学术测试', icon: BookOpen },
    { to: '/dashboard/assignments', label: '席位分配', icon: Flag },
    { to: '/dashboard/files', label: '文件管理', icon: FileText },
    { to: '/dashboard/announcements', label: '公告', icon: Bell },
  ],
  delegate: [
    { to: '/dashboard', label: '仪表盘', icon: BarChart3 },
    { to: '/dashboard/conferences', label: '报名参会', icon: Globe },
    { to: '/dashboard/tests', label: '学术测试', icon: BookOpen },
    { to: '/dashboard/files', label: '文件下载', icon: FileText },
    { to: '/dashboard/announcements', label: '公告', icon: Bell },
  ],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate()
  const menuRef = useRef<HTMLDivElement>(null)

  const items = navItems[user?.role || 'delegate'] || navItems.delegate

  useEffect(() => {
    if (user) {
      notificationsAPI.list({ limit: '1' }).then(res => {
        setUnreadCount(res.data.unreadCount || 0)
      }).catch(() => {})
    }
  }, [user])

  // Close sidebar on route change
  useEffect(() => { setSidebarOpen(false) }, [location])

  // Close user menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const getPageTitle = () => {
    const flat = Object.values(navItems).flat()
    const match = flat.find(item => {
      if (item.to === '/dashboard' && location.pathname === '/dashboard') return true
      if (item.to !== '/dashboard' && location.pathname.startsWith(item.to)) return true
      return false
    })
    return match?.label || ''
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-text/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/95 backdrop-blur-xl border-r border-black/[0.06] flex flex-col min-h-0 transition-all duration-300 ease-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo area */}
        <div className="flex items-center gap-3 h-16 px-5 border-b border-black/[0.04]">
          <div className="w-9 h-9 bg-accent rounded-[14px] flex items-center justify-center shadow-[0_2px_8px_rgba(0,113,227,0.25)]">
            <Globe className="w-5 h-5 text-white" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-text tracking-[-0.01em] leading-tight">MUN</div>
            <div className="text-[10px] text-text-secondary tracking-[0.02em] uppercase">Conference</div>
          </div>
          <button
            className="lg:hidden ml-auto w-8 h-8 flex items-center justify-center rounded-full bg-surface"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-4 h-4 text-text-secondary" strokeWidth={1.5} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto min-h-0">
          {items.map((item, idx) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dashboard'}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 truncate ${
                  isActive
                    ? 'bg-text/[0.06] text-text'
                    : 'text-text-secondary hover:bg-text/[0.03] hover:text-text'
                }`
              }
              style={{ animationDelay: `${idx * 30}ms` }}
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={`w-[18px] h-[18px] transition-all duration-200 ${
                      isActive ? 'text-accent' : 'text-text-secondary group-hover:text-text'
                    }`}
                    strokeWidth={isActive ? 2 : 1.5}
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-accent animate-fade-in-scale" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom */}
        <div className="px-4 py-3 border-t border-black/[0.04]">
          <a
            href="/"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] text-text-secondary hover:bg-surface hover:text-text transition-all duration-150"
          >
            <Home className="w-[15px] h-[15px]" strokeWidth={1.5} />
            返回首页
          </a>
        </div>
      </aside>

      {/* Main */}
      <div className="lg:pl-64">
        {/* Header */}
        <header
          className={`sticky top-0 z-30 transition-all duration-300 ${
            scrolled
              ? 'bg-white/80 backdrop-blur-xl border-b border-black/[0.06] shadow-[0_1px_3px_rgba(0,0,0,0.02)]'
              : 'bg-transparent'
          }`}
        >
          <div className="flex items-center justify-between h-14 px-5">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden w-8 h-8 flex items-center justify-center rounded-full bg-surface"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-[18px] h-[18px] text-text" strokeWidth={1.5} />
              </button>
              <span className="text-[15px] font-semibold text-text tracking-[-0.01em]">
                {getPageTitle()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Notification bell */}
              <button
                onClick={() => navigate('/dashboard/notifications')}
                className="relative w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface transition-all duration-150"
              >
                <Bell className="w-[18px] h-[18px] text-text-secondary" strokeWidth={1.5} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-[7px] h-[7px] rounded-full bg-danger ring-2 ring-white" />
                )}
              </button>

              {/* User */}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2.5 pl-2 pr-1.5 py-1 rounded-full hover:bg-surface transition-all duration-150"
                >
                  <div className="w-7 h-7 rounded-full bg-accent/10 flex items-center justify-center overflow-hidden">
                    <User className="w-3.5 h-3.5 text-accent" strokeWidth={2} />
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="text-[13px] font-medium text-text leading-tight tracking-[-0.01em]">{user?.real_name}</div>
                    <div className="text-[10px] text-text-secondary tracking-[0.02em] uppercase">{roleLabel[user?.role || 'delegate']}</div>
                  </div>
                  <ChevronDown className={`hidden sm:block w-3.5 h-3.5 text-text-secondary transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] border border-black/[0.06] py-1.5 z-20 animate-fade-in-scale origin-top-right">
                    <div className="px-4 py-3 border-b border-black/[0.04]">
                      <div className="text-[13px] font-semibold text-text">{user?.real_name}</div>
                      <div className="text-[12px] text-text-secondary mt-0.5">{user?.email}</div>
                    </div>
                    <button
                      onClick={() => { setUserMenuOpen(false); navigate('/dashboard/notifications'); }}
                      className="w-full text-left px-4 py-2.5 text-[13px] text-text hover:bg-surface flex items-center gap-2.5 transition-colors duration-100"
                    >
                      <Bell className="w-[15px] h-[15px] text-text-secondary" strokeWidth={1.5} />
                      通知中心
                      {unreadCount > 0 && (
                        <span className="ml-auto text-[11px] text-text-secondary">{unreadCount} 未读</span>
                      )}
                    </button>
                    <button
                      onClick={() => { setUserMenuOpen(false); logout(); navigate('/login'); }}
                      className="w-full text-left px-4 py-2.5 text-[13px] text-danger hover:bg-danger/4 flex items-center gap-2.5 transition-colors duration-100"
                    >
                      <LogOut className="w-[15px] h-[15px]" strokeWidth={1.5} />
                      退出登录
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page */}
        <main className="p-5 md:p-7 lg:p-8 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
