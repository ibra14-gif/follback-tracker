import { FlaskConical, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { useSnapshots } from '@/context/snapshots-context'
import { buildHref, type RouteId } from '@/hooks/useHashRoute'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { NAV_ITEMS } from './navigation'
import { Sidebar } from './Sidebar'
import { ThemeToggleButton } from './ThemeToggleButton'

interface AppLayoutProps {
  currentRoute: RouteId
  children: ReactNode
}

export function AppLayout({ currentRoute, children }: AppLayoutProps) {
  const { isDemoData, snapshots } = useSnapshots()

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line lg:block">
        <Sidebar currentRoute={currentRoute} />
      </aside>

      {/* Mobile top bar — single navigation lives in the bottom bar; top bar surfaces brand, demo state, and local-only link */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-sidebar/90 px-4 backdrop-blur lg:hidden">
        <a
          href={buildHref('dashboard')}
          aria-label="FollowBack Tracker home"
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Logo />
        </a>
        <div className="flex shrink-0 items-center gap-1.5">
          {isDemoData && snapshots.length > 0 && (
            <Badge tone="warning">
              <FlaskConical aria-hidden="true" />
              Demo
            </Badge>
          )}
          <a
            href={buildHref('settings')}
            aria-label="Local-only storage. View privacy and data settings"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-card/70 px-2 text-xs font-medium text-fg-muted transition-colors hover:border-line-strong hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ShieldCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
            <span className="hidden sm:inline">Local-only</span>
          </a>
          <ThemeToggleButton />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="pb-[calc(var(--mobile-nav-height)+var(--safe-bottom)+1.25rem)] focus:outline-none lg:pb-0 lg:pl-64"
      >
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-10">{children}</div>
      </main>

      {/* Mobile bottom navigation bar — single source of navigation for all 5 screens */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 min-h-[var(--mobile-nav-height)] border-t border-line bg-sidebar/95 pb-[var(--safe-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = id === currentRoute
            return (
              <li key={id}>
                <a
                  href={buildHref(id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[var(--mobile-nav-height)] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                    active ? 'text-accent' : 'text-fg-muted hover:text-fg',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-full truncate">{label}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
