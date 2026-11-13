import { GitCompareArrows, Info } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChangeList } from '@/components/compare/ChangeList'
import { ComparisonSummary } from '@/components/compare/ComparisonSummary'
import { SnapshotSelectors } from '@/components/compare/SnapshotSelectors'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { UploadButton } from '@/components/upload/UploadButton'
import { useSnapshots } from '@/context/snapshots-context'
import { formatDate } from '@/utils/format'
import { compareSnapshots } from '@/services/analysis/relationshipAnalysis'

interface ComparePageProps {
  params: URLSearchParams
}

export function ComparePage({ params }: ComparePageProps) {
  const { snapshots } = useSnapshots()
  const [selection, setSelection] = useState({
    base: params.get('base') ?? '',
    target: params.get('target') ?? '',
  })

  // Fall back to "previous vs latest" when a selection is missing or was deleted.
  const base = snapshots.find((s) => s.id === selection.base) ?? snapshots[1]
  const target = snapshots.find((s) => s.id === selection.target) ?? snapshots[0]

  const comparison = useMemo(() => {
    if (!base || !target || base.id === target.id) return null
    // Always compare older → newer so "new" and "lost" read correctly.
    const [older, newer] = base.createdAt <= target.createdAt ? [base, target] : [target, base]
    return compareSnapshots(older, newer)
  }, [base, target])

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
            description="You need at least two snapshots to compare. Upload another export later to track changes."
            action={<UploadButton />}
          />
        </Card>
      </>
    )
  }

  const isReversed = base.createdAt > target.createdAt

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
            The “From” snapshot is newer, so results are shown from {formatDate(target.createdAt)} to{' '}
            {formatDate(base.createdAt)}.
          </p>
        )}

        {comparison ? (
          <>
            <ComparisonSummary comparison={comparison} />

            <section aria-labelledby="follower-changes" className="space-y-3">
              <h2 id="follower-changes" className="text-sm font-semibold text-fg">Follower changes</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <ChangeList title="New followers" description="Started following you" accounts={comparison.newFollowers} tone="success" emptyText="No new followers in this period." />
                <ChangeList title="Lost followers" description="Stopped following you" accounts={comparison.lostFollowers} tone="danger" emptyText="No one unfollowed you in this period." />
              </div>
            </section>

            <section aria-labelledby="following-changes" className="space-y-3">
              <h2 id="following-changes" className="text-sm font-semibold text-fg">Following changes</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <ChangeList title="New following" description="Accounts you started following" accounts={comparison.newFollowing} tone="accent" emptyText="You didn’t follow anyone new." />
                <ChangeList title="Unfollowed" description="Accounts you stopped following" accounts={comparison.unfollowed} tone="neutral" emptyText="You didn’t unfollow anyone." />
              </div>
            </section>

            <section aria-labelledby="nfb-changes" className="space-y-3">
              <h2 id="nfb-changes" className="text-sm font-semibold text-fg">Changes in non-follow-back accounts</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <ChangeList title="Added to not following back" description="You follow them, but they no longer follow you (or never did)" accounts={comparison.addedNotFollowingBack} tone="warning" emptyText="No accounts were added." />
                <ChangeList title="Removed from not following back" description="They followed you back, or you unfollowed them" accounts={comparison.removedNotFollowingBack} tone="success" emptyText="No accounts were removed." />
              </div>
            </section>
          </>
        ) : (
          <Card>
            <EmptyState
              icon={GitCompareArrows}
              title="Select two different snapshots"
              description="Choose different “From” and “To” snapshots to see what changed."
            />
          </Card>
        )}
      </div>
    </>
  )
}
