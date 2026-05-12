import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { usersAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import Modal from '../components/ui/Modal'
import { Edit, Shield, UserCheck, UserX, Key, Trash2 } from 'lucide-react'

const roleLabels: Record<string, { label: string; color: string }> = {
  admin: { label: '管理员', color: 'badge badge-red' },
  secretariat: { label: '秘书处', color: 'badge badge-purple' },
  chair: { label: '主席团', color: 'badge badge-blue' },
  delegate: { label: '代表', color: 'badge badge-green' },
}

const roleOptions = ['admin', 'secretariat', 'chair', 'delegate']

export default function UserManagement() {
  const { isAdmin } = useAuth()
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [filterRole, setFilterRole] = useState('')
  const [searchText, setSearchText] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const searchTimer = useRef<ReturnType<typeof setTimeout>>()

  // Edit modal
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [editForm, setEditForm] = useState({ username: '', email: '', real_name: '', phone: '', institution: '', role: '' })

  // Password modal
  const [showPwdModal, setShowPwdModal] = useState(false)
  const [pwdUserId, setPwdUserId] = useState<number | null>(null)
  const [newPassword, setNewPassword] = useState('')

  const fetchData = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '20' }
    if (filterRole) params.role = filterRole
    if (debouncedSearch) params.search = debouncedSearch
    usersAPI.list(params)
      .then(res => { setUsers(res.data.users); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [page, filterRole, debouncedSearch])

  const handleRoleChange = async (userId: number, role: string) => {
    try { await usersAPI.updateRole(userId, role); fetchData() } catch (err: any) { alert(err.response?.data?.error || '操作失败') }
  }

  const handleToggleActive = async (userId: number) => {
    try { await usersAPI.toggleActive(userId); fetchData() } catch (err: any) { alert(err.response?.data?.error || '操作失败') }
  }

  const openEdit = (user: any) => {
    setEditingUser(user)
    setEditForm({
      username: user.username || '',
      email: user.email || '',
      real_name: user.real_name || '',
      phone: user.phone || '',
      institution: user.institution || '',
      role: user.role || 'delegate',
    })
    setShowEditModal(true)
  }

  const handleEditSave = async () => {
    if (!editingUser) return
    try {
      await usersAPI.edit(editingUser.id, editForm)
      setShowEditModal(false); setEditingUser(null)
      fetchData()
    } catch (err: any) { alert(err.response?.data?.error || '保存失败') }
  }

  const openPasswordReset = (userId: number) => {
    setPwdUserId(userId)
    setNewPassword('')
    setShowPwdModal(true)
  }

  const handlePasswordReset = async () => {
    if (!pwdUserId || !newPassword) { alert('请输入新密码'); return }
    if (newPassword.length < 6) { alert('密码长度不能少于6位'); return }
    try {
      await usersAPI.resetPassword(pwdUserId, newPassword)
      setShowPwdModal(false); setPwdUserId(null)
      alert('密码已重置')
    } catch (err: any) { alert(err.response?.data?.error || '重置失败') }
  }

  const columns = [
    { key: 'id', label: 'ID', className: 'w-14' },
    {
      key: 'user', label: '用户',
      render: (row: any) => (
        <div>
          <div className="font-medium text-sm">{row.real_name}</div>
          <div className="text-xs text-text-tertiary">@{row.username}</div>
        </div>
      ),
    },
    { key: 'email', label: '邮箱' },
    { key: 'institution', label: '院校', render: (row: any) => <span className="text-sm">{row.institution || '-'}</span> },
    { key: 'phone', label: '手机', render: (row: any) => <span className="text-sm text-text-secondary">{row.phone || '-'}</span> },
    {
      key: 'role', label: '角色',
      render: (row: any) => (
        <span className={`text-xs font-medium ${roleLabels[row.role]?.color || 'badge badge-gray'}`}>
          {roleLabels[row.role]?.label || row.role}
        </span>
      ),
    },
    {
      key: 'status', label: '状态',
      render: (row: any) => (
        <span className={`text-xs font-medium ${row.is_active ? 'text-success' : 'text-danger'}`}>
          {row.is_active ? '正常' : '已禁用'}
        </span>
      ),
    },
    {
      key: 'created_at', label: '注册时间',
      render: (row: any) => <span className="text-xs text-text-secondary">{row.created_at ? new Date(row.created_at).toLocaleDateString() : '-'}</span>,
    },
    {
      key: 'actions', label: '操作',
      render: (row: any) => isAdmin ? (
        <div className="flex items-center gap-1 flex-wrap">
          <button onClick={() => openEdit(row)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title="编辑信息">
            <Edit className="w-[18px] h-[18px]" />
          </button>
          <button onClick={() => openPasswordReset(row.id)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title="重置密码">
            <Key className="w-[18px] h-[18px]" />
          </button>
          <select value={row.role} onChange={(e) => handleRoleChange(row.id, e.target.value)}
            className="select w-auto text-xs">
            {roleOptions.map(r => <option key={r} value={r}>{roleLabels[r]?.label}</option>)}
          </select>
          <button onClick={() => handleToggleActive(row.id)}
            className={`p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150`}
            title={row.is_active ? '禁用' : '启用'}>
            {row.is_active ? <UserX className="w-[18px] h-[18px]" /> : <UserCheck className="w-[18px] h-[18px]" />}
          </button>
        </div>
      ) : null,
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">用户管理</h1>

      <div className="flex flex-wrap gap-3">
        <input type="text" value={searchText} onChange={e => { setSearchText(e.target.value); setPage(1); clearTimeout(searchTimer.current); searchTimer.current = setTimeout(() => setDebouncedSearch(e.target.value), 300); }}
          placeholder="搜索用户名/邮箱/姓名..." className="input w-64" />
        <select value={filterRole} onChange={e => { setFilterRole(e.target.value); setPage(1); }} className="select">
          <option value="">全部角色</option>
          {Object.entries(roleLabels).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={users} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无用户" />

      {/* Edit User Modal */}
      <Modal open={showEditModal} onClose={() => setShowEditModal(false)} title="编辑用户信息" size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">用户名</label>
              <input type="text" value={editForm.username} onChange={e => setEditForm({ ...editForm, username: e.target.value })}
                className="input w-full" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">邮箱</label>
              <input type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })}
                className="input w-full" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">真实姓名</label>
              <input type="text" value={editForm.real_name} onChange={e => setEditForm({ ...editForm, real_name: e.target.value })}
                className="input w-full" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">角色</label>
              <select value={editForm.role} onChange={e => setEditForm({ ...editForm, role: e.target.value })}
                className="select w-full">
                {roleOptions.map(r => <option key={r} value={r}>{roleLabels[r]?.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">手机号</label>
              <input type="text" value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })}
                className="input w-full" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">院校</label>
              <input type="text" value={editForm.institution} onChange={e => setEditForm({ ...editForm, institution: e.target.value })}
                className="input w-full" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-black/5">
            <button onClick={() => setShowEditModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleEditSave} className="btn-primary">保存</button>
          </div>
        </div>
      </Modal>

      {/* Reset Password Modal */}
      <Modal open={showPwdModal} onClose={() => setShowPwdModal(false)} title="重置密码" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">新密码（至少6位）</label>
            <input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)}
              className="input w-full" placeholder="输入新密码" />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-black/5">
            <button onClick={() => setShowPwdModal(false)} className="btn-secondary">取消</button>
            <button onClick={handlePasswordReset} className="btn-danger">重置密码</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
