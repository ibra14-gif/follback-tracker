import { Info } from 'lucide-react'

/** Explains that comparison results are observed differences, not proof of intent. */
export function ComparisonNotice() {
  return (
    <aside aria-label="About these results" className="flex items-start gap-3 rounded-xl border border-line bg-card/60 p-4">
      <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
      <p className="text-sm text-fg-muted">
        <span className="font-medium text-fg">These are observed differences between two exports.</span> An account
        missing from the newer snapshot may have unfollowed you, but it may also have been deactivated, deleted,
        renamed, restricted, or left out of Instagram’s export. Treat changes as signals, not proof.
      </p>
    </aside>
  )
}
