import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, X } from 'lucide-react'

interface Toast {
  id: number
  title: string
  description?: string
  tone: 'success' | 'info'
}

interface Ctx {
  toast: (title: string, description?: string, tone?: 'success' | 'info') => void
}

const ToastCtx = createContext<Ctx>({ toast: () => {} })

export function useRecordToast() {
  return useContext(ToastCtx)
}

let seq = 0

export function RecordToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (title: string, description?: string, tone: 'success' | 'info' = 'success') => {
      const id = ++seq
      setToasts((prev) => [...prev, { id, title, description, tone }])
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss]
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[2000] flex w-[min(22rem,calc(100vw-2.5rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex animate-slide-up items-start gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xl shadow-stone-900/10"
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest-600" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-stone-900">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">{t.description}</p>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="rounded-md p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-6"
              aria-label="关闭"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
