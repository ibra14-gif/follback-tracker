import Papa from 'papaparse'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountEntry } from '@/types'
import { buildAccountsCsv, createCsvBlob, csvHeaders, downloadCsv, exportAccountsCsv, UTF8_BOM } from './csvExport'
import { buildExportFilename, EXPORT_LISTS, toIsoDate, type ExportListKind } from './exportLists'

// Noon UTC so the local calendar date is the same in every time zone from UTC-11 to UTC+11.
const JAN_15 = Date.UTC(2026, 0, 15, 12)
const NOV_13 = Date.UTC(2026, 10, 13, 12)

const acc = (displayUsername: string, timestamp: number | null = JAN_15): AccountEntry => ({
  username: displayUsername.toLowerCase(),
  displayUsername,
  timestamp,
})

/** Parses generated CSV back into rows to check round-tripping. */
function parse(csv: string): string[][] {
  return Papa.parse<string[]>(csv, { skipEmptyLines: true }).data
}

describe('buildAccountsCsv', () => {
  it('writes clear headers and one row per account', () => {
    const csv = buildAccountsCsv([acc('sample_one'), acc('Sample.Two', null)], 'notFollowingBack')
    expect(parse(csv)).toEqual([
      ['Username', 'Profile URL', 'You followed on', 'List'],
      ['sample_one', 'https://www.instagram.com/sample_one/', '2026-01-15', 'Not following back'],
      ['Sample.Two', 'https://www.instagram.com/sample.two/', '', 'Not following back'],
    ])
  })

  it('uses CRLF line endings', () => {
    const csv = buildAccountsCsv([acc('sample_one'), acc('sample_two')], 'mutual')
    expect(csv.split('\r\n')).toHaveLength(4) // header, 2 rows, trailing empty string
    expect(csv.endsWith('\r\n')).toBe(true)
    expect(csv).not.toMatch(/[^\r]\n/)
  })

  it.each(Object.keys(EXPORT_LISTS) as ExportListKind[])('has a date header for %s', (kind) => {
    const [header] = parse(buildAccountsCsv([], kind))
    expect(header).toEqual(csvHeaders(kind))
    expect(header?.[2]).toBe(EXPORT_LISTS[kind].dateHeader)
  })

  it('produces a header-only file for an empty list', () => {
    const csv = buildAccountsCsv([], 'lostFollowers')
    expect(csv).toBe('Username,Profile URL,Had followed you since,List\r\n')
    expect(parse(csv)).toHaveLength(1)
  })

  it('escapes commas, quotes and line breaks', () => {
    // Real usernames can't contain these, but the CSV writer must still be safe.
    const tricky = [acc('comma,name'), acc('quote"name'), acc('line\nbreak'), acc('  spaced  ')]
    const csv = buildAccountsCsv(tricky, 'followersOnly')
    expect(csv).toContain('"comma,name"')
    expect(csv).toContain('"quote""name"')
    expect(csv).toContain('"line\nbreak"')
    expect(parse(csv).slice(1).map((row) => row[0])).toEqual(['comma,name', 'quote"name', 'line\nbreak', '  spaced  '])
  })

  it('keeps non-ASCII characters intact', () => {
    const csv = buildAccountsCsv([acc('émile.café'), acc('名前_1'), acc('emoji🙂')], 'newFollowers')
    expect(parse(csv).slice(1).map((row) => row[0])).toEqual(['émile.café', '名前_1', 'emoji🙂'])
  })

  it('neutralizes values a spreadsheet could run as formulas', () => {
    const csv = buildAccountsCsv([acc('=HYPERLINK("x")'), acc('+1'), acc('-2'), acc('@cmd')], 'unfollowed')
    const usernames = parse(csv).slice(1).map((row) => row[0])
    expect(usernames).toEqual([`'=HYPERLINK("x")`, "'+1", "'-2", "'@cmd"])
  })
})

describe('createCsvBlob', () => {
  it('is UTF-8 CSV with a byte order mark', async () => {
    const blob = createCsvBlob('Username\r\nsample_é')
    expect(blob.type).toBe('text/csv;charset=utf-8')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    // Blob.text() strips a BOM while decoding, so decode the raw bytes explicitly.
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(`${UTF8_BOM}Username\r\nsample_é`)
  })
})

describe('buildExportFilename', () => {
  it('names single-snapshot exports by list and date', () => {
    expect(buildExportFilename({ kind: 'notFollowingBack', snapshotDate: NOV_13 })).toBe(
      'followback-not-following-back-2026-11-13.csv',
    )
  })

  it('names comparison exports by date range', () => {
    expect(buildExportFilename({ kind: 'newFollowers', range: { from: JAN_15, to: NOV_13 } })).toBe(
      'followback-new-followers-2026-01-15-to-2026-11-13.csv',
    )
  })

  it('adds the time when both snapshots are from the same day', () => {
    const morning = new Date(2026, 10, 13, 9, 5).getTime()
    const evening = new Date(2026, 10, 13, 18, 30).getTime()
    expect(buildExportFilename({ kind: 'unfollowed', range: { from: morning, to: evening } })).toBe(
      'followback-unfollowed-2026-11-13-0905-to-2026-11-13-1830.csv',
    )
  })

  it('marks filtered exports', () => {
    expect(buildExportFilename({ kind: 'mutual', snapshotDate: NOV_13, filtered: true })).toBe(
      'followback-mutual-followers-2026-11-13-filtered.csv',
    )
  })

  it('formats local dates as YYYY-MM-DD', () => {
    expect(toIsoDate(JAN_15)).toBe('2026-01-15')
  })
})

describe('downloadCsv', () => {
  let createObjectURL: ReturnType<typeof vi.fn>
  let revokeObjectURL: ReturnType<typeof vi.fn>
  let clicked: Array<{ href: string; download: string }>

  beforeEach(() => {
    vi.useFakeTimers()
    clicked = []
    createObjectURL = vi.fn(() => 'blob:local-test')
    revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download })
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('downloads locally through a temporary object URL and revokes it', async () => {
    downloadCsv('Username\r\nsample_one', 'followback-test.csv')

    expect(clicked).toEqual([{ href: 'blob:local-test', download: 'followback-test.csv' }])
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob
    expect(blob.type).toBe('text/csv;charset=utf-8')
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await blob.arrayBuffer())
    expect(text).toBe(`${UTF8_BOM}Username\r\nsample_one`)
    expect(document.querySelector('a[download]')).toBeNull() // temporary link removed

    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local-test')
  })

  it('exports a list and reports the row count', () => {
    expect(exportAccountsCsv([acc('a'), acc('b')], 'mutual', 'x.csv')).toBe(2)
    expect(exportAccountsCsv([], 'mutual', 'empty.csv')).toBe(0)
    expect(clicked.map((c) => c.download)).toEqual(['x.csv', 'empty.csv'])
  })
})
