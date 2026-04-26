import AppHeader from '@/components/AppHeader'
import EmissionsHero from '@/components/EmissionsHero'
import ProviderBreakdown from '@/components/ProviderBreakdown'
import StatStrip from '@/components/StatStrip'
import TrendChart from '@/components/TrendChart'

export default function DashboardPage() {
  return (
    <>
      <AppHeader title="Carbonbelt" subtitle="Your AI's footprint, today." />
      <div className="px-5 pt-1 max-w-md mx-auto space-y-4">
        <EmissionsHero />
        <StatStrip />
        <TrendChart />
        <ProviderBreakdown />
      </div>
    </>
  )
}
