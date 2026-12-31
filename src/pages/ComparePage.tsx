import { CalendarRange, ChevronDown, GitCompareArrows, Info, SearchX } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChangeList } from '@/components/compare/ChangeList'
import { ComparisonNotice } from '@/components/compare/ComparisonNotice'
import { ComparisonSummary } from '@/components/compare/ComparisonSummary'
import { SnapshotSelectors } from '@/components/compare/SnapshotSelectors'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import type { BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SearchInput } from '@/components/ui/SearchInput'
import { UploadButton } from '@/components/upload/UploadButton'
import { useSnapshots } from '@/context/snapshots-context'
import { compareSnapshots, summarizeComparisonMatches } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename, type ExportListKind } from '@/services/export/exportLists'
import type { AccountEntry, SnapshotComparison } from '@/types'
import { normalizeQuery } from '@/utils/accountFilters'
import { cn } from '@/utils/cn'
import { formatNumber, formatSignedNumber } from '@/utils/format'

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
      {
        key: 'newlyNotFollowingBack',
        id: 'newly-not-following-back',
        title: 'No longer mutual',
        description: 'You still follow them, but they’re no longer in your followers list.',
        tone: 'warning',
        emptyText: 'No mutual accounts stopped following you back.',
      },
      {
        key: 'noLongerNotFollowingBack',
        id: 'no-longer-not-following-back',
        title: 'Now mutual',
        description: 'You already followed them, and now they follow you too.',
        tone: 'success',
        emptyText: 'No accounts started following you back.',
      },
    ],
  },
]

