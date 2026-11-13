import { ArrowRight, CalendarRange, GitCompareArrows, Info } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChangeList } from '@/components/compare/ChangeList'
import { ComparisonNotice } from '@/components/compare/ComparisonNotice'
import { ComparisonSummary } from '@/components/compare/ComparisonSummary'
import { SnapshotSelectors } from '@/components/compare/SnapshotSelectors'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import type { BadgeTone } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/SearchInput'
import { UploadButton } from '@/components/upload/UploadButton'
import { useSnapshots } from '@/context/snapshots-context'
import { compareSnapshots } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename, type ExportListKind } from '@/services/export/exportLists'
import type { AccountEntry, SnapshotComparison } from '@/types'
import { normalizeQuery } from '@/utils/accountFilters'
import { formatDate, formatDateTime, formatNumber, formatSignedNumber } from '@/utils/format'

const DAY = 86_400_000

type ComparisonKey = keyof SnapshotComparison

interface ListConfig {
  key: ComparisonKey & ExportListKind
  id: string
  title: string
  description: string
  tone: BadgeTone
  emptyText: string
}

const SECTIONS: Array<{ id: string; title: string; lists: ListConfig[] }> = [
  {
    id: 'follower-changes',
    title: 'Follower changes',
    lists: [
      { key: 'newFollowers', id: 'new-followers', title: 'New followers', description: 'In the newer followers list only', tone: 'success', emptyText: 'No new followers in this period.' },
      { key: 'lostFollowers', id: 'lost-followers', title: 'Lost followers', description: 'In the older followers list only', tone: 'danger', emptyText: 'No followers disappeared in this period.' },
    ],
  },
  {
    id: 'following-changes',
    title: 'Following changes',
    lists: [
      { key: 'newFollowing', id: 'new-following', title: 'New following', description: 'Accounts you started following', tone: 'accent', emptyText: 'You didn’t follow anyone new.' },
      { key: 'unfollowed', id: 'unfollowed', title: 'Unfollowed', description: 'Accounts you stopped following', tone: 'neutral', emptyText: 'You didn’t unfollow anyone.' },
    ],
  },
  {
    id: 'follow-back-changes',
    title: 'Follow-back changes',
    lists: [
      { key: 'newlyNotFollowingBack', id: 'newly-not-following-back', title: 'Newly not following back', description: 'Were mutual; you still follow them, they no longer follow you', tone: 'warning', emptyText: 'No mutual followers stopped following you back.' },
      { key: 'noLongerNotFollowingBack', id: 'no-longer-not-following-back', title: 'No longer not following back', description: 'Didn’t follow you back before; now mutual', tone: 'success', emptyText: 'No accounts started following you back.' },
    ],
  },
]

function filterByQuery(accounts: AccountEntry[], query: string): AccountEntry[] {
  const term = normalizeQuery(query)
  if (!term) return accounts
  return accounts.filter((a) => a.username.includes(term) || a.displayUsername.toLowerCase().includes(term))
}

interface ComparePageProps {
  params: URLSearchParams
}

