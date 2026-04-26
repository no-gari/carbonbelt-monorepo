import type { Metadata, Viewport } from 'next'

import { MiniKitProvider } from '@worldcoin/minikit-js/minikit-provider'
import { Toaster } from 'react-hot-toast'

import { AppProvider } from '@/providers/app-provider'

import './globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1.0,
}

export const metadata: Metadata = {
  title: {
    default: 'Carbonbelt',
    template: '%s | Carbonbelt',
  },
  description: 'Carbonbelt World Mini App',
  applicationName: 'Carbonbelt',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <MiniKitProvider>
          <AppProvider>{children}</AppProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#1f2937',
                color: '#fff',
                borderRadius: '0.75rem',
                padding: '16px',
                fontSize: '14px',
              },
            }}
          />
        </MiniKitProvider>
      </body>
    </html>
  )
}
