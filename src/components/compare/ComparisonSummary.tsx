import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight, HeartCrack, HeartHandshake, Minus, UserMinus, UserPlus, UserRoundCheck, UserX } from 'lucide-react'
import type { SnapshotComparison } from '@/types'
import { cn } from '@/utils/cn'
import { formatSignedNumber } from '@/utils/format'

type Tone = 'good' | 'bad' | 'neutral'
type ComparisonKey = keyof SnapshotComparison

interface SummaryItem {
  key: ComparisonKey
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
  onSelectList?: (key: ComparisonKey, targetId: string) => void
}

export function ComparisonSummary({ comparison, onSelectList }: ComparisonSummaryProps) {
  const items: SummaryItem[] = [
    { key: 'newFollowers', label: 'New followers', icon: UserPlus, value: comparison.newFollowers.length, tone: 'good', target: 'new-followers' },
    { key: 'lostFollowers', label: 'Lost followers', icon: UserMinus, value: -comparison.lostFollowers.length, tone: 'bad', target: 'lost-followers' },
    { key: 'newFollowing', label: 'New following', icon: UserRoundCheck, value: comparison.newFollowing.length, tone: 'neutral', target: 'new-following' },
    { key: 'unfollowed', label: 'Unfollowed', icon: UserX, value: -comparison.unfollowed.length, tone: 'neutral', target: 'unfollowed' },
    {
      key: 'newlyNotFollowingBack',
      label: 'No longer mutual',
      icon: HeartCrack,
      value: comparison.newlyNotFollowingBack.length,
      tone: 'bad',
      target: 'newly-not-following-back',
    },
    {
      key: 'noLongerNotFollowingBack',
      label: 'Now mutual',
      icon: HeartHandshake,
      value: comparison.noLongerNotFollowingBack.length,
      tone: 'good',
      target: 'no-longer-not-following-back',
    },
  ]

  return (
    <ul aria-label="Comparison summary" className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map(({ key, label, icon: Icon, value, tone, target }) => {
        const Direction = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
        const color = value === 0 ? 'text-fg-muted' : TONE_CLASSES[tone]
        return (
          <li key={key}>
            <a
              href={`#${target}`}
              onClick={(event) => {
                // Hash routing owns location.hash; expand, scroll, and focus the target list instead.
                event.preventDefault()
                if (onSelectList) {
                  onSelectList(key, target)
                  return
                }
                const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
                document.getElementById(target)?.scrollIntoView({
                  behavior: reduceMotion ? 'auto' : 'smooth',
                  block: 'start',
                })
              }}
              className="flex h-full flex-col rounded-xl border border-line bg-card p-3 transition-colors hover:border-line-strong hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-4"
            >
              <span className="flex items-start gap-1.5 text-xs font-medium text-fg-muted sm:gap-2">
                <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                {label}
              </span>
              <span className="mt-auto flex items-center gap-1 pt-1.5 text-xl font-semibold text-fg tabular-nums sm:pt-2 sm:text-2xl">
                <Direction className={cn('size-4 sm:size-5', color)} aria-hidden="true" />
                {formatSignedNumber(value)}
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
