import { FlaskConical } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { useSnapshots } from '@/context/snapshots-context'

/** Clearly labels screens that render synthetic data. */
export function DemoBadge() {
  const { isDemoData, snapshots } = useSnapshots()
  if (!isDemoData || snapshots.length === 0) return null
  return (
    <Badge tone="warning">
      <FlaskConical aria-hidden="true" />
      Synthetic demo data
    </Badge>
  )
}
