'use client'

import { useStats } from '@/hooks/useStats'

const PointsCard = () => {
  const { stats } = useStats()

  if (!stats) {
    return (
      <section className="bg-gray-900 text-white rounded-2xl p-5 shadow-sm">
        <p className="text-gray-500 text-sm">Loading…</p>
      </section>
    )
  }

  const { points, gCo2Saved, localInferences, cloudInferences } =
    stats.totals

  return (
    <section className="bg-gray-900 text-white rounded-2xl p-5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300 opacity-90">
        Carbonbelt points
      </p>
      <p className="text-4xl font-extrabold mt-1 tracking-tight">
        {points.toLocaleString()}
      </p>
      <p className="text-xs mt-3 text-gray-300 leading-relaxed">
        Saved {(gCo2Saved >= 1000 ? `${(gCo2Saved / 1000).toFixed(2)} kg` : `${gCo2Saved.toFixed(1)} g`)} of CO₂eq across{' '}
        <span className="text-white font-semibold">
          {localInferences} local
        </span>{' '}
        +{' '}
        <span className="text-white font-semibold">
          {cloudInferences} cloud
        </span>{' '}
        calls.
      </p>
    </section>
  )
}

export default PointsCard