const ALL_LISTS: ListConfig[] = SECTIONS.flatMap((section) => section.lists)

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
  const [showEmptyCategories, setShowEmptyCategories] = useState(false)
  const [expandSignals, setExpandSignals] = useState<Partial<Record<ComparisonKey, number>>>({})
  const pendingFocusRef = useRef<{ key: ComparisonKey; targetId: string } | null>(null)
  const headingRefs = useRef<Partial<Record<ComparisonKey, HTMLHeadingElement | null>>>({})
  const emptySectionId = useId()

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

  const matchSummary = useMemo(() => (filtered ? summarizeComparisonMatches(filtered) : null), [filtered])
  const searching = normalizeQuery(query) !== ''

  const scrollAndFocus = useCallback((key: ComparisonKey, targetId: string) => {
    const element = document.getElementById(targetId)
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    }
    headingRefs.current[key]?.focus({ preventScroll: true })
  }, [])

  // Complete jump after an empty category disclosure finishes mounting.
  useEffect(() => {
    const target = pendingFocusRef.current
    if (!target || !showEmptyCategories) return
    pendingFocusRef.current = null
    scrollAndFocus(target.key, target.targetId)
  }, [showEmptyCategories, scrollAndFocus])

  const handleSelectList = useCallback(
    (key: ComparisonKey, targetId: string) => {
      setExpandSignals((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }))
      const isHiddenEmpty = searching && filtered !== null && filtered[key].length === 0 && !showEmptyCategories
      if (isHiddenEmpty) {
        pendingFocusRef.current = { key, targetId }
        setShowEmptyCategories(true)
        return
      }
      scrollAndFocus(key, targetId)
    },
    [searching, filtered, showEmptyCategories, scrollAndFocus],
  )

  function handleQueryChange(next: string) {
    setQuery(next)
    if (normalizeQuery(next) === '') setShowEmptyCategories(false)
  }

  const header = (
    <PageHeader
      title="Compare"
      description={
        <span className="flex flex-wrap items-center gap-2">
          See what changed between two imports.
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
  const days = ordered ? Math.round((ordered.newer.createdAt - ordered.older.createdAt) / DAY) : 0

  const matchSummaryText =
    matchSummary === null || matchSummary.uniqueAccounts === 0
      ? '0 matching accounts'
      : `${formatNumber(matchSummary.uniqueAccounts)} ${matchSummary.uniqueAccounts === 1 ? 'account' : 'accounts'} in ${formatNumber(matchSummary.categoryCount)} ${matchSummary.categoryCount === 1 ? 'category' : 'categories'}`

  const renderListCard = (list: ListConfig, olderAt: number, newerAt: number, listFiltered: SnapshotComparison) => (
    <div key={list.key} id={list.id} className="scroll-mt-20 lg:scroll-mt-6">
      <ChangeList
        title={list.title}
        description={list.description}
        accounts={listFiltered[list.key]}
        tone={list.tone}
        emptyText={searching ? `No accounts match “${query.trim()}”.` : list.emptyText}
        searchable={false}
        expandSignal={expandSignals[list.key]}
        headingRef={(node) => {
          headingRefs.current[list.key] = node
        }}
        action={
          <ExportCsvButton
            compact
            filtered={searching}
            accounts={listFiltered[list.key]}
            kind={list.key}
            filename={buildExportFilename({
              kind: list.key,
              range: { from: olderAt, to: newerAt },
              filtered: searching,
            })}
          />
        }
      />
    </div>
  )

  const matchingLists = filtered ? ALL_LISTS.filter((list) => filtered[list.key].length > 0) : []
  const emptyLists = filtered ? ALL_LISTS.filter((list) => filtered[list.key].length === 0) : []

  return (
    <>
      {header}
      <div className="space-y-4 sm:space-y-5">
        <SnapshotSelectors
          snapshots={snapshots}
          baseId={base.id}
          targetId={target.id}
          onBaseChange={(id) => setSelection({ base: id, target: target.id })}
          onTargetChange={(id) => setSelection({ base: base.id, target: id })}
          onSelectLatestTwo={() => {
            const latestSnapshot = snapshots[0]
            const previousSnapshot = snapshots[1]
            if (latestSnapshot && previousSnapshot) {
              setSelection({ base: previousSnapshot.id, target: latestSnapshot.id })
            }
          }}
        />

        {isReversed && (
          <p className="flex items-center gap-2 text-xs text-fg-muted sm:text-sm">
            <Info className="size-4 shrink-0 text-accent" aria-hidden="true" />
            Showing results chronologically from the older import to the newer import.
          </p>
        )}

        {ordered && comparison && filtered ? (
          <>
            <section aria-label="Date range" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted sm:text-sm">
              <CalendarRange className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {days === 0 ? 'Less than a day' : `${formatNumber(days)} ${days === 1 ? 'day' : 'days'}`} · Followers{' '}
                <span className="font-medium text-fg tabular-nums">{formatNumber(ordered.older.summary.followers)}</span> →{' '}
                <span className="font-medium text-fg tabular-nums">{formatNumber(ordered.newer.summary.followers)}</span> (
                <span className="font-medium text-fg tabular-nums">
                  {formatSignedNumber(ordered.newer.summary.followers - ordered.older.summary.followers)}
                </span>
                )
              </span>
            </section>

            <ComparisonSummary comparison={comparison} onSelectList={handleSelectList} />
            <ComparisonNotice />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput
                value={query}
                onChange={handleQueryChange}
                label="Search comparison results"
                placeholder="Search changes…"
                className="sm:max-w-sm sm:flex-1"
              />
              {searching && (
                <p className="text-xs text-fg-muted sm:text-sm" aria-live="polite">
                  {matchSummaryText}
                </p>
              )}
            </div>

            {searching ? (
              matchingLists.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={SearchX}
                    title="No matching accounts"
                    description={`No accounts across any category match “${query.trim()}”.`}
                    action={<Button onClick={() => handleQueryChange('')}>Clear search</Button>}
                  />
                </Card>
              ) : (
                <div className="space-y-4">
                  <section aria-labelledby="matching-categories" className="space-y-3">
                    <h2 id="matching-categories" className="text-sm font-semibold text-fg">
                      Matching categories
                    </h2>
                    <div className="grid gap-4 md:grid-cols-2">
                      {matchingLists.map((list) =>
                        renderListCard(list, ordered.older.createdAt, ordered.newer.createdAt, filtered),
                      )}
                    </div>
                  </section>

                  {emptyLists.length > 0 && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setShowEmptyCategories((value) => !value)}
                        aria-expanded={showEmptyCategories}
                        aria-controls={emptySectionId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card/60 px-3 py-2 text-xs font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <ChevronDown
                          className={cn('size-3.5 transition-transform', showEmptyCategories && 'rotate-180')}
                          aria-hidden="true"
                        />
                        {showEmptyCategories
                          ? `Hide ${emptyLists.length} ${emptyLists.length === 1 ? 'category' : 'categories'} with no matches`
                          : `Show ${emptyLists.length} ${emptyLists.length === 1 ? 'category' : 'categories'} with no matches`}
                      </button>

                      {showEmptyCategories && (
                        <div id={emptySectionId} className="grid gap-4 md:grid-cols-2">
                          {emptyLists.map((list) =>
                            renderListCard(list, ordered.older.createdAt, ordered.newer.createdAt, filtered),
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            ) : (
              SECTIONS.map((section) => (
                <section key={section.id} aria-labelledby={section.id} className="space-y-3">
                  <h2 id={section.id} className="text-sm font-semibold text-fg">
                    {section.title}
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {section.lists.map((list) =>
                      renderListCard(list, ordered.older.createdAt, ordered.newer.createdAt, filtered),
                    )}
                  </div>
                </section>
              ))
            )}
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
