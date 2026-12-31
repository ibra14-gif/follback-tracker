import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { createMockSnapshots } from '@/data/mockSnapshots'
import { analyzeRelationships, compareSnapshots } from '@/services/analysis/relationshipAnalysis'
import { toIsoDate } from '@/services/export/exportLists'
import { formatSignedNumber } from '@/utils/format'

// Synthetic demo snapshots, newest first.
const [latest, previous] = createMockSnapshots() as [ReturnType<typeof createMockSnapshots>[number], ReturnType<typeof createMockSnapshots>[number]]
const expected = compareSnapshots(previous, latest)

interface Download {
  filename: string
  blob: Blob
}

let downloads: Download[]

beforeEach(() => {
  downloads = []
  const blobs = new Map<string, Blob>()
  let next = 0
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn((blob: Blob) => {
        const url = `blob:test-${next++}`
        blobs.set(url, blob)
        return url
      }),
      revokeObjectURL: vi.fn(),
    }),
  )
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    if (this.download) downloads.push({ filename: this.download, blob: blobs.get(this.href)! })
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function csvText(download: Download): Promise<string> {
  return new TextDecoder('utf-8', { ignoreBOM: true }).decode(await download.blob.arrayBuffer())
}

function renderAt(hash: string) {
  window.location.hash = hash
  return render(<App initialDemoData />)
}

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('.rounded-xl') as HTMLElement

