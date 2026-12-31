import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/context/theme-context'
import { cn } from '@/utils/cn'

interface ThemeToggleButtonProps {
  className?: string
}

/** One-click light/dark theme switcher rendered in the sidebar and mobile top bar. */
export function ThemeToggleButton({ className }: ThemeToggleButtonProps) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card/70 text-fg-muted transition-colors',
        'hover:border-line-strong hover:bg-card-hover hover:text-fg',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
    >
      {isDark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
    </button>
  )
}
