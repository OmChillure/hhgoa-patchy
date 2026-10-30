import type { ReactElement } from 'react'
import { Link } from '../lib/router'

/** Patchy's mark (the round buddy with its little highlight) plus the wordmark. */
export function Logo({ className = '' }: { className?: string }): ReactElement {
  return (
    <Link to="/" className={`flex items-center gap-2.5 ${className}`} aria-label="Patchy home">
      <span className="relative flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_18px_rgba(59,130,246,0.55)]">
        <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-white" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-white">Patchy</span>
    </Link>
  )
}
