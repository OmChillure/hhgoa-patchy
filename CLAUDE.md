# Patchy

A general-purpose desktop AI buddy. It runs in the background (system tray) and lives as a small buddy next to
your mouse cursor. It sees your screen, listens, talks back, and **draws on your screen** to teach: arrows, circles,
boxes, labels, highlights. Ask it about anything you're looking at: a trading chart, a paused YouTube lesson,
code, an error, a settings page, a spreadsheet.

Beyond explaining, Patchy can **do things** (actions):
- **Draw a lesson:** step-by-step drawings on screen, spoken out loud as they appear, like a teacher at a whiteboard.
- **Plan and open tabs:** for trips, food and more, opens browser tabs with searches pre-filled: flights, trains,
  buses, hotels, Swiggy, Zomato. You do the final checkout.

**Bring your own subscription:** Patchy uses the AI CLIs already logged in on your machine (Claude Code, Codex,
Grok), so there are no API keys to paste.

Every turn, log line and action is recorded and shown in tabs in the Patchy desktop window.

Inspired by Clicky by Farza (github.com/farzaa/clicky, MIT). All code here is written from scratch.
Built in 24 hours for a hackathon. **Platform priority: Linux first, then Windows, then macOS.**
Every feature must work on Linux (X11) before Windows/macOS work starts; keep platform-specific code in small
`platform/` helpers so the later ports are just new branches, not rewrites.

## Stack

- **Electron** built with **electron-vite**: TypeScript everywhere, Vite for the renderer.
- **React + Tailwind CSS v4** (`@tailwindcss/vite`) for the UI. **Light theme**: white backgrounds, zinc text,
  one accent color (violet). Clean, lots of whitespace, rounded-xl cards, subtle borders/shadows.
- **Providers** run as child processes (`child_process.spawn`) from the main process. See "Providers".
- **Voice:** Wispr Flow API for speech-to-text (ElevenLabs Scribe as fallback), ElevenLabs or the OS voice for
  text-to-speech. See "Voice".
- **Dodo Payments** for Patchy Pro (license keys). See "Payments".
- `electron-builder` for packages: Linux AppImage + .deb first, then Windows NSIS installer, then macOS .dmg.

## Folder layout

```
electron.vite.config.ts
src/main/
  index.ts              app start, tray, windows, global hotkey, IPC wiring
  windows.ts            dashboard window + shared helpers (secure webPreferences, page loading, console -> Logs)
  buddy.ts              buddy overlay window, cursor polling (~60fps), buddy state/mode, show/hide
  ask-popup.ts          full-screen ask layer: question box + drag or double-click to select an area (Ctrl+Space / tray)
  hotkey.ts             Ctrl+Space: start when idle, stop whatever is happening otherwise (user's choice)
  capture.ts            screenshot via desktopCapturer (buddy hidden during capture), JPEG + thumbnail
  events.ts             event log: in-memory list + events.jsonl in userData, broadcasts to the dashboard
  turn.ts               one Patchy turn: question + screenshot -> provider -> parsed reply -> speak/draw/actions
  reply-schema.ts       JSON schema + TypeScript types for the provider reply
  ipc.ts                all ipcMain handlers
  settings.ts           settings.json in userData (active provider, ...)
  providers/
    types.ts            Provider interface
    registry.ts         all providers, cached parallel detection
    find-binary.ts      finds CLIs on PATH and common install folders (nvm, ~/.local/bin, %APPDATA%\npm)
    run-cli.ts          spawn helper: stdin prompt, timeout, scratch cwd, Windows .cmd handling
    claude-cli.ts       `claude -p` (Claude Code subscription)
    codex-cli.ts        `codex exec` (ChatGPT subscription)
    grok-cli.ts         `grok` (text only: the CLI has no image input)
  platform/
    session.ts          X11 / Wayland / Windows / macOS detection
    terminal.ts         opens the user's terminal running a command (install / login)
  actions/
    open-tabs.ts        shell.openExternal for each URL
    site-urls.ts        registry of supported sites; builds pre-filled search URLs (travel, food, ...)
  voice/
    types.ts            SpeechToText and TextToSpeech interfaces
    stt-wispr.ts        Wispr Flow API (primary)
    stt-elevenlabs.ts   ElevenLabs Scribe (fallback)
    tts.ts              ElevenLabs voice, falls back to the OS voice
  payments/
    license.ts          Dodo Payments license activate/validate, caches Pro status
    plan.ts             free vs Pro limits
src/preload/index.ts    contextBridge: typed `window.patchy` API
src/renderer/
  dashboard.html + src/dashboard/   the main window (tabs)
  overlay.html + src/overlay/       transparent full-screen buddy (+ drawing canvas in step 5)
  popup.html + src/popup/           the "Ask about my screen" box
```

