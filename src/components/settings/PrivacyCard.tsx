import { CloudOff, Cpu, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'

const PRINCIPLES = [
  {
    icon: Cpu,
    title: 'Processed in your browser',
    description: 'Your Instagram export is read and analyzed on this device. There is no backend server.',
  },
  {
    icon: KeyRound,
    title: 'No Instagram login',
    description: 'We never ask for your password, access tokens, or cookies, and never scrape Instagram.',
  },
  {
    icon: CloudOff,
    title: 'Nothing is uploaded',
    description: 'Snapshots are stored only in this browser’s local storage and never sent anywhere.',
  },
  {
    icon: EyeOff,
    title: 'No tracking',
    description: 'No analytics, ads, or third-party scripts are loaded.',
  },
] as const

export function PrivacyCard() {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-success" aria-hidden="true" />
            Privacy
          </span>
        }
        description="How FollowBack Tracker handles your data."
      />
      <ul className="grid gap-px p-5 sm:grid-cols-2 sm:gap-4">
        {PRINCIPLES.map(({ icon: Icon, title, description }) => (
          <li key={title} className="flex gap-3 rounded-lg py-2 sm:border sm:border-line sm:bg-canvas/30 sm:p-4">
            <Icon className="mt-0.5 size-4 shrink-0 text-fg-muted" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-fg">{title}</p>
              <p className="mt-1 text-sm text-fg-muted">{description}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
