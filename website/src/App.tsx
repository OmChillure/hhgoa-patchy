import type { ReactElement } from 'react'
import { Footer } from './components/Footer'
import { Nav } from './components/Nav'
import { Account } from './pages/Account'
import { Connect } from './pages/Connect'
import { ForgotPassword } from './pages/ForgotPassword'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { ResetPassword } from './pages/ResetPassword'
import { Signup } from './pages/Signup'
import { Link, usePathname } from './lib/router'
import { SessionProvider } from './lib/session'

const pages: Record<string, () => ReactElement | null> = {
  '/': Home,
  '/login': Login,
  '/signup': Signup,
  '/forgot-password': ForgotPassword,
  '/reset-password': ResetPassword,
  '/account': Account,
  '/connect': Connect
}

function NotFound(): ReactElement {
  return (
    <section className="flex min-h-[80svh] flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-blue-400">404</p>
      <h1 className="mt-3 text-3xl font-medium text-white">This page doesn't exist.</h1>
      <Link to="/" className="mt-6 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
        Back home
      </Link>
    </section>
  )
}

export function App(): ReactElement {
  const pathname = usePathname().replace(/\/+$/, '') || '/'
  const Page = pages[pathname] ?? NotFound

  return (
    <SessionProvider>
      <Nav />
      <main>
        <Page />
      </main>
      <Footer />
    </SessionProvider>
  )
}
