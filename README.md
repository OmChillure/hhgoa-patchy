# Patchy 👾

> A general-purpose desktop AI buddy that sees your screen, listens, talks back, **draws on your screen to teach**, and takes actions (planning trips, opening pre-filled food & flight tabs).

*Inspired by Clicky by Farza ([github.com/farzaa/clicky](https://github.com/farzaa/clicky), MIT). All code in Patchy is written from scratch.*

---

## ✨ Features

- **Lives by your mouse cursor:** A friendly, responsive desktop buddy follows your cursor or docks smoothly in the corner.
- **Draws on your screen:** Draws step-by-step arrows, circles, boxes, lines, and highlights directly over your active apps, trading charts, code, or paused videos to explain concepts like a teacher at a whiteboard.
- **Bring Your Own Subscription (BYOS):** Connects to the local official AI CLIs you already use (**Claude Code**, **Codex**, or **Grok**). Zero API keys required to answer questions; Patchy never reads, copies, or sends your token files.
- **Action Execution:** Proposes actions like opening pre-filled tabs for travel (Google Flights, Skyscanner, ixigo Trains, redBus) or food (Swiggy, Zomato) and renders interactive itineraries in the **Actions** tab with one-click approval.
- **Voice Input & Output:** Speech-to-text with Wispr Flow / ElevenLabs Scribe, and spoken audio feedback using ElevenLabs or native OS voices.
- **Patchy Pro (Dodo Payments):** Seamless license activation and test checkout for unlimited drawing lessons and premium voice features.
- **Privacy First:** Your screen is only captured at the exact moment you ask a question. Nothing runs or streams in the background.

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v20+ or v24 recommended)
- **npm**
- At least one logged-in AI CLI:
  - Claude Code: `claude auth login`
  - OpenAI Codex: `codex login`
  - Grok: `grok login`

### Installation

```bash
git clone https://github.com/OmChillure/hhgoa-patchy.git
cd hhgoa-patchy
npm install
```

### Running in Development

```bash
npm run dev
```

> **Platform Notes:**
> - **Windows:** Fully supported out of the box with DPI scaling, `.cmd` CLI shims, and PowerShell terminals.
> - **Linux (Ubuntu):** We strongly recommend the **Ubuntu on Xorg** session for full cursor tracking and overlay click-through. Under Wayland, Patchy runs via XWayland with PipeWire screen capture.

### Unit Tests & Typecheck

```bash
npm test            # Runs Vitest unit tests (<1s)
npm run typecheck   # Typecheck node & renderer projects
```

---

## ⌨️ How to Use

1. Start Patchy (`npm run dev`). The dashboard will appear and Patchy will initialize in your system tray.
2. Press **`Ctrl+Space`** anywhere on your desktop to activate Patchy and ask about what you're looking at.
3. Patchy captures your screen, reasons with your selected AI model, and speaks while drawing helpful annotations over your target window.
4. Press **`Escape`** at any time to clear drawings and stop lessons.
5. Review all turns, proposed actions, and live execution events in the Patchy Dashboard:
   - **Home:** Ask questions without hotkeys, see active provider status.
   - **Conversations:** History of questions, screenshots, and replies.
   - **Actions:** Review and approve pre-filled tabs and trip itineraries.
   - **Logs:** Live stream of system events and diagnostic logs.
   - **Providers:** View detected CLIs, install, and switch active provider.
   - **Plan:** Upgrade to Patchy Pro via Dodo Payments or activate your license key.
   - **Settings:** Voice provider keys, buddy size/colors, location, and mic test.

---

## 🎬 2-Minute Demo Script

1. **Trading Chart Analysis:**
   - Open a trading chart (e.g. TradingView).
   - Press `Ctrl+Space` and ask: *"Where are the key support and resistance levels on this chart?"*
   - Patchy highlights the swing points, draws green support and red resistance lines, and explains price bounces.
2. **Paused Coding Video:**
   - Open a paused YouTube tutorial with confusing syntax or an error.
   - Press `Ctrl+Space` and ask: *"Explain what this block of code is doing and where the bug is."*
   - Patchy circles the faulty line and explains the fix.
3. **Trip Planning & Actions:**
   - Press `Ctrl+Space` and say: *"Plan a 3-day trip to Goa for Saturday and find me biryani tonight."*
   - Patchy draws an itinerary and files proposed actions in the **Actions** tab.
   - Open the **Actions** tab, click **Approve & Open**, and watch pre-filled tabs open across Swiggy and Google Flights.

---

## 💡 Pitch

- **The Problem:** AI assistants live in separate browser tabs, completely blind to your desktop context. You are constantly copying and pasting screenshots and code.
- **The Solution:** Patchy is an ambient desktop partner that can point, circle, and draw directly over your screen to explain anything, while bringing real-world actionability right to your desktop.
- **The Edge:**
  - **Draws to teach:** Visual explanations on top of your actual apps.
  - **Zero API markup:** Uses the AI tools you already pay for via local CLIs.
  - **Action-oriented:** Bridges the gap between advice and execution.

---

## 📄 License

MIT License.
Inspired by Clicky by Farza.
