import { LoaderCircle } from 'lucide-react'
import { useEffect } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { NAV_ITEMS } from '@/components/layout/navigation'
import { StorageStatusBanner } from '@/components/layout/StorageStatusBanner'
import { ToastProvider } from '@/components/ui/ToastProvider'
import { UploadDialogProvider } from '@/components/upload/UploadDialogProvider'
import { AccountStatusProvider } from '@/context/AccountStatusProvider'
import { AccountsViewProvider } from '@/context/AccountsViewProvider'
import { useSnapshots } from '@/context/snapshots-context'
import { SnapshotsProvider } from '@/context/SnapshotsProvider'
import { ThemeProvider } from '@/context/ThemeProvider'
import { useHashRoute, type Route } from '@/hooks/useHashRoute'
import { AccountsPage } from '@/pages/AccountsPage'
import { ComparePage } from '@/pages/ComparePage'
import { DashboardPage } from '@/pages/DashboardPage'
import { HistoryPage } from '@/pages/HistoryPage'
import { SettingsPage } from '@/pages/SettingsPage'
import type { AccountStatusRepository } from '@/services/storage/accountStatusRepository'
import type { SnapshotRepository } from '@/services/storage/snapshotRepository'

function CurrentPage({ route }: { route: Route }) {
  const { status } = useSnapshots()

  if (status === 'loading') {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-24 text-sm text-fg-muted">
        <LoaderCircle className="size-4 animate-spin text-accent" aria-hidden="true" />
        Loading saved snapshots…
      </div>
    )
  }

  switch (route.id) {
    case 'dashboard':
      return <DashboardPage />
    case 'accounts':
      return <AccountsPage params={route.params} />
    case 'history':
      return <HistoryPage params={route.params} />
    case 'compare':
      // Remount when the requested snapshots change so the selectors re-initialize.
      return <ComparePage key={route.params.toString()} params={route.params} />
    case 'settings':
      return <SettingsPage />
  }
}

interface AppProps {
  /** Start with synthetic demo data instead of saved snapshots (used by tests and demos). */
  initialDemoData?: boolean
  /** Snapshot storage backend (injectable for tests). */
  repository?: SnapshotRepository
  /** Optional account triage status storage backend (injectable for tests). */
  statusRepository?: AccountStatusRepository
}

function App({ initialDemoData = false, repository, statusRepository }: AppProps) {
  const route = useHashRoute()

  useEffect(() => {
    const label = NAV_ITEMS.find((item) => item.id === route.id)?.label ?? 'Dashboard'
    document.title = `${label} · FollowBack Tracker`
    window.scrollTo({ top: 0 })
  }, [route.id])

  return (
    <ThemeProvider>
      <ToastProvider>
        <SnapshotsProvider initialDemoData={initialDemoData} {...(repository ? { repository } : {})}>
          <AccountStatusProvider {...(statusRepository ? { repository: statusRepository } : {})}>
            <AccountsViewProvider>
              <UploadDialogProvider>
                <AppLayout currentRoute={route.id}>
                  <StorageStatusBanner />
                  <CurrentPage route={route} />
                </AppLayout>
              </UploadDialogProvider>
            </AccountsViewProvider>
          </AccountStatusProvider>
        </SnapshotsProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
