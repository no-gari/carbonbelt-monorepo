'use client'

import { type ReactNode } from 'react'

interface Props {
  title: string
  subtitle?: string
  right?: ReactNode
}

const AppHeader = ({ title, subtitle, right }: Props) => (
  <header className="sticky top-0 z-20 bg-gray-50/85 backdrop-blur-md px-5 pt-6 pb-3">
    <div className="max-w-md mx-auto flex items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
        )}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  </header>
)

export default AppHeader