## The two windows

### 1. Buddy overlay (always there)
- One frameless, transparent, full-screen window on the primary display: `alwaysOnTop` (level `screen-saver`),
  `focusable: false`, `skipTaskbar: true`, `setIgnoreMouseEvents(true, { forward: true })`, visible on all workspaces.
- The buddy is a small dot/character offset ~20px from the cursor. Main polls `screen.getCursorScreenPoint()`
  every ~16ms and sends positions to the overlay; the overlay eases toward them so movement looks smooth.
- Buddy states: `idle` (small dot), `listening` (pulse + mic waveform), `thinking` (spinner),
  `speaking` (speech bubble with the reply text), `drawing`.
- The same overlay hosts the drawing canvas and the hidden screen-capture video element.

### 2. Dashboard (opened from the tray icon or hotkey)
A normal window with a left tab bar. Tabs:
- **Home:** current status, active provider, a text box to ask Patchy without voice, last reply.
- **Conversations:** every turn: question, screenshot thumbnail, reply, provider, duration.
- **Actions:** every action Patchy proposed or ran (drawings, tabs opened, itineraries) with status
  (`proposed`, `approved`, `done`, `failed`, `rejected`). Actions that touch things outside Patchy wait here
  for an Approve / Reject click (also shown as a small prompt near the buddy).
- **Logs:** live stream of every event (provider spawned, stdout/stderr summary, timings, errors), filter by level.
- **Providers:** detected CLIs with installed / logged-in status, pick the active one, "Test" button.
- **Settings:** hotkey, voice provider + keys (Wispr, ElevenLabs), buddy size/color.
- **Plan:** Free vs Pro, "Upgrade" button (opens Dodo checkout in the browser), license key box, current status.

Closing the dashboard hides it; Patchy keeps running in the tray. Quit from the tray menu.

## Events (feeds Logs, Actions, Conversations)

```ts
type PatchyEvent = {
  id: string; time: string;
  kind: "log" | "turn" | "action";
  level: "debug" | "info" | "warn" | "error";
  title: string;
  detail?: unknown;          // turn data, action payload, error message...
  status?: "proposed" | "approved" | "done" | "failed" | "rejected";
};
```
All events go through `events.ts`: appended to memory + `events.jsonl` in `app.getPath("userData")`,
then broadcast on IPC `events:new`. The dashboard loads history on open with `events:list`.
Never log secrets or full screenshots (store screenshot paths, show thumbnails).

## Providers (bring your own subscription)

Same rule as fleet-host `chat_cli.rs`: **Patchy runs the official, unmodified CLI that the user already logged
into. Patchy never reads, copies or sends the CLI's token files.** Detection uses each CLI's own status command
(`claude auth status --json`, `codex login status`); Grok has none, so only the existence of `~/.grok/auth.json` is
checked (never opened). Ollama is out of scope.

- **claude-cli** (tested, ~4-8s): `claude -p --input-format stream-json --output-format stream-json --verbose
  --json-schema <schema> --system-prompt <prompt> --tools "" --no-session-persistence --permission-mode dontAsk`.
  One user message on stdin with an image block (base64) + text. The `result` line has `structured_output`.
- **codex-cli:** `codex exec --skip-git-repo-check -s read-only -C <tmp> -i <screenshot> --output-schema <file>
  --output-last-message <file> -`, prompt on stdin (system prompt prepended: no flag for it). The schema must be
  strict-compatible: every property required, `additionalProperties: false`.
