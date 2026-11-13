import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { AccountEntry } from '@/types'
import { formatNumber } from '@/utils/format'
import { AccountRow } from './AccountRow'

interface AccountListProps {
  accounts: AccountEntry[]
  query: string
  visibleCount: number
  timestampLabel: string
  onShowMore: () => void
  onClearFilters: () => void
}

export function AccountList({ accounts, query, visibleCount, timestampLabel, onShowMore, onClearFilters }: AccountListProps) {
  if (accounts.length === 0) {
    const trimmed = query.trim()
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
        {visible.map((account) => (
          <AccountRow key={account.username} account={account} timestampLabel={timestampLabel} />
        ))}
      </ul>
      {remaining > 0 && (
        <div className="border-t border-line p-4 text-center">
          <Button onClick={onShowMore}>Show more ({formatNumber(remaining)} remaining)</Button>
        </div>
      )}
    </>
  )
}
