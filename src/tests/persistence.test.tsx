import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { accountStatusRepository } from '@/services/storage/accountStatusRepository'
import {
  createSnapshotRepository,
  snapshotRepository,
  type SnapshotRepository,
} from '@/services/storage/snapshotRepository'
import { buildStandardExport, buildZip, followersJson, followingJson, toZipFile } from '@/tests/fixtures/instagramExport'

async function renderApp(hash = '') {
  window.location.hash = hash
  const view = render(<App />)
  await waitFor(() => expect(screen.queryByText('Loading saved snapshots…')).not.toBeInTheDocument())
  return view
}

/** Unmounts and renders a fresh app on the same IndexedDB, like a page reload. */
async function reload(view: ReturnType<typeof render>, hash = '') {
  view.unmount()
  return renderApp(hash)
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))

async function importExport(file: File) {
  const user = userEvent.setup()
  await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
  const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
  await user.upload(within(dialog).getByTestId('upload-input'), file)
  await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))
  await waitFor(() => expect(within(dialog).getByText('Import complete')).toBeInTheDocument())
  return dialog
}

async function closeDialog(dialog: HTMLElement) {
  await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Close' }))
}

const smallExport = async () =>
  toZipFile(
    await buildZip({
      'connections/followers_and_following/followers_1.json': followersJson(['sample_one']),
      'connections/followers_and_following/following.json': followingJson(['sample_one', 'sample_two']),
    }),
  )

