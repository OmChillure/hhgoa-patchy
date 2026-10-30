import { useEffect, useState, type ReactElement } from 'react'
import { ProductScreen } from './ProductScreen'
import { Link } from '../lib/router'
import { Reveal, RevealWords } from './Reveal'

function AskVisual(): ReactElement {
  return (
    <div className="flex h-full flex-col justify-center gap-4 p-5">
      <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-300">
        {['Ctrl', '+', 'Space'].map((key) =>
          key === '+' ? (
            <span key={key} className="text-zinc-500">+</span>
          ) : (
            <kbd key={key} className="rounded-md border border-white/15 bg-white/10 px-2 py-1 shadow-[inset_0_-2px_0_rgba(0,0,0,0.4)]">
              {key}
            </kbd>
          )
        )}
      </div>
      <div className="rounded-xl border border-white/10 bg-black/60 px-3.5 py-2.5 text-[13px] text-white">
        What's this line on the chart?<span className="ml-0.5 inline-block h-3.5 w-px translate-y-0.5 animate-pulse bg-blue-300" />
      </div>
      <p className="text-[11px] text-zinc-400">or drag a box around just the part you mean</p>
    </div>
  )
}

function SeeVisual(): ReactElement {
  return (
    <div className="relative h-full p-4">
      <div className="h-full rounded-lg border border-white/10 bg-black/50">
        <div className="flex gap-1 border-b border-white/10 p-2">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1.5 rounded-full bg-white/20" />
          ))}
        </div>
        <div className="space-y-1.5 p-3">
          {[80, 55, 70, 40].map((width, index) => (
            <div key={index} className="h-1.5 rounded-full bg-white/10" style={{ width: `${width}%` }} />
          ))}
        </div>
      </div>
      <div className="absolute bottom-7 right-8 h-12 w-24 rounded-md border-2 border-dashed border-blue-300 bg-blue-400/10">
        <span className="absolute -top-5 left-0 rounded bg-blue-300 px-1.5 py-px text-[9px] font-semibold text-blue-950">Selected area</span>
      </div>
    </div>
  )
}

