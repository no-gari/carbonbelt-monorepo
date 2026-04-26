'use client'

import { useAgentStatus } from '@/hooks/useAgentStatus'

const AgentStatusCard = () => {
  const { status } = useAgentStatus()

  if (!status) {
    return (
      <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
          Activation status
        </h2>
        <p className="text-gray-400 text-sm">Checking…</p>
      </section>
    )
  }

  const { isOnline, isBound, lastSeenAt } = status

  const dotClass = isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'
  const label = isOnline
    ? 'Code activated'
    : isBound
      ? 'Code idle'
      : 'Code not activated'
  const sublabel = isOnline
    ? 'Plugin is reporting in. Every LLM call you make through OpenClaw is being measured.'
    : isBound
      ? 'Last activated ' +
        (lastSeenAt ? new Date(lastSeenAt).toLocaleString() : 'never')
      : 'Install OpenClaw and paste your code below to start tracking.'

  return (
    <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
        Activation status
      </h2>
      <div className="flex items-center gap-3">
        <span className={`w-3 h-3 rounded-full ${dotClass}`} />
        <span className="font-semibold text-gray-900">{label}</span>
      </div>
      <p className="text-xs text-gray-400 mt-2 leading-relaxed">{sublabel}</p>
    </section>
  )
}

export default AgentStatusCard
