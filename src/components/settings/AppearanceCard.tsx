import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { useTheme, type ThemePreference } from '@/context/theme-context'
import { cn } from '@/utils/cn'

const OPTIONS: readonly { id: ThemePreference; label: string; icon: LucideIcon }[] = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'system', label: 'System', icon: Monitor },
]

export function AppearanceCard() {
  const { preference, resolvedTheme, setPreference } = useTheme()

  return (
    <Card>
      <CardHeader
        title="Appearance"
        description={
          preference === 'system'
            ? `Matching your device setting (currently ${resolvedTheme}).`
            : `Using ${resolvedTheme} theme. Saved only in this browser.`
        }
      />
      <div className="p-5">
        <div
          role="group"
          aria-label="Theme preference"
          className="grid grid-cols-3 gap-2 sm:max-w-sm"
        >
          {OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = preference === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPreference(id)}
                aria-pressed={active}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  active
                    ? 'border-accent/50 bg-accent/15 text-fg'
                    : 'border-line bg-canvas/40 text-fg-muted hover:border-line-strong hover:text-fg',
                )}
              >
                <Icon className={cn('size-4 shrink-0', active ? 'text-accent' : 'text-fg-muted')} aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
