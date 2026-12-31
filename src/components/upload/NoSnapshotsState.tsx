import { FileArchive, FlaskConical, HelpCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useSnapshots } from '@/context/snapshots-context'
import { CollapsibleExportGuide } from './ExportGuide'
import { UploadButton } from './UploadButton'

interface NoSnapshotsStateProps {
  title?: string
  description?: string
}

export function NoSnapshotsState({
  title = 'Who doesn’t follow you back?',
  description = 'Your ZIP stays in this browser. No Instagram login required.',
}: NoSnapshotsStateProps) {
  const { loadDemoData } = useSnapshots()
  const [guideOpen, setGuideOpen] = useState(false)

  return (
    <Card className="p-6 sm:p-8">
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-accent/30 bg-accent/10">
          <FileArchive className="size-6 text-accent" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h2>
        <p className="mt-2 max-w-md text-sm text-fg-muted sm:text-base">{description}</p>

        <div className="mt-6 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
          <UploadButton variant="primary" label="Import ZIP" />
          <Button variant="secondary" onClick={loadDemoData}>
            <FlaskConical aria-hidden="true" />
            Try demo data
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setGuideOpen((value) => !value)}
          aria-expanded={guideOpen}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent underline underline-offset-4 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <HelpCircle className="size-4" aria-hidden="true" />
          How to get your ZIP
        </button>
      </div>

      {guideOpen && (
        <div className="mx-auto mt-6 max-w-2xl text-left">
          <CollapsibleExportGuide
            open={guideOpen}
            onToggle={() => setGuideOpen((value) => !value)}
            toggleLabel="Instagram export instructions"
          />
        </div>
      )}
    </Card>
  )
}