describe('Compare page', () => {
  it('compares the previous and latest snapshots by default', () => {
    renderAt('#/compare')
    expect(screen.getByLabelText('From')).toHaveValue(previous.id)
    expect(screen.getByLabelText('To')).toHaveValue(latest.id)

    const range = screen.getByRole('region', { name: 'Date range' })
    expect(range).toHaveTextContent(/\d+ days · Followers/)

    const summary = screen.getByRole('list', { name: 'Comparison summary' })
    const value = (label: string) => within(summary).getByText(label).closest('a')
    expect(value('New followers')).toHaveTextContent(formatSignedNumber(expected.newFollowers.length))
    expect(value('Lost followers')).toHaveTextContent(formatSignedNumber(-expected.lostFollowers.length))
    expect(value('New following')).toHaveTextContent(formatSignedNumber(expected.newFollowing.length))
    expect(value('Unfollowed')).toHaveTextContent(formatSignedNumber(-expected.unfollowed.length))
    expect(value('No longer mutual')).toHaveTextContent(formatSignedNumber(expected.newlyNotFollowingBack.length))
    expect(value('Now mutual')).toHaveTextContent(formatSignedNumber(expected.noLongerNotFollowingBack.length))
  })

  it('explains that changes are observed differences, not proof', () => {
    renderAt('#/compare')
    expect(screen.getByRole('complementary', { name: 'About these results' })).toHaveTextContent(
      /observed differences.*deactivated, deleted,\s+renamed/s,
    )
  })

  it('counts unique accounts accurately when searching across overlapping categories (P1.2 regression)', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    const overlapping = expected.lostFollowers.find((account) =>
      expected.newlyNotFollowingBack.some((item) => item.username === account.username),
    )!
    expect(overlapping).toBeDefined()

    const search = screen.getByRole('searchbox', { name: 'Search comparison results' })
    await user.type(search, overlapping.displayUsername)

    expect(screen.getByText('1 account in 2 categories')).toBeInTheDocument()
    // P2.5 #05: Matching categories render FIRST and empty categories collapse behind a toggle.
    expect(screen.getByRole('heading', { level: 2, name: 'Matching categories' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'New followers' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show 4 categories with no matches' })).toBeInTheDocument()
    expect(within(card('Lost followers')).getByRole('link', { name: `@${overlapping.displayUsername}` })).toBeInTheDocument()
    expect(within(card('No longer mutual')).getByRole('link', { name: `@${overlapping.displayUsername}` })).toBeInTheDocument()

    // Clearing the search restores the initial 3-section view.
    await user.clear(search)
    expect(screen.queryByText(/in \d+ categor/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Follower changes' })).toBeInTheDocument()
  })

  it('searches across all comparison lists, shows single empty state, and expands empty target on summary click', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    const target = expected.newFollowers[0]!.displayUsername

    await user.type(screen.getByRole('searchbox', { name: 'Search comparison results' }), target.toUpperCase())
    expect(within(card('New followers')).getByRole('link', { name: `@${target}` })).toBeInTheDocument()
    expect(screen.getByText(/1 account in \d+ categor/)).toBeInTheDocument()

    // Activating a summary card for a hidden empty category expands it and focuses its heading.
    const summary = screen.getByRole('list', { name: 'Comparison summary' })
    await user.click(within(summary).getByRole('link', { name: /Lost followers/ }))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Lost followers' })))

    // Zero matches -> single empty message with Clear search action.
    await user.clear(screen.getByRole('searchbox', { name: 'Search comparison results' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search comparison results' }), 'zz_nobody')
    expect(screen.getByText('0 matching accounts')).toBeInTheDocument()
    expect(screen.getByText('No matching accounts')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Lost followers' })).not.toBeInTheDocument()
    const emptyCard = screen.getByText('No matching accounts').closest('.rounded-xl') as HTMLElement
    await user.click(within(emptyCard).getByRole('button', { name: 'Clear search' }))
    expect(screen.getByRole('searchbox', { name: 'Search comparison results' })).toHaveValue('')
    expect(screen.getByRole('heading', { level: 2, name: 'Follower changes' })).toBeInTheDocument()
  })

  it('expands the target list and moves keyboard focus to its heading when activating a summary card', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    const summary = screen.getByRole('list', { name: 'Comparison summary' })
    await user.click(within(summary).getByRole('link', { name: /New followers/ }))

    const heading = screen.getByRole('heading', { level: 2, name: 'New followers' })
    expect(document.activeElement).toBe(heading)
  })

  it('exports a comparison list as CSV with a descriptive filename', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    await user.click(screen.getByRole('button', { name: /Export \d+ Lost followers .* as CSV/ }))
    await waitFor(() => expect(downloads).toHaveLength(1))

    const [download] = downloads
    expect(download!.filename).toBe(
      `followback-lost-followers-${toIsoDate(previous.createdAt)}-to-${toIsoDate(latest.createdAt)}.csv`,
    )
    const rows = (await csvText(download!)).trimEnd().split('\r\n')
    expect(rows[0]).toBe('﻿Username,Profile URL,Had followed you since,List')
    expect(rows).toHaveLength(expected.lostFollowers.length + 1)
    expect(await screen.findByText('CSV exported')).toBeInTheDocument()
  })

  it('prevents selecting the same snapshot in the dropdowns and shows fallback message on duplicate route params', () => {
    renderAt(`#/compare?base=${latest.id}&target=${latest.id}`)
    expect(screen.getByText('Select two different snapshots')).toBeInTheDocument()
  })
})

describe('Accounts CSV export', () => {
  const analysis = analyzeRelationships(latest)

  it('exports the current category', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=mutual')
    await user.click(screen.getByRole('button', { name: /Export \d+ Mutual followers .* as CSV/ }))
    await waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.filename).toBe(`followback-mutual-followers-${toIsoDate(latest.createdAt)}.csv`)
    const rows = (await csvText(downloads[0]!)).trimEnd().split('\r\n')
    expect(rows).toHaveLength(analysis.mutual.length + 1)
    expect(rows[1]).toMatch(/^[^,]+,https:\/\/www\.instagram\.com\/[^,]+\/,(\d{4}-\d{2}-\d{2})?,Mutual followers$/)
  })

  it('exports only the rows matching the search, marked as filtered', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=notFollowingBack')
    const target = analysis.notFollowingBack[0]!.displayUsername
    await user.type(screen.getByRole('searchbox', { name: /search accounts/i }), target)
    await user.click(screen.getByRole('button', { name: /Export \d+ filtered Not following back .* as CSV/ }))
    await waitFor(() => expect(downloads).toHaveLength(1))

    expect(downloads[0]!.filename).toBe(`followback-not-following-back-${toIsoDate(latest.createdAt)}-filtered.csv`)
    const rows = (await csvText(downloads[0]!)).trimEnd().split('\r\n')
    expect(rows.slice(1).every((row) => row.toLowerCase().includes(target.toLowerCase()))).toBe(true)
  })

  it('exports the three categories from a snapshot detail view', async () => {
    const user = userEvent.setup()
    renderAt(`#/history?snapshot=${previous.id}`)
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    for (const label of ['Not following back', 'Mutual followers', 'Followers only']) {
      await user.click(screen.getByRole('button', { name: new RegExp(`Export \\d+ ${label} .* as CSV`) }))
    }
    await waitFor(() => expect(downloads).toHaveLength(3))
    expect(downloads.map((d) => d.filename)).toEqual([
      `followback-not-following-back-${toIsoDate(previous.createdAt)}.csv`,
      `followback-mutual-followers-${toIsoDate(previous.createdAt)}.csv`,
      `followback-followers-only-${toIsoDate(previous.createdAt)}.csv`,
    ])
  })

  it('exports only filtered rows from History SnapshotDetails when >50 category is searched (P1.3 regression)', async () => {
    const user = userEvent.setup()
    const prevAnalysis = analyzeRelationships(previous)
    expect(prevAnalysis.mutual.length).toBeGreaterThan(50)

    const target = prevAnalysis.mutual[0]!.displayUsername
    renderAt(`#/history?snapshot=${previous.id}`)
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    const mutualCard = card('Mutual followers')
    await user.click(within(mutualCard).getByRole('button', { name: /^Show all / }))
    const search = within(mutualCard).getByRole('searchbox', { name: 'Search Mutual followers' })

    // 1. Unique match -> CSV contains header + only that matching row.
    await user.type(search, target)
    await user.click(within(mutualCard).getByRole('button', { name: /Export 1 filtered Mutual followers result as CSV/ }))
    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0]!.filename).toBe(`followback-mutual-followers-${toIsoDate(previous.createdAt)}-filtered.csv`)
    const singleRows = (await csvText(downloads[0]!)).trimEnd().split('\r\n')
    expect(singleRows).toHaveLength(2)
    expect(singleRows[1]).toContain(target)

    // 2. Multi-page match -> CSV exports every matching row across pages without duplicates.
    await user.clear(search)
    await user.type(search, '_')
    const expectedMatches = prevAnalysis.mutual.filter(
      (a) => a.username.includes('_') || a.displayUsername.toLowerCase().includes('_'),
    )
    expect(expectedMatches.length).toBeGreaterThan(50)
    await user.click(
      within(mutualCard).getByRole('button', { name: new RegExp(`Export ${expectedMatches.length} filtered Mutual followers results as CSV`) }),
    )
    await waitFor(() => expect(downloads).toHaveLength(2))
    const multiRows = (await csvText(downloads[1]!)).trimEnd().split('\r\n')
    expect(multiRows).toHaveLength(expectedMatches.length + 1)
    const exportedUsers = multiRows.slice(1).map((row) => row.split(',')[0])
    expect(new Set(exportedUsers).size).toBe(exportedUsers.length)

    // 3. Zero matches -> filtered export button is disabled.
    await user.clear(search)
    await user.type(search, 'zz_no_match_xyz')
    expect(within(mutualCard).getByRole('button', { name: /Export Mutual followers as CSV \(no matching accounts\)/ })).toBeDisabled()

    // 4. Clearing search restores full category export scope.
    await user.clear(search)
    expect(
      within(mutualCard).getByRole('button', { name: new RegExp(`Export ${prevAnalysis.mutual.length} Mutual followers accounts as CSV`) }),
    ).toBeEnabled()
  })
})
