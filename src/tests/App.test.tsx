import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { createMockSnapshots } from '@/data/mockSnapshots'
import { buildStandardExport, buildZip, followersJson, followingJson, toZipFile } from '@/tests/fixtures/instagramExport'
import { analyzeRelationships } from '@/services/analysis/relationshipAnalysis'

function renderAt(hash: string, { demo = true }: { demo?: boolean } = {}) {
  window.location.hash = hash
  return render(<App initialDemoData={demo} />)
}

/** Without demo data the app first loads saved snapshots from IndexedDB. */
async function renderEmpty(hash = '') {
  const view = renderAt(hash, { demo: false })
  await waitFor(() => expect(screen.queryByText('Loading saved snapshots…')).not.toBeInTheDocument())
  return view
}

async function importZip(file: File) {
  const user = userEvent.setup()
  await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
  const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
  await user.upload(within(dialog).getByTestId('upload-input'), file)
  await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))
  await waitFor(() => expect(within(dialog).getByText('Import complete')).toBeInTheDocument())
  return dialog
}

/** Hash changes fire `hashchange` asynchronously; wait for the route to update. */
async function navigateViaLink(name: string) {
  const user = userEvent.setup()
  const nav = screen.getAllByRole('navigation', { name: 'Main' })[0]!
  await user.click(within(nav).getByRole('link', { name }))
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

const latest = createMockSnapshots()[0]!
const analysis = analyzeRelationships(latest)

describe('App', () => {
  it('starts with an empty state, exposes the export guide, and can load demo data', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    expect(screen.getByText('Who doesn’t follow you back?')).toBeInTheDocument()
    expect(screen.queryByText('Synthetic demo data')).not.toBeInTheDocument()

    // P1.1: Help guide opens directly from empty state without selecting a file.
    await user.click(screen.getByRole('button', { name: 'How to get your ZIP' }))
    expect(screen.getByText('Three settings that matter')).toBeInTheDocument()
    expect(screen.getByText('Followers and following')).toBeInTheDocument()
    expect(screen.getByText('All time')).toBeInTheDocument()
    expect(screen.getByText('JSON')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try demo data' }))
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
    expect(screen.getByText('Followers only')).toBeInTheDocument()
  })

  it('shows real imported counts on the dashboard, including followers only', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    const dialog = await importZip(await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))

    const metrics = screen.getByRole('region', { name: 'Key metrics' })
    const value = (label: string) =>
      within(metrics).getByText(label).closest('a.group, div.group, div.rounded-xl')?.querySelector('p')
    expect(value('Followers')).toHaveTextContent('4')
    expect(value('Following')).toHaveTextContent('4')
    expect(value('Not following back')).toHaveTextContent('2')
    expect(value('Mutual followers')).toHaveTextContent('2')
    expect(value('Followers only')).toHaveTextContent('2')
  })

  it('renders unique gradient IDs with userSpaceOnUse on every logo instance', () => {
    renderAt('')
    const gradients = Array.from(document.querySelectorAll('linearGradient'))
    expect(gradients.length).toBeGreaterThanOrEqual(2)
    const ids = gradients.map((el) => el.getAttribute('id'))
    expect(new Set(ids).size).toBe(ids.length)
    for (const gradient of gradients) {
      expect(gradient).toHaveAttribute('gradientUnits', 'userSpaceOnUse')
    }
  })

  it('shows a category empty state when everyone follows back', async () => {
    await renderEmpty()
    const zip = toZipFile(
      await buildZip({
        'connections/followers_and_following/followers_1.json': followersJson(['sample_a', 'sample_b']),
        'connections/followers_and_following/following.json': followingJson(['sample_a']),
      }),
    )
    const dialog = await importZip(zip)
    await userEvent.setup().click(within(dialog).getByRole('button', { name: 'View accounts' }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(screen.getByText('Everyone follows you back')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('sorts accounts alphabetically in both directions', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=followersOnly')
    const firstNames = () =>
      within(screen.getByRole('list', { name: 'Accounts' }))
        .getAllByRole('link', { name: /^@/ })
        .slice(0, 5)
        .map((link) => link.textContent!.slice(1))

    const ascending = firstNames()
    expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))

    await user.click(screen.getByRole('button', { name: /^Sort direction: A–Z/ }))
    const descending = firstNames()
    expect(descending).toEqual([...descending].sort((a, b) => b.localeCompare(a, 'en', { numeric: true })))
    expect(descending[0]! > ascending[0]!).toBe(true)
  })

  it('opens profile links safely in a new tab', () => {
    renderAt('#/accounts')
    const link = within(screen.getByRole('list', { name: 'Accounts' })).getAllByRole('link')[0]!
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link.getAttribute('href')).toMatch(/^https:\/\/www\.instagram\.com\/[a-z0-9._]+\/$/)
  })

  it('renders the dashboard with demo data labeled', () => {
    renderAt('')
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
    expect(screen.getByText('Not following back')).toBeInTheDocument()
  })

  it('navigates between pages from the sidebar', async () => {
    renderAt('')
    for (const page of ['Accounts', 'History', 'Compare', 'Settings']) {
      await navigateViaLink(page)
      expect(screen.getByRole('heading', { level: 1, name: page })).toBeInTheDocument()
    }
  })

  it('switches account tabs and filters by search', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts')

    const tab = screen.getByRole('tab', { name: /Mutual followers/ })
    await user.click(tab)
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(screen.getByRole('tab', { name: /Mutual followers/ })).toHaveAttribute('aria-selected', 'true')

    const target = analysis.mutual[0]!.username
    await user.type(screen.getByRole('searchbox', { name: /search accounts/i }), target)
    const list = screen.getByRole('list', { name: 'Accounts' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    expect(within(list).getByRole('link', { name: `@${target}` })).toHaveAttribute(
      'href',
      `https://www.instagram.com/${target}/`,
    )

    await user.clear(screen.getByRole('searchbox', { name: /search accounts/i }))
    await user.type(screen.getByRole('searchbox', { name: /search accounts/i }), 'zz-no-such-user')
    expect(screen.getByText('No matching accounts')).toBeInTheDocument()
    expect(screen.getByText(/match “zz-no-such-user”/)).toBeInTheDocument()
  })

  it('deletes a snapshot after opening the more actions menu and confirming', async () => {
    const user = userEvent.setup()
    renderAt('#/history')
    // Scope to the desktop table (jsdom also renders the mobile card list).
    const moreButtons = () =>
      within(screen.getByRole('table')).getAllByRole('button', { name: /^More actions for snapshot \d+/ })
    const before = moreButtons().length

    await user.click(moreButtons()[0]!)
    await user.click(screen.getByRole('menuitem', { name: 'Delete snapshot' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this snapshot?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete snapshot' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(moreButtons()).toHaveLength(before - 1)
    expect(screen.getByText('Snapshot deleted')).toBeInTheDocument()
  })

  it('clears history from settings and shows empty states', async () => {
    const user = userEvent.setup()
    renderAt('#/settings')

    await user.click(screen.getByRole('button', { name: 'Clear history' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Clear all history?' })
    await user.click(within(dialog).getByRole('button', { name: 'Clear history' }))
    expect(screen.getByText('History cleared')).toBeInTheDocument()

    await navigateViaLink('Dashboard')
    expect(screen.getByText('Who doesn’t follow you back?')).toBeInTheDocument()
  })

  it('validates the uploaded file type, collapses the guide on valid ZIP, and allows changing file', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)

    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
    const input = within(dialog).getByTestId('upload-input')

    // Open guide first, then verify selecting a valid ZIP collapses it automatically.
    await user.click(within(dialog).getByRole('button', { name: 'How to get your ZIP' }))
    expect(within(dialog).getByText('Three settings that matter')).toBeInTheDocument()

    await user.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('not a ZIP file')

    await user.upload(input, new File(['x'], 'export.zip', { type: 'application/zip' }))
    expect(within(dialog).getByText('export.zip')).toBeInTheDocument()
    expect(within(dialog).getByText(/File selected · Ready to analyze/)).toBeInTheDocument()
    expect(within(dialog).queryByText(/Valid ZIP/)).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Change file' })).toBeInTheDocument()
    expect(within(dialog).queryByText('Three settings that matter')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Analyze export' })).toBeEnabled()
  })

  it('does not claim a corrupt or empty ZIP is valid before analysis (P2.5 #02 regression)', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
    const input = within(dialog).getByTestId('upload-input')

    // Empty file fails metadata validation immediately.
    await user.upload(input, new File([], 'empty.zip', { type: 'application/zip' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/empty/i)

    // Corrupt 4-byte ZIP must NOT show "Valid ZIP" before analysis and must fail cleanly.
    await user.upload(input, new File(['fake'], 'broken.zip', { type: 'application/zip' }))
    expect(within(dialog).getByText(/File selected · Ready to analyze/)).toBeInTheDocument()
    expect(within(dialog).queryByText(/Valid ZIP/)).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))
    await waitFor(() => expect(within(dialog).getByText('Import failed')).toBeInTheDocument())
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/not a valid ZIP archive/i)

    await user.click(within(dialog).getByRole('button', { name: 'Choose another file' }))
    expect(within(dialog).getByRole('button', { name: 'Analyze export' })).toBeDisabled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Who doesn’t follow you back?')).toBeInTheDocument()
  })

  it('resets the target category from Dashboard links while preserving filters on nav return (P2.5 #03 regression)', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=notFollowingBack')

    // Filter both "Not following back" and "Mutual followers".
    await user.type(screen.getByRole('searchbox', { name: /search accounts/i }), 'amberorbit.studio')
    expect(screen.getByText(/Showing 1 of 1 \(filtered from 52\) accounts/)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Mutual followers/ }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    const mutualSearch = screen.getByRole('searchbox', { name: /search accounts/i })
    const mutualTarget = analysis.mutual[0]!.displayUsername
    await user.type(mutualSearch, mutualTarget)
    expect(screen.getByText(/Showing 1 of 1/)).toBeInTheDocument()

    // Returning via Accounts navigation preserves the last active tab and its filter.
    await navigateViaLink('Dashboard')
    await navigateViaLink('Accounts')
    expect(screen.getByRole('tab', { name: /Mutual followers/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('searchbox', { name: /search accounts/i })).toHaveValue(mutualTarget)

    // Clicking Dashboard "View 52 accounts" clears "Not following back" filter only.
    await navigateViaLink('Dashboard')
    await user.click(screen.getByRole('link', { name: 'View 52 accounts' }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(screen.getByRole('tab', { name: /Not following back/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('searchbox', { name: /search accounts/i })).toHaveValue('')
    expect(screen.getByText(/Showing 25 of 52 accounts/)).toBeInTheDocument()

    // Mutual followers filter remained untouched.
    await user.click(screen.getByRole('tab', { name: /Mutual followers/ }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(screen.getByRole('searchbox', { name: /search accounts/i })).toHaveValue(mutualTarget)
  })

  it('shows clear comparison reference only when a previous import exists (P2.5 #09 regression)', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    // Consolidated empty-state privacy message (not duplicated).
    expect(screen.getByText('Your ZIP stays in this browser. No Instagram login required.')).toBeInTheDocument()
    expect(screen.queryByText(/Your data never leaves your device\./)).not.toBeInTheDocument()

    const dialog = await importZip(await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByText(/Compared to previous import/)).not.toBeInTheDocument()
    expect(screen.getByText(/First import — import another export later/)).toBeInTheDocument()
  })

  it('imports a synthetic export and shows the detected counts', async () => {
    const user = userEvent.setup()
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })

    await user.upload(within(dialog).getByTestId('upload-input'), await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))

    await waitFor(() => expect(within(dialog).getByText('Import complete')).toBeInTheDocument())
    const stat = (label: string) => within(dialog).getByText(label).nextElementSibling
    expect(stat('Followers')).toHaveTextContent('4')
    expect(stat('Following')).toHaveTextContent('4')
    expect(stat('Not following back')).toHaveTextContent('2')
    expect(within(dialog).getByText(/demo data has been replaced/i)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'View accounts' }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(screen.getByRole('heading', { level: 1, name: 'Accounts' })).toBeInTheDocument()
    expect(screen.queryByText('Synthetic demo data')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '@demo_echo' })).toBeInTheDocument()
  })

  it('shows a clear error when the export is missing the following list and links back to the guide', async () => {
    const user = userEvent.setup()
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })

    const zip = toZipFile(await buildZip({ 'connections/followers_and_following/followers_1.json': followersJson(['sample_a']) }))
    await user.upload(within(dialog).getByTestId('upload-input'), zip)
    await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))

    await waitFor(() => expect(within(dialog).getByText('Import failed')).toBeInTheDocument())
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/no following list/i)
    expect(within(dialog).getByRole('button', { name: 'View export guide' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Choose another file' }))
    expect(within(dialog).getByText(/Drag & drop/)).toBeInTheDocument()
    // The demo data is untouched after a failed import.
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
  })

  it('provides single mobile bottom navigation with status indicators and desktop sidebar intact (P2.5 #07)', () => {
    renderAt('')
    // Redundant hamburger drawer menu is gone on mobile.
    expect(screen.queryByRole('button', { name: 'Open navigation' })).not.toBeInTheDocument()

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' })
    for (const label of ['Dashboard', 'Accounts', 'History', 'Compare', 'Settings']) {
      expect(within(mobileNav).getByRole('link', { name: label })).toBeInTheDocument()
    }
    expect(within(mobileNav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: /Local-only storage/i })).toHaveAttribute('href', '#/settings')
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('supports ignoring, marking reviewed, separated counts, and restoring without mutating snapshots (P3.1)', async () => {
    const user = userEvent.setup()
    renderAt('#/accounts?tab=notFollowingBack')

    const firstAccount = analysis.notFollowingBack.slice().sort((a, b) => a.username.localeCompare(b.username))[0]!
    const secondAccount = analysis.notFollowingBack.slice().sort((a, b) => a.username.localeCompare(b.username))[1]!

    // Mark first account reviewed and second ignored.
    await user.click(screen.getByRole('button', { name: `Mark @${firstAccount.displayUsername} as reviewed` }))
    await user.click(screen.getByRole('button', { name: `Ignore @${secondAccount.displayUsername}` }))

    const triageBar = screen.getByRole('group', { name: 'Review status filter' })
    expect(within(triageBar).getByRole('button', { name: /Needs review\s*50/ })).toBeInTheDocument()
    expect(within(triageBar).getByRole('button', { name: /Reviewed\s*1/ })).toBeInTheDocument()
    expect(within(triageBar).getByRole('button', { name: /Ignored\s*1/ })).toBeInTheDocument()
    expect(within(triageBar).getByRole('button', { name: /All\s*52/ })).toBeInTheDocument()

    // Dashboard shows separated Needs review / total / reviewed / ignored counts.
    await navigateViaLink('Dashboard')
    expect(screen.getByText('Not following back · Needs review')).toBeInTheDocument()
    expect(screen.getByText('52 total · 1 reviewed · 1 ignored')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View 50 to review' })).toBeInTheDocument()

    // History snapshot count remains untouched (still 52).
    await navigateViaLink('History')
    const table = screen.getByRole('table')
    expect(within(table).getAllByText('52').length).toBeGreaterThan(0)

    // Restore ignored account from Settings.
    await navigateViaLink('Settings')
    await user.click(screen.getByRole('button', { name: `Restore @${secondAccount.displayUsername}` }))
    expect(screen.queryByRole('button', { name: `Restore @${secondAccount.displayUsername}` })).not.toBeInTheDocument()
  })
})
