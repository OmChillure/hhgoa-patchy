import { useEffect, type ReactElement, type ReactNode } from 'react'
import { BarWall } from '../components/BarWall'
import { DashboardMock } from '../components/DashboardMock'
import { HowItWorks } from '../components/HowItWorks'
import { ArrowRightIcon, CheckIcon, EyeIcon, HistoryIcon, KeyIcon, MicIcon, PenIcon, PlusIcon, TabsIcon } from '../components/icons'
import { Reveal, RevealWords } from '../components/Reveal'
import { downloadUrl } from '../lib/desktop'
import { Link } from '../lib/router'
import { useSession } from '../lib/session'

/** Centered light-weight heading + subtitle, the way every section opens. */
function SectionIntro({ title, children }: { title: string; children?: ReactNode }): ReactElement {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-6 text-center">
      <RevealWords text={title} className="text-4xl font-light tracking-[-0.03em] text-white sm:text-6xl" />
      {children && (
        <Reveal delayMs={150}>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">{children}</p>
        </Reveal>
      )}
    </div>
  )
}

/** Full-width hairlines above and below, bordered box in the middle: the frame every grid sits in. */
function FramedGrid({ children, className = '', narrow = false }: { children: ReactNode; className?: string; narrow?: boolean }): ReactElement {
  return (
    <div className="mt-16 border-y border-line">
      <Reveal className={`mx-auto border-x border-line ${narrow ? 'max-w-4xl' : 'max-w-6xl'} ${className}`}>{children}</Reveal>
    </div>
  )
}

