import { useEffect, useState } from 'react'
import type { AccountState } from '../../../shared/account'

/** The Patchy account, kept live: main broadcasts every sign-in, sign-out and token restore. */
export function useAccount(): AccountState | null {
  const [account, setAccount] = useState<AccountState | null>(null)

  useEffect(() => {
    void window.patchy.getAccount().then(setAccount)
    return window.patchy.onAccountChanged(setAccount)
  }, [])

  return account
}
