'use client'

import { type ReactNode } from 'react'

import Link from 'next/link'

import toast from 'react-hot-toast'

import CodeBlock from '@/components/CodeBlock'
import { useActivation } from '@/hooks/useActivation'
import { useAgentStatus } from '@/hooks/useAgentStatus'

/**
 * In-app onboarding guide. Walks the user through getting their laptop
 * paired with this account. Shows live agent status at the top so they
 * know the moment they're done.
 */
export default function SetupPage() {
  const { activation } = useActivation()
  const { status } = useAgentStatus()
  const code = activation?.code ?? ''

  return (
    <main className="min-h-screen bg-gray-50 pb-12">
      <header className="px-4 py-3 bg-white border-b sticky top-0 z-10">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">
            ← Back
          </Link>
          <h1 className="text-sm font-semibold">Set up your agent</h1>
          <span className="w-12" />
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-4 space-y-6">
        <Intro />

        <LiveStatus
          isOnline={!!status?.isOnline}
          isBound={!!status?.isBound}
        />

        <Step
          n={1}
          title="Install OpenClaw"
          subtitle="The plugin host that runs Carbonbelt and any LLMs you wire up."
        >
          <ExternalLink href="https://openclaw.ai">
            Download OpenClaw →
          </ExternalLink>
        </Step>

        <Step
          n={2}
          title="Add the Carbonbelt plugin"
          subtitle="One npm install — measures every LLM call OpenClaw makes."
        >
          <CodeBlock command="openclaw plugins install carbonbelt-openclaw" />
        </Step>

        <Step
          n={3}
          title="Enter your activation code"
          subtitle="One code per account — locks the agent to this one machine."
        >
          <ActivationCodeRow code={code} />
          <p className="text-xs text-gray-500 mt-3 leading-relaxed">
            Save the code into your OpenClaw config, then restart the daemon:
          </p>
          <div className="mt-2 space-y-2">
            <CodeBlock
              multiline
              command={`openclaw config set \\\n  plugins.entries.carbonbelt.config.carbonbeltCode \\\n  ${code || 'CB-XXXX-XXXX'}`}
              copyValue={
                code
                  ? `openclaw config set plugins.entries.carbonbelt.config.carbonbeltCode ${code}`
                  : 'openclaw config set plugins.entries.carbonbelt.config.carbonbeltCode CB-XXXX-XXXX'
              }
            />
            <CodeBlock command="openclaw daemon restart" />
          </div>
        </Step>

        <LocalLlmSection />

        <BottomCta isOnline={!!status?.isOnline} />
      </div>
    </main>
  )
}

const Intro = () => (
  <section className="bg-white rounded-2xl p-5 border border-gray-100">
    <h2 className="text-base font-semibold mb-1.5">3 steps, ~5 minutes</h2>
    <p className="text-sm text-gray-600 leading-relaxed">
      Carbonbelt measures the carbon footprint of every LLM call inside
      OpenClaw — Anthropic, Google, OpenAI, Ollama, and more. Install
      OpenClaw, add the plugin, paste your activation code, and the
      dashboard fills in. Want points? Run any local LLM (see below).
    </p>
  </section>
)

const LocalLlmSection = () => (
  <section className="bg-white rounded-2xl p-5 border border-gray-100">
    <div className="flex items-baseline gap-3 mb-3">
      <span className="flex-shrink-0 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-full">
        Optional
      </span>
      <div className="flex-1">
        <h3 className="font-semibold text-sm">Run a local LLM to earn points</h3>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
          Any local serving stack works — Ollama, LM Studio, vLLM,
          llama.cpp. Whenever OpenClaw routes a request to it, you earn
          points for the carbon you didn&apos;t spend on a paid API.
        </p>
      </div>
    </div>
    <p className="text-[11px] text-gray-400 uppercase tracking-wider mb-2">
      Quick start (Ollama)
    </p>
    <CodeBlock
      multiline
      command={`brew install ollama\nollama pull llama3.1:8b`}
      copyValue={`brew install ollama && ollama pull llama3.1:8b`}
    />
    <p className="text-xs text-gray-500 mt-2 leading-relaxed">
      ~4.7 GB. Linux/Windows: see{' '}
      <a
        href="https://ollama.com/download"
        target="_blank"
        rel="noopener noreferrer"
        className="text-emerald-700 underline underline-offset-2"
      >
        ollama.com/download
      </a>
      .
    </p>
  </section>
)

const LiveStatus = ({
  isOnline,
  isBound,
}: {
  isOnline: boolean
  isBound: boolean
}) => {
  const dot = isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'
  const label = isOnline
    ? 'Code activated'
    : isBound
      ? 'Code idle'
      : 'Waiting for first activation'
  const help = isOnline
    ? 'You’re done — head back to the dashboard.'
    : 'This page auto-refreshes every 5 seconds.'

  return (
    <section
      className={`rounded-2xl p-4 border ${
        isOnline
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-white border-gray-100'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className={`w-3 h-3 rounded-full ${dot}`} />
        <span className="font-semibold text-sm">{label}</span>
      </div>
      <p className="text-xs text-gray-500 mt-1.5">{help}</p>
    </section>
  )
}

const Step = ({
  n,
  title,
  subtitle,
  children,
}: {
  n: number
  title: string
  subtitle?: string
  children: ReactNode
}) => (
  <section className="bg-white rounded-2xl p-5 border border-gray-100">
    <div className="flex items-baseline gap-3 mb-3">
      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-gray-900 text-white text-xs font-bold flex items-center justify-center">
        {n}
      </span>
      <div className="flex-1">
        <h3 className="font-semibold text-sm">{title}</h3>
        {subtitle && (
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    <div className="space-y-2">{children}</div>
  </section>
)

const ExternalLink = ({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:text-emerald-800 underline underline-offset-4"
  >
    {children}
  </a>
)

const ActivationCodeRow = ({ code }: { code: string }) => {
  const onCopy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Code copied')
    } catch {
      toast.error('Could not copy')
    }
  }

  return (
    <button
      onClick={onCopy}
      disabled={!code}
      className="w-full flex items-center justify-between gap-3 bg-gray-50 hover:bg-gray-100 active:scale-[0.99] border border-dashed border-gray-300 rounded-xl px-4 py-3 transition disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <code className="text-base font-mono font-bold tracking-wider text-gray-900">
        {code || 'Loading…'}
      </code>
      <span className="text-xs font-medium text-gray-500">Tap to copy</span>
    </button>
  )
}

const BottomCta = ({ isOnline }: { isOnline: boolean }) => {
  if (!isOnline) return null
  return (
    <Link
      href="/"
      className="block w-full bg-emerald-600 hover:bg-emerald-700 text-white text-center font-semibold py-4 rounded-2xl shadow-sm transition active:scale-[0.99]"
    >
      You&apos;re all set — go to dashboard →
    </Link>
  )
}
