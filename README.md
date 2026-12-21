<p align="center">
  <img src="resources/icon.png" alt="Patchy" width="96" />
</p>

<h1 align="center">Patchy</h1>

<p align="center">
  A desktop AI buddy that sees your screen, listens, talks back, and <b>draws on your screen</b> to teach.
</p>

---

Patchy runs in the system tray and lives as a small buddy next to your mouse cursor. Ask it about anything you're
looking at, like a trading chart, a paused YouTube lesson, code, an error, a settings page or a spreadsheet. It
answers out loud and draws arrows, circles, boxes, labels and highlights right on top of your screen, like a
teacher at a whiteboard.

<!-- Demo GIF goes here -->

## Features

- **Drawn lessons.** Step-by-step drawings that animate in while each step is explained: arrows, lines, circles,
  boxes, highlights, labels, traced paths, and a pointer the buddy flies to.
- **Guide mode.** Say "guide me" or "how do I…" and Patchy walks you through a task one step at a time. It boxes
  the exact button or field to use next, watches the screen for changes, then looks again and gives the next step.
  You do every click; Patchy only points.
- **Actions.** For trips, food and more, Patchy proposes a workflow (flight, train, hotel or food searches, a plan,
  a drafted message) and opens pre-filled browser tabs after you approve it. You always do the final checkout.
- **Ask about an area.** Press `Ctrl+Space`, type or speak a question, and drag to select part of the screen.
- **Voice input.** Dictate questions with Wispr Flow speech-to-text, with Groq Whisper as the fallback.
- **Bring your own subscription.** Patchy runs the AI CLIs you're already logged into (Claude Code, Codex, Grok),
  or the Anthropic API with your own key. No tokens are read or copied from the CLIs.
- **Everything is recorded.** Every question, reply, action and log line shows up in the dashboard tabs
  (Home, Conversations, Actions, Logs, Providers, Settings, Plan).
- **Guide Graph (optional).** Finished guides are saved as paths in TigerGraph, so the next person asking a similar
  question gets a hint and a "Step 2 of ~4" progress count.
- **Accounts and Pro plan (optional).** Supabase email sign-in shared with the website, and Patchy Pro license keys
  through Dodo Payments.

## How it works

1. You ask a question (typed, spoken, or about a selected area).
2. Patchy hides the buddy, takes a screenshot, and sends it to the active provider with the question and the
   recent conversation.
3. The provider returns one JSON object matching a shared schema: what to say, the drawing steps, and any
   proposed actions. Malformed parts are dropped instead of failing the whole answer.
4. Patchy speaks the reply, animates the drawings in sync, and puts any actions on an approval card.

To keep it fast, Patchy starts the next Claude Code process ahead of time, which cut a guide step from about
8.6 s to 5.5 s.

## Tech stack

- **Electron** with **electron-vite**, TypeScript in strict mode
- **React 19** and **Tailwind CSS v4** for the dashboard, overlay and ask box
- **Providers:** Claude Code CLI, Anthropic API, Codex CLI, Grok CLI
- **Voice:** Wispr Flow API, Groq Whisper
- **Supabase** (accounts and request history, with row level security), **TigerGraph** (Guide Graph),
  **Dodo Payments** (Pro license keys)
- **electron-builder** for Linux AppImage / .deb and Windows installers

## Getting started

Requirements: Node.js and at least one AI provider, which is any of:

- [Claude Code](https://claude.ai/code) (`claude auth login`)
- [Codex CLI](https://github.com/openai/codex) (`codex login`)
- Grok CLI (`grok login`)
- an `ANTHROPIC_API_KEY`

```bash
git clone https://github.com/OmChillure/hhgoa-patchy.git
cd hhgoa-patchy
npm install
cp .env.example .env   # optional: voice, accounts, Guide Graph
npm run dev
```

Other scripts:

```bash
npm run typecheck   # main/preload and renderer projects
npm run build       # production bundle in out/
npm run dist        # packaged app with electron-builder
```

The Providers tab shows which CLIs were found and whether you're logged in, and its Install / Login buttons open
your terminal with the official command.

Everything in `.env` is optional. Without it, Patchy works with typed questions and your logged-in CLIs.

## Platform support

Patchy is built Linux-first:

- **Linux (X11):** full support. Use the "Ubuntu on Xorg" session for the buddy that follows your cursor.
- **Linux (Wayland):** runs through XWayland in docked mode, where the buddy sits in the bottom-right corner.
  Drawing still works.
- **Windows:** builds with `npm run dist:win`.
- **macOS:** planned (needs Screen Recording, Microphone and Accessibility permissions).

## Shortcuts

| Key | What it does |
|---|---|
| `Ctrl+Space` | Open the ask box; during a guide, go to the next step; while thinking, stop |
| `Esc` | Stop and clear the drawings |
| `Enter` | Send the question, or run the actions on the approval card |

## Privacy

- Screenshots and thumbnails never leave your computer except in the request to the provider you picked.
- API keys stay in the main process and are never bundled into the app.
- Patchy never reads the AI CLIs' login tokens. It only runs the official CLIs.
- Patchy never handles card details or payments for orders. It only gets you to the seller's own page.

## Credits

Built in 24 hours at a hackathon by [Om Chillure](https://github.com/OmChillure) and
Rishikesh Jadhav.

Inspired by [Clicky](https://github.com/farzaa/clicky) by Farza (MIT). All code here is written from scratch.