function ThinkVisual(): ReactElement {
  return (
    <div className="flex h-full flex-col justify-center gap-3 p-5">
      <div className="flex flex-wrap gap-1.5">
        {[
          { name: 'Claude Code', ready: true },
          { name: 'Codex', ready: true },
          { name: 'Grok', ready: false }
        ].map((provider) => (
          <span key={provider.name} className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[11px] text-zinc-200">
            <span className={`size-1.5 rounded-full ${provider.ready ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
            {provider.name}
          </span>
        ))}
      </div>
      <pre className="overflow-hidden rounded-lg border border-white/10 bg-black/60 p-3 font-mono text-[10px] leading-relaxed text-zinc-400">
        <span className="text-blue-300">"say"</span>: "That's support…",{'\n'}
        <span className="text-blue-300">"steps"</span>: [ circle, label ],{'\n'}
        <span className="text-blue-300">"actions"</span>: []
      </pre>
    </div>
  )
}

const steps = [
  {
    number: '01',
    title: 'Ask',
    label: 'ask',
    body: 'Press Ctrl + Space anywhere. Speak or type your question, or drag a box around the part of the screen you mean.',
    visual: AskVisual
  },
  {
    number: '02',
    title: 'See',
    label: 'capture',
    body: 'Patchy steps out of the way and takes a screenshot, plus your last few questions so follow-ups make sense.',
    visual: SeeVisual
  },
  {
    number: '03',
    title: 'Think',
    label: 'reason',
    body: 'The Claude Code, Codex or Grok login already on your computer reads the screen and plans what to say and draw.',
    visual: ThinkVisual
  },
  {
    number: '04',
    title: 'Teach',
    label: 'draw',
    body: 'Arrows, circles and labels appear step by step, right on your screen, while Patchy explains them out loud.',
    visual: ProductScreen
  }
]

const AUTO_ADVANCE_MS = 6000

function PlusCircle(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.3} aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 5v6M5 8h6" />
    </svg>
  )
}

/** The pipeline as a small node graph: your screen → Patchy → your AI → drawings on screen. */
function PipelineGraph(): ReactElement {
  const nodes = [
    { x: 40, y: 70, label: 'Screen' },
    { x: 150, y: 30, label: 'Patchy' },
    { x: 270, y: 80, label: 'Your AI' },
    { x: 380, y: 40, label: 'Overlay' }
  ]
  const path = `M ${nodes.map((node) => `${node.x} ${node.y}`).join(' L ')}`
  return (
    <svg viewBox="0 0 420 120" className="w-full" role="img" aria-label="Screen to Patchy to your AI to drawings on the screen">
      <path d={path} fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
      <path d={path} fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="4 8" className="motion-safe:animate-[dash_2s_linear_infinite]" />
      {nodes.map((node) => (
        <g key={node.label}>
          <circle cx={node.x} cy={node.y} r="14" fill="#3b82f6" fillOpacity="0.12" />
          <circle cx={node.x} cy={node.y} r="5" fill="#60a5fa" />
          <text x={node.x} y={node.y + 30} textAnchor="middle" fill="#a1a1aa" fontSize="11" fontFamily="Inter, sans-serif">
            {node.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function HowItWorks(): ReactElement {
  const [activeIndex, setActiveIndex] = useState(0)
  const [hasUserPicked, setHasUserPicked] = useState(false)

  // Walks through the steps on its own until the visitor picks one.
  useEffect(() => {
    if (hasUserPicked) return
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % steps.length), AUTO_ADVANCE_MS)
    return () => window.clearInterval(timer)
  }, [hasUserPicked])

  function pickStep(index: number): void {
    setHasUserPicked(true)
    setActiveIndex(index)
  }

  return (
    <section id="how" className="scroll-mt-24 border-t border-line pt-28">
      <div className="mx-auto flex max-w-3xl flex-col items-center px-6 text-center">
        <RevealWords text="How it works" className="text-5xl font-light tracking-[-0.03em] text-white sm:text-6xl" />
        <Reveal delayMs={150}>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            One hotkey, four steps. Patchy looks at what you're looking at, thinks with the AI you already have, and teaches by drawing.
          </p>
        </Reveal>
        <Reveal delayMs={250}>
          <Link to="/signup" className="mt-8 inline-block rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-zinc-200">
            Start for free
          </Link>
        </Reveal>
      </div>

      <div className="mt-20 border-y border-line">
        <Reveal className="mx-auto flex max-w-6xl flex-col border-x border-line bg-[#0b0b0e] lg:h-[620px] lg:flex-row">
          <div className="flex flex-col lg:flex-[1.55] lg:flex-row">
            {steps.map((step, index) => {
              const isActive = index === activeIndex
              const Visual = step.visual
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => pickStep(index)}
                  aria-expanded={isActive}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden border-b border-line text-left transition-[flex,background-color] duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] lg:border-b-0 lg:border-r ${
                    isActive ? 'bg-blue-600 lg:flex-[4]' : 'bg-transparent hover:bg-white/[0.03] lg:flex-[0.62]'
                  }`}
                >
                  {isActive ? (
                    <div className="flex h-full flex-col p-7">
                      <div className="flex items-start gap-3 text-white">
                        <span className="mt-2 text-2xl font-light">↗</span>
                        <span className="text-6xl font-extralight tracking-tight">{step.number}</span>
                      </div>
                      <h3 className="mt-6 text-xl font-medium text-white">{step.title}</h3>
                      <p className="mt-2 max-w-sm text-sm leading-relaxed text-blue-50/85">{step.body}</p>
                      <div className="mt-6 h-44 overflow-hidden rounded-xl bg-[#0a0d18] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.6)] ring-1 ring-white/10 lg:h-48 [&>div]:h-full [&>div]:rounded-none [&>div]:border-0 [&>div]:shadow-none">
                        <Visual />
                      </div>
                      <div className="mt-auto flex items-center gap-2 pt-6 text-sm font-medium text-white">
                        <PlusCircle />
                        {step.label}
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-between gap-4 px-5 py-5 lg:flex-col lg:items-stretch lg:py-7">
                      <div className="flex items-center gap-2 border-line text-zinc-300 lg:border-b lg:pb-4">
                        <span className="text-sm">↓</span>
                        <span className="text-2xl font-extralight tracking-tight">{step.number}</span>
                        <span className="ml-2 text-sm text-zinc-500 lg:hidden">{step.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500 transition-colors group-hover:text-zinc-300 lg:flex-col-reverse lg:items-start">
                        {step.label}
                        <PlusCircle />
                      </div>
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex flex-col p-8 lg:flex-1 lg:p-10">
            <div className="flex items-center gap-4 text-xs text-zinc-500">
              <span>Your screen</span>
              <span className="h-px flex-1 bg-gradient-to-r from-white/5 via-white/20 to-white/5" />
              <span>Your AI</span>
            </div>
            <p className="mt-10 text-4xl font-light leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl lg:mt-16">
              A teacher that draws right on your screen
            </p>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-zinc-400">
              No copy-pasting screenshots into a chat window. Patchy sees what you see and points at the answer.
            </p>
            <div className="mt-10 lg:mt-auto">
              <PipelineGraph />
              <p className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
                <span className="size-2 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
                Runs on your computer, with your own AI login
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
