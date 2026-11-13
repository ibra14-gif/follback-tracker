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
  await user.click(screen.getAllByRole('button', { name: 'Upload ZIP' })[0]!)
  const dialog = screen.getByRole('dialog', { name: 'Upload Instagram data export' })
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
  it('starts with an empty state and can load demo data on request', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    expect(screen.getByText('Welcome to FollowBack Tracker')).toBeInTheDocument()
    expect(screen.queryByText('Synthetic demo data')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Explore demo data' }))
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
    expect(screen.getByText('Followers only')).toBeInTheDocument()
  })

  it('shows real imported counts on the dashboard, including followers only', async () => {
    const user = userEvent.setup()
    await renderEmpty()
    const dialog = await importZip(await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))

    const metrics = screen.getByRole('region', { name: 'Key metrics' })
    const value = (label: string) => within(metrics).getByText(label).closest('a, div.group')?.querySelector('p')
    expect(value('Followers')).toHaveTextContent('4')
    expect(value('Following')).toHaveTextContent('4')
    expect(value('Not following back')).toHaveTextContent('2')
    expect(value('Mutual followers')).toHaveTextContent('2')
    expect(value('Followers only')).toHaveTextContent('2')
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

  it('deletes a snapshot after confirmation', async () => {
    const user = userEvent.setup()
    renderAt('#/history')
    // Scope to the desktop table (jsdom also renders the mobile card list).
    const rows = () => within(screen.getByRole('table')).getAllByRole('button', { name: /^Delete snapshot \d+ from/ })
    const before = rows().length

    await user.click(rows()[0]!)
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this snapshot?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete snapshot' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(rows()).toHaveLength(before - 1)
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
    expect(screen.getByText('Welcome to FollowBack Tracker')).toBeInTheDocument()
  })

  it('validates the uploaded file type without reading it', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Upload ZIP' })[0]!)

    const dialog = screen.getByRole('dialog', { name: 'Upload Instagram data export' })
    const input = within(dialog).getByTestId('upload-input')

    await user.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('not a ZIP file')

    await user.upload(input, new File(['x'], 'export.zip', { type: 'application/zip' }))
    expect(within(dialog).getByText('export.zip')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Analyze export' })).toBeEnabled()
  })

  it('imports a synthetic export and shows the detected counts', async () => {
    const user = userEvent.setup()
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Upload ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Upload Instagram data export' })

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

  it('shows a clear error when the export is missing the following list', async () => {
    const user = userEvent.setup()
    renderAt('')
    await user.click(screen.getAllByRole('button', { name: 'Upload ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Upload Instagram data export' })

    const zip = toZipFile(await buildZip({ 'connections/followers_and_following/followers_1.json': followersJson(['sample_a']) }))
    await user.upload(within(dialog).getByTestId('upload-input'), zip)
    await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))

    await waitFor(() => expect(within(dialog).getByText('Import failed')).toBeInTheDocument())
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/no following list/i)
    await user.click(within(dialog).getByRole('button', { name: 'Choose another file' }))
    expect(within(dialog).getByText(/Drag & drop/)).toBeInTheDocument()
    // The demo data is untouched after a failed import.
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
  })

  it('keeps keyboard focus inside the mobile navigation and restores it on close', async () => {
    const user = userEvent.setup()
    renderAt('')
    const menuButton = screen.getByRole('button', { name: 'Open navigation' })
    expect(menuButton).toHaveAttribute('aria-controls', 'mobile-navigation')

    await user.click(menuButton)
    const drawer = screen.getByRole('dialog', { name: 'Navigation' })
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    expect(drawer).toContainElement(document.activeElement as HTMLElement)
    expect(document.activeElement).toHaveAccessibleName('Close navigation')

    // Shift+Tab from the first element wraps to the last; Tab from the last wraps to the first.
    await user.tab({ shift: true })
    expect(drawer).toContainElement(document.activeElement as HTMLElement)
    const last = document.activeElement
    await user.tab()
    expect(document.activeElement).toHaveAccessibleName('Close navigation')
    expect(last).not.toBe(document.activeElement)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument()
    expect(document.activeElement).toBe(menuButton)
    expect(document.body.style.overflow).toBe('')
  })
})
