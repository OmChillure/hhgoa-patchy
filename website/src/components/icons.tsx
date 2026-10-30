import type { ReactElement, ReactNode } from 'react'

function Icon({ children, className = 'size-5' }: { children: ReactNode; className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const PenIcon = (): ReactElement => (
  <Icon>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="m13.5 6.5 4 4" />
  </Icon>
)

export const EyeIcon = (): ReactElement => (
  <Icon>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)

export const MicIcon = (): ReactElement => (
  <Icon>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Icon>
)

export const TabsIcon = (): ReactElement => (
  <Icon>
    <rect x="3" y="5" width="18" height="15" rx="2" />
    <path d="M3 9h18M8 5v4" />
  </Icon>
)

export const KeyIcon = (): ReactElement => (
  <Icon>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9M17 6l2 2M15 8l2 2" />
  </Icon>
)

export const HistoryIcon = (): ReactElement => (
  <Icon>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5M12 7v5l3 2" />
  </Icon>
)

export const MonitorIcon = (): ReactElement => (
  <Icon>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </Icon>
)

export const CheckIcon = ({ className }: { className?: string }): ReactElement => (
  <Icon className={className ?? 'size-4'}>
    <path d="m5 12 4.5 4.5L19 7" />
  </Icon>
)

export const ArrowRightIcon = ({ className }: { className?: string }): ReactElement => (
  <Icon className={className ?? 'size-4'}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
)

export const PlusIcon = ({ className }: { className?: string }): ReactElement => (
  <Icon className={className ?? 'size-4'}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)
