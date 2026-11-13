// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  buildStandardExport,
  buildZip,
  DEFAULT_ROOT,
  followersJson,
  followingJson,
  relationshipRecord,
  toZipFile,
} from '@/tests/fixtures/instagramExport'
import { validateExportFile } from './fileValidation'
import { importInstagramExport } from './instagramImporter'
import type { ImportResult, ParsedInstagramExport } from './parserTypes'

const usernames = (list: { username: string }[]) => list.map((account) => account.username).sort()

async function importFiles(files: Record<string, string>): Promise<ImportResult> {
  return importInstagramExport(toZipFile(await buildZip(files)))
}

function expectOk(result: ImportResult): ParsedInstagramExport {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`)
  return result.data
}

function expectError(result: ImportResult, code: string) {
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error.code).toBe(code)
  return result.ok ? undefined : result.error
}

describe('importInstagramExport — valid exports', () => {
  it('parses a standard export', async () => {
    const result = await importInstagramExport(await buildStandardExport())
    const data = expectOk(result)

    expect(result.source.fileName).toBe('instagram-sample-export.zip')
    expect(usernames(data.dataset.followers)).toEqual(['sample_alpha', 'sample_bravo', 'sample_charlie', 'sample_delta'])
    expect(usernames(data.dataset.following)).toEqual(['demo_echo', 'demo_foxtrot', 'sample_alpha', 'sample_bravo'])
    expect(data.dataset.followers[0]).toEqual({
      username: 'sample_alpha',
      displayUsername: 'sample_alpha',
      profileUrl: 'https://www.instagram.com/sample_alpha/',
      followedAt: 1_767_225_600_000,
    })
    expect(data.sourceFiles).toEqual({
      followers: [`${DEFAULT_ROOT}/followers_1.json`, `${DEFAULT_ROOT}/followers_2.json`],
      following: [`${DEFAULT_ROOT}/following.json`],
    })
    expect(data.warnings).toEqual([])
  })

  it('reads every numbered followers file in numeric order', async () => {
    const files: Record<string, string> = { [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_one']) }
    for (const n of [1, 2, 3, 10]) files[`${DEFAULT_ROOT}/followers_${n}.json`] = followersJson([`sample_file_${n}`])

    const data = expectOk(await importFiles(files))
    expect(data.sourceFiles.followers.map((path) => path.split('/').pop())).toEqual([
      'followers_1.json',
      'followers_2.json',
      'followers_3.json',
      'followers_10.json',
    ])
    expect(data.dataset.followers).toHaveLength(4)
  })

  it('supports the newer format with usernames in "title" and /_u/ links', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: followersJson(['sample_new_one'], { style: 'titled' }),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_new_two'], { style: 'titled' }),
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_new_one'])
    expect(usernames(data.dataset.following)).toEqual(['sample_new_two'])
  })

  it('falls back to the profile link when value and title are missing', async () => {
    const record = { title: '', string_list_data: [{ href: 'https://www.instagram.com/sample_from_href', timestamp: 1 }] }
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify([record]),
        [`${DEFAULT_ROOT}/following.json`]: followingJson([]),
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_from_href'])
  })

  it('accepts followers wrapped in a relationships_followers object', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify({ relationships_followers: [relationshipRecord('sample_wrapped')] }),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_x']),
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_wrapped'])
  })

  it('reports progress from 0 to 100 without decreasing', async () => {
    const onProgress = vi.fn()
    expectOk(await importInstagramExport(await buildStandardExport(), { onProgress }))
    const percents = onProgress.mock.calls.map(([progress]) => (progress as { percent: number }).percent)
    expect(percents[0]).toBe(0)
    expect(percents.at(-1)).toBe(100)
    expect(percents).toEqual([...percents].sort((a, b) => a - b))
  })
})

describe('importInstagramExport — folder structures', () => {
  it.each([
    ['files at the ZIP root', ''],
    ['older layout without "connections/"', 'followers_and_following'],
    ['extra top-level folder', 'instagram-sample_user-2026-11-13/connections/followers_and_following'],
  ])('finds data with %s', async (_label, root) => {
    const prefix = root ? `${root}/` : ''
    const data = expectOk(
      await importFiles({
        [`${prefix}followers_1.json`]: followersJson(['sample_a']),
        [`${prefix}following.json`]: followingJson(['sample_b']),
      }),
    )
    expect(data.dataset.followers).toHaveLength(1)
    expect(data.dataset.following).toHaveLength(1)
  })

  it('ignores lookalike files and macOS metadata', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: followersJson(['sample_real']),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_real']),
        [`${DEFAULT_ROOT}/following_hashtags.json`]: followingJson(['sample_hashtag']),
        [`${DEFAULT_ROOT}/recently_unfollowed_accounts.json`]: followingJson(['sample_unfollowed']),
        [`${DEFAULT_ROOT}/close_friends.json`]: followersJson(['sample_close_friend']),
        [`__MACOSX/${DEFAULT_ROOT}/._followers_1.json`]: 'binary junk',
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_real'])
    expect(usernames(data.dataset.following)).toEqual(['sample_real'])
  })

  it('rejects a ZIP that contains two exports', async () => {
    expectError(
      await importFiles({
        'export_a/followers_1.json': followersJson(['sample_a']),
        'export_a/following.json': followingJson(['sample_a']),
        'export_b/followers_1.json': followersJson(['sample_b']),
        'export_b/following.json': followingJson(['sample_b']),
      }),
      'MULTIPLE_EXPORTS',
    )
  })
})

describe('importInstagramExport — missing and invalid data', () => {
  it('reports a missing followers file', async () => {
    const error = expectError(await importFiles({ [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_a']) }), 'MISSING_FOLLOWERS')
    expect(error?.message).toMatch(/followers/i)
  })

  it('reports a missing following file', async () => {
    expectError(await importFiles({ [`${DEFAULT_ROOT}/followers_1.json`]: followersJson(['sample_a']) }), 'MISSING_FOLLOWING')
  })

  it('reports malformed JSON with the file path', async () => {
    const error = expectError(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: followersJson(['sample_a']),
        [`${DEFAULT_ROOT}/followers_2.json`]: '[{"string_list_data": [ {"value": "sample_b"',
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_a']),
      }),
      'MALFORMED_JSON',
    )
    expect(error?.file).toBe(`${DEFAULT_ROOT}/followers_2.json`)
  })

  it('rejects JSON that is not an Instagram relationships file', async () => {
    expectError(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify({ hello: 'world' }),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_a']),
      }),
      'UNRECOGNIZED_FORMAT',
    )
    expectError(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify([{ name: 'sample_a' }, 42]),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_a']),
      }),
      'UNRECOGNIZED_FORMAT',
    )
  })

  it('skips invalid records but keeps valid ones, with a warning', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify([
          relationshipRecord('sample_valid'),
          relationshipRecord('not a valid username!'),
          { title: '', string_list_data: [] },
          { title: '', string_list_data: [{ href: 'https://evil.example.com/sample_phish' }] },
        ]),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_valid']),
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_valid'])
    expect(data.stats.followers).toEqual({ records: 4, invalid: 3, duplicates: 0 })
    expect(data.warnings.map((w) => w.code)).toContain('INVALID_RECORDS')
  })

  it('removes duplicate usernames across files and casing variants', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: JSON.stringify([
          relationshipRecord('sample_dup', { timestamp: 2000 }),
          relationshipRecord('Sample_Dup', { timestamp: 1000 }),
          relationshipRecord('sample_unique'),
        ]),
        [`${DEFAULT_ROOT}/followers_2.json`]: JSON.stringify([relationshipRecord('@sample_dup')]),
        [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_x', 'SAMPLE_X']),
      }),
    )
    expect(usernames(data.dataset.followers)).toEqual(['sample_dup', 'sample_unique'])
    expect(data.dataset.following.map((a) => a.displayUsername)).toEqual(['sample_x'])
    expect(data.dataset.followers.find((a) => a.username === 'sample_dup')?.followedAt).toBe(1_000_000)
    expect(data.stats.followers.duplicates).toBe(2)
    expect(data.stats.following.duplicates).toBe(1)
    expect(data.warnings.map((w) => w.code)).toContain('DUPLICATES_REMOVED')
  })
})

describe('importInstagramExport — empty and non-export files', () => {
  it('rejects an empty ZIP', async () => {
    expectError(await importFiles({}), 'EMPTY_ZIP')
  })

  it('rejects a ZIP without followers/following data', async () => {
    expectError(await importFiles({ 'readme.txt': 'nothing here', 'photos/a.json': '{}' }), 'NO_RELATIONSHIP_DATA')
  })

  it('accepts empty lists with a warning', async () => {
    const data = expectOk(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.json`]: '[]',
        [`${DEFAULT_ROOT}/following.json`]: followingJson([]),
      }),
    )
    expect(data.dataset).toEqual({ followers: [], following: [] })
    expect(data.warnings.filter((w) => w.code === 'EMPTY_LIST')).toHaveLength(2)
  })

  it('detects HTML-format exports', async () => {
    expectError(
      await importFiles({
        [`${DEFAULT_ROOT}/followers_1.html`]: '<html></html>',
        [`${DEFAULT_ROOT}/following.html`]: '<html></html>',
      }),
      'HTML_EXPORT',
    )
  })

  it('rejects files that are not ZIP archives', async () => {
    const fake = new File(['{"not":"a zip"}'], 'export.zip', { type: 'application/zip' })
    expectError(await importInstagramExport(fake), 'NOT_A_ZIP')
    expectError(await importInstagramExport(new File(['x'], 'notes.txt', { type: 'text/plain' })), 'NOT_A_ZIP')
  })

  it('rejects a damaged ZIP', async () => {
    const bytes = await buildZip({ [`${DEFAULT_ROOT}/following.json`]: followingJson(['sample_a']) })
    const truncated = bytes.slice(0, Math.floor(bytes.length / 2))
    expectError(await importInstagramExport(toZipFile(truncated)), 'CORRUPT_ZIP')
  })

  it('returns CANCELLED when aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    expectError(await importInstagramExport(await buildStandardExport(), { signal: controller.signal }), 'CANCELLED')
  })
})

describe('validateExportFile', () => {
  it('checks extension, emptiness and size', () => {
    expect(validateExportFile({ name: 'a.zip', size: 10, type: '' })).toBeNull()
    expect(validateExportFile({ name: 'a.ZIP', size: 10, type: '' })).toBeNull()
    expect(validateExportFile({ name: 'a.json', size: 10, type: 'application/json' })?.code).toBe('NOT_A_ZIP')
    expect(validateExportFile({ name: 'a.zip', size: 0, type: '' })?.code).toBe('EMPTY_ZIP')
    expect(validateExportFile({ name: 'a.zip', size: 5 * 1024 ** 3, type: '' })?.code).toBe('FILE_TOO_LARGE')
  })
})

describe('privacy', () => {
  it('never logs to the console while importing', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method))
    await importInstagramExport(await buildStandardExport())
    await importFiles({ [`${DEFAULT_ROOT}/followers_1.json`]: '{bad json' , [`${DEFAULT_ROOT}/following.json`]: '[]' })
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled()
      spy.mockRestore()
    }
  })
})
