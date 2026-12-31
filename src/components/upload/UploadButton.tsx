import { Upload } from 'lucide-react'
import { useUploadDialog } from '@/context/upload-dialog-context'
import { Button } from '@/components/ui/Button'
import type { ButtonVariant } from '@/components/ui/button-styles'

interface UploadButtonProps {
  variant?: ButtonVariant
  label?: string
}

export function UploadButton({ variant = 'primary', label = 'Import ZIP' }: UploadButtonProps) {
  const { openUploadDialog } = useUploadDialog()
  return (
    <Button variant={variant} onClick={() => openUploadDialog()}>
      <Upload aria-hidden="true" />
      {label}
    </Button>
  )
}
