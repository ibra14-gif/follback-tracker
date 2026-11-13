/**
 * Exportable account lists and their CSV metadata. Kept free of PapaParse so
 * UI code can import it without pulling the CSV library into the main bundle.
 */
export type ExportListKind =
  | 'notFollowingBack'
  | 'mutual'
  | 'followersOnly'
  | 'newFollowers'
  | 'lostFollowers'
  | 'newFollowing'
  | 'unfollowed'
  | 'newlyNotFollowingBack'
  | 'noLongerNotFollowingBack'

export interface ExportListInfo {
  /** Human-readable name, also used in the CSV "List" column. */
  label: string
  /** File-name fragment. */
  slug: string
  /** Header of the date column; its meaning depends on the list. */
  dateHeader: string
}

export const EXPORT_LISTS: Record<ExportListKind, ExportListInfo> = {
  notFollowingBack: { label: 'Not following back', slug: 'not-following-back', dateHeader: 'You followed on' },
  mutual: { label: 'Mutual followers', slug: 'mutual-followers', dateHeader: 'Mutual since' },
  followersOnly: { label: 'Followers only', slug: 'followers-only', dateHeader: 'Followed you on' },
  newFollowers: { label: 'New followers', slug: 'new-followers', dateHeader: 'Followed you on' },
  lostFollowers: { label: 'Lost followers', slug: 'lost-followers', dateHeader: 'Had followed you since' },
  newFollowing: { label: 'New following', slug: 'new-following', dateHeader: 'You followed on' },
  unfollowed: { label: 'Unfollowed', slug: 'unfollowed', dateHeader: 'You had followed since' },
  newlyNotFollowingBack: {
    label: 'Newly not following back',
    slug: 'newly-not-following-back',
    dateHeader: 'You followed on',
  },
  noLongerNotFollowingBack: {
    label: 'No longer not following back',
    slug: 'no-longer-not-following-back',
    dateHeader: 'Mutual since',
  },
}

/** Local calendar date as YYYY-MM-DD (sortable in spreadsheets). */
export function toIsoDate(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Local date and time as YYYY-MM-DD-HHmm, used when two dates would otherwise be identical. */
export function toIsoDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${toIsoDate(timestamp)}-${pad(date.getHours())}${pad(date.getMinutes())}`
}

export interface FilenameOptions {
  kind: ExportListKind
  /** Snapshot date for single-snapshot lists. */
  snapshotDate?: number
  /** Date range for comparison lists. */
  range?: { from: number; to: number }
  /** True when a search or filter limited the exported rows. */
  filtered?: boolean
}

/** e.g. followback-not-following-back-2026-11-13.csv, followback-new-followers-2026-10-06-to-2026-11-13.csv */
export function buildExportFilename({ kind, snapshotDate, range, filtered = false }: FilenameOptions): string {
  const parts = ['followback', EXPORT_LISTS[kind].slug]
  if (range) {
    // Snapshots imported on the same day need the time to tell them apart.
    const sameDay = toIsoDate(range.from) === toIsoDate(range.to)
    const format = sameDay ? toIsoDateTime : toIsoDate
    parts.push(`${format(range.from)}-to-${format(range.to)}`)
  } else if (snapshotDate !== undefined) {
    parts.push(toIsoDate(snapshotDate))
  }
  if (filtered) parts.push('filtered')
  return `${parts.join('-')}.csv`
}
