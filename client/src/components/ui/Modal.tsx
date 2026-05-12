import { type ReactNode, useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

const SIZES: Record<string, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

export default function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const [mounted, setMounted] = useState(false)
  const scrollY = useRef(0)
  const lockApplied = useRef(false)

  // Lazy portal mount to avoid SSR/hydration mismatch
  useEffect(() => { setMounted(true) }, [])

  // Scroll lock
  useEffect(() => {
    if (!open) return
    scrollY.current = window.scrollY
    document.body.style.overflow = 'hidden'
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollY.current}px`
    document.body.style.width = '100%'
    lockApplied.current = true
    return () => {
      document.body.style.overflow = ''
      document.body.style.position = ''
      document.body.style.top = ''
      document.body.style.width = ''
      window.scrollTo(0, scrollY.current)
      lockApplied.current = false
    }
  }, [open])

  // Escape key
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
  }, [onClose])

  useEffect(() => {
    if (!open) return
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, handleKey])

  if (!open || !mounted) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      {/* Panel */}
      <div
        className={`relative bg-white rounded-3xl shadow-[0_25px_80px_rgba(0,0,0,0.15)] w-full
          ${SIZES[size]}
          max-h-[88vh] sm:max-h-[92vh]
          flex flex-col min-h-0
          animate-fade-in-scale`}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 sm:py-4 border-b border-gray-100">
          <h2 className="text-[16px] sm:text-[17px] font-semibold text-gray-900 truncate min-w-0">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 transition-colors"
            aria-label="关闭"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        {/* Body */}
        <div className="flex-1 px-5 sm:px-6 py-4 sm:py-5 overflow-y-auto min-h-0 overscroll-contain">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
