import type { ReactElement } from 'react'

export function ComingSoonTab({ description, buildStep }: { description: string; buildStep: number }): ReactElement {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="max-w-sm rounded-2xl border border-dashed border-zinc-200 p-8 text-center">
        <p className="text-sm text-zinc-600">{description}</p>
        <p className="mt-3 text-xs font-medium uppercase tracking-wide text-violet-600">Arrives in build step {buildStep}</p>
      </div>
    </div>
  )
}
