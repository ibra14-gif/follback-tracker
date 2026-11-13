import { UserCheck, UserPlus, UserRoundPlus, UserRoundX, UsersRound } from 'lucide-react'
import { FollowerActivityChart } from '@/components/dashboard/FollowerActivityChart'
import { RecentAnalysis } from '@/components/dashboard/RecentAnalysis'
import { StatCard } from '@/components/dashboard/StatCard'
import { UploadCta } from '@/components/dashboard/UploadCta'
import { DemoBadge } from '@/components/layout/DemoBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import { NoSnapshotsState } from '@/components/upload/NoSnapshotsState'
import { UploadButton } from '@/components/upload/UploadButton'
import { useSnapshots } from '@/context/snapshots-context'
import { buildHref } from '@/hooks/useHashRoute'
import { formatDateTime } from '@/utils/format'

export function DashboardPage() {
  const { snapshots, latest, previous } = useSnapshots()

  if (!latest) {
    return (
      <>
        <PageHeader title="Dashboard" description="Overview of your Instagram follower relationships." />
        <NoSnapshotsState
          title="Welcome to FollowBack Tracker"
          description="Upload your Instagram data export to see who doesn’t follow you back. Everything stays in your browser."
        />
      </>
    )
  }

  const delta = (key: keyof typeof latest.summary) =>
    previous ? latest.summary[key] - previous.summary[key] : undefined

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          <span className="flex flex-wrap items-center gap-2">
            Latest snapshot from {formatDateTime(latest.createdAt)}
            <DemoBadge />
          </span>
        }
        actions={<UploadButton />}
      />

      <div className="space-y-6">
        <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[1400px]:grid-cols-5">
          <StatCard label="Followers" value={latest.summary.followers} icon={UsersRound} delta={delta('followers')} />
          <StatCard
            label="Following"
            value={latest.summary.following}
            icon={UserPlus}
            delta={delta('following')}
            increaseIsGood={null}
          />
          <StatCard
            label="Not following back"
            value={latest.summary.notFollowingBack}
            icon={UserRoundX}
            delta={delta('notFollowingBack')}
            increaseIsGood={false}
            href={buildHref('accounts', { tab: 'notFollowingBack' })}
          />
          <StatCard
            label="Mutual followers"
            value={latest.summary.mutual}
            icon={UserCheck}
            delta={delta('mutual')}
            href={buildHref('accounts', { tab: 'mutual' })}
          />
          <StatCard
            label="Followers only"
            value={latest.summary.followersOnly}
            icon={UserRoundPlus}
            delta={delta('followersOnly')}
            increaseIsGood={null}
            href={buildHref('accounts', { tab: 'followersOnly' })}
          />
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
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
