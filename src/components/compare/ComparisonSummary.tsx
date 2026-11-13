import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight, HeartCrack, HeartHandshake, Minus, UserMinus, UserPlus, UserRoundCheck, UserX } from 'lucide-react'
import type { SnapshotComparison } from '@/types'
import { cn } from '@/utils/cn'
import { formatSignedNumber } from '@/utils/format'

type Tone = 'good' | 'bad' | 'neutral'

interface SummaryItem {
  label: string
  icon: LucideIcon
  /** Signed change: positive for additions, negative for removals. */
  value: number
  /** How to color a non-zero change. */
  tone: Tone
  /** Anchor of the matching detail list. */
  target: string
}

const TONE_CLASSES: Record<Tone, string> = {
  good: 'text-success',
  bad: 'text-danger',
  neutral: 'text-fg-muted',
}

interface ComparisonSummaryProps {
  comparison: SnapshotComparison
}

export function ComparisonSummary({ comparison }: ComparisonSummaryProps) {
  const items: SummaryItem[] = [
    { label: 'New followers', icon: UserPlus, value: comparison.newFollowers.length, tone: 'good', target: 'new-followers' },
    { label: 'Lost followers', icon: UserMinus, value: -comparison.lostFollowers.length, tone: 'bad', target: 'lost-followers' },
    { label: 'New following', icon: UserRoundCheck, value: comparison.newFollowing.length, tone: 'neutral', target: 'new-following' },
    { label: 'Unfollowed', icon: UserX, value: -comparison.unfollowed.length, tone: 'neutral', target: 'unfollowed' },
    {
      label: 'Newly not following back',
      icon: HeartCrack,
      value: comparison.newlyNotFollowingBack.length,
      tone: 'bad',
      target: 'newly-not-following-back',
    },
    {
      label: 'No longer not following back',
      icon: HeartHandshake,
      value: comparison.noLongerNotFollowingBack.length,
      tone: 'good',
      target: 'no-longer-not-following-back',
    },
  ]

  return (
    <ul aria-label="Comparison summary" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map(({ label, icon: Icon, value, tone, target }) => {
        const Direction = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
        const color = value === 0 ? 'text-fg-muted' : TONE_CLASSES[tone]
        return (
          <li key={label}>
            <a
              href={`#${target}`}
              onClick={(event) => {
                // Hash routing owns location.hash; scroll to the list instead of navigating.
                event.preventDefault()
                document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
              className="flex h-full flex-col rounded-xl border border-line bg-card p-4 transition-colors hover:border-line-strong hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="flex items-start gap-2 text-xs font-medium text-fg-muted">
                <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                {label}
              </span>
              <span className="mt-auto flex items-center gap-1 pt-2 text-2xl font-semibold text-fg tabular-nums">
                <Direction className={cn('size-5', color)} aria-hidden="true" />
                {formatSignedNumber(value)}
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
