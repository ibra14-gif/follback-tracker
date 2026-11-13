import { describe, expect, it } from 'vitest'
import type { AccountEntry } from '@/types'
import { filterAccounts, type AccountFilterOptions } from './accountFilters'

const DAY = 86_400_000
const now = 1000 * DAY

const account = (displayUsername: string, timestamp: number | null): AccountEntry => ({
  username: displayUsername.toLowerCase(),
  displayUsername,
  timestamp,
})

const accounts = [
  account('amber.fern', now - 10 * DAY),
  account('Lunar_Atlas', now - 60 * DAY),
  account('cedar.studio', now - 400 * DAY),
  account('sample10', null),
  account('sample9', now - 5 * DAY),
]

const defaults: AccountFilterOptions = {
  query: '',
  sortField: 'username',
  sortDirection: 'asc',
  period: 'all',
  referenceTime: now,
}

const names = (list: AccountEntry[]) => list.map((a) => a.displayUsername)

describe('filterAccounts', () => {
  it('searches case-insensitively and ignores a leading @ and spaces', () => {
    expect(names(filterAccounts(accounts, { ...defaults, query: '  @LUNAR ' }))).toEqual(['Lunar_Atlas'])
    expect(names(filterAccounts(accounts, { ...defaults, query: '.studio' }))).toEqual(['cedar.studio'])
  })

  it('sorts alphabetically, ascending and descending, with natural number order', () => {
    expect(names(filterAccounts(accounts, defaults))).toEqual([
      'amber.fern',
      'cedar.studio',
      'Lunar_Atlas',
      'sample9',
      'sample10',
    ])
    expect(names(filterAccounts(accounts, { ...defaults, sortDirection: 'desc' }))).toEqual([
      'sample10',
      'sample9',
      'Lunar_Atlas',
      'cedar.studio',
      'amber.fern',
    ])
  })

  it('sorts by date in both directions, keeping undated accounts last', () => {
    const newest = filterAccounts(accounts, { ...defaults, sortField: 'date', sortDirection: 'desc' })
    expect(names(newest)).toEqual(['sample9', 'amber.fern', 'Lunar_Atlas', 'cedar.studio', 'sample10'])
    const oldest = filterAccounts(accounts, { ...defaults, sortField: 'date', sortDirection: 'asc' })
    expect(names(oldest)).toEqual(['cedar.studio', 'Lunar_Atlas', 'amber.fern', 'sample9', 'sample10'])
  })

  it('filters by period relative to the reference time, excluding undated accounts', () => {
    expect(names(filterAccounts(accounts, { ...defaults, period: '90d' }))).toEqual([
      'amber.fern',
      'Lunar_Atlas',
      'sample9',
    ])
  })

  it('does not mutate the input list', () => {
    const copy = [...accounts]
    filterAccounts(accounts, { ...defaults, sortDirection: 'desc' })
    expect(accounts).toEqual(copy)
  })
})
