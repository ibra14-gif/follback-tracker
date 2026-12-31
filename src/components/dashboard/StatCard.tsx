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
  /** Optional short suffix shown beside the delta; when omitted, an sr-only reference is used. */
  deltaSuffix?: string
  increaseIsGood?: boolean | null
  href?: string
  onClick?: () => void
  /** Show "First snapshot" note when there is no prior snapshot to compare against. */
  showFirstLabel?: boolean
}

export function StatCard({
  label,
  value,
  icon: Icon,
  delta,
  deltaSuffix,
  increaseIsGood = true,
  href,
  onClick,
  showFirstLabel = false,
}: StatCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-fg-muted sm:text-sm">{label}</span>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas/50 sm:size-8">
          <Icon className="size-3.5 text-fg-muted sm:size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2.5 text-2xl font-semibold tracking-tight text-fg tabular-nums sm:mt-3 sm:text-3xl">
        {formatNumber(value)}
      </p>
      <div className="mt-2 flex min-h-5 items-center justify-between gap-2">
        {delta === undefined ? (
          <span className="text-xs text-fg-muted">{showFirstLabel ? 'First import' : '\u00a0'}</span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <DeltaIndicator value={delta} increaseIsGood={increaseIsGood} suffix={deltaSuffix} />
            {!deltaSuffix && <span className="sr-only">vs previous import</span>}
          </span>
        )}
        {href && (
          <ChevronRight
            className="size-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
            aria-hidden="true"
          />
        )}
      </div>
    </>
  )

  const className = 'group flex h-full flex-col justify-between rounded-xl border border-line bg-card p-4 sm:p-5'

  if (!href) return <div className={className}>{content}</div>

  return (
    <a
      href={href}
      onClick={onClick}
      className={cn(
        className,
        'transition-colors hover:border-accent/45 hover:bg-card-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
      )}
    >
      {content}
    </a>
  )
}
