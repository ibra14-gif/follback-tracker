import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatSignedNumber } from '@/utils/format'

interface DeltaIndicatorProps {
  value: number
  /** Whether an increase is good news. `null` renders the change neutrally. */
  increaseIsGood?: boolean | null
  suffix?: string
  className?: string
}

/** Signed change with an arrow icon, so direction never relies on color alone. */
export function DeltaIndicator({ value, increaseIsGood = true, suffix, className }: DeltaIndicatorProps) {
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
  const isGood = increaseIsGood === null || value === 0 ? null : value > 0 === increaseIsGood
  const tone = isGood === null ? 'text-fg-muted' : isGood ? 'text-success' : 'text-danger'

  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium tabular-nums', className)}>
      <span className={cn('inline-flex items-center gap-0.5', tone)}>
        <Icon className="size-3.5" aria-hidden="true" />
        {formatSignedNumber(value)}
      </span>
      {suffix && <span className="font-normal text-fg-muted">{suffix}</span>}
    </span>
  )
}
