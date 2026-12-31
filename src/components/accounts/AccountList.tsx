import { CheckCircle2, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { AccountEntry, AccountStatusEntry, AccountTriageFilter } from '@/types'
import { formatNumber } from '@/utils/format'
import { AccountRow } from './AccountRow'

interface AccountListProps {
  accounts: AccountEntry[]
  query: string
  visibleCount: number
  timestampLabel: string
  triageFilter: AccountTriageFilter
  /** Whether the category has any accounts in other triage states (for friendly empty states). */
  hasMarkedAccounts?: boolean
  statuses: ReadonlyMap<string, AccountStatusEntry>
  onShowMore: () => void
  onClearFilters: () => void
  onViewAllTriage?: () => void
  onMarkReviewed: (account: AccountEntry) => void
  onIgnore: (account: AccountEntry) => void
  onRestore: (account: AccountEntry) => void
}

export function AccountList({
  accounts,
  query,
  visibleCount,
  timestampLabel,
  triageFilter,
  hasMarkedAccounts = false,
  statuses,
  onShowMore,
  onClearFilters,
  onViewAllTriage,
  onMarkReviewed,
  onIgnore,
  onRestore,
}: AccountListProps) {
  if (accounts.length === 0) {
    const trimmed = query.trim()
    if (!trimmed && triageFilter === 'needsReview' && hasMarkedAccounts) {
      return (
        <EmptyState
          icon={CheckCircle2}
          title="All caught up"
          description="Every account in this category has been marked reviewed or ignored."
          action={onViewAllTriage ? <Button onClick={onViewAllTriage}>View all accounts</Button> : undefined}
        />
      )
    }
    if (!trimmed && triageFilter === 'reviewed') {
      return (
        <EmptyState
          icon={CheckCircle2}
          title="No reviewed accounts"
          description="Accounts you mark as reviewed appear here and can be restored anytime."
        />
      )
    }
    if (!trimmed && triageFilter === 'ignored') {
      return (
        <EmptyState
          icon={CheckCircle2}
          title="No ignored accounts"
          description="Ignored accounts are hidden from Needs review without changing your snapshots."
        />
      )
    }

    return (
      <EmptyState
        icon={SearchX}
        title="No matching accounts"
        description={
          trimmed
            ? `No accounts in this list match “${trimmed}”. Check the spelling or try another category.`
            : 'No accounts match the selected time period.'
        }
        action={<Button onClick={onClearFilters}>Clear search and filters</Button>}
      />
    )
  }

  const visible = accounts.slice(0, visibleCount)
  const remaining = accounts.length - visible.length

  return (
    <>
      <ul className="divide-y divide-line/70" aria-label="Accounts">
        {visible.map((account) => {
          const entry = statuses.get(account.username)
          return (
            <AccountRow
              key={account.username}
              account={account}
              timestampLabel={timestampLabel}
              status={entry?.status}
              showStatusBadge={triageFilter === 'all' || Boolean(entry)}
              onMarkReviewed={onMarkReviewed}
              onIgnore={onIgnore}
              onRestore={onRestore}
            />
          )
        })}
      </ul>
      {remaining > 0 && (
        <div className="border-t border-line p-4 text-center">
          <Button onClick={onShowMore}>Show more ({formatNumber(remaining)} remaining)</Button>
        </div>
      )}
    </>
  )
}
