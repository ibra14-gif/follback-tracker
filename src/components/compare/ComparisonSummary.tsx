import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight, Minus, UserCheck, UserMinus, UserPlus, UserRoundX, UsersRound, UserX } from 'lucide-react'
import type { SnapshotComparison } from '@/types'
import { cn } from '@/utils/cn'
import { formatNumber, formatSignedNumber } from '@/utils/format'

function SignedValue({ value, increaseIsGood }: { value: number; increaseIsGood: boolean }) {
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
  const tone = value === 0 ? 'text-fg-muted' : value > 0 === increaseIsGood ? 'text-success' : 'text-danger'
  return (
    <p className="mt-2 flex items-center gap-1 text-2xl font-semibold text-fg tabular-nums">
      <Icon className={cn('size-5', tone)} aria-hidden="true" />
      {formatSignedNumber(value)}
    </p>
  )
}

interface SummaryItem {
  label: string
  icon: LucideIcon
  value: number
  /** Signed value rendered as a delta instead of a plain count. */
  signed?: boolean
  increaseIsGood?: boolean
}

interface ComparisonSummaryProps {
  comparison: SnapshotComparison
}

export function ComparisonSummary({ comparison }: ComparisonSummaryProps) {
  const items: SummaryItem[] = [
    {
      label: 'Net follower change',
      icon: UsersRound,
      value: comparison.newFollowers.length - comparison.lostFollowers.length,
      signed: true,
    },
    { label: 'New followers', icon: UserPlus, value: comparison.newFollowers.length },
    { label: 'Lost followers', icon: UserMinus, value: comparison.lostFollowers.length },
    { label: 'New following', icon: UserCheck, value: comparison.newFollowing.length },
    { label: 'Unfollowed', icon: UserX, value: comparison.unfollowed.length },
    {
      label: 'Not following back',
      icon: UserRoundX,
      value: comparison.addedNotFollowingBack.length - comparison.removedNotFollowingBack.length,
      signed: true,
      increaseIsGood: false,
    },
  ]

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map(({ label, icon: Icon, value, signed, increaseIsGood }) => (
        <li key={label} className="rounded-xl border border-line bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-fg-muted">
            <Icon className="size-3.5" aria-hidden="true" />
            {label}
          </div>
          {signed ? (
            <SignedValue value={value} increaseIsGood={increaseIsGood ?? true} />
          ) : (
            <p className="mt-2 text-2xl font-semibold text-fg tabular-nums">{formatNumber(value)}</p>
          )}
        </li>
      ))}
    </ul>
  )
}
