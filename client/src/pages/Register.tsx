import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Globe, ArrowRight } from 'lucide-react'

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '', real_name: '', institution: '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  const update = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirmPassword) {
      setError('两次输入的密码不一致')
      return
    }
    if (form.password.length < 6) {
      setError('密码长度不能少于6位')
      return
    }
    setError('')
    setLoading(true)
    try {
      await register({ username: form.username, email: form.email, password: form.password, real_name: form.real_name, institution: form.institution, phone: form.phone })
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.response?.data?.error || '注册失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Left: Brand */}
      <div className="hidden lg:flex lg:w-[42%] relative bg-text overflow-hidden flex-col justify-center px-16">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-br from-[#30d158]/20 via-[#1d1d1f] to-[#0071e3]/15" />
          <div className="absolute top-[-20%] right-[-20%] w-[500px] h-[500px] rounded-full bg-success opacity-[0.04] blur-[100px]" />
        </div>
        <div className="relative z-10 max-w-[380px]">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-11 h-11 bg-white rounded-[16px] flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.2)]">
              <Globe className="w-6 h-6 text-success" strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-[17px] font-semibold text-white tracking-[-0.01em]">MUN</div>
              <div className="text-[11px] text-white/40 tracking-[0.04em] uppercase">Conference System</div>
            </div>
          </div>
          <h1 className="text-[36px] font-bold text-white leading-[1.15] tracking-[-0.02em]">
            创建您的<br />模联账号
          </h1>
          <p className="mt-4 text-[15px] text-white/50 leading-relaxed">
            加入模拟联合国大会，开启您的国际事务与外交之旅。
          </p>
        </div>
        <div className="absolute bottom-12 left-16 text-[12px] text-white/25">
          &copy; {new Date().getFullYear()} MUN Conference
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center p-5 md:p-8">
        <div className="w-full max-w-[460px] animate-fade-in">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 bg-text rounded-[14px] flex items-center justify-center">
              <Globe className="w-5 h-5 text-white" strokeWidth={1.5} />
            </div>
            <span className="text-[17px] font-semibold tracking-[-0.01em]">MUN Conference</span>
          </div>

          <div className="mb-7">
            <h2 className="text-[28px] font-bold text-text tracking-[-0.02em]">创建账号</h2>
            <p className="mt-1.5 text-[15px] text-text-secondary">填写信息加入模联大家庭</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="p-3.5 rounded-2xl bg-danger/6 text-danger text-[13px] font-medium tracking-[-0.01em]">{error}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">用户名 *</label>
                <input type="text" value={form.username} onChange={update('username')} required className="input" placeholder="用户名" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">邮箱 *</label>
                <input type="email" value={form.email} onChange={update('email')} required className="input" placeholder="email@example.com" />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">真实姓名 *</label>
              <input type="text" value={form.real_name} onChange={update('real_name')} required className="input" placeholder="您的真实姓名" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">密码 *</label>
                <input type="password" value={form.password} onChange={update('password')} required className="input" placeholder="至少6位" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">确认密码 *</label>
                <input type="password" value={form.confirmPassword} onChange={update('confirmPassword')} required className="input" placeholder="再次输入" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">院校</label>
                <input type="text" value={form.institution} onChange={update('institution')} className="input" placeholder="您的学校" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">手机号</label>
                <input type="text" value={form.phone} onChange={update('phone')} className="input" placeholder="可选" />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-[15px] mt-2">
              {loading ? (
                <span className="flex items-center gap-2">注册中<span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /></span>
              ) : (
                <span className="flex items-center gap-2">创建账号 <ArrowRight className="w-[15px] h-[15px]" strokeWidth={2} /></span>
              )}
            </button>
          </form>

          <div className="mt-8 text-center">
            <span className="text-[14px] text-text-secondary">已有账号？</span>{' '}
            <Link to="/login" className="text-[14px] font-medium text-accent hover:text-[#0077ed] transition-colors duration-150">
              立即登录
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
