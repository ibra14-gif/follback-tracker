import { HardDrive } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Explains where snapshots live and how they can be lost. */
export function LocalStorageNotice({ className }: { className?: string }) {
  return (
    <aside
      aria-label="About local storage"
      className={cn('flex items-start gap-3 rounded-xl border border-line bg-card/60 p-4', className)}
    >
      <HardDrive className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
      <div className="text-sm text-fg-muted">
        <p>
          <span className="font-medium text-fg">Snapshots are stored only in this browser</span> (IndexedDB on this
          device). They are never uploaded to a server or cloud service.
        </p>
        <p className="mt-1">
          Clearing your browser data, using private browsing, or switching to another browser or device will remove
          or hide them.
        </p>
      </div>
    </aside>
  )
}
