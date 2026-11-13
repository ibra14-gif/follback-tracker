import { Menu, X } from 'lucide-react'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import type { RouteId } from '@/hooks/useHashRoute'
import { Logo } from './Logo'
import { Sidebar } from './Sidebar'

interface AppLayoutProps {
  currentRoute: RouteId
  children: ReactNode
}

const MOBILE_NAV_ID = 'mobile-navigation'

export function AppLayout({ currentRoute, children }: AppLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), [])

  // Focus moves into the drawer, stays there, and returns to the menu button on close.
  useFocusTrap(drawerRef, mobileNavOpen, closeMobileNav)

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

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-sidebar/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation"
          aria-expanded={mobileNavOpen}
          aria-controls={MOBILE_NAV_ID}
          className="flex size-9 items-center justify-center rounded-lg text-fg-muted hover:bg-card hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm"
            onClick={closeMobileNav}
            aria-hidden="true"
          />
          <div
            ref={drawerRef}
            id={MOBILE_NAV_ID}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in-left flex-col border-r border-line shadow-2xl focus:outline-none"
          >
            {/* Close button first in DOM order so it receives focus on open. */}
            <button
              type="button"
              onClick={closeMobileNav}
              aria-label="Close navigation"
              className="absolute top-4 right-3 z-10 flex size-8 items-center justify-center rounded-lg text-fg-muted hover:bg-card hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <Sidebar currentRoute={currentRoute} onNavigate={closeMobileNav} />
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="focus:outline-none lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  )
}
