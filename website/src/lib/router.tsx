import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent, type ReactElement } from 'react'

// A few pages don't need a routing library: history API + one store React can subscribe to.
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

window.addEventListener('popstate', notify)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const target = new URL(to, window.location.href)
  const isSamePage = target.pathname === window.location.pathname
  if (options.replace) window.history.replaceState(null, '', target)
  else window.history.pushState(null, '', target)
  notify()

  if (target.hash) {
    // Wait a frame so the new page has rendered the section before scrolling to it.
    requestAnimationFrame(() => document.getElementById(target.hash.slice(1))?.scrollIntoView())
  } else if (!isSamePage) {
    window.scrollTo(0, 0)
  }
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}

export function useSearchParam(name: string): string | null {
  const search = useSyncExternalStore(subscribe, () => window.location.search)
  return new URLSearchParams(search).get(name)
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }

/** An <a> that navigates without reloading; new-tab clicks (Ctrl/Cmd/middle) still work normally. */
export function Link({ to, onClick, ...anchorProps }: LinkProps): ReactElement {
  function handleClick(clickEvent: MouseEvent<HTMLAnchorElement>): void {
    onClick?.(clickEvent)
    const isPlainClick =
      clickEvent.button === 0 && !clickEvent.metaKey && !clickEvent.ctrlKey && !clickEvent.shiftKey && !clickEvent.altKey
    if (clickEvent.defaultPrevented || !isPlainClick) return
    clickEvent.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={handleClick} {...anchorProps} />
}
