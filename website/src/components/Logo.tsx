import type { ReactElement } from 'react'
import { Link } from '../lib/router'

/** Patchy's mark (the glowing ring, public/logo.png) plus the wordmark. */
export function Logo({ className = '' }: { className?: string }): ReactElement {
  return (
    <Link to="/" className={`flex items-center gap-2.5 ${className}`} aria-label="Patchy home">
      <img src="/logo.png" alt="" className="size-8 shrink-0 drop-shadow-[0_0_12px_rgba(124,58,237,0.6)]" />
      <span className="text-[15px] font-semibold tracking-tight text-white">Patchy</span>
    </Link>
  )
}
