import { UserCheck } from 'lucide-react'

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent/60 shadow-lg shadow-accent/20">
        <UserCheck className="size-4 text-on-accent" strokeWidth={2.5} aria-hidden="true" />
      </span>
      <span className="text-sm font-semibold tracking-tight text-fg">
        FollowBack <span className="text-fg-muted">Tracker</span>
      </span>
    </div>
  )
}
