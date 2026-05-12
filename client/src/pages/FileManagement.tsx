import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { filesAPI, conferencesAPI } from '../services/api'
import DataTable from '../components/ui/DataTable'
import { Download, Trash2, FileText } from 'lucide-react'

const catLabels: Record<string, string> = {
  background_guide: '背景文件', rules: '议事规则', resolution: '决议草案',
  template: '模板', announcement: '公告附件', other: '其他',
}

export default function FileManagement() {
  const { isAdminOrSecretariat, isChairOrAbove } = useAuth()
  const [files, setFiles] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [conferences, setConferences] = useState<any[]>([])
  const [filterConf, setFilterConf] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadForm, setUploadForm] = useState({ conference_id: '', committee_id: '', category: 'other', description: '' })

  const canUpload = isAdminOrSecretariat || isChairOrAbove

  const fetchFiles = () => {
    setLoading(true)
    const params: Record<string, string> = { page: String(page), limit: '20' }
    if (filterConf) params.conference_id = filterConf
    if (filterCat) params.category = filterCat
    filesAPI.list(params)
      .then(res => { setFiles(res.data.files); setTotal(res.data.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchFiles() }, [page, filterConf, filterCat])
  useEffect(() => { conferencesAPI.list({ status: 'all' }).then(res => setConferences(res.data.conferences || [])).catch(() => {}) }, [])

  const handleUpload = async () => {
    const file = fileInputRef.current?.files?.[0]
    if (!file) { alert('请选择文件'); return }
    if (!uploadForm.conference_id) { alert('请选择所属会议'); return }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('conference_id', uploadForm.conference_id)
    formData.append('category', uploadForm.category)
    if (uploadForm.committee_id) formData.append('committee_id', uploadForm.committee_id)
    if (uploadForm.description) formData.append('description', uploadForm.description)

    try {
      await filesAPI.upload(formData)
      alert('上传成功！')
      fileInputRef.current!.value = ''
      fetchFiles()
    } catch (err: any) { alert(err.response?.data?.error || '上传失败') }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此文件？')) return
    try { await filesAPI.delete(id); fetchFiles() } catch { /* ignore */ }
  }

  const formatSize = (bytes: number) => {
    if (!bytes) return '-'
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  const handleDownload = (id: number, name: string) => {
    const token = localStorage.getItem('token')
    const a = document.createElement('a')
    a.href = `/api/files/download/${id}?token=${token}`
    a.download = name
    a.click()
  }

  const columns = [
    {
      key: 'name', label: '文件名',
      render: (row: any) => (
        <button onClick={() => handleDownload(row.id, row.original_name)} className="text-accent hover:text-accent/80 font-medium text-sm inline-flex items-center gap-1">
          <FileText className="w-[15px] h-[15px]" /> {row.original_name}
        </button>
      ),
    },
    {
      key: 'category', label: '分类',
      render: (row: any) => <span className="text-sm">{catLabels[row.category] || row.category}</span>,
    },
    { key: 'conference_name', label: '会议' },
    { key: 'committee_name', label: '委员会', render: (row: any) => <span className="text-sm">{row.committee_name || '-'}</span> },
    {
      key: 'size', label: '大小',
      render: (row: any) => <span className="text-xs text-text-secondary">{formatSize(row.file_size)}</span>,
    },
    { key: 'uploader_name', label: '上传者' },
    {
      key: 'downloads', label: '下载',
      render: (row: any) => <span className="text-xs text-text-secondary">{row.download_count || 0}</span>,
    },
    {
      key: 'created_at', label: '上传时间',
      render: (row: any) => <span className="text-xs text-text-secondary">{new Date(row.created_at).toLocaleString()}</span>,
    },
    {
      key: 'action', label: '操作',
      render: (row: any) => (
        <div className="flex items-center gap-1">
          <button onClick={() => handleDownload(row.id, row.original_name)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title="下载">
            <Download className="w-[18px] h-[18px]" />
          </button>
          {canUpload && (
            <button onClick={() => handleDelete(row.id)} className="p-2 rounded-xl hover:bg-surface text-text-secondary hover:text-text transition-all duration-150" title="删除"><Trash2 className="w-[18px] h-[18px]" /></button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-[28px] font-bold text-text tracking-[-0.02em]">文件管理</h1>

      {/* Upload section */}
      {canUpload && (
        <div className="card p-6">
          <h2 className="font-semibold text-text mb-4">上传文件</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">所属会议 *</label>
              <select value={uploadForm.conference_id} onChange={e => setUploadForm({ ...uploadForm, conference_id: e.target.value })} className="select w-full">
                <option value="">请选择...</option>
                {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">分类</label>
              <select value={uploadForm.category} onChange={e => setUploadForm({ ...uploadForm, category: e.target.value })} className="select w-full">
                {Object.entries(catLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">描述</label>
              <input type="text" value={uploadForm.description} onChange={e => setUploadForm({ ...uploadForm, description: e.target.value })} className="input w-full" placeholder="可选" />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-text-secondary tracking-[0.02em] uppercase mb-1.5">选择文件</label>
              <div className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="flex-1 min-w-0 text-sm text-text-secondary
                    file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0
                    file:text-xs file:font-medium file:bg-accent/10 file:text-accent
                    hover:file:bg-accent/20 file:cursor-pointer file:transition-colors"
                />
                <button onClick={handleUpload} className="btn-primary shrink-0 text-sm">上传</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select value={filterConf} onChange={e => { setFilterConf(e.target.value); setPage(1); }} className="select">
          <option value="">全部会议</option>
          {conferences.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterCat} onChange={e => { setFilterCat(e.target.value); setPage(1); }} className="select">
          <option value="">全部分类</option>
          {Object.entries(catLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={files} total={total} page={page} limit={20} onPageChange={setPage} loading={loading} emptyText="暂无文件" />
    </div>
  )
}
