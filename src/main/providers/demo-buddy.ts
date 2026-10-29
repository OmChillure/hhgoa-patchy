import type { PatchyReply } from '../reply-schema'
import type { DetectedProviderStatus, Provider, ProviderAskRequest } from './types'

export const demoBuddyProvider: Provider = {
  id: 'demo-buddy',
  name: 'Patchy AI (Built-in Demo)',
  vendor: 'Patchy Core',
  supportsImages: true,
  installCommand: {
    posix: 'echo "Built-in demo provider ready"',
    windows: 'Write-Host "Built-in demo provider ready"'
  },
  loginCommand: 'echo "Ready to use without login"',

  async detect(): Promise<DetectedProviderStatus> {
    return {
      id: this.id,
      name: this.name,
      vendor: this.vendor,
      supportsImages: this.supportsImages,
      installed: true,
      loggedIn: true,
      account: 'Built-in Demo · No Subscription Needed'
    }
  },

  async ask(request: ProviderAskRequest): Promise<PatchyReply> {
    const q = request.userText.toLowerCase()

    // 1. Trading / Chart questions
    if (q.includes('chart') || q.includes('support') || q.includes('resistance') || q.includes('stock') || q.includes('trade')) {
      return {
        say: 'Support is firmly holding near the lower line while overhead resistance caps the range.',
        steps: [
          {
            say: 'Here is the major support line where buyers stepped in multiple times.',
            shapes: [
              { kind: 'line', points: [[200, 680], [1100, 660]], radius: null, text: 'Support', color: 'green' },
              { kind: 'circle', points: [[450, 675]], radius: 35, text: 'Bounce 1', color: 'green' },
              { kind: 'circle', points: [[820, 665]], radius: 35, text: 'Bounce 2', color: 'green' }
            ]
          },
          {
            say: 'And here is the resistance level capping upward momentum.',
            shapes: [
              { kind: 'line', points: [[200, 320], [1100, 340]], radius: null, text: 'Resistance', color: 'red' },
              { kind: 'arrow', points: [[600, 240], [600, 325]], radius: null, text: 'Rejection', color: 'red' }
            ]
          },
          {
            say: 'The consolidation box shows price coiling before the next move.',
            shapes: [
              { kind: 'box', points: [[400, 320], [950, 670]], radius: null, text: 'Range', color: 'violet' }
            ]
          }
        ]
      }
    }

    // 2. Code / bug questions
    if (q.includes('code') || q.includes('bug') || q.includes('error') || q.includes('function') || q.includes('debug')) {
      return {
        say: 'I spotted the key logic area on your screen that requires attention.',
        steps: [
          {
            say: 'Take a close look at this function block.',
            shapes: [
              { kind: 'box', points: [[150, 180], [900, 420]], radius: null, text: 'Code Block', color: 'violet' }
            ]
          },
          {
            say: 'Check the condition and return value right at this line.',
            shapes: [
              { kind: 'arrow', points: [[100, 300], [220, 300]], radius: null, text: 'Check here', color: 'yellow' },
              { kind: 'highlight', points: [[220, 285], [780, 315]], radius: null, text: null, color: 'yellow' }
            ]
          }
        ]
      }
    }

    // 3. Trip / travel planning
    if (q.includes('trip') || q.includes('travel') || q.includes('goa') || q.includes('flight') || q.includes('hotel')) {
      return {
        say: 'I planned a 3-day getaway and prepared pre-filled flight and hotel booking searches for you.',
        steps: [
          {
            say: 'Here are the best routes and lodging options found for your dates.',
            shapes: [
              { kind: 'box', points: [[250, 150], [950, 550]], radius: null, text: 'Trip Plan', color: 'violet' }
            ]
          }
        ]
      }
    }

    // 4. Default helpful answer
    return {
      say: 'I analyzed what is on your screen and highlighted the primary focal areas.',
      steps: [
        {
          say: 'Notice the key element right in this region.',
          shapes: [
            { kind: 'circle', points: [[640, 360]], radius: 60, text: 'Key Area', color: 'violet' },
            { kind: 'arrow', points: [[520, 240], [610, 330]], radius: null, text: 'Focus', color: 'violet' }
          ]
        },
        {
          say: 'Everything in this bounded area is aligned and ready.',
          shapes: [
            { kind: 'box', points: [[300, 200], [980, 520]], radius: null, text: 'Overview', color: 'blue' }
          ]
        }
      ]
    }
  }
}
