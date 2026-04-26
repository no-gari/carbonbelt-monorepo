import type { ReactNode } from 'react'

import BottomNav from '@/components/BottomNav'

/**
 * App-shell layout: shared bottom navigation across the dashboard,
 * claim, and my-page routes. Login and setup live outside this group
 * so they render full-screen without the tab bar.
 */
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="pb-24">{children}</div>
      <BottomNav />
    </div>
  )
}