describe('snapshot persistence', () => {
  it('saves an import and loads it again after a reload', async () => {
    const view = await renderApp()
    const dialog = await importExport(await buildStandardExport())
    expect(within(dialog).getByText(/Saved as a new snapshot in this browser only/)).toBeInTheDocument()
    await closeDialog(dialog)

    await reload(view, '#/history')
    expect(screen.getByText('1 snapshot')).toBeInTheDocument()
    expect(screen.getByText(/Snapshots are stored only in this browser/)).toBeInTheDocument()
    const { snapshots } = await snapshotRepository.listSnapshots()
    expect(snapshots).toHaveLength(1)
  })

  it('creates a new snapshot for every import and shows details', async () => {
    const user = userEvent.setup()
    const view = await renderApp()
    await closeDialog(await importExport(await buildStandardExport()))
    await closeDialog(await importExport(await smallExport()))

    await reload(view, '#/history')
    expect(screen.getByText('2 snapshots')).toBeInTheDocument()

    const table = screen.getByRole('table')
    await user.click(within(table).getAllByRole('link', { name: /^View details of snapshot 2/ })[0]!)
    await settle()
    expect(screen.getByText('Snapshot #2 of 2')).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Snapshot summary' })
    expect(within(summary).getByText('Following').closest('div.group')?.querySelector('p')).toHaveTextContent('2')
    expect(screen.getByRole('link', { name: /Compare with previous/ })).toBeInTheDocument()
  })

  it('deletes a single snapshot permanently', async () => {
    const user = userEvent.setup()
    let view = await renderApp()
    await closeDialog(await importExport(await buildStandardExport()))
    await closeDialog(await importExport(await smallExport()))
    view = await reload(view, '#/history')

    await user.click(within(screen.getByRole('table')).getAllByRole('button', { name: /^More actions for snapshot 1/ })[0]!)
    await user.click(screen.getByRole('menuitem', { name: 'Delete snapshot' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete snapshot' }))
    await waitFor(() => expect(screen.getByText('1 snapshot')).toBeInTheDocument())

    await reload(view, '#/history')
    expect(screen.getByText('1 snapshot')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText(/Snapshot #1/)).toBeInTheDocument()
  })

  it('clears all history after confirmation', async () => {
    const user = userEvent.setup()
    const view = await renderApp()
    await closeDialog(await importExport(await smallExport()))
    await settle()
    window.location.hash = '#/history'
    await settle()

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    const confirm = screen.getByRole('alertdialog', { name: 'Clear all history?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('1 snapshot')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear history' }))
    await waitFor(() => expect(screen.getByText('No snapshots yet')).toBeInTheDocument())

    await reload(view, '#/history')
    expect(screen.getByText('No snapshots yet')).toBeInTheDocument()
  })

  it('does not save anything when the user cancels an import', async () => {
    const view = await renderApp()
    fireEvent.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
    await userEvent.setup().upload(within(dialog).getByTestId('upload-input'), await buildStandardExport())

    fireEvent.click(within(dialog).getByRole('button', { name: 'Analyze export' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel import' }))
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)))

    expect(within(dialog).queryByText('Import complete')).not.toBeInTheDocument()
    expect((await snapshotRepository.listSnapshots()).snapshots).toHaveLength(0)
    await reload(view)
    expect(screen.getByText('Who doesn’t follow you back?')).toBeInTheDocument()
  })

  it('keeps working in memory when browser storage is unavailable', async () => {
    const original = globalThis.indexedDB
    // @ts-expect-error simulate a browser without IndexedDB
    delete globalThis.indexedDB
    try {
      await renderApp()
      expect(screen.getByRole('alert')).toHaveTextContent(/Browser storage is unavailable/)

      const dialog = await importExport(await smallExport())
      expect(within(dialog).getByText('Not saved to this browser')).toBeInTheDocument()
      await closeDialog(dialog)
      expect(screen.getByRole('region', { name: 'Key metrics' })).toBeInTheDocument()
    } finally {
      globalThis.indexedDB = original
    }
  })

  it('never writes demo data to storage', async () => {
    const view = await renderApp()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try demo data' }))
    expect(screen.getAllByText('Synthetic demo data').length).toBeGreaterThan(0)
    expect((await snapshotRepository.listSnapshots()).snapshots).toHaveLength(0)
    await reload(view)
    expect(screen.getByText('Who doesn’t follow you back?')).toBeInTheDocument()
  })

  it('keeps the snapshot but shows no stale result when the dialog is closed while saving', async () => {
    const user = userEvent.setup()
    const storage = createSnapshotRepository()
    let releaseSave: () => void = () => {}
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve
    })
    const saveStarted = vi.fn()
    // Same storage, but saving waits until the test releases it.
    const slowRepository: SnapshotRepository = {
      ...storage,
      saveSnapshot: async (snapshot) => {
        saveStarted()
        await saveGate
        return storage.saveSnapshot(snapshot)
      },
    }

    window.location.hash = ''
    render(<App repository={slowRepository} />)
    await waitFor(() => expect(screen.queryByText('Loading saved snapshots…')).not.toBeInTheDocument())

    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Import Instagram data export' })
    await user.upload(within(dialog).getByTestId('upload-input'), await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'Analyze export' }))

    await waitFor(() => expect(saveStarted).toHaveBeenCalledOnce())
    // While saving, the import can no longer be cancelled.
    expect(within(dialog).getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(within(dialog).getByText('Saving snapshot')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Close dialog' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // The save completes after the dialog closed.
    await act(async () => {
      releaseSave()
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect((await storage.listSnapshots()).snapshots).toHaveLength(1)
    expect(screen.getByText('Snapshot saved')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Key metrics' })).toBeInTheDocument()

    // Reopening shows a fresh dialog, not the previous result.
    await user.click(screen.getAllByRole('button', { name: 'Import ZIP' })[0]!)
    const reopened = screen.getByRole('dialog', { name: 'Import Instagram data export' })
    expect(within(reopened).queryByText('Import complete')).not.toBeInTheDocument()
    expect(within(reopened).getByText(/Drag & drop/)).toBeInTheDocument()
    expect(within(reopened).getByRole('button', { name: 'Analyze export' })).toBeDisabled()
    storage.close()
  })

  it('still loads every saved snapshot after the stabilization changes', async () => {
    let view = await renderApp()
    await closeDialog(await importExport(await buildStandardExport()))
    await closeDialog(await importExport(await smallExport()))
    view = await reload(view, '#/history')
    expect(screen.getByText('2 snapshots')).toBeInTheDocument()
    view = await reload(view, '#/dashboard')
    const metrics = screen.getByRole('region', { name: 'Key metrics' })
    expect(within(metrics).getByText('Following').closest('div.group')?.querySelector('p')).toHaveTextContent('2')
    view.unmount()
  })

  it('persists ignored and reviewed statuses across reloads and never saves demo triage markers (P3.1)', async () => {
    const user = userEvent.setup()
    await accountStatusRepository.clearStatuses()

    // Real import -> ignore account -> reload -> still ignored.
    const view = await renderApp()
    const dialog = await importExport(await buildStandardExport())
    await user.click(within(dialog).getByRole('button', { name: 'View accounts' }))
    await settle()

    const firstRowIgnore = screen.getAllByRole('button', { name: /^Ignore @/ })[0]!
    const label = firstRowIgnore.getAttribute('aria-label')!
    const ignoredUsername = label.replace('Ignore @', '')
    await user.click(firstRowIgnore)
    await waitFor(() => expect(screen.getByRole('group', { name: 'Review status filter' })).toBeInTheDocument())

    const reloaded = await reload(view, '#/accounts?tab=notFollowingBack')
    await waitFor(() => expect(screen.getByRole('group', { name: 'Review status filter' })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Ignored\s*1/ })).toBeInTheDocument()
    expect((await accountStatusRepository.listStatuses()).statuses.map((s) => s.username)).toContain(
      ignoredUsername.toLowerCase(),
    )
    reloaded.unmount()

    // Demo mode -> ignoring stays in memory only.
    const beforeDemo = (await accountStatusRepository.listStatuses()).statuses.length
    const demoView = render(<App initialDemoData />)
    window.location.hash = '#/accounts?tab=notFollowingBack'
    await settle()
    const demoIgnore = screen.getAllByRole('button', { name: /^Ignore @/ })[0]!
    await user.click(demoIgnore)
    expect((await accountStatusRepository.listStatuses()).statuses.length).toBe(beforeDemo)
    demoView.unmount()
    await accountStatusRepository.clearStatuses()
  })
})
