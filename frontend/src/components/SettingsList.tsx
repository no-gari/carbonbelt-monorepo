'use client'

import { type ReactNode } from 'react'

import Link from 'next/link'

import toast from 'react-hot-toast'

import LogoutButton from '@/components/LogoutButton'

const ChevronRight = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4 text-gray-300"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
)

const SoonRow = ({ icon, label }: { icon: ReactNode; label: string }) => (
  <button
    onClick={() => toast('Coming soon')}
    className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition"
  >
    <span className="flex items-center gap-3">
      <span className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500">
        {icon}
      </span>
      <span className="text-sm font-medium text-gray-900">{label}</span>
    </span>
    <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
      Soon
    </span>
  </button>
)

const LinkRow = ({
  href,
  icon,
  label,
}: {
  href: string
  icon: ReactNode
  label: string
}) => (
  <Link
    href={href}
    className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition"
  >
    <span className="flex items-center gap-3">
      <span className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500">
        {icon}
      </span>
      <span className="text-sm font-medium text-gray-900">{label}</span>
    </span>
    <ChevronRight />
  </Link>
)

const Divider = () => <div className="h-px bg-gray-100 mx-5" />

const SettingsList = () => (
  <div className="space-y-5">
    <section>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">
        Settings
      </h2>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <LinkRow
          href="/setup"
          icon={<IconWrench />}
          label="Setup guide"
        />
        <Divider />
        <LinkRow
          href="/claim"
          icon={<IconCoin />}
          label="How points work"
        />
        <Divider />
        <SoonRow icon={<IconBell />} label="Notifications" />
        <Divider />
        <LinkRow
          href="/terms"
          icon={<IconDocument />}
          label="Terms of Service"
        />
        <Divider />
        <SoonRow icon={<IconShield />} label="Privacy" />
        <Divider />
        <SoonRow icon={<IconInfo />} label="About Carbonbelt" />
      </div>
    </section>

    <section>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">
        Account
      </h2>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-3.5">
          <LogoutButton />
        </div>
      </div>
    </section>
  </div>
)

const IconWrench = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-3 3-2-2 3-3z" />
  </svg>
)

const IconCoin = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9h4.5a1.5 1.5 0 0 1 0 3H10a1.5 1.5 0 0 0 0 3h4.5" />
  </svg>
)

const IconBell = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9z" />
    <path d="M10 21a2 2 0 0 0 4 0" />
  </svg>
)

const IconShield = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
  </svg>
)

const IconDocument = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6" />
    <path d="M9 17h6" />
  </svg>
)

const IconInfo = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8h.01" />
    <path d="M11 12h1v4h1" />
  </svg>
)

export default SettingsList