- **grok-cli:** fleet `grok_argv` flags: `--prompt-file <file> --output-format plain --permission-mode dontAsk
  --max-turns 1`. Reply JSON is parsed from the text; plain text falls back to `say`.
- Install / login buttons open the user's terminal (`platform/terminal.ts`) running the official command:
  `curl -fsSL https://claude.ai/install.sh | bash` / `claude auth login`, `npm install -g @openai/codex` /
  `codex login`, `curl -fsSL https://x.ai/cli/install.sh | bash` / `grok login` (PowerShell variants on Windows).

Cross-platform spawning: Windows npm CLIs are `.cmd` shims, spawned with `shell: true`. Prompts go on stdin or in a
file, never argv (Windows argv limit ~8k). Every spawn has a timeout (120s). The CLI's own folder is prepended to
PATH so Node-based CLIs find `node` when Patchy is launched from the app menu.

Each CLI start adds a few seconds of latency. Show the `thinking` state immediately so it feels responsive.

Note: this runs the user's own subscription on their own machine for personal use. If Patchy is ever distributed
as a product, check each provider's terms for third-party use.

## Reply format (all providers return this JSON)

CLI providers can't call custom tools, so every provider returns one JSON object matching `reply-schema.ts`:

```json
{
  "say": "This line is support. Price bounced off it three times.",
  "steps": [
    {
      "say": "This line is support.",
      "shapes": [
        { "type": "line", "from": [120, 610], "to": [980, 590], "color": "green" },
        { "type": "circle", "center": [340, 605], "radius": 30, "color": "yellow" },
        { "type": "label", "at": [990, 580], "text": "Support" }
      ]
    }
  ],
  "actions": [
    { "type": "open_tabs", "reason": "Ticket searches for your trip",
      "searches": [{ "site": "google_flights", "from": "Pune", "to": "Goa", "date": "2026-11-15", "passengers": 2 }] },
    { "type": "show_itinerary", "title": "Goa, 3 days", "days": [{ "day": 1, "items": ["..."] }] }
  ]
}
```
- `steps` and `actions` are optional. Parse defensively: strip code fences, validate against the schema,
  and on failure just speak the raw text and log a warning.
- The prompt always includes the screenshot's width/height so coordinates can be scaled to real screen pixels.

## Drawing lessons

- Shape types: `arrow`, `line`, `circle`, `box`, `highlight` (translucent rectangle), `label`, `pointer`
  (the buddy flies there), `path` (list of points, e.g. tracing a trend).
- Steps play in order: shapes animate in (stroke drawing) while that step's `say` is spoken; next step starts when
  speech ends. Shapes stay until the lesson ends, then fade. `Esc` or a new question clears them.
- Coordinates are close but not pixel-perfect: the system prompt asks for generous circles/boxes/highlights.
- Videos: drawings are static, so Patchy asks the user to pause the video first.
- Trading: Patchy explains what's on the chart for learning; it does not give buy/sell advice.

## Plan and open tabs (travel, food, ...)

- **No third-party APIs.** These sites have no public ordering/booking APIs, so Patchy opens normal browser tabs
  with searches pre-filled, then uses screen reading (screenshot + model) to compare results and point at the best
  option. Form-filling via browser automation (Playwright) is a post-hackathon idea.
- The model never invents URLs. It returns structured **searches** and `site-urls.ts` builds the URLs:
  ```json
  { "type": "open_tabs", "reason": "Dinner options near you",
    "searches": [ { "site": "swiggy", "query": "biryani" }, { "site": "zomato", "query": "biryani", "city": "pune" } ] }
  ```
  Travel searches carry `from`, `to`, `date`, `passengers` instead of `query`.
- Site registry (each entry: id, category, label, `buildUrl(search)`, needed fields):

  | Category | Sites |
  |---|---|
  | Flights | Google Flights, Skyscanner |
  | Trains | ixigo (IRCTC itself has no usable search links) |
  | Buses | redBus |
  | Hotels | Booking.com, MakeMyTrip |
  | Food | Swiggy, Zomato |

  Adding a site = one registry entry. Test every URL format by hand; sites change them. If a site has no working
  search link, open its home page and let the buddy point at the search box.