export function ComparePage({ params }: ComparePageProps) {
  const { snapshots } = useSnapshots()
  const [selection, setSelection] = useState({
    base: params.get('base') ?? '',
    target: params.get('target') ?? '',
  })
  const [query, setQuery] = useState('')

  // Fall back to "previous vs latest" when a selection is missing or was deleted.
  const base = snapshots.find((s) => s.id === selection.base) ?? snapshots[1]
  const target = snapshots.find((s) => s.id === selection.target) ?? snapshots[0]

  // Always compare older → newer so "new" and "lost" read correctly.
  const ordered = useMemo(() => {
    if (!base || !target || base.id === target.id) return null
    return base.createdAt <= target.createdAt ? { older: base, newer: target } : { older: target, newer: base }
  }, [base, target])

  const comparison = useMemo(() => (ordered ? compareSnapshots(ordered.older, ordered.newer) : null), [ordered])

  const filtered = useMemo(() => {
    if (!comparison) return null
    const result = {} as SnapshotComparison
    for (const key of Object.keys(comparison) as ComparisonKey[]) result[key] = filterByQuery(comparison[key], query)
    return result
  }, [comparison, query])

  const header = (
    <PageHeader
      title="Compare"
      description={
        <span className="flex flex-wrap items-center gap-2">
          See what changed between two snapshots.
          <DemoBadge />
        </span>
      }
    />
  )

  if (!base || !target) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            icon={GitCompareArrows}
            title="Not enough snapshots"
            description="You need at least two snapshots to compare. Import another export later to track changes."
            action={<UploadButton />}
          />
        </Card>
      </>
    )
  }

  const isReversed = base.createdAt > target.createdAt
  const sameDay = ordered ? formatDate(ordered.older.createdAt) === formatDate(ordered.newer.createdAt) : false
  const formatPoint = sameDay ? formatDateTime : formatDate
  const days = ordered ? Math.round((ordered.newer.createdAt - ordered.older.createdAt) / DAY) : 0
  const searching = normalizeQuery(query) !== ''
  const matchCount = filtered ? Object.values(filtered).reduce((sum, list) => sum + list.length, 0) : 0

  return (
    <>
      {header}
      <div className="space-y-6">
        <SnapshotSelectors
          snapshots={snapshots}
          baseId={base.id}
          targetId={target.id}
          onBaseChange={(id) => setSelection({ base: id, target: target.id })}
          onTargetChange={(id) => setSelection({ base: base.id, target: id })}
          onSwap={() => setSelection({ base: target.id, target: base.id })}
        />

        {isReversed && (
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <Info className="size-4 shrink-0 text-accent" aria-hidden="true" />
            The selected “older” snapshot is actually newer, so results are shown in date order.
          </p>
        )}

        {ordered && comparison && filtered ? (
          <>
            <section aria-label="Date range" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <CalendarRange className="size-4 text-fg-muted" aria-hidden="true" />
              <span className="font-medium text-fg">{formatPoint(ordered.older.createdAt)}</span>
              <ArrowRight className="size-4 text-fg-muted" aria-hidden="true" />
              <span className="font-medium text-fg">{formatPoint(ordered.newer.createdAt)}</span>
              <span className="text-fg-muted">
                · {days === 0 ? 'less than a day' : `${formatNumber(days)} ${days === 1 ? 'day' : 'days'}`} · Followers{' '}
                {formatNumber(ordered.older.summary.followers)} → {formatNumber(ordered.newer.summary.followers)} (
                {formatSignedNumber(ordered.newer.summary.followers - ordered.older.summary.followers)})
              </span>
            </section>

            <ComparisonSummary comparison={comparison} />
            <ComparisonNotice />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput
                value={query}
                onChange={setQuery}
                label="Search comparison results"
                placeholder="Search all changes by username…"
                className="sm:max-w-sm sm:flex-1"
              />
              {searching && (
                <p className="text-xs text-fg-muted" aria-live="polite">
                  {formatNumber(matchCount)} matching account{matchCount === 1 ? '' : 's'} across all lists
                </p>
              )}
            </div>

            {SECTIONS.map((section) => (
              <section key={section.id} aria-labelledby={section.id} className="space-y-3">
                <h2 id={section.id} className="text-sm font-semibold text-fg">
                  {section.title}
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {section.lists.map((list) => (
                    <div key={list.key} id={list.id} className="scroll-mt-6">
                      <ChangeList
                        title={list.title}
                        description={list.description}
                        accounts={filtered[list.key]}
                        tone={list.tone}
                        emptyText={searching ? `No accounts match “${query.trim()}”.` : list.emptyText}
                        searchable={false}
                        action={
                          <ExportCsvButton
                            compact
                            accounts={filtered[list.key]}
                            kind={list.key}
                            filename={buildExportFilename({
                              kind: list.key,
                              range: { from: ordered.older.createdAt, to: ordered.newer.createdAt },
                              filtered: searching,
                            })}
                          />
                        }
                      />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : (
          <Card>
            <EmptyState
              icon={GitCompareArrows}
              title="Select two different snapshots"
              description="Choose different older and newer snapshots to see what changed."
            />
          </Card>
        )}
      </div>
    </>
  )
}
