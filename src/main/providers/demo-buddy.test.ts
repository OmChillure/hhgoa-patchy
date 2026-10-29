import { describe, expect, it } from 'vitest'
import { demoBuddyProvider } from './demo-buddy'

describe('demoBuddyProvider', () => {
  it('detects as always installed and logged in without subscription', async () => {
    const status = await demoBuddyProvider.detect()
    expect(status.installed).toBe(true)
    expect(status.loggedIn).toBe(true)
  })

  it('answers chart questions with drawing lines and shapes', async () => {
    const reply = await demoBuddyProvider.ask({
      systemPrompt: 'prompt',
      userText: 'Explain the support and resistance on this chart',
      timeoutMs: 5000
    })
    expect(reply.say).toContain('Support')
    expect(reply.steps.length).toBeGreaterThan(0)
    expect(reply.steps[0].shapes.length).toBeGreaterThan(0)
  })

  it('answers coding questions with code bounding boxes', async () => {
    const reply = await demoBuddyProvider.ask({
      systemPrompt: 'prompt',
      userText: 'Where is the bug in this function?',
      timeoutMs: 5000
    })
    expect(reply.say).toBeTruthy()
    expect(reply.steps.some((s) => s.shapes.some((sh) => sh.kind === 'box'))).toBe(true)
  })
})

