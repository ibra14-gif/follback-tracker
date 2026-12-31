import { PageHeader } from '@/components/layout/PageHeader'
import { AccountTriageCard } from '@/components/settings/AccountTriageCard'
import { AppearanceCard } from '@/components/settings/AppearanceCard'
import { LocalDataCard } from '@/components/settings/LocalDataCard'
import { PrivacyCard } from '@/components/settings/PrivacyCard'

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Privacy information and local data management." />
      <div className="space-y-6">
        <AppearanceCard />
        <AccountTriageCard />
        <PrivacyCard />
        <LocalDataCard />
        <p className="text-center text-xs text-fg-muted">FollowBack Tracker v{__APP_VERSION__} · Not affiliated with Instagram or Meta.</p>
      </div>
    </>
  )
}
