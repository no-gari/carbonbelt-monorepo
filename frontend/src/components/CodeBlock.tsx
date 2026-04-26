'use client'

import { useState } from 'react'

import toast from 'react-hot-toast'

interface Props {
  command: string
  /** Optional override for what gets copied (defaults to `command`). */
  copyValue?: string
  /** Multi-line is rendered with whitespace-pre-wrap. */
  multiline?: boolean
}

const CodeBlock = ({ command, copyValue, multiline }: Props) => {
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue ?? command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy')
    }
  }

  return (
    <div className="relative group">
      <pre
        className={`bg-gray-900 text-gray-100 text-xs font-mono rounded-lg px-3 py-2.5 pr-14 overflow-x-auto ${
          multiline ? 'whitespace-pre-wrap' : 'whitespace-pre'
        }`}
      >
        <code>{command}</code>
      </pre>
      <button
        onClick={onCopy}
        className="absolute top-1.5 right-1.5 px-2 py-1 rounded bg-gray-700 text-gray-100 text-[10px] font-medium hover:bg-gray-600 active:scale-95 transition"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export default CodeBlock
