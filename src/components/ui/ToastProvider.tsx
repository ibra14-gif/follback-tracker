import { CircleCheck, Info, TriangleAlert, X, XCircle, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastOptions, type ToastVariant } from '@/context/toast-context'
import { cn } from '@/utils/cn'

interface ToastItem extends Required<Omit<ToastOptions, 'description'>> {
  id: number
  description?: string
}

const TOAST_DURATION_MS = 4500

const variantStyles: Record<ToastVariant, { icon: LucideIcon; className: string }> = {
  success: { icon: CircleCheck, className: 'text-success' },
  info: { icon: Info, className: 'text-accent' },
  warning: { icon: TriangleAlert, className: 'text-warning' },
  danger: { icon: XCircle, className: 'text-danger' },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const showToast = useCallback(
    ({ title, description, variant = 'info' }: ToastOptions) => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-2), { id, title, description, variant }])
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), TOAST_DURATION_MS),
      )
    },
    [dismiss],
  )

  useEffect(() => {
    const activeTimers = timers.current
    return () => activeTimers.forEach((timer) => clearTimeout(timer))
  }, [])

  return (
    <ToastContext value={showToast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--mobile-nav-height)+var(--safe-bottom)+0.75rem)] z-[60] flex flex-col items-end gap-2 sm:left-auto sm:w-96 lg:bottom-4"
      >
        {toasts.map((toast) => {
          const { icon: Icon, className } = variantStyles[toast.variant]
          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex w-full animate-slide-up items-start gap-3 rounded-xl border border-line bg-card p-4 shadow-2xl shadow-black/15 dark:shadow-black/50"
            >
              <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{toast.title}</p>
                {toast.description && <p className="mt-1 text-sm text-fg-muted">{toast.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="-mt-1.5 -mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-card-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext>
  )
}
