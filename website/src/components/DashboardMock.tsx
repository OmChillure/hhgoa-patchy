import type { ReactElement, ReactNode } from 'react'

// A picture of the Patchy desktop window: what you see after signing in. All data here is sample data.

function Panel({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }): ReactElement {
  return (
    <div className={`rounded-xl border border-white/[0.07] bg-white/[0.025] ${className}`}>
      <div className="flex items-center justify-between px-4 pt-3.5">
        <h4 className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">{title}</h4>
        {aside}
      </div>
      <div className="p-4 pt-3">{children}</div>
    </div>
  )
}

const tabs = [
  { label: 'Home', count: 0, active: true },
  { label: 'Conversations', count: 14 },
  { label: 'Actions', count: 3 },
  { label: 'Logs', count: 0 },
  { label: 'Providers', count: 0 },
  { label: 'Plan', count: 0 },
  { label: 'Settings', count: 0 }
]

const conversations = [
  { question: 'What is this line the price keeps bouncing off?', reply: "That's support. I circled the three bounces.", provider: 'Claude Code', time: '5.2s', drew: 3 },
  { question: 'Why is this test failing?', reply: 'The mock returns a string, the test expects a number. Line 42.', provider: 'Codex', time: '7.8s', drew: 2 },
  { question: 'Plan Pune to Goa this Saturday', reply: "I've lined up flights, trains and a hotel search.", provider: 'Claude Code', time: '6.1s', drew: 0 }
]

const pendingActions = ['Flights Pune → Goa, Sat 31 Oct', 'Hotels in Goa, 31 Oct – 2 Nov', 'Swiggy: dinner near Baga Beach']

export function DashboardMock(): ReactElement {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c0d11] shadow-[0_40px_140px_-30px_rgba(37,99,235,0.45)]">
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="size-2.5 rounded-full bg-white/10" />
        ))}
        <span className="mx-auto text-xs text-zinc-500">Patchy</span>
      </div>

      <div className="grid text-left md:grid-cols-[190px_1fr] lg:grid-cols-[190px_1fr_260px]">
        <aside className="hidden flex-col gap-0.5 border-r border-white/[0.07] p-3 md:flex">
          <div className="mb-4 flex items-center gap-2 px-2 pt-1">
            <span className="relative flex size-6 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-700">
              <span className="absolute right-1 top-1 size-1.5 rounded-full bg-white" />
            </span>
            <span className="text-sm font-semibold text-white">Patchy</span>
          </div>
          {tabs.map((tab) => (
            <div
              key={tab.label}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13px] ${
                tab.active ? 'bg-white/[0.07] text-white' : 'text-zinc-500'
              }`}
            >
              {tab.label}
              {tab.count > 0 && <span className="rounded-full bg-blue-500/15 px-1.5 text-[10px] text-blue-300">{tab.count}</span>}
            </div>
          ))}
          <div className="mt-auto rounded-lg border border-white/[0.07] px-3 py-2.5">
            <div className="truncate text-[11px] text-zinc-300">you@example.com</div>
            <div className="mt-1 text-[10px] text-zinc-500">Account · Sign out</div>
          </div>
        </aside>

        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3 rounded-xl border border-blue-500/25 bg-gradient-to-r from-blue-600/15 to-transparent px-4 py-3.5">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-blue-400 opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-blue-500" />
            </span>
            <span className="text-sm font-medium text-white">Patchy is running</span>
            <span className="ml-auto hidden rounded-md border border-white/10 px-2 py-0.5 font-mono text-[10px] text-zinc-400 sm:block">Ctrl + Space</span>
          </div>

          <Panel title="Recent conversations" aside={<span className="text-[11px] text-zinc-500">View all →</span>}>
            <ul className="space-y-2.5">
              {conversations.map((conversation) => (
                <li key={conversation.question} className="rounded-lg bg-black/30 px-3.5 py-3">
                  <p className="truncate text-[13px] text-white">{conversation.question}</p>
                  <p className="mt-1 truncate text-xs text-zinc-400">{conversation.reply}</p>
                  <p className="mt-2 flex gap-3 text-[10px] text-zinc-500">
                    <span className="text-blue-300">{conversation.provider}</span>
                    <span>{conversation.time}</span>
                    {conversation.drew > 0 && <span>{conversation.drew} drawings</span>}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="hidden flex-col gap-3 border-l border-white/[0.07] p-4 lg:flex">
          <Panel title="Patchy wants to" aside={<span className="rounded-full bg-amber-400/15 px-1.5 text-[10px] text-amber-200">3</span>}>
            <ul className="space-y-2">
              {pendingActions.map((action) => (
                <li key={action} className="flex items-start gap-2 text-xs text-zinc-300">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-blue-400" />
                  {action}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <span className="flex-1 rounded-lg bg-white py-1.5 text-center text-[11px] font-medium text-black">Run all</span>
              <span className="flex-1 rounded-lg border border-white/10 py-1.5 text-center text-[11px] text-zinc-400">Cancel</span>
            </div>
          </Panel>
          <Panel title="Providers">
            <ul className="space-y-2.5">
              {[
                { name: 'Claude Code', status: 'Ready', ready: true },
                { name: 'Codex', status: 'Ready', ready: true },
                { name: 'Grok', status: 'Not installed', ready: false }
              ].map((provider) => (
                <li key={provider.name} className="flex items-center justify-between text-xs">
                  <span className="text-zinc-300">{provider.name}</span>
                  <span className={`flex items-center gap-1.5 ${provider.ready ? 'text-emerald-300' : 'text-zinc-500'}`}>
                    <span className={`size-1.5 rounded-full ${provider.ready ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                    {provider.status}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Today">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-2xl font-light text-white">14</div>
                <div className="text-[10px] text-zinc-500">questions</div>
              </div>
              <div>
                <div className="text-2xl font-light text-white">6</div>
                <div className="text-[10px] text-zinc-500">lessons drawn</div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
