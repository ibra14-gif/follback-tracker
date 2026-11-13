import { ChevronRight, type LucideIcon } from 'lucide-react'
import { DeltaIndicator } from '@/components/ui/DeltaIndicator'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/format'

interface StatCardProps {
  label: string
  value: number
  icon: LucideIcon
  /** Change since the previous snapshot; omitted when there is no previous snapshot. */
  delta?: number
  increaseIsGood?: boolean | null
  href?: string
}

export function StatCard({ label, value, icon: Icon, delta, increaseIsGood = true, href }: StatCardProps) {
  const content = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-fg-muted">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg border border-line bg-canvas/50">
          <Icon className="size-4 text-fg-muted" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-fg tabular-nums">{formatNumber(value)}</p>
      <div className="mt-2 flex items-center justify-between">
        {delta === undefined ? (
          <span className="text-xs text-fg-muted">First snapshot</span>
        ) : (
          <DeltaIndicator value={delta} increaseIsGood={increaseIsGood} suffix="since last snapshot" />
        )}
        {href && (
          <ChevronRight
            className="size-4 text-fg-muted opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden="true"
          />
        )}
      </div>
    </>
  )

  const className = 'group block rounded-xl border border-line bg-card p-5'

  if (!href) return <div className={className}>{content}</div>

  return (
    <a
      href={href}
      className={cn(
        className,
        'transition-colors hover:border-line-strong hover:bg-card-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      )}
    >
      {content}
    </a>
  )
}
