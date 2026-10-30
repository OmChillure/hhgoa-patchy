import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { supabase } from './supabase'

type SessionState = {
  session: Session | null
  /** True until Supabase has restored any saved session (or read one from an email link). */
  isLoading: boolean
  lastEvent: AuthChangeEvent | null
}

const SessionContext = createContext<SessionState>({ session: null, isLoading: true, lastEvent: null })

export function SessionProvider({ children }: { children: ReactNode }): ReactElement {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: supabase !== null, lastEvent: null })

  useEffect(() => {
    if (!supabase) return
    // Fires INITIAL_SESSION first (after reading any tokens from an email link), then every change.
    const { data } = supabase.auth.onAuthStateChange((authEvent, session) => {
      setState({ session, isLoading: false, lastEvent: authEvent })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  return useContext(SessionContext)
}
