import { describe, expect, it } from 'vitest'
import { parseReplyText, toPatchyReply } from './reply-schema'

describe('reply-schema', () => {
  it('parses pure JSON', () => {
    const raw = JSON.stringify({
      say: 'Here is the answer.',
      steps: [
        {
          say: 'Notice this circle',
          shapes: [
            { kind: 'circle', points: [[100, 200]], radius: 25, text: 'Target', color: 'violet' }
          ]
        }
      ]
    })
    const parsed = parseReplyText(raw)
    expect(parsed).not.toBeNull()
    expect(parsed?.say).toBe('Here is the answer.')
    expect(parsed?.steps.length).toBe(1)
    expect(parsed?.steps[0].shapes[0].kind).toBe('circle')
  })

  it('parses markdown code fenced JSON', () => {
    const raw = '```json\n{"say": "Fenced reply", "steps": []}\n```'
    const parsed = parseReplyText(raw)
    expect(parsed?.say).toBe('Fenced reply')
    expect(parsed?.steps).toEqual([])
  })

  it('extracts JSON when surrounded by conversational chatter', () => {
    const raw = 'Sure thing! Here is what I found on your screen:\n{"say": "Chatter reply", "steps": []}\nHope that helps you out!'
    const parsed = parseReplyText(raw)
    expect(parsed?.say).toBe('Chatter reply')
  })

  it('drops malformed shapes but preserves valid ones', () => {
    const reply = toPatchyReply({
      say: 'Testing shapes',
      steps: [
        {
          say: 'Step with mixed shapes',
          shapes: [
            { kind: 'circle', points: [[10, 20]], radius: 15, text: null, color: 'violet' },
            { kind: 'unknown_kind', points: [[0, 0]], radius: null, text: null, color: 'violet' }, // invalid kind
            { kind: 'arrow', points: [], radius: null, text: null, color: 'violet' } // missing points
          ]
        }
      ]
    })
    expect(reply).not.toBeNull()
    expect(reply?.steps[0].shapes.length).toBe(1)
    expect(reply?.steps[0].shapes[0].kind).toBe('circle')
  })

  it('trims steps when more than MAX_STEPS (6)', () => {
    const manySteps = Array.from({ length: 10 }, (_, i) => ({
      say: `Step ${i + 1}`,
      shapes: []
    }))
    const reply = toPatchyReply({
      say: 'Many steps',
      steps: manySteps
    })
    expect(reply?.steps.length).toBe(6)
  })
})
