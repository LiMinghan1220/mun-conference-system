import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { homepageAPI, conferencesAPI } from '../services/api'
import Modal from '../components/ui/Modal'
import { Plus, Edit, Trash2, Eye, EyeOff, GripVertical, ChevronUp, ChevronDown, ArrowLeft } from 'lucide-react'

const sectionTypeLabels: Record<string, string> = {
  hero: '主横幅', about: '关于我们', schedule: '会议展示', committee_intro: '委员会展示',
  faq: '常见问题', contact: '联系我们', custom: '自定义',
}

export default function HomepageEditor() {
  const [sections, setSections] = useState<any[]>([])
  const [conferences, setConferences] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingSection, setEditingSection] = useState<any>(null)
  const [form, setForm] = useState({ section_key: '', title: '', content: '', section_type: 'custom', is_published: true, settings: {} as any })
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([
      homepageAPI.getAdminSections(),
      conferencesAPI.list({ status: 'all' }),
    ]).then(([secRes, confRes]) => {
      setSections(secRes.data.sections || [])
      setConferences(confRes.data.conferences || [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const openEdit = (section: any) => {
    setEditingSection(section)
    const s = section.settings || {}
    setForm({
      section_key: section.section_key,
      title: section.title || '',
      content: section.content || '',
      section_type: section.section_type || 'custom',
      is_published: !!section.is_published,
      settings: { ...s },
    })
    setShowModal(true)
  }

  const handleSave = async () => {
    try {
      const data = {
        title: form.title,
        content: form.content,
        section_type: form.section_type,
        is_published: form.is_published ? 1 : 0,
        settings: form.settings,
      }
      if (editingSection) {
        await homepageAPI.updateSection(editingSection.id, data)
      } else {
        await homepageAPI.createSection({
          ...data,
          section_key: form.section_key || `custom_${Date.now()}`,
          sort_order: sections.length + 1,
        })
      }
      const res = await homepageAPI.getAdminSections()
      setSections(res.data.sections || [])
      setShowModal(false)
      setEditingSection(null)
    } catch (err: any) {
      alert(err.response?.data?.error || '保存失败')
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此区块？')) return
    try {
      await homepageAPI.deleteSection(id)
      const res = await homepageAPI.getAdminSections()
      setSections(res.data.sections || [])
    } catch { /* ignore */ }
  }

  const handleTogglePublish = async (section: any) => {
    try {
      await homepageAPI.updateSection(section.id, { is_published: section.is_published ? 0 : 1 } as any)
      const res = await homepageAPI.getAdminSections()
      setSections(res.data.sections || [])
    } catch { /* ignore */ }
  }

  const moveSection = async (index: number, direction: number) => {
    const newSections = [...sections]
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= newSections.length) return
    ;[newSections[index], newSections[targetIndex]] = [newSections[targetIndex], newSections[index]]
    const orders = newSections.map((s, i) => ({ id: s.id, sort_order: i + 1 }))
    try {
      await homepageAPI.reorderSections(orders)
      setSections(newSections)
    } catch { /* ignore */ }
  }

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0071e3]" /></div>

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => navigate('/dashboard')} className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text mb-2">
            <ArrowLeft className="w-[18px] h-[18px]" /> 返回后台
          </button>
          <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">主页可视化编辑</h1>
          <p className="text-sm text-text-secondary mt-1">编辑对外展示的主页内容，所有更改即时生效</p>
        </div>
        <div className="flex gap-2">
          <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-2 btn-secondary">
            <Eye className="w-[18px] h-[18px]" /> 预览主页
          </a>
          <button onClick={() => {
            setEditingSection(null)
            setForm({ section_key: '', title: '', content: '', section_type: 'custom', is_published: true, settings: {} })
            setShowModal(true)
          }} className="inline-flex items-center gap-2 btn-primary">
            <Plus className="w-[18px] h-[18px]" /> 添加区块
          </button>
        </div>
      </div>

      {/* Sections list */}
      <div className="space-y-3">
        {sections.map((section, idx) => (
          <div key={section.id} className={`card p-5 transition-colors ${!section.is_published ? 'border-dashed border-black/10 opacity-70' : ''}`}>
            <div className="flex items-start gap-4">
              <div className="flex flex-col gap-1 pt-1">
                <button onClick={() => moveSection(idx, -1)} disabled={idx === 0} className="p-1 rounded-xl hover:bg-surface/70 disabled:opacity-30">
                  <ChevronUp className="w-[15px] h-[15px] text-text-tertiary" />
                </button>
                <GripVertical className="w-[15px] h-[15px] text-text-tertiary" />
                <button onClick={() => moveSection(idx, 1)} disabled={idx === sections.length - 1} className="p-1 rounded-xl hover:bg-surface/70 disabled:opacity-30">
                  <ChevronDown className="w-[15px] h-[15px] text-text-tertiary" />
                </button>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge badge-gray">
                    {sectionTypeLabels[section.section_type] || section.section_type}
                  </span>
                  {!section.is_published && <span className="badge badge-orange">未发布</span>}
                </div>
                <h3 className="font-semibold text-text">{section.title || '(无标题)'}</h3>
                <p className="text-sm text-text-secondary mt-1 truncate">{section.content?.substring(0, 120) || '(无内容)'}</p>
                {section.section_type === 'schedule' && section.settings?.showUpcoming && (
                  <p className="text-xs text-accent mt-1">显示最近 {section.settings.maxItems || 6} 个开放会议</p>
                )}
                {section.section_type === 'committee_intro' && (
                  <p className="text-xs text-accent mt-1">
                    {section.settings?.showFromConference ? '展示指定会议的委员会' : '展示所有活跃会议的委员会'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => handleTogglePublish(section)}
                  className={`p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150`}
                  title={section.is_published ? '隐藏' : '发布'}>
                  {section.is_published ? <Eye className="w-[15px] h-[15px]" /> : <EyeOff className="w-[15px] h-[15px]" />}
                </button>
                <button onClick={() => openEdit(section)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150" title="编辑">
                  <Edit className="w-[15px] h-[15px]" />
                </button>
                <button onClick={() => handleDelete(section.id)} className="p-2 rounded-xl hover:bg-surface/70 text-text-secondary hover:text-text transition-all duration-150" title="删除">
                  <Trash2 className="w-[15px] h-[15px]" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {sections.length === 0 && (
          <div className="text-center py-12 text-text-tertiary">暂无区块，点击"添加区块"开始编辑主页</div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={editingSection ? '编辑区块' : '添加区块'} size="lg">
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">区块类型</label>
              <select value={form.section_type} onChange={e => setForm({ ...form, section_type: e.target.value })}
                className="select">
                {Object.entries(sectionTypeLabels).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">标识 (section_key)</label>
              <input type="text" value={form.section_key} onChange={e => setForm({ ...form, section_key: e.target.value })}
                className="input" placeholder="hero, about, schedule..." />
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">标题</label>
              <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                className="input" placeholder="区块标题" />
            </div>
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">内容 (支持纯文本，hero/content区块会直接展示)</label>
              <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })}
                rows={6} className="textarea font-mono" placeholder="区块内容..." />
            </div>
          </div>

          {/* Type-specific settings */}
          {form.section_type === 'schedule' && (
            <div className="bg-surface/70 rounded-lg p-4 space-y-3">
              <p className="text-sm font-medium text-text">会议展示设置</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.settings.showUpcoming !== false} onChange={e => setForm({ ...form, settings: { ...form.settings, showUpcoming: e.target.checked } })}
                  className="w-4 h-4 text-accent rounded" />
                显示近期开放会议
              </label>
              <div className="flex items-center gap-2">
                <label className="text-sm text-text-secondary">展示数量:</label>
                <input type="number" value={form.settings.maxItems || 6} onChange={e => setForm({ ...form, settings: { ...form.settings, maxItems: Number(e.target.value) } })}
                  className="w-20 input" min={1} max={20} />
              </div>
            </div>
          )}

          {form.section_type === 'committee_intro' && (
            <div className="bg-surface/70 rounded-lg p-4 space-y-3">
              <p className="text-sm font-medium text-text">委员会展示设置</p>
              <div>
                <label className="text-sm text-text-secondary">数据来源会议:</label>
                <select value={form.settings.showFromConference || ''} onChange={e => setForm({ ...form, settings: { ...form.settings, showFromConference: e.target.value || null } })}
                  className="select mt-1">
                  <option value="">全部活跃会议</option>
                  {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {form.section_type === 'hero' && (
            <div className="bg-surface/70 rounded-lg p-4 space-y-3">
              <p className="text-sm font-medium text-text">横幅设置</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.settings.showRegisterButton !== false} onChange={e => setForm({ ...form, settings: { ...form.settings, showRegisterButton: e.target.checked } })}
                  className="w-4 h-4 text-accent rounded" />
                显示"立即报名"按钮
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.settings.showConferences !== false} onChange={e => setForm({ ...form, settings: { ...form.settings, showConferences: e.target.checked } })}
                  className="w-4 h-4 text-accent rounded" />
                显示"查看会议"按钮
              </label>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input type="checkbox" id="published" checked={form.is_published} onChange={e => setForm({ ...form, is_published: e.target.checked })}
              className="w-4 h-4 text-accent rounded" />
            <label htmlFor="published" className="text-sm text-text">发布（公开可见）</label>
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-2 border-t border-black/5">
            <button onClick={() => setShowModal(false)} className="btn-secondary">取消</button>
            <button onClick={handleSave} className="btn-primary">
              {editingSection ? '保存' : '创建'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
