'use client'

import { useStats } from '@/hooks/useStats'

const formatG = (g: number): string => {
  if (g >= 1000) return `${(g / 1000).toFixed(2)} kg`
  if (g >= 10) return `${g.toFixed(1)} g`
  if (g >= 1) return `${g.toFixed(2)} g`
  if (g === 0) return '0 g'
  return `${(g * 1000).toFixed(0)} mg`
}

const ProviderBreakdown = () => {
  const { stats } = useStats()

  if (!stats) {
    return (
      <Card>
        <p className="text-gray-300 text-xs">Loading…</p>
      </Card>
    )
  }

  const rows = stats.byProvider
  const max = Math.max(0.001, ...rows.map((r) => r.gCo2))

  return (
    <Card>
      {rows.length === 0 ? (
        <p className="text-gray-400 text-xs">
          No usage in the last 30 days yet. Run an LLM call inside OpenClaw to populate this.
        </p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r) => {
            const pct = (r.gCo2 / max) * 100
            const isLocal = r.kind === 'local'
            return (
              <li key={`${r.kind}:${r.providerId}`}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        isLocal
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {isLocal ? 'Local' : 'Cloud'}
                    </span>
                    <span className="font-medium text-gray-900 truncate">
                      {r.providerId || 'unknown'}
                    </span>
                    <span className="text-gray-400 shrink-0">
                      · {r.count}
                    </span>
                  </span>
                  <span className="text-gray-700 tabular-nums shrink-0">
                    {formatG(r.gCo2)}
                  </span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${isLocal ? 'bg-emerald-500' : 'bg-gray-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

const Card = ({ children }: { children: React.ReactNode }) => (
  <section className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-3">
      By provider
    </h2>
    {children}
  </section>
)

export default ProviderBreakdown
