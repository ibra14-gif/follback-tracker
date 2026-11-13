import { useMemo, useState } from 'react'
import { AccountFilters } from '@/components/accounts/AccountFilters'
import { AccountList } from '@/components/accounts/AccountList'
import { CategoryEmptyState } from '@/components/accounts/CategoryEmptyState'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { useSnapshots } from '@/context/snapshots-context'
import { navigate } from '@/hooks/useHashRoute'
import type { RelationshipCategory } from '@/types'
import { analyzeRelationships, RELATIONSHIP_CATEGORIES } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename } from '@/services/export/exportLists'
import {
  DEFAULT_DIRECTION,
  filterAccounts,
  type AccountPeriod,
  type SortDirection,
  type SortField,
} from '@/utils/accountFilters'
import { formatDate, formatNumber } from '@/utils/format'

const PAGE_SIZE = 25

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
    description: 'Accounts that follow you, but you don’t follow back.',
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
  const tabParam = params.get('tab')
  const tab: RelationshipCategory = isCategory(tabParam) ? tabParam : 'notFollowingBack'

  const [query, setQuery] = useState('')
  const [sortField, setSortField] = useState<SortField>('username')
  const [sortDirection, setSortDirection] = useState<SortDirection>(DEFAULT_DIRECTION.username)
  const [period, setPeriod] = useState<AccountPeriod>('all')
  // Paging resets whenever the visible list definition changes.
  const listKey = `${latest?.id}|${tab}|${query}|${sortField}|${sortDirection}|${period}`
  const [paging, setPaging] = useState({ key: listKey, count: PAGE_SIZE })
  const visibleCount = paging.key === listKey ? paging.count : PAGE_SIZE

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

  const isFiltered =
    query !== '' || sortField !== 'username' || sortDirection !== DEFAULT_DIRECTION.username || period !== 'all'

  function resetFilters() {
    setQuery('')
    setSortField('username')
    setSortDirection(DEFAULT_DIRECTION.username)
    setPeriod('all')
  }

  function changeSortField(field: SortField) {
    setSortField(field)
    setSortDirection(DEFAULT_DIRECTION[field])
  }

  return (
    <>
      <PageHeader
        title="Accounts"
        description={
          <span className="flex flex-wrap items-center gap-2">
            From snapshot of {formatDate(latest.createdAt)}
            <DemoBadge />
          </span>
        }
      />

      <div className="space-y-4">
        <Tabs
          items={tabs}
          value={tab}
          onChange={(id) => navigate('accounts', { tab: id })}
          label="Relationship type"
          idPrefix="accounts"
        />

        <Card id="accounts-panel" role="tabpanel" aria-labelledby={`accounts-tab-${tab}`}>
          {total === 0 ? (
            <CategoryEmptyState category={tab} />
          ) : (
            <>
              <div className="space-y-4 border-b border-line p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-fg-muted">{meta.description}</p>
                  {/* Exports exactly the rows matching the current search and period, in the current order. */}
                  <ExportCsvButton
                    accounts={filtered}
                    kind={tab}
                    filename={buildExportFilename({
                      kind: tab,
                      snapshotDate: latest.createdAt,
                      filtered: query.trim() !== '' || period !== 'all',
                    })}
                  />
                </div>
                <AccountFilters
                  query={query}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  period={period}
                  isFiltered={isFiltered}
                  onQueryChange={setQuery}
                  onSortFieldChange={changeSortField}
                  onSortDirectionChange={setSortDirection}
                  onPeriodChange={setPeriod}
                  onReset={resetFilters}
                />
              </div>
              {filtered.length > 0 && (
                <p className="px-4 pt-3 text-xs text-fg-muted sm:px-5" aria-live="polite">
                  Showing {formatNumber(Math.min(visibleCount, filtered.length))} of {formatNumber(filtered.length)}
                  {filtered.length !== total && ` (filtered from ${formatNumber(total)})`} accounts
                </p>
              )}
              <AccountList
                accounts={filtered}
                query={query}
                visibleCount={visibleCount}
                timestampLabel={meta.timestampLabel}
                onShowMore={() => setPaging({ key: listKey, count: visibleCount + PAGE_SIZE })}
                onClearFilters={resetFilters}
              />
            </>
          )}
        </Card>
      </div>
    </>
  )
}
