import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Globe, ArrowRight, Eye, EyeOff } from 'lucide-react'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(username, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败，请检查用户名和密码')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Left: Brand */}
      <div className="hidden lg:flex lg:w-[42%] relative bg-text overflow-hidden flex-col justify-center px-16">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-br from-[#0071e3]/30 via-[#1d1d1f] to-[#af52de]/15" />
          <div className="absolute top-[-20%] right-[-20%] w-[500px] h-[500px] rounded-full bg-accent opacity-[0.05] blur-[100px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[350px] h-[350px] rounded-full bg-purple opacity-[0.03] blur-[80px]" />
        </div>
        <div className="relative z-10 max-w-[380px]">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-11 h-11 bg-white rounded-[16px] flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.2)]">
              <Globe className="w-6 h-6 text-accent" strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-[17px] font-semibold text-white tracking-[-0.01em]">MUN</div>
              <div className="text-[11px] text-white/40 tracking-[0.04em] uppercase">Conference System</div>
            </div>
          </div>
          <h1 className="text-[36px] font-bold text-white leading-[1.15] tracking-[-0.02em]">
            模拟联合国<br />报名与会务管理
          </h1>
          <p className="mt-4 text-[15px] text-white/50 leading-relaxed">
            汇聚青年智慧，共议全球议题。登录进入您的管理后台。
          </p>
        </div>
        <div className="absolute bottom-12 left-16 text-[12px] text-white/25">
          &copy; {new Date().getFullYear()} MUN Conference
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center p-5 md:p-8">
        <div className="w-full max-w-[400px] animate-fade-in">
          <div className="flex lg:hidden items-center gap-3 mb-10 justify-center">
            <div className="w-10 h-10 bg-text rounded-[14px] flex items-center justify-center">
              <Globe className="w-5 h-5 text-white" strokeWidth={1.5} />
            </div>
            <span className="text-[17px] font-semibold tracking-[-0.01em]">MUN Conference</span>
          </div>

          <div className="mb-8">
            <h2 className="text-[28px] font-bold text-text tracking-[-0.02em]">登录</h2>
            <p className="mt-1.5 text-[15px] text-text-secondary">欢迎回来，请登录您的账号</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-2xl bg-danger/6 text-danger text-[13px] font-medium tracking-[-0.01em]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">用户名 / 邮箱</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="input"
                placeholder="请输入用户名"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">密码</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="input pr-11"
                  placeholder="请输入密码"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-text-secondary hover:text-text hover:bg-surface-elevated transition-all duration-100"
                >
                  {showPwd ? <EyeOff className="w-[15px] h-[15px]" strokeWidth={1.5} /> : <Eye className="w-[15px] h-[15px]" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-[15px] mt-2"
            >
              {loading ? (
                <span className="flex items-center gap-2">登录中<span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /></span>
              ) : (
                <span className="flex items-center gap-2">登录<ArrowRight className="w-[15px] h-[15px]" strokeWidth={2} /></span>
              )}
            </button>
          </form>

          <div className="mt-8 text-center">
            <span className="text-[14px] text-text-secondary">还没有账号？</span>{' '}
            <Link to="/register" className="text-[14px] font-medium text-accent hover:text-[#0077ed] transition-colors duration-150">
              立即注册
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
