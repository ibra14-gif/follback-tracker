import { ChartLine, Table } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import { DeltaIndicator } from '@/components/ui/DeltaIndicator'
import type { SnapshotWithSummary } from '@/types'
import { cn } from '@/utils/cn'
import { formatDate, formatNumber, formatShortDate } from '@/utils/format'

interface ChartPoint {
  createdAt: number
  label: string
  followers: number
  following: number
}

/** Series styling. Colors come from the design tokens; following is dashed so identity never relies on color alone. */
const SERIES = [
  { key: 'followers', name: 'Followers', color: 'var(--color-chart-1)', dash: undefined },
  { key: 'following', name: 'Following', color: 'var(--color-chart-2)', dash: '6 4' },
] as const

const CHART_HEIGHT = 280

const AXIS_TICK = { fill: 'var(--color-fg-muted)', fontSize: 12 }

function niceDomain(points: ChartPoint[]): [number, number] {
  const values = points.flatMap((point) => [point.followers, point.following])
  const min = Math.min(...values)
  const max = Math.max(...values)
  const padding = Math.max(10, (max - min) * 0.15)
  return [Math.max(0, Math.floor((min - padding) / 10) * 10), Math.ceil((max + padding) / 10) * 10]
}

function SeriesKey({ color, dash, name }: { color: string; dash: string | undefined; name: string }) {
  return (
    <span className="flex items-center gap-2 text-xs text-fg-muted">
      <svg width="20" height="8" aria-hidden="true">
        <line x1="0" y1="4" x2="20" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dash} />
      </svg>
      {name}
    </span>
  )
}

interface FollowerActivityChartProps {
  snapshots: SnapshotWithSummary[]
}

export function FollowerActivityChart({ snapshots }: FollowerActivityChartProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')

  const points = useMemo<ChartPoint[]>(
    () =>
      [...snapshots]
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((snapshot) => ({
          createdAt: snapshot.createdAt,
          label: formatShortDate(snapshot.createdAt),
          followers: snapshot.summary.followers,
          following: snapshot.summary.following,
        })),
    [snapshots],
  )
  const lastIndex = points.length - 1
  const useTimeScale = points.length >= 2 && points[0]!.createdAt !== points[lastIndex]!.createdAt

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Follower activity"
        description={
          points.length === 1
            ? '1 snapshot imported so far'
            : `Spaced by import date across ${points.length} snapshots`
        }
        action={
          <div className="flex rounded-lg border border-line bg-canvas/50 p-0.5" role="group" aria-label="Display as">
            {(
              [
                ['chart', ChartLine, 'Chart'],
                ['table', Table, 'Table'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-pressed={view === id}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  view === id ? 'bg-card text-fg ring-1 ring-line' : 'text-fg-muted hover:text-fg',
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        }
      />

      {view === 'chart' ? (
        <div className="flex flex-1 flex-col justify-center p-5 pt-4">
          <div className="mb-3 flex gap-5">
            {SERIES.map((series) => (
              <SeriesKey key={series.key} color={series.color} dash={series.dash} name={series.name} />
            ))}
          </div>
          <div role="img" aria-label="Line chart of followers and following over time. Switch to table view for exact values.">
            <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
              <LineChart data={points} margin={{ top: 20, right: 16, bottom: 0, left: -8 }}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.6} />
                {useTimeScale ? (
                  <XAxis
                    type="number"
                    scale="time"
                    dataKey="createdAt"
                    domain={['dataMin', 'dataMax']}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-line)' }}
                    tickMargin={10}
                    minTickGap={36}
                    padding={{ left: 16, right: 16 }}
                    tickFormatter={(value: number) => formatShortDate(Number(value))}
                  />
                ) : (
                  <XAxis
                    dataKey="label"
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-line)' }}
                    tickMargin={10}
                    padding={{ left: 12, right: 12 }}
                  />
                )}
                <YAxis
                  domain={niceDomain(points)}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  width={48}
                  tickFormatter={(value: number) => formatNumber(value)}
                />
                <Tooltip
                  cursor={{ stroke: 'var(--color-line-strong)', strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as ChartPoint | undefined
                    if (!active || !point) return null
                    return (
                      <div className="min-w-44 rounded-lg border border-line bg-card px-3 py-2.5 shadow-xl shadow-black/10 dark:shadow-black/40">
                        <p className="mb-2 text-xs font-medium text-fg">{formatDate(point.createdAt)}</p>
                        {SERIES.map((series) => (
                          <div key={series.key} className="flex items-center justify-between gap-4 py-0.5">
                            <SeriesKey color={series.color} dash={series.dash} name={series.name} />
                            <span className="text-xs font-medium text-fg tabular-nums">
                              {formatNumber(point[series.key])}
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  }}
                />
                {SERIES.map((series) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.name}
                    stroke={series.color}
                    strokeWidth={2}
                    strokeDasharray={series.dash}
                    dot={{ r: 4, fill: 'var(--color-card)', stroke: series.color, strokeWidth: 2, strokeDasharray: '' }}
                    activeDot={{ r: 5, fill: series.color, stroke: 'var(--color-card)', strokeWidth: 2 }}
                    isAnimationActive={false}
                    label={({ x, y, index, value }) =>
                      index === lastIndex ? (
                        <text
                          x={Number(x)}
                          y={Number(y) - 12}
                          textAnchor="middle"
                          fill="var(--color-fg)"
                          fontSize={12}
                          fontWeight={500}
                        >
                          {formatNumber(Number(value))}
                        </text>
                      ) : (
                        <g />
                      )
                    }
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto p-5 pt-4">
          <table className="w-full text-sm">
            <caption className="sr-only">Followers and following per snapshot</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-fg-muted">
                <th scope="col" className="pb-2 font-medium">Imported on</th>
                <th scope="col" className="pb-2 text-right font-medium">Followers</th>
                <th scope="col" className="pb-2 text-right font-medium">Following</th>
                <th scope="col" className="pb-2 text-right font-medium">Follower change</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((point, index, reversed) => {
                const older = reversed[index + 1]
                return (
                  <tr key={point.createdAt} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5 text-fg">{formatDate(point.createdAt)}</td>
                    <td className="py-2.5 text-right text-fg tabular-nums">{formatNumber(point.followers)}</td>
                    <td className="py-2.5 text-right text-fg tabular-nums">{formatNumber(point.following)}</td>
                    <td className="py-2.5 text-right">
                      {older ? (
                        <DeltaIndicator value={point.followers - older.followers} />
                      ) : (
                        <span className="text-xs text-fg-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
