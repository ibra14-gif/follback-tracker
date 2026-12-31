import { FlaskConical, ShieldCheck } from 'lucide-react'
import { buildHref, type RouteId } from '@/hooks/useHashRoute'
import { useSnapshots } from '@/context/snapshots-context'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'
import { NAV_ITEMS } from './navigation'
import { ThemeToggleButton } from './ThemeToggleButton'

interface SidebarProps {
  currentRoute: RouteId
  onNavigate?: () => void
}

export function Sidebar({ currentRoute, onNavigate }: SidebarProps) {
  const { isDemoData, snapshots } = useSnapshots()

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-16 items-center justify-between gap-2 px-5">
        <a
          href={buildHref('dashboard')}
          onClick={onNavigate}
          aria-label="FollowBack Tracker home"
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Logo />
        </a>
        <ThemeToggleButton />
      </div>

      <nav aria-label="Main" className="flex-1 px-3 py-2">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = id === currentRoute
            return (
              <li key={id}>
                <a
                  href={buildHref(id)}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                    active ? 'bg-card text-fg' : 'text-fg-muted hover:bg-card/60 hover:text-fg',
                  )}
                >
                  {active && (
                    <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-accent" aria-hidden="true" />
                  )}
                  <Icon
                    className={cn('size-4', active ? 'text-accent' : 'text-fg-muted group-hover:text-fg')}
                    aria-hidden="true"
                  />
                  {label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="space-y-2 p-3">
        {isDemoData && snapshots.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg border border-warning/25 bg-warning/5 p-3">
            <FlaskConical className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p className="text-xs text-fg-muted">
              <span className="font-medium text-fg">Demo mode.</span> Showing synthetic sample data.
            </p>
          </div>
        )}
        <div className="flex items-start gap-2.5 rounded-lg border border-line p-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <p className="text-xs text-fg-muted">
            <span className="font-medium text-fg">Local-only.</span> Your data never leaves this browser.
          </p>
        </div>
      </div>
    </div>
  )
}
