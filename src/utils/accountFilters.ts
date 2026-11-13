import type { AccountEntry } from '@/types'

const DAY = 86_400_000

export type SortField = 'username' | 'date'
export type SortDirection = 'asc' | 'desc'
export type AccountPeriod = 'all' | '30d' | '90d' | '365d'

export const PERIOD_DAYS: Record<Exclude<AccountPeriod, 'all'>, number> = {
  '30d': 30,
  '90d': 90,
  '365d': 365,
}

/** Natural default direction for each field: A→Z, newest first. */
export const DEFAULT_DIRECTION: Record<SortField, SortDirection> = {
  username: 'asc',
  date: 'desc',
}

export interface AccountFilterOptions {
  query: string
  sortField: SortField
  sortDirection: SortDirection
  period: AccountPeriod
  /** Reference time for the period filter (normally the snapshot date). */
  referenceTime: number
}

/** Case-insensitive search term; a leading "@" and surrounding spaces are ignored. */
export function normalizeQuery(query: string): string {
  return query.trim().replace(/^@+/, '').toLowerCase()
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function compareDates(a: AccountEntry, b: AccountEntry, direction: SortDirection): number {
  // Accounts without a known date always sort last, regardless of direction.
  if (a.timestamp === null || b.timestamp === null) {
    return a.timestamp === b.timestamp ? 0 : a.timestamp === null ? 1 : -1
  }
  return direction === 'asc' ? a.timestamp - b.timestamp : b.timestamp - a.timestamp
}

/** Returns a new filtered and sorted list; the input is not modified. */
export function filterAccounts(accounts: readonly AccountEntry[], options: AccountFilterOptions): AccountEntry[] {
  const query = normalizeQuery(options.query)
  const since = options.period === 'all' ? null : options.referenceTime - PERIOD_DAYS[options.period] * DAY

  const filtered = accounts.filter(
    (account) =>
      (!query || account.username.includes(query) || account.displayUsername.toLowerCase().includes(query)) &&
      (since === null || (account.timestamp !== null && account.timestamp >= since)),
  )

  return filtered.sort((a, b) => {
    if (options.sortField === 'date') {
      return compareDates(a, b, options.sortDirection) || collator.compare(a.username, b.username)
    }
    const order = collator.compare(a.username, b.username)
    return options.sortDirection === 'asc' ? order : -order
  })
}
