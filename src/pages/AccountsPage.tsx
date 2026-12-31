import { useMemo } from 'react'
import { AccountFilters } from '@/components/accounts/AccountFilters'
import { AccountList } from '@/components/accounts/AccountList'
import { CategoryEmptyState } from '@/components/accounts/CategoryEmptyState'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { ACCOUNTS_PAGE_SIZE, useAccountsView } from '@/context/accounts-view-context'
import { useSnapshots } from '@/context/snapshots-context'
import { navigate } from '@/hooks/useHashRoute'
import type { RelationshipCategory } from '@/types'
import { analyzeRelationships, RELATIONSHIP_CATEGORIES } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename } from '@/services/export/exportLists'
import { DEFAULT_DIRECTION, filterAccounts, type SortField } from '@/utils/accountFilters'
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
  const { latest } = useSnapshots()
  const { getLastTab, setLastTab, getTabState, updateTabState, resetTabState } = useAccountsView()
  const tabParam = params.get('tab')
  const snapshotId = latest?.id ?? null
  const tab: RelationshipCategory = isCategory(tabParam) ? tabParam : getLastTab(snapshotId)

  const { query, sortField, sortDirection, period, visibleCount } = getTabState(snapshotId, tab)

  const analysis = useMemo(() => (latest ? analyzeRelationships(latest) : null), [latest])
  const filtered = useMemo(
    () =>
      analysis && latest
        ? filterAccounts(analysis[tab], { query, sortField, sortDirection, period, referenceTime: latest.createdAt })
        : [],
    [analysis, latest, tab, query, sortField, sortDirection, period],
  )

  if (!latest || !analysis) {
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

  const isNarrowed = query.trim() !== '' || period !== 'all'
  const isFiltered =
    query !== '' || sortField !== 'username' || sortDirection !== DEFAULT_DIRECTION.username || period !== 'all'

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
                  {/* Exports exactly the rows matching the current search and period, in the current order. */}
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
                onShowMore={() => updateTabState(snapshotId, tab, { visibleCount: visibleCount + ACCOUNTS_PAGE_SIZE })}
                onClearFilters={resetFilters}
              />
            </>
          )}
        </Card>
      </div>
    </>
  )
}
