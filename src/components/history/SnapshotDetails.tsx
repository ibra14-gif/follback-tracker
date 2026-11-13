import { ArrowLeft, Calendar, FlaskConical, GitCompareArrows, Trash2, UserCheck, UserPlus, UserRoundPlus, UserRoundX, UsersRound } from 'lucide-react'
import { useMemo } from 'react'
import { ChangeList } from '@/components/compare/ChangeList'
import { ExportCsvButton } from '@/components/export/ExportCsvButton'
import { StatCard } from '@/components/dashboard/StatCard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { buildHref } from '@/hooks/useHashRoute'
import { analyzeRelationships } from '@/services/analysis/relationshipAnalysis'
import { buildExportFilename, type ExportListKind } from '@/services/export/exportLists'
import type { SnapshotWithSummary } from '@/types'
import { formatDateTime, formatRelativeTime } from '@/utils/format'

interface SnapshotDetailsProps {
  snapshot: SnapshotWithSummary
  number: number
  total: number
  previous: SnapshotWithSummary | undefined
  onDelete: (snapshot: SnapshotWithSummary) => void
}

export function SnapshotDetails({ snapshot, number, total, previous, onDelete }: SnapshotDetailsProps) {
  const analysis = useMemo(() => analyzeRelationships(snapshot), [snapshot])
  const { summary } = snapshot
  const delta = (key: keyof typeof summary) => (previous ? summary[key] - previous.summary[key] : undefined)
  const exportAction = (kind: ExportListKind & keyof typeof analysis) => (
    <ExportCsvButton
      compact
      accounts={analysis[kind]}
      kind={kind}
      filename={buildExportFilename({ kind, snapshotDate: snapshot.createdAt })}
    />
  )

  return (
    <div className="space-y-6">
      <a href={buildHref('history')} className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All snapshots
      </a>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">Snapshot {number}</h1>
            <Badge>
              {number} of {total}
            </Badge>
            {snapshot.source === 'demo' && (
              <Badge tone="warning">
                <FlaskConical aria-hidden="true" />
                Demo
              </Badge>
            )}
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-fg-muted">
            <Calendar className="size-4" aria-hidden="true" />
            Imported {formatDateTime(snapshot.createdAt)} · {formatRelativeTime(snapshot.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {previous && (
            <a href={buildHref('compare', { base: previous.id, target: snapshot.id })} className={buttonStyles()}>
              <GitCompareArrows aria-hidden="true" />
              Compare with previous
            </a>
          )}
          <Button variant="danger" onClick={() => onDelete(snapshot)}>
            <Trash2 aria-hidden="true" />
            Delete
          </Button>
        </div>
      </header>

      <section aria-label="Snapshot summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[1400px]:grid-cols-5">
        <StatCard label="Followers" value={summary.followers} icon={UsersRound} delta={delta('followers')} />
        <StatCard label="Following" value={summary.following} icon={UserPlus} delta={delta('following')} increaseIsGood={null} />
        <StatCard
          label="Not following back"
          value={summary.notFollowingBack}
          icon={UserRoundX}
          delta={delta('notFollowingBack')}
          increaseIsGood={false}
        />
        <StatCard label="Mutual followers" value={summary.mutual} icon={UserCheck} delta={delta('mutual')} />
        <StatCard
          label="Followers only"
          value={summary.followersOnly}
          icon={UserRoundPlus}
          delta={delta('followersOnly')}
          increaseIsGood={null}
        />
      </section>

      <section aria-labelledby="snapshot-accounts" className="space-y-3">
        <h2 id="snapshot-accounts" className="text-sm font-semibold text-fg">
          Accounts in this snapshot
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <ChangeList
            title="Not following back"
            description="You follow them; they don’t follow you"
            accounts={analysis.notFollowingBack}
            action={exportAction('notFollowingBack')}
            tone="warning"
            emptyText="Everyone you follow follows you back."
          />
          <ChangeList
            title="Mutual followers"
            description="You follow each other"
            accounts={analysis.mutual}
            action={exportAction('mutual')}
            tone="success"
            emptyText="No mutual followers."
          />
          <ChangeList
            title="Followers only"
            description="They follow you; you don’t follow them"
            accounts={analysis.followersOnly}
            action={exportAction('followersOnly')}
            tone="accent"
            emptyText="You follow back all your followers."
          />
        </div>
      </section>
    </div>
  )
}