- Food: needs the user's city/area; ask once and remember it in Settings. Swiggy/Zomato carts and payment use the
  user's own logged-in browser session.
- Trips: the model can also return `show_itinerary`; the dashboard renders it and it links to the tabs it opened.
- `open_tabs` waits for approval in the Actions tab.
- **Placing orders/bookings:** Patchy gets the user to the seller's own checkout with everything filled in and points
  at the cheapest option, but the user always does the final payment on that site. Patchy never handles card
  details and never pays on the user's behalf. (Dodo Payments is only for selling Patchy Pro, not for third-party
  purchases.)

## Voice

- Speech-to-text behind a `SpeechToText` interface so providers can be swapped from Settings:
  1. **Wispr Flow API** (primary). API keys may require contacting Wispr (enterprise@wisprflow.ai), so request one
     on day 0. Check their official docs for endpoints before coding; don't guess.
  2. **ElevenLabs Scribe** (fallback, self-serve key).
  3. No key: typed input only.
- Text-to-speech behind `TextToSpeech`: ElevenLabs voice if a key is set, otherwise the OS voice
  (`speechSynthesis`; on Linux this needs `speech-dispatcher`, log a warning if no voices are found).
- Mic capture happens in the overlay renderer (`getUserMedia` + `MediaRecorder`); audio is sent to main over IPC,
  main calls the provider. Keys never reach the renderer.

## Payments (Dodo Payments)

- Patchy is free with limits; **Patchy Pro** is sold through Dodo Payments (merchant of record: handles payment,
  tax, receipts).
- Flow: "Upgrade" opens the Dodo checkout URL for the Pro product in the default browser -> after payment Dodo
  emails a **license key** -> user pastes it in the Plan tab -> `license.ts` activates/validates it with Dodo's
  license API and caches the result (re-validate on start and daily; allow a short offline grace period).
  No backend server needed. Confirm the exact license endpoints in Dodo's docs before coding.
- Use Dodo **test mode** for the hackathon demo. No Dodo secret API key ships inside the app; only public
  license endpoints are called from the client.
- Free vs Pro limits live in `plan.ts` (e.g. free: N drawing lessons per day, CLI providers only; Pro: unlimited,
  premium voice). Keep limits generous for the demo.
- Log purchases/activations as events (never log the full license key; show the last 4 chars).

## System prompt (summary)

Patchy is a friendly helper for whatever is on screen. Spoken replies are short (2-4 sentences). Use `steps` to draw
when showing beats telling. Use `actions` only when the user asks for something done. Always reply with the JSON
format above and nothing else.

## Platform notes

### Linux (primary)
- **Develop on the "Ubuntu on Xorg" session** (gear icon on the login screen). On Wayland, apps can't read
  the global cursor position, global hotkeys and click-through overlays are unreliable, and every screenshot can
  open a picker.
- Detect the session at startup (`XDG_SESSION_TYPE`) and log it. On Wayland, run Electron through XWayland
  (`--ozone-platform=x11`) and use **docked mode**: the buddy sits in the bottom-right corner instead of following
  the cursor (drawing still works). Show a one-time tip in the dashboard: "Log into Ubuntu on Xorg for the full buddy."
- Tray icon: GNOME needs the AppIndicator extension (on by default in Ubuntu). Dashboard must also be reachable from
  the app launcher entry, in case the tray is hidden.
- Screenshots (built): `desktopCapturer.getSources({ types: ['screen'], thumbnailSize })` in main, longest edge
  1600px, buddy hidden for the capture. Instant on X11/Windows. On Wayland the system screen-share picker may appear
  on each capture; if that's too annoying, switch to one long-lived `getDisplayMedia` stream in the overlay and grab
  frames from it.
- The Wayland -> XWayland switch must be the **command-line flag** `--ozone-platform=x11` (in the `dev`/`preview`
  scripts; packaged builds relaunch themselves with it). `app.commandLine.appendSwitch('ozone-platform', ...)` is
  too late: only child processes get it and the windows stay native Wayland (check with
  `DISPLAY=:1 xwininfo -root -tree | grep Patchy`; no output = native Wayland).
