import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactElement, type ReactNode, type RefObject } from 'react'

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** True once the element has scrolled into view (and stays true, so content never hides again). */
function useInView<Element extends HTMLElement>(): [RefObject<Element | null>, boolean] {
  const ref = useRef<Element>(null)
  const [isInView, setIsInView] = useState(prefersReducedMotion)

  useEffect(() => {
    const element = ref.current
    if (!element || isInView) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [isInView])

  return [ref, isInView]
}

type RevealProps = { children: ReactNode; className?: string; delayMs?: number; as?: ElementType }

/** Fades and un-blurs its content the first time it scrolls into view. */
export function Reveal({ children, className = '', delayMs = 0, as: Tag = 'div' }: RevealProps): ReactElement {
  const [ref, isInView] = useInView<HTMLDivElement>()
  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` } as CSSProperties}
      className={`transition-[opacity,filter,translate] duration-[900ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
        isInView ? 'translate-y-0 opacity-100 blur-none' : 'translate-y-6 opacity-0 blur-md'
      } ${className}`}
    >
      {children}
    </Tag>
  )
}

/** A heading whose words rise in one after another. */
export function RevealWords({ text, className = '', as: Tag = 'h2' }: { text: string; className?: string; as?: ElementType }): ReactElement {
  const [ref, isInView] = useInView<HTMLHeadingElement>()
  const words = text.split(' ')
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {words.map((word, index) => (
        <span key={index} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <span
            style={{ transitionDelay: `${index * 70}ms` }}
            className={`inline-block transition-[translate,opacity] duration-[800ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
              isInView ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
            }`}
          >
            {word}
          </span>
          {index < words.length - 1 && ' '}
        </span>
      ))}
    </Tag>
  )
}
