import { RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { AccountFilters } from '@/components/accounts/AccountFilters'
import { AccountList } from '@/components/accounts/AccountList'
import { CategoryEmptyState } from '@/components/accounts/CategoryEmptyState'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { useAccountStatuses } from '@/context/account-status-context'
import { ACCOUNTS_PAGE_SIZE, useAccountsView } from '@/context/accounts-view-context'
import { useSnapshots } from '@/context/snapshots-context'
import { useToast } from '@/context/toast-context'
import { navigate } from '@/hooks/useHashRoute'
import type { AccountEntry, AccountTriageFilter, RelationshipCategory } from '@/types'
import { analyzeRelationships, RELATIONSHIP_CATEGORIES } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename } from '@/services/export/exportLists'
import { DEFAULT_DIRECTION, filterAccounts, type SortField } from '@/utils/accountFilters'
import { filterAccountsByTriage, partitionAccountsByStatus } from '@/utils/accountTriage'
import { cn } from '@/utils/cn'
import { formatDate, formatNumber } from '@/utils/format'

const CATEGORY_META: Record<RelationshipCategory, { label: string; description: string; timestampLabel: string }> = {
  notFollowingBack: {
    label: 'Not following back',
    description: 'Accounts you follow that don’t follow you back.',
    timestampLabel: 'You followed',
  },
  mutual: {
    label: 'Mutual followers',
    description: 'Accounts you follow that also follow you.',
    timestampLabel: 'Mutual since',
  },
  followersOnly: {
    label: 'Followers only',
    description: 'People who follow you, but you don’t follow back.',
    timestampLabel: 'Followed you',
  },
}

function isCategory(value: string | null): value is RelationshipCategory {
  return value !== null && (RELATIONSHIP_CATEGORIES as readonly string[]).includes(value)
}

interface AccountsPageProps {
  params: URLSearchParams
}

