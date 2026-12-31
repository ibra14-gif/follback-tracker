import { describe, expect, it } from 'vitest'
import type { AccountEntry, AccountStatusEntry } from '@/types'
import { filterAccountsByTriage, partitionAccountsByStatus } from './accountTriage'

const acc = (username: string): AccountEntry => ({
  username: username.toLowerCase(),
  displayUsername: username,
  timestamp: null,
})

const statusMap = (entries: AccountStatusEntry[]) => new Map(entries.map((entry) => [entry.username, entry]))

describe('accountTriage', () => {
  const accounts = [acc('alpha'), acc('Beta'), acc('gamma'), acc('delta')]
  const statuses = statusMap([
    { username: 'beta', displayUsername: 'Beta', status: 'reviewed', updatedAt: 100 },
    { username: 'gamma', displayUsername: 'gamma', status: 'ignored', updatedAt: 200 },
  ])

  it('partitions accounts into needsReview, reviewed, and ignored without losing any entry', () => {
    const partition = partitionAccountsByStatus(accounts, statuses)
    expect(partition.total).toBe(4)
    expect(partition.needsReview.map((a) => a.username)).toEqual(['alpha', 'delta'])
    expect(partition.reviewed.map((a) => a.username)).toEqual(['beta'])
    expect(partition.ignored.map((a) => a.username)).toEqual(['gamma'])
  })

  it('filters slices cleanly for every triage filter option', () => {
    const partition = partitionAccountsByStatus(accounts, statuses)
    expect(filterAccountsByTriage(partition, 'needsReview').map((a) => a.username)).toEqual(['alpha', 'delta'])
    expect(filterAccountsByTriage(partition, 'reviewed').map((a) => a.username)).toEqual(['beta'])
    expect(filterAccountsByTriage(partition, 'ignored').map((a) => a.username)).toEqual(['gamma'])
    expect(filterAccountsByTriage(partition, 'all')).toHaveLength(4)
  })
})
