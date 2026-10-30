import type { ReactElement } from 'react'
import { Link } from '../lib/router'
import { Logo } from './Logo'

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'How it works', to: '/#how' },
      { label: 'Features', to: '/#features' },
      { label: 'Pricing', to: '/#pricing' },
      { label: 'FAQ', to: '/#faq' }
    ]
  },
  {
    title: 'Account',
    links: [
      { label: 'Create account', to: '/signup' },
      { label: 'Sign in', to: '/login' },
      { label: 'Your account', to: '/account' },
      { label: 'Reset password', to: '/forgot-password' }
    ]
  }
]

export function Footer(): ReactElement {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">
            The AI buddy that lives next to your cursor. Sees your screen, talks back, draws to teach.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">{column.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-sm text-zinc-400 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-line px-6 py-6 text-xs text-zinc-600 sm:flex-row sm:justify-between">
        <span>© {new Date().getFullYear()} Patchy. Built in 24 hours.</span>
        <span>
          Inspired by{' '}
          <a href="https://github.com/farzaa/clicky" className="underline-offset-2 hover:text-zinc-400 hover:underline">
            Clicky by Farza
          </a>
        </span>
      </div>
    </footer>
  )
}
