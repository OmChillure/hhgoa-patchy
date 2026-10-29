import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactElement } from 'react'

export function Popup(): ReactElement {
  const [question, setQuestion] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // The window is reused: every time it's shown, start fresh with the cursor in the box.
  useEffect(() => {
    const resetForNewQuestion = (): void => {
      setQuestion('')
      inputRef.current?.focus()
    }
    window.addEventListener('focus', resetForNewQuestion)
    resetForNewQuestion()
    return () => window.removeEventListener('focus', resetForNewQuestion)
  }, [])

  function submit(formEvent: FormEvent): void {
    formEvent.preventDefault()
    if (!question.trim()) return
    void window.patchy.submitAskPopup(question)
  }

  function closeOnEscape(keyEvent: KeyboardEvent): void {
    if (keyEvent.key === 'Escape') void window.patchy.closeAskPopup()
  }

  return (
    <div className="flex h-full items-center p-3">
      <form
        onSubmit={submit}
        className="flex h-[60px] w-full items-center gap-3 rounded-2xl bg-white px-4 shadow-xl ring-1 ring-zinc-200"
      >
        <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-600">
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-white" />
        </span>
        <input
          ref={inputRef}
          value={question}
          onChange={(inputEvent) => setQuestion(inputEvent.target.value)}
          onKeyDown={closeOnEscape}
          placeholder="Ask about your screen…"
          className="h-full flex-1 bg-transparent text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400"
        />
        <span className="shrink-0 text-xs text-zinc-400">Enter to ask · Esc to close</span>
      </form>
    </div>
  )
}
