import { useState, type ReactElement } from 'react'
import { Link } from '../lib/router'
import { useSession } from '../lib/session'
import { Logo } from './Logo'

const sections = [
  { label: 'How it works', to: '/#how' },
  { label: 'Features', to: '/#features' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'FAQ', to: '/#faq' }
]

/** Floating pill navigation, shared by every page. */
export function Nav(): ReactElement {
  const { session } = useSession()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <nav className="mx-auto flex max-w-4xl items-center justify-between gap-4 rounded-full border border-line bg-black/55 py-2 pl-5 pr-2 shadow-[0_8px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl">
        <Logo />

        <ul className="hidden items-center gap-7 text-[13px] text-zinc-400 md:flex">
          {sections.map((section) => (
            <li key={section.to}>
              <Link to={section.to} className="transition-colors hover:text-white">
                {section.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5">
          {session ? (
            <Link to="/account" className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-black transition hover:bg-zinc-200">
              Your account
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-full px-3.5 py-2 text-[13px] text-zinc-300 transition-colors hover:text-white sm:block">
                Sign in
              </Link>
              <Link to="/signup" className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-black transition hover:bg-zinc-200">
                Get started
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label="Menu"
            aria-expanded={isMenuOpen}
            className="flex size-9 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 md:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              {isMenuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </nav>

      {isMenuOpen && (
        <div className="mx-auto mt-2 max-w-4xl rounded-3xl border border-line bg-black/85 p-3 backdrop-blur-xl md:hidden">
          {[...sections, ...(session ? [] : [{ label: 'Sign in', to: '/login' }])].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setIsMenuOpen(false)}
              className="block rounded-2xl px-4 py-3 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  )
}
