import { type ReactNode, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, Loader2 } from 'lucide-react'

interface Column<T> {
  key: string
  label: string
  render?: (row: T) => ReactNode
  className?: string
  sortable?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  total?: number
  page?: number
  limit?: number
  onPageChange?: (page: number) => void
  onSearch?: (search: string) => void
  searchPlaceholder?: string
  loading?: boolean
  emptyText?: string
  keyField?: string
}

export default function DataTable<T extends Record<string, unknown>>({
  columns, data, total = 0, page = 1, limit = 20,
  onPageChange, onSearch, searchPlaceholder = '搜索...',
  loading, emptyText = '暂无数据', keyField = 'id'
}: DataTableProps<T>) {
  const [search, setSearch] = useState('')
  const totalPages = Math.ceil(total / limit)

  const handleSearch = () => {
    onSearch?.(search)
  }

  const getPageNumbers = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
    if (page <= 4) return [1, 2, 3, 4, 5, '...', totalPages]
    if (page >= totalPages - 3) return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
    return [1, '...', page - 1, page, page + 1, '...', totalPages]
  }

  return (
    <div className="card overflow-hidden">
      {/* Search bar */}
      {onSearch && (
        <div className="px-6 py-4 border-b border-black/5">
          <div className="relative max-w-xs">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" strokeWidth={1.5} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder={searchPlaceholder}
              className="input pl-10"
            />
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        <table className="w-full text-[14px]">
          <thead>
            <tr className="border-b border-black/5">
              {columns.map((col) => (
                <th key={col.key} className={`px-5 py-3.5 text-left text-[11px] font-semibold text-text-secondary uppercase tracking-[0.04em] ${col.className || ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-20 text-center">
                  <div className="flex items-center justify-center gap-2 text-text-secondary">
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                    <span className="text-sm">加载中...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-20 text-center">
                  <div className="text-sm text-text-secondary">{emptyText}</div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={String(row[keyField])}
                  className="border-b border-black/[0.03] transition-colors duration-150 hover:bg-surface/70"
                  style={{ animationDelay: `${idx * 40}ms` }}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={`px-5 py-3.5 ${col.className || ''}`}>
                      {col.render ? col.render(row) : String(row[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-t border-black/5 flex flex-wrap items-center justify-between gap-3 text-[13px]">
          <span className="text-text-secondary tabular-nums text-xs sm:text-[13px]">
            {total} 条结果
          </span>
          <div className="flex items-center gap-0.5 sm:gap-1.5">
            <button
              onClick={() => onPageChange?.(page - 1)}
              disabled={page <= 1}
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-text-secondary hover:bg-surface disabled:opacity-30 disabled:cursor-default transition-all duration-150"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </button>
            {getPageNumbers().map((p, i) => (
              typeof p === 'number' ? (
                <button
                  key={i}
                  onClick={() => onPageChange?.(p)}
                  className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 ${
                    p === page
                      ? 'bg-text text-white shadow-sm'
                      : 'text-text hover:bg-surface'
                  }`}
                >
                  {p}
                </button>
              ) : (
                <span key={i} className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-text-secondary text-xs sm:text-sm">...</span>
              )
            ))}
            <button
              onClick={() => onPageChange?.(page + 1)}
              disabled={page >= totalPages}
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-text-secondary hover:bg-surface disabled:opacity-30 disabled:cursor-default transition-all duration-150"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