function PrimaryButton({ to, children }: { to: string; children: ReactNode }): ReactElement {
  return (
    <Link to={to} className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-black shadow-[0_0_30px_rgba(255,255,255,0.15)] transition hover:bg-zinc-200">
      {children}
      <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

function SecondaryButton({ to, children }: { to: string; children: ReactNode }): ReactElement {
  return (
    <Link to={to} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-6 py-3 text-sm font-medium text-white backdrop-blur transition hover:border-white/30 hover:bg-white/[0.07]">
      {children}
    </Link>
  )
}

function Hero(): ReactElement {
  const { session } = useSession()
  return (
    <section className="relative overflow-hidden">
      <div className="relative flex min-h-[max(92svh,760px)] flex-col">
        <BarWall className="absolute inset-x-0 bottom-0 h-[38%] sm:h-[62%]" dip={190} />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.12),transparent_55%)]" />
        {/* Keeps the copy readable where it overlaps the tallest bars. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_30%_at_50%_45%,rgba(3,3,4,0.9),transparent)]" />

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6 pt-40 text-center sm:pt-48">
          <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3.5 text-xs text-zinc-300 backdrop-blur">
            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">New</span>
            Draws on your screen to teach
          </span>
          <h1 className="mt-7 animate-fade-up text-[2.75rem] font-light leading-[1.02] tracking-[-0.045em] text-white [animation-delay:80ms] sm:text-7xl md:text-[5.5rem]">
            Your screen,
            <br />
            <span className="bg-gradient-to-b from-white to-blue-300 bg-clip-text text-transparent">explained.</span>
          </h1>
          <p className="mt-6 max-w-xl animate-fade-up text-base leading-relaxed text-zinc-400 [animation-delay:160ms] sm:text-lg">
            Patchy is the AI buddy next to your cursor. It sees your screen, talks back, and draws arrows, circles and
            highlights right where you're looking.
          </p>
          <div className="mt-9 flex animate-fade-up flex-wrap items-center justify-center gap-3 [animation-delay:240ms]">
            {session ? <PrimaryButton to="/account">Open your account</PrimaryButton> : <PrimaryButton to="/signup">Get started free</PrimaryButton>}
            <SecondaryButton to="/#how">See how it works</SecondaryButton>
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-24 max-w-6xl px-4 sm:-mt-32 sm:px-6">
        <Reveal>
          <DashboardMock />
        </Reveal>
      </div>
    </section>
  )
}

function WorksWith(): ReactElement {
  return (
    <section className="px-6 py-20">
      <Reveal className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center">
        <p className="text-sm text-zinc-500">Runs on the AI subscription you already have. No API keys to paste.</p>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
          {['Claude Code', 'Codex', 'Grok'].map((provider) => (
            <span key={provider} className="text-lg font-medium tracking-tight text-zinc-300">
              {provider}
            </span>
          ))}
          <span className="hidden h-5 w-px bg-white/10 sm:block" />
          {['Linux', 'Windows', 'macOS'].map((platform) => (
            <span key={platform} className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              {platform}
            </span>
          ))}
        </div>
      </Reveal>
    </section>
  )
}

const capabilities = [
  { icon: PenIcon, title: 'Draw-to-teach lessons', body: 'Step-by-step drawings synced to speech: arrows, circles, boxes, highlights, labels and traced paths.' },
  { icon: EyeIcon, title: 'Sees what you see', body: 'Ask about the whole screen, or drag a box to point Patchy at one chart, cell or error message.' },
  { icon: MicIcon, title: "Talk, don't type", body: 'Speak your question and hear the answer. Typing works too, from the ask box or the dashboard.' },
  { icon: TabsIcon, title: 'Plans and opens tabs', body: 'Trip to Goa and dinner tonight? Flights, trains, hotels and Swiggy open pre-filled. You do the checkout.' },
  { icon: KeyIcon, title: 'Bring your own AI', body: 'Uses the Claude Code, Codex or Grok CLI already logged in on your machine. Nothing to configure.' },
  { icon: HistoryIcon, title: 'Every request, saved', body: 'Questions, replies and actions are saved to your account, so you can look back at any time.' }
]

function Capabilities(): ReactElement {
  return (
    <section id="features" className="scroll-mt-24 border-t border-line pt-28">
      <SectionIntro title="Help at every layer">
        From "what am I looking at?" to arrows on the screen to tabs opened for you, all from one hotkey.
      </SectionIntro>
      <FramedGrid className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
        {capabilities.map((capability, index) => {
          const CapabilityIcon = capability.icon
          return (
            <article key={capability.title} className="group relative bg-[#0b0b0e] p-8 transition-colors hover:bg-[#101014] sm:p-10">
              <div className="flex items-start justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-b from-white/10 to-white/[0.02] text-blue-300 transition-colors group-hover:border-blue-500/40 group-hover:text-white">
                  <CapabilityIcon />
                </span>
                <span className="font-mono text-xs text-zinc-600">{String(index + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-8 text-lg font-medium text-white">{capability.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{capability.body}</p>
            </article>
          )
        })}
      </FramedGrid>
    </section>
  )
}

const metrics = [
  { value: '4–8s', label: 'Answer time', note: 'with Claude Code' },
  { value: '8', label: 'Drawing kinds', note: 'arrows to traced paths' },
  { value: '3', label: 'AI providers', note: 'your own subscription' },
  { value: 'Zero', label: 'Screenshots uploaded', note: 'they stay on your computer' }
]

function Metrics(): ReactElement {
  return (
    <section className="pb-28">
      <FramedGrid className="grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="bg-[#0b0b0e] p-8 sm:p-10">
            <div className="text-4xl font-extralight tracking-tight text-white sm:text-5xl">{metric.value}</div>
            <div className="mt-4 font-mono text-[11px] uppercase tracking-[0.15em] text-blue-400">{metric.label}</div>
            <div className="mt-1 text-sm text-zinc-500">{metric.note}</div>
          </div>
        ))}
      </FramedGrid>
    </section>
  )
}

const examplePrompts = [
  { topic: 'Trading', prompt: 'What is this line the price keeps bouncing off?', result: 'Circles the support level and explains it.' },
  { topic: 'Learning', prompt: 'I paused the lecture. Walk me through this diagram.', result: 'Points at each part in order, out loud.' },
  { topic: 'Code', prompt: 'Why is this test failing? Point at the line.', result: 'Highlights the exact line and the fix.' }
]

function AskAnything(): ReactElement {
  return (
    <section className="border-t border-line pt-28">
      <SectionIntro title="Ask it about anything">Whatever is on your screen is the context. A few things people ask Patchy:</SectionIntro>
      <FramedGrid className="grid gap-px bg-line md:grid-cols-3">
        {examplePrompts.map((example) => (
          <figure key={example.prompt} className="flex flex-col bg-[#0b0b0e] p-8 sm:p-10">
            <span className="flex size-9 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-300">
              <span className="text-lg leading-none">“</span>
            </span>
            <blockquote className="mt-6 text-lg leading-snug text-zinc-100">“{example.prompt}”</blockquote>
            <figcaption className="mt-8 flex items-center gap-3 border-t border-line pt-5">
              <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-700">
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-white" />
              </span>
              <span>
                <span className="block text-sm text-white">{example.topic}</span>
                <span className="block text-xs text-zinc-500">{example.result}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </FramedGrid>
    </section>
  )
}

const plans = [
  {
    name: 'Free',
    price: '$0',
    note: 'forever',
    description: 'Everything you need to start learning with Patchy.',
    features: ['Drawing lessons every day', 'Claude Code, Codex and Grok', 'Voice and typed questions', 'Trip, food and search actions', 'History saved to your account'],
    cta: { label: 'Create free account', to: '/signup' },
    highlighted: false
  },
  {
    name: 'Pro',
    price: 'Soon',
    note: '',
    description: 'For people who use Patchy all day.',
    features: ['Unlimited drawing lessons', 'Premium natural voice', 'Priority on new features', 'Everything in Free'],
    cta: { label: 'Start free, upgrade later', to: '/signup' },
    highlighted: true
  }
]

function Pricing(): ReactElement {
  return (
    <section id="pricing" className="scroll-mt-24 border-t border-line pt-28">
      <SectionIntro title="Free to start">Pro adds unlimited lessons and a premium voice when it launches. Your history comes with you.</SectionIntro>
      <FramedGrid narrow className="grid gap-px bg-line md:grid-cols-2">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`relative flex flex-col p-8 sm:p-10 ${plan.highlighted ? 'bg-gradient-to-b from-blue-950/70 to-[#0b0b0e]' : 'bg-[#0b0b0e]'}`}
          >
            {plan.highlighted && <div className="absolute inset-x-0 top-0 h-0.5 bg-blue-500" />}
            <h3 className="text-lg font-medium text-white">{plan.name}</h3>
            <p className="mt-2 text-sm text-zinc-400">{plan.description}</p>
            <p className="mt-8 flex items-baseline gap-2">
              <span className="text-5xl font-extralight tracking-tight text-white">{plan.price}</span>
              {plan.note && <span className="text-sm text-zinc-500">{plan.note}</span>}
            </p>
            <ul className="mt-8 flex-1 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-sm text-zinc-300">
                  <span className="flex size-4 items-center justify-center rounded-full bg-blue-500/15 text-blue-400">
                    <CheckIcon className="size-3" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              to={plan.cta.to}
              className={`mt-10 rounded-full px-5 py-3 text-center text-sm font-medium transition ${
                plan.highlighted ? 'bg-white text-black hover:bg-zinc-200' : 'border border-white/15 text-white hover:bg-white/5'
              }`}
            >
              {plan.cta.label}
            </Link>
          </div>
        ))}
      </FramedGrid>
    </section>
  )
}

const questions = [
  {
    question: 'Do I need an API key?',
    answer: 'No. Patchy runs the official Claude Code, Codex or Grok command-line tool you are already logged into, so it uses your existing subscription.'
  },
  {
    question: 'Why do I need a Patchy account?',
    answer: 'Your account ties every question, answer and action to you, so your history is saved and you can look back at it on this website.'
  },
  {
    question: 'Do my screenshots leave my computer?',
    answer: 'Screenshots go only to the AI tool you picked, the same as if you pasted them in yourself. They are never uploaded to your Patchy account; only the text of your questions and answers is saved.'
  },
  {
    question: 'Can Patchy buy things for me?',
    answer: 'No. Patchy opens the right pages with your search filled in and asks before doing anything. You always do the final checkout and payment.'
  },
  {
    question: 'Which computers does it run on?',
    answer: 'Linux first (best on an X11 session), then Windows and macOS.'
  }
]

function Faq(): ReactElement {
  return (
    <section id="faq" className="scroll-mt-24 border-t border-line py-28">
      <SectionIntro title="Questions, answered" />
      <Reveal className="mx-auto mt-14 max-w-3xl divide-y divide-white/[0.08] border-y border-line px-6 sm:px-0">
        {questions.map((item) => (
          <details key={item.question} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[15px] font-medium text-white [&::-webkit-details-marker]:hidden">
              {item.question}
              <PlusIcon className="size-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-45" />
            </summary>
            <p className="mt-3 pr-10 text-sm leading-relaxed text-zinc-400">{item.answer}</p>
          </details>
        ))}
      </Reveal>
    </section>
  )
}

function FinalCta(): ReactElement {
  const { session } = useSession()
  return (
    <section className="border-y border-line">
      <Reveal className="mx-auto grid max-w-6xl border-x border-line lg:grid-cols-[1.6fr_1fr]">
        <div className="bg-[#0b0b0e] p-8 sm:p-14">
          <span className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-blue-300">
            <PenIcon />
          </span>
          <h2 className="mt-10 text-4xl font-light leading-[1.05] tracking-[-0.03em] text-white sm:text-5xl">
            Stop squinting.
            <br />
            Ask Patchy.
          </h2>
          <p className="mt-6 max-w-md text-zinc-400">Create your free account, open the desktop app and press Ctrl&nbsp;+&nbsp;Space. Your first lesson takes seconds.</p>
          <div className="mt-10 flex flex-wrap gap-3">
            {session ? <PrimaryButton to="/account">Go to your account</PrimaryButton> : <PrimaryButton to="/signup">Create free account</PrimaryButton>}
            {downloadUrl ? (
              <a href={downloadUrl} className="inline-flex items-center rounded-full border border-white/15 px-6 py-3 text-sm font-medium text-white transition hover:bg-white/5">
                Download Patchy
              </a>
            ) : (
              <SecondaryButton to="/#how">How it works</SecondaryButton>
            )}
          </div>
        </div>

        <div className="relative overflow-hidden bg-blue-600 p-8 sm:p-14">
          {/* Concentric rings, like a ripple from the buddy. */}
          <div aria-hidden="true" className="absolute -bottom-24 -right-24">
            {[160, 240, 320, 400].map((size) => (
              <span key={size} className="absolute rounded-full border border-white/20" style={{ width: size, height: size, right: -size / 2 + 120, bottom: -size / 2 + 120 }} />
            ))}
          </div>
          <span className="relative flex size-11 items-center justify-center rounded-full border border-white/30 text-white">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <h3 className="relative mt-24 text-3xl font-light tracking-tight text-white">Private by design</h3>
          <p className="relative mt-4 max-w-xs text-sm leading-relaxed text-blue-50/85">
            Screenshots never leave your computer except to the AI you chose. Patchy asks before it opens anything, and you always do the checkout.
          </p>
        </div>
      </Reveal>
    </section>
  )
}

export function Home(): ReactElement {
  // Arriving from another page with /#section: scroll once the section exists.
  useEffect(() => {
    const sectionId = window.location.hash.slice(1)
    if (sectionId && /^[a-z-]+$/.test(sectionId)) document.getElementById(sectionId)?.scrollIntoView()
  }, [])

  return (
    <>
      <Hero />
      <WorksWith />
      <HowItWorks />
      <Capabilities />
      <Metrics />
      <AskAnything />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  )
}
