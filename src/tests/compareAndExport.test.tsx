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
    expect(screen.getByLabelText('Older snapshot')).toHaveValue(previous.id)
    expect(screen.getByLabelText('Newer snapshot')).toHaveValue(latest.id)

    const range = screen.getByRole('region', { name: 'Date range' })
    expect(range).toHaveTextContent(/\d+ days · Followers/)

    const summary = screen.getByRole('list', { name: 'Comparison summary' })
    const value = (label: string) => within(summary).getByText(label).closest('a')
    expect(value('New followers')).toHaveTextContent(formatSignedNumber(expected.newFollowers.length))
    expect(value('Lost followers')).toHaveTextContent(formatSignedNumber(-expected.lostFollowers.length))
    expect(value('New following')).toHaveTextContent(formatSignedNumber(expected.newFollowing.length))
    expect(value('Unfollowed')).toHaveTextContent(formatSignedNumber(-expected.unfollowed.length))
    expect(value('Newly not following back')).toHaveTextContent(formatSignedNumber(expected.newlyNotFollowingBack.length))
    expect(value('No longer not following back')).toHaveTextContent(
      formatSignedNumber(expected.noLongerNotFollowingBack.length),
    )
  })

  it('explains that changes are observed differences, not proof', () => {
    renderAt('#/compare')
    expect(screen.getByRole('complementary', { name: 'About these results' })).toHaveTextContent(
      /observed differences.*deactivated, deleted,\s+renamed/s,
    )
  })

  it('searches across all comparison lists', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    const target = expected.newFollowers[0]!.displayUsername

    await user.type(screen.getByRole('searchbox', { name: 'Search comparison results' }), target.toUpperCase())
    expect(within(card('New followers')).getByRole('link', { name: `@${target}` })).toBeInTheDocument()
    expect(screen.getByText(/matching accounts? across all lists/)).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Search comparison results' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search comparison results' }), 'zz_nobody')
    expect(within(card('Lost followers')).getByText('No accounts match “zz_nobody”.')).toBeInTheDocument()
    // Empty results cannot be exported.
    expect(screen.getByRole('button', { name: 'Export New followers as CSV' })).toBeDisabled()
  })

  it('exports a comparison list as CSV with a descriptive filename', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    await user.click(screen.getByRole('button', { name: 'Export Lost followers as CSV' }))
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

  it('shows a message instead of results when the same snapshot is selected twice', async () => {
    const user = userEvent.setup()
    renderAt('#/compare')
    await user.selectOptions(screen.getByLabelText('Older snapshot'), latest.id)
    expect(screen.getByText('Select two different snapshots')).toBeInTheDocument()
  })
})

describe('Accounts CSV export', () => {
  const analysis = analyzeRelationships(latest)

  it('exports the current category', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=mutual')
    await user.click(screen.getByRole('button', { name: 'Export Mutual followers as CSV' }))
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
    await user.click(screen.getByRole('button', { name: 'Export Not following back as CSV' }))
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
      await user.click(screen.getByRole('button', { name: `Export ${label} as CSV` }))
    }
    await waitFor(() => expect(downloads).toHaveLength(3))
    expect(downloads.map((d) => d.filename)).toEqual([
      `followback-not-following-back-${toIsoDate(previous.createdAt)}.csv`,
      `followback-mutual-followers-${toIsoDate(previous.createdAt)}.csv`,
      `followback-followers-only-${toIsoDate(previous.createdAt)}.csv`,
    ])
  })
})