- Under XWayland, mutter ignores always-on-top for the unfocusable overlay, so on Linux the overlay is
  `type: 'dock'` (dock layer is always above normal windows). Verify with `xprop -id <id> _NET_WM_WINDOW_TYPE`.
- XWayland is paired with `enable-features=WebRTCPipeWireCapturer`:
  without it, capture uses X11 and only sees other XWayland apps (e.g. VS Code), every native Wayland window is
  blank and no picker appears. With it, GNOME's share picker appears and the full screen is captured (verified).
- Global hotkey uses `globalShortcut` (toggle: press to start listening, press again to send). Keep the tray menu
  and dashboard "Ask" box as fallbacks.

### Windows (second)
- npm-installed CLIs are `.cmd` shims (see Providers). Credentials live under `%USERPROFILE%` (same folder names).
- Overlay, cursor polling, hotkeys and `desktopCapturer` work out of the box. Watch DPI scaling: convert screenshot
  coordinates with `screen.getPrimaryDisplay().scaleFactor`.

### macOS (third)
- Needs Screen Recording, Microphone and (for hotkeys) Accessibility permissions; add a permissions checklist to the
  Providers/Settings tab. Hide the dock icon (`app.dock.hide()`), tray becomes the menu bar icon.
- Unsigned builds are fine for the hackathon demo; signing/notarization is post-hackathon.

## Build order (each step must work before the next)

1. Skeleton: electron-vite + TS + React + Tailwind, tray icon, dashboard window with all tabs (placeholders),
   event log working end to end (Logs tab shows startup events).
2. Providers: detection + Providers tab; Home "Ask" box sends text via claude-cli; turn shows in Conversations.
3. Buddy overlay following the cursor + screenshot sent with each question.
4. Voice: hotkey toggles listening, Wispr Flow speech-to-text (ElevenLabs fallback), reply spoken, buddy states.
5. Drawing lessons synced to speech. Test on a trading chart and a paused YouTube video.
6. Actions: approval flow in the Actions tab, site registry + `open_tabs` (trips and food), itinerary view.
7. Payments: Plan tab, Dodo checkout link, license activation, free/Pro limits (test mode).
8. Wayland docked mode polish, Linux AppImage + .deb.
9. Windows: test every feature, fix paths/DPI/.cmd spawning, NSIS installer.
10. macOS: permissions flow, menu bar icon, .dmg.
11. README with demo GIF + Clicky credit.

Steps 1-8 are all Linux. If behind schedule, cut in this order: macOS, extra providers (keep claude-cli),
Windows, payments (show the Plan tab with a test checkout only), hotkey (use the tray/Ask box), voice out
(bubble text only). Buddy + screen + drawing on Linux is the core demo; protect it.

## Running

```bash
npm install
npm run dev         # app with hot reload
npm run typecheck   # main/preload and renderer projects
npm run build       # production bundle in out/
```

- Versions in use: Electron 45, electron-vite 6, Vite 8, React 19, Tailwind 4, TypeScript 7.
- If `npm run dev` fails with `Error: Electron uninstall`, the Electron binary didn't download: run
  `node node_modules/electron/install.js`.
- If it fails with `Cannot read properties of undefined (reading 'on')` on `electron.app`, the shell has
  `ELECTRON_RUN_AS_NODE=1` (set inside VS Code extension processes). Run `env -u ELECTRON_RUN_AS_NODE npm run dev`.
- Events are stored in `~/.config/Patchy/events.jsonl` on Linux.
- Patchy allows one running copy per data folder. To run a second dev copy beside your everyday one, give it its own
  folder: `PATCHY_USER_DATA_DIR=/tmp/patchy-dev npm run dev`.

## Code style

- TypeScript strict. Clear names over short ones. Small functions. Comments explain why, not what.
- Secrets and child processes live only in the main process. Renderers use `contextIsolation: true`,
  `nodeIntegration: false`, `sandbox: true`, and talk through the typed preload API.
- Commit after every step that works.