export function AccountsPage({ params }: AccountsPageProps) {
  const { latest, isDemoData } = useSnapshots()
  const { statuses, setStatus, restoreAccount, restoreMany } = useAccountStatuses()
  const { getLastTab, setLastTab, getTabState, updateTabState, resetTabState } = useAccountsView()
  const showToast = useToast()

  const tabParam = params.get('tab')
  const snapshotId = latest?.id ?? null
  const tab: RelationshipCategory = isCategory(tabParam) ? tabParam : getLastTab(snapshotId)

  const { query, sortField, sortDirection, period, triage, visibleCount } = getTabState(snapshotId, tab)

  const analysis = useMemo(() => (latest ? analyzeRelationships(latest) : null), [latest])
  const partition = useMemo(
    () => (analysis ? partitionAccountsByStatus(analysis[tab], statuses) : null),
    [analysis, tab, statuses],
  )
  const triageSlice = useMemo(
    () => (partition ? filterAccountsByTriage(partition, triage) : []),
    [partition, triage],
  )
  const filtered = useMemo(
    () =>
      latest
        ? filterAccounts(triageSlice, { query, sortField, sortDirection, period, referenceTime: latest.createdAt })
        : [],
    [triageSlice, latest, query, sortField, sortDirection, period],
  )

  if (!latest || !analysis || !partition) {
    return (
      <>
        <PageHeader title="Accounts" description="Browse your follower relationships." />
        <NoSnapshotsState />
      </>
    )
  }

  const tabs: TabItem<RelationshipCategory>[] = RELATIONSHIP_CATEGORIES.map((id) => ({
    id,
    label: CATEGORY_META[id].label,
    count: analysis[id].length,
  }))
  const meta = CATEGORY_META[tab]
  const total = analysis[tab].length
  const hasMarkedAccounts = partition.reviewed.length > 0 || partition.ignored.length > 0
  const showTriageBar = hasMarkedAccounts || triage !== 'needsReview'

  const isNarrowed = query.trim() !== '' || period !== 'all' || (hasMarkedAccounts && triage !== 'all')
  const isFiltered =
    query !== '' ||
    sortField !== 'username' ||
    sortDirection !== DEFAULT_DIRECTION.username ||
    period !== 'all' ||
    triage !== 'needsReview'

  function resetFilters() {
    resetTabState(snapshotId, tab)
  }

  function changeSortField(field: SortField) {
    updateTabState(snapshotId, tab, {
      sortField: field,
      sortDirection: DEFAULT_DIRECTION[field],
      visibleCount: ACCOUNTS_PAGE_SIZE,
    })
  }

  async function handleMark(account: AccountEntry, nextStatus: 'reviewed' | 'ignored') {
    const saved = await setStatus(account, nextStatus)
    showToast({
      variant: saved ? 'success' : 'warning',
      title: nextStatus === 'ignored' ? `Ignored @${account.displayUsername}` : `Marked @${account.displayUsername} reviewed`,
      description: isDemoData
        ? 'Stored in memory only (demo mode).'
        : saved
          ? 'Snapshots are unchanged. You can restore it anytime.'
          : 'Updated for this session only (browser storage unavailable).',
    })
  }

  async function handleRestore(account: AccountEntry) {
    await restoreAccount(account.username)
    showToast({
      variant: 'info',
      title: `Restored @${account.displayUsername}`,
      description: 'Moved back to Needs review.',
    })
  }

  async function handleRestoreGroup(kind: 'reviewed' | 'ignored') {
    const group = kind === 'reviewed' ? partition!.reviewed : partition!.ignored
    if (group.length === 0) return
    await restoreMany(group.map((account) => account.username))
    updateTabState(snapshotId, tab, { triage: 'needsReview', visibleCount: ACCOUNTS_PAGE_SIZE })
    showToast({
      variant: 'info',
      title: `Restored ${formatNumber(group.length)} ${kind} ${group.length === 1 ? 'account' : 'accounts'}`,
      description: 'Moved back to Needs review.',
    })
  }

  const triageOptions: Array<{ id: AccountTriageFilter; label: string; count: number }> = [
    { id: 'needsReview', label: 'Needs review', count: partition.needsReview.length },
    { id: 'reviewed', label: 'Reviewed', count: partition.reviewed.length },
    { id: 'ignored', label: 'Ignored', count: partition.ignored.length },
    { id: 'all', label: 'All', count: partition.total },
  ]

  return (
    <>
      <PageHeader
        title="Accounts"
        description={
          <span className="flex flex-wrap items-center gap-2">
            Imported on {formatDate(latest.createdAt)}
            <DemoBadge />
          </span>
        }
      />

      <div className="space-y-3 sm:space-y-4">
        <Tabs
          items={tabs}
          value={tab}
          onChange={(id) => {
            setLastTab(snapshotId, id)
            navigate('accounts', { tab: id })
          }}
          label="Relationship type"
          idPrefix="accounts"
        />

        <Card id="accounts-panel" role="tabpanel" aria-labelledby={`accounts-tab-${tab}`}>
          {total === 0 ? (
            <CategoryEmptyState category={tab} />
          ) : (
            <>
              <div className="space-y-3 border-b border-line p-4 sm:p-5">
                {showTriageBar && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      role="group"
                      aria-label="Review status filter"
                      className="flex max-w-full gap-1 overflow-x-auto pb-0.5"
                    >
                      {triageOptions.map((option) => {
                        const active = option.id === triage
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() =>
                              updateTabState(snapshotId, tab, { triage: option.id, visibleCount: ACCOUNTS_PAGE_SIZE })
                            }
                            aria-pressed={active}
                            className={cn(
                              'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                              active
                                ? 'border-accent/40 bg-accent/15 text-fg'
                                : 'border-line bg-canvas/40 text-fg-muted hover:border-line-strong hover:text-fg',
                            )}
                          >
                            <span>{option.label}</span>
                            <span
                              className={cn(
                                'rounded px-1 text-[11px] tabular-nums',
                                active ? 'bg-accent/25 text-accent-hover' : 'bg-line/70 text-fg-muted',
                              )}
                            >
                              {formatNumber(option.count)}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {(triage === 'reviewed' || triage === 'ignored') && triageSlice.length > 0 && (
                      <Button size="sm" variant="ghost" onClick={() => void handleRestoreGroup(triage)}>
                        <RotateCcw aria-hidden="true" />
                        Restore all {formatNumber(triageSlice.length)}
                      </Button>
                    )}
                  </div>
                )}

                <AccountFilters
                  query={query}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  period={period}
                  isFiltered={isFiltered}
                  onQueryChange={(next) => updateTabState(snapshotId, tab, { query: next, visibleCount: ACCOUNTS_PAGE_SIZE })}
                  onSortFieldChange={changeSortField}
                  onSortDirectionChange={(next) =>
                    updateTabState(snapshotId, tab, { sortDirection: next, visibleCount: ACCOUNTS_PAGE_SIZE })
                  }
                  onPeriodChange={(next) => updateTabState(snapshotId, tab, { period: next, visibleCount: ACCOUNTS_PAGE_SIZE })}
                  onReset={resetFilters}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-fg-muted sm:text-sm" aria-live="polite">
                    <span className="hidden sm:inline">{meta.description} </span>
                    {filtered.length > 0 && (
                      <span>
                        Showing {formatNumber(Math.min(visibleCount, filtered.length))} of {formatNumber(filtered.length)}
                        {filtered.length !== total && ` (filtered from ${formatNumber(total)})`} accounts
                      </span>
                    )}
                  </p>
                  {/* Exports exactly the rows matching the current search, period, and review status. */}
                  <ExportCsvButton
                    accounts={filtered}
                    kind={tab}
                    filtered={isNarrowed}
                    filename={buildExportFilename({
                      kind: tab,
                      snapshotDate: latest.createdAt,
                      filtered: isNarrowed,
                    })}
                  />
                </div>
              </div>
              <AccountList
                accounts={filtered}
                query={query}
                visibleCount={visibleCount}
                timestampLabel={meta.timestampLabel}
                triageFilter={triage}
                hasMarkedAccounts={hasMarkedAccounts}
                statuses={statuses}
                onShowMore={() => updateTabState(snapshotId, tab, { visibleCount: visibleCount + ACCOUNTS_PAGE_SIZE })}
                onClearFilters={resetFilters}
                onViewAllTriage={() => updateTabState(snapshotId, tab, { triage: 'all', visibleCount: ACCOUNTS_PAGE_SIZE })}
                onMarkReviewed={(account) => void handleMark(account, 'reviewed')}
                onIgnore={(account) => void handleMark(account, 'ignored')}
                onRestore={(account) => void handleRestore(account)}
              />
            </>
          )}
        </Card>
      </div>
    </>
  )
}
