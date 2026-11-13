import { FileArchive, FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { useSnapshots } from '@/context/snapshots-context'
import { UploadButton } from './UploadButton'

interface NoSnapshotsStateProps {
  title?: string
  description?: string
}

export function NoSnapshotsState({
  title = 'No snapshots yet',
  description = 'Upload your Instagram data export to see who follows you back.',
}: NoSnapshotsStateProps) {
  const { loadDemoData } = useSnapshots()
  return (
    <Card>
      <EmptyState
        icon={FileArchive}
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <UploadButton />
            <Button onClick={loadDemoData}>
              <FlaskConical aria-hidden="true" />
              Explore demo data
            </Button>
          </div>
        }
      />
    </Card>
  )
}
