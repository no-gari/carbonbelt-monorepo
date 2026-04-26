import AppHeader from '@/components/AppHeader'
import ActivationSummary from '@/components/ActivationSummary'
import LifetimeStats from '@/components/LifetimeStats'
import ProfileHero from '@/components/ProfileHero'
import SettingsList from '@/components/SettingsList'

export default function MyPage() {
  return (
    <>
      <AppHeader title="My page" />
      <div className="px-5 pt-1 max-w-md mx-auto space-y-5">
        <ProfileHero />
        <LifetimeStats />
        <ActivationSummary />
        <SettingsList />

        <p className="text-center text-[11px] text-gray-400 pt-2 pb-4">
          Carbonbelt v0.1.0 · © 2026
        </p>
      </div>
    </>
  )
}
