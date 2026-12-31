import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Minus,
  UserCheck,
  UserPlus,
  UserRoundPlus,
  UserRoundX,
  UsersRound,
} from 'lucide-react'
import { useMemo } from 'react'
import { FollowerActivityChart } from '@/components/dashboard/FollowerActivityChart'
import { RecentAnalysis } from '@/components/dashboard/RecentAnalysis'
import { StatCard } from '@/components/dashboard/StatCard'
import { UploadCta } from '@/components/dashboard/UploadCta'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/button-styles'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { UploadButton } from '@/components/upload/UploadButton'
import { useAccountStatuses } from '@/context/account-status-context'
import { useAccountsView } from '@/context/accounts-view-context'
import { useSnapshots } from '@/context/snapshots-context'
import { buildHref } from '@/hooks/useHashRoute'
import { analyzeRelationships } from '@/services/analysis/relationshipAnalysis'
import { partitionAccountsByStatus } from '@/utils/accountTriage'
import { formatDate, formatDateTime, formatNumber } from '@/utils/format'

function describeNotFollowingBackDelta(delta: number): string {
  if (delta === 0) return 'No change from previous import'
  const count = formatNumber(Math.abs(delta))
  return delta < 0
    ? `${count} fewer than previous import`
    : `${count} more than previous import`
}

export function DashboardPage() {
  const { snapshots, latest, previous } = useSnapshots()
  const { statuses } = useAccountStatuses()
  const { resetTabState } = useAccountsView()

  const nfbTriage = useMemo(() => {
    if (!latest) return null
    return partitionAccountsByStatus(analyzeRelationships(latest).notFollowingBack, statuses)
  }, [latest, statuses])

  if (!latest || !nfbTriage) {
    return (
      <>
        <PageHeader title="Dashboard" description="Overview of your Instagram follower relationships." />
        <NoSnapshotsState />
      </>
    )
  }

  const delta = (key: keyof typeof latest.summary) =>
    previous ? latest.summary[key] - previous.summary[key] : undefined

  const notFollowingBackCount = latest.summary.notFollowingBack
  const hasMarkedNfb = nfbTriage.reviewed.length > 0 || nfbTriage.ignored.length > 0
  const heroCount = hasMarkedNfb ? nfbTriage.needsReview.length : notFollowingBackCount
  const notFollowingBackDelta = delta('notFollowingBack')
  const DeltaIcon =
    notFollowingBackDelta === undefined
      ? null
      : notFollowingBackDelta > 0
        ? ArrowUpRight
        : notFollowingBackDelta < 0
          ? ArrowDownRight
          : Minus
  const deltaTone =
    notFollowingBackDelta === undefined || notFollowingBackDelta === 0
      ? 'text-fg-muted'
      : notFollowingBackDelta < 0
        ? 'text-success'
        : 'text-danger'

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          <span className="flex flex-wrap items-center gap-2">
            Imported on {formatDateTime(latest.createdAt)}
            <DemoBadge />
          </span>
        }
        actions={<UploadButton />}
      />

      <div className="space-y-5 sm:space-y-6">
        <section aria-label="Key metrics" className="space-y-3 sm:space-y-4">
          {/* Primary result card — answers "Who doesn't follow me back?" immediately above the fold */}
          <div className="rounded-xl border border-accent/30 bg-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium text-fg-muted">
                  <UserRoundX className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{hasMarkedNfb ? 'Not following back · Needs review' : 'Not following back'}</span>
                </div>
                <p className="mt-2 text-4xl font-semibold tracking-tight text-fg tabular-nums sm:text-5xl">
                  {formatNumber(heroCount)}
                </p>
                {hasMarkedNfb && (
                  <p className="mt-1.5 text-xs text-fg-muted sm:text-sm">
                    {formatNumber(nfbTriage.total)} total
                    {nfbTriage.reviewed.length > 0 && ` · ${formatNumber(nfbTriage.reviewed.length)} reviewed`}
                    {nfbTriage.ignored.length > 0 && ` · ${formatNumber(nfbTriage.ignored.length)} ignored`}
                  </p>
                )}
                {notFollowingBackDelta !== undefined && DeltaIcon ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-fg-muted">
                    <DeltaIcon className={`size-4 shrink-0 ${deltaTone}`} aria-hidden="true" />
                    <span className={deltaTone}>{describeNotFollowingBackDelta(notFollowingBackDelta)}</span>
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-fg-muted">First import — import another export later to track changes.</p>
                )}
              </div>

              <a
                href={buildHref('accounts', { tab: 'notFollowingBack' })}
                onClick={() => resetTabState(latest.id, 'notFollowingBack')}
                className={buttonStyles({ variant: 'primary', className: 'h-11 w-full px-5 sm:w-auto' })}
              >
                {hasMarkedNfb
                  ? `View ${formatNumber(heroCount)} to review`
                  : heroCount === 0
                    ? 'View accounts'
                    : `View ${formatNumber(heroCount)} ${heroCount === 1 ? 'account' : 'accounts'}`}
                <ArrowRight aria-hidden="true" />
              </a>
            </div>
          </div>

          {previous && (
            <p className="text-xs text-fg-muted">
              Compared to previous import ({formatDate(previous.createdAt)})
            </p>
          )}

          {/* 4 supporting metrics — balanced 2x2 on mobile, 4-across on desktop */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Followers" value={latest.summary.followers} icon={UsersRound} delta={delta('followers')} />
            <StatCard
              label="Following"
              value={latest.summary.following}
              icon={UserPlus}
              delta={delta('following')}
              increaseIsGood={null}
            />
            <StatCard
              label="Mutual followers"
              value={latest.summary.mutual}
              icon={UserCheck}
              delta={delta('mutual')}
              href={buildHref('accounts', { tab: 'mutual' })}
              onClick={() => resetTabState(latest.id, 'mutual')}
            />
            <StatCard
              label="Followers only"
              value={latest.summary.followersOnly}
              icon={UserRoundPlus}
              delta={delta('followersOnly')}
              increaseIsGood={null}
              href={buildHref('accounts', { tab: 'followersOnly' })}
              onClick={() => resetTabState(latest.id, 'followersOnly')}
            />
          </div>
        </section>

        <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <FollowerActivityChart snapshots={snapshots} />
          </div>
          <RecentAnalysis snapshots={snapshots} />
        </div>

        <UploadCta />
      </div>
    </>
  )
}
