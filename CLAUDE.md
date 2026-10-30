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
- **React + Tailwind CSS v4** (`@tailwindcss/vite`) for the UI. **Dark theme matching the website**: near-black
  `ink` background, `panel` cards, hairline `line` borders, zinc text, one accent color (blue), white pill buttons
  for main actions, light-weight headings, Inter (bundled, `@fontsource-variable/inter`). Tokens live in
  `src/renderer/src/theme.css` (mirrors `website/src/index.css`); the bar-wall glow is `dashboard/BarWall.tsx`.
  The buddy itself stays violet.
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
  guide.ts              guide mode ("guide me" / "help me"): one step at a time, waits for the user, then looks again
  reply-schema.ts       JSON schema + TypeScript types for the provider reply
  ipc.ts                all ipcMain handlers
  settings.ts           settings.json in userData (active provider, ...)
  account/
    supabase-client.ts  the one Supabase client (main only), session in userData/account.bin (OS keyring)
    account.ts          sign in / up / out, account state broadcast, isAllowedToAsk() gate
    request-sync.ts     saves every turn + action to the patchy_requests table under the signed-in user
    browser-sign-in.ts  "Sign in with browser": one-time state, website /connect, patchy://auth-callback
    open-link.ts        handles patchy:// links from the website (open, sign-in, auth-callback)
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
    url-scheme.ts       registers patchy:// (Linux: ~/.local/share/applications .desktop + xdg-mime)
  workflow.ts           proposes action workflows, waits for approval, runs them, records action events
  approval-card.ts      the floating "Patchy wants to…" card (Run all / Cancel, Enter / Esc)
  actions/
    run-action.ts       runs one action: open_url / web_search / site_search (browser), show_plan, copy_text
    site-search.ts      site id or domain + query -> search URL (built-in list; FEATURES.md #1 improves it)
  env-file.ts           secret keys read at runtime (process env, then .env in dev); never VITE_*
  tigergraph/
    client.ts           TigerGraph REST: token from secret, upsert, run installed query, startup check
    guide-graph.ts      keywords, similar_guide lookup (hint), save finished guides, stats for Home
  voice/
    types.ts            SpeechToText interface
    speech-to-text.ts   picks Wispr then Groq, validates audio, logs which one heard you
    stt-wispr.ts        Wispr Flow REST API v2 (primary)
    stt-groq.ts         Groq Whisper large-v3-turbo (fallback)
    tts.ts              (not built yet) ElevenLabs voice, falls back to the OS voice
  payments/
    license.ts          Dodo Payments license activate/validate, caches Pro status
    plan.ts             free vs Pro limits
src/preload/index.ts    contextBridge: typed `window.patchy` API
src/renderer/
  dashboard.html + src/dashboard/   the main window (tabs)
  overlay.html + src/overlay/       transparent full-screen buddy (+ drawing canvas in step 5)
  popup.html + src/popup/           the "Ask about my screen" box
supabase/schema.sql     patchy_requests table + row level security (run once in the Supabase SQL editor)
tigergraph/setup.gsql   Guide Graph schema + queries (run once in the TigerGraph Savanna GSQL editor)
website/                landing page + sign up / sign in / account (Vite + React + Tailwind, dark theme)
resources/icon.png, tray.png, src/renderer/src/assets/logo.png, website/public/logo.png, favicon.png
                        the glowing violet ring logo (transparent PNGs made from the black-background original)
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

- **claude-cli** (tested, ~5-6 s once warm): `claude -p --input-format stream-json --output-format stream-json --verbose
  --json-schema <schema> --system-prompt <prompt> --model claude-sonnet-5-5 --effort high --tools ""
  --no-session-persistence --permission-mode dontAsk`. One user message on stdin with an image block (base64) + text.
  The `result` line has `structured_output`. Sonnet 5.5/high boxed the right field as precisely as Opus in our guide
  tests; Haiku was slower and missed.
- **Pre-started CLIs** (`run-cli.startCli`, `claude-cli.prepareCli`): Claude Code spends ~3 s starting (Node, login
  check, settings) before it reads stdin, so Patchy starts it ahead of time: when the ask box opens (one for normal
  answers, one for guide steps) and right after every answer (same system prompt, e.g. the next guide step). Each
  process answers exactly one question (fresh context every time); unused ones stop after 10 minutes and on quit.
  Measured on a guide step: 8.6 s cold -> 5.5 s pre-started.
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

CLI providers can't call custom tools, so every provider returns one JSON object matching `reply-schema.ts`
(every field required, nullable fields as `null`, so it also works with Codex strict mode):

```json
{
  "say": "I've lined up flights, a hotel search, a plan and Swiggy for tonight.",
  "steps": [
    { "say": "This line is support.", "shapes": [
      { "kind": "line", "points": [[120, 610], [980, 590]], "radius": null, "text": "Support", "color": "green" } ] }
  ],
  "actions": [
    { "type": "site_search", "title": "Flights Pune → Goa, Sat 31 Oct", "site": "google_flights",
      "query": "Flights from Pune to Goa on 31 October 2026", "url": null, "text": null, "plan": null }
  ]
}
```
- Malformed steps, shapes and actions are dropped instead of failing the answer; plain text becomes `say`.
- The prompt includes today's date, the screenshot's size, a selected area (if any) and recent conversation.

## Drawing lessons

- Shape types: `arrow`, `line`, `circle`, `box`, `highlight` (translucent rectangle), `label`, `pointer`
  (the buddy flies there), `path` (list of points, e.g. tracing a trend).
- Steps play in order: shapes animate in (stroke drawing) while that step's `say` is spoken; next step starts when
  speech ends. Shapes stay until the lesson ends, then fade. `Esc` or a new question clears them.
- Coordinates are close but not pixel-perfect: the system prompt asks for generous circles/boxes/highlights.
- Videos: drawings are static, so Patchy asks the user to pause the video first.
- Trading: Patchy explains what's on the chart for learning; it does not give buy/sell advice.

## Guide mode (built)

- A how-to-do-something question starts a guide instead of a one-off answer (ask box, voice, or Home tab):
  "guide me / help me / walk me through / show me how …", or "how do I / how to / explain how to" + a task verb
  (create, book, order, set up, install, sign up, …). "How do I read this chart" or "explain this" stay normal
  drawn answers (`isGuideRequest` in guide.ts).
- Loop (`guide.ts`): fresh screenshot + goal + steps given so far -> the AI returns **one** step (instruction +
  arrow/box on the exact element) -> `lesson.showGuideStep` keeps it on screen -> when the screen changes, Patchy
  waits 0.6 s and looks again (the screen is checked 5x a second). "Changed" = the drawing tracker's mean difference > 5 (dialog, new page) **or** > 0.4% of
  pixels clearly changed (`frame-shift.changedFraction`: a menu or dropdown opening); hover highlights (~0.1%) and
  typing (~0.03%) stay below it. If two looks in a row return the same step (a video or live chart keeps changing the
  screen), it stops watching and waits for Ctrl+Space. Works on any site: the prompt pairs typing with the next
  visible click ("Type my-app, then click Create repository") or ends with "Then press Ctrl+Space".
- Staying current: a tiny frame is taken before each AI call and again when the answer arrives; if the screen moved
  on meanwhile (same 0.4% test), the answer is dropped and Patchy looks again (max 2 per step), so the step shown
  always matches the screen now. Only a `DONE:` reply ends the guide: a step with nothing to point at ("switch back
  to your browser") keeps it alive. Speed: each look is one AI call, ~7-13 s with Claude Code; Haiku was tested and
  was slower and pointed at the wrong field, so guide steps use the default model. When the goal
  is reached the reply's `say` starts with `DONE:` and `steps` is [] (providers share one reply schema, so it's a
  marker, not a field). Each step runs through `runTurn` with the guide prompt, so it's recorded like any question.
- Every step bubble has a **Done ✓** button (= next step now). The overlay stays click-through: it reports the
  button's rect (`overlay:done-button`) and main, which polls the cursor anyway, turns mouse events on only while
  the cursor is over it (`buddy.updateClickableArea`; Linux can't forward mouse moves to click-through windows).
  Step bubbles never time out; only normal answers and the final DONE message close on their own.
- Keys: **Ctrl+Space** while a step is shown = next step now (typing steps don't change the screen enough);
  Ctrl+Space while thinking or **Esc** = stop. Limits: 20 steps, 5 minutes idle. On Wayland (docked mode) there is
  no screen watching, so the user presses Ctrl+Space after each step.
- Patchy only points: the user does every click and keystroke, and it never asks for passwords to be read out.
- Checked with Claude Code (2026-10-30): first step put a box exactly on the target button (3.4 s); on github.com/new
  after "Click New", step 2 boxed the Repository name field (4.0 s); a finished goal came back as `DONE:` (2.4 s).

## Guide Graph (TigerGraph, optional)

- Every guide (finished or not) is saved as a path in TigerGraph: `PatchyUser -RAN-> GuideRun -HAS_STEP-> Step
  -NEXT_STEP-> Step`, `GuideRun -ABOUT- Keyword` (`tigergraph/setup.gsql`; text only, never screenshots). Steps keep
  `repeats` (shown again = where people get stuck); runs keep `outcome` (done / stopped / idle / failed / too-long).
- When a guide starts, `similar_guide(words)` walks the goal's keywords to past finished runs and returns the one
  sharing the most keywords (min 2) with the fewest steps. Its steps go into the step prompt as a hint ("trust the
  screenshot") and the bubble shows "Step 2 of ~4". Lookup has a 2.5 s cap; on any problem the guide runs as before.
- Keywords (`tigergraph/guide-graph.ts`): lowercase words minus filler ("guide me", "how do I", …), synonyms folded
  (repo -> repository, make -> create), light plural folding. "create a new repository" meets "make a repo on github".
- Home shows a Guide Graph card from `guide_stats()` (guides learned, % finished, top topics).
- Client (`tigergraph/client.ts`): token from `POST {host}/gsql/v1/tokens` with the secret (cached a week, renewed on
  401), data via `{host}/restpp/...` with `Authorization: Bearer`. Keys `TIGERGRAPH_HOST`, `TIGERGRAPH_GRAPH`,
  `TIGERGRAPH_SECRET` are read at runtime (env-file.ts), never `VITE_`. Startup logs "TigerGraph Guide Graph
  connected" or the error.

## Actions (general workflows)

- **No third-party APIs.** Patchy opens normal browser tabs with searches pre-filled, then uses screen reading to
  compare results and point at the best option. Browser automation (Playwright) is a post-hackathon idea.
- Building blocks (`src/shared/actions.ts`): `open_url`, `web_search`, `site_search` (known site id or any
  domain + natural-language query), `show_plan` (itinerary / checklist / schedule), `copy_text` (drafts).
  The model combines them into one workflow per request, e.g. trip + dinner = flights + trains + plan + Swiggy.
- The model never builds URLs for searches: `actions/site-search.ts` does (built-in templates; unknown sites fall
  back to a Google `site:` search). FEATURES.md #1 makes the travel/food builders pre-fill more.
- Flow (`workflow.ts`): reply has actions → each recorded as `proposed` → floating approval card ("Patchy wants
  to…", Run all / Cancel, Enter / Esc) → run in order in the user's browser / clipboard → `approved` + `done` or
  `failed` events → the buddy says what happened. Ctrl+Space or a new workflow cancels a pending one.
- **Placing orders/bookings:** Patchy gets the user to the seller's own page with everything filled in, but the
  user always does the final payment. Patchy never handles card details or pays. (Dodo Payments is only for
  selling Patchy Pro.)

## Memory

- The CLIs run each question fresh, so `turn.ts` sends the last 6 questions/answers (and action titles) as text
  before the new question. Screenshots aren't resent. Resets after 15 minutes idle or via "New conversation".

## Voice

- Speech-to-text behind a `SpeechToText` interface so providers can be swapped from Settings:
  1. **Wispr Flow API** (primary). API keys may require contacting Wispr (enterprise@wisprflow.ai), so request one
     on day 0. Check their official docs for endpoints before coding; don't guess.
  2. **ElevenLabs Scribe** (fallback, self-serve key).
  3. No key: typed input only.
- Text-to-speech behind `TextToSpeech`: ElevenLabs voice if a key is set, otherwise the OS voice
  (`speechSynthesis`; on Linux this needs `speech-dispatcher`, log a warning if no voices are found).
- **Built (speech-to-text, dictation):** the ask box has a mic button and a Send button. Mic starts listening; mic,
  Enter or Ctrl+Space stops and **writes what was said into the box** (added after existing text) so it can be
  edited; Send or Enter then asks. Esc cancels listening. The mic never starts by itself. Mic capture is in the ask box renderer
  (`renderer/src/voice/useMicRecorder.ts`), converted to 16 kHz mono PCM16 WAV (`voice/to-wav.ts`), sent to main
  over IPC; `main/voice/speech-to-text.ts` tries Wispr then Groq. Keys never reach the renderer.
- Keys come from `WISPR_API_KEY` / `GROQ_API_KEY`, read at runtime by `main/env-file.ts` (process env, then
  the project `.env` in dev). Never give them a `VITE_` prefix: those get baked into the bundle.
- Wispr endpoint (checked against api-docs.wisprflow.ai, 2026-10-30): `POST https://platform-api.wisprflow.ai/api/v1/dash/api`,
  Bearer key, JSON `{ audio: base64 WAV, language: ['en'], context: { app: { type: 'ai' } } }` -> `{ text }`.
  Groq: `POST https://api.groq.com/openai/v1/audio/transcriptions`, Bearer key, multipart `file` +
  `model=whisper-large-v3-turbo` -> `{ text }`. Don't use the Wispr desktop app's login instead of an API key: that
  means reading another app's tokens (see Providers rule) and Wispr has no Linux app anyway.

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

## Accounts (Supabase email login)

- One Supabase project serves the desktop app and `website/`. `.env` in the repo root holds `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_PUBLISHABLE_KEY` (older projects: `VITE_SUPABASE_ANON_KEY`) and `VITE_PATCHY_SITE_URL`; both apps read it (electron-vite bakes `VITE_*` into main).
  Empty = accounts off, Patchy works as before.
- With accounts on, the dashboard shows a sign-in screen until the user signs in, and `isAllowedToAsk()` blocks
  the hotkey, tray and Ask box. Every `turn` and `action` event is inserted into `patchy_requests` with the
  user's id (RLS: users only read/insert their own rows). Screenshots and thumbnails never leave the computer.
- Supabase runs only in main; the session file is encrypted with `safeStorage` (plain file + warning when Linux
  has no keyring). Renderers get `AccountState` (never tokens) over IPC.
- **Sign in with browser** (`account/browser-sign-in.ts`, website `/connect`): Patchy makes a one-time `state`
  (15 min) and opens `<site>/connect?state=…`. The website signs the user in (or up), then signs in a **second,
  separate time** with a throwaway client and opens `patchy://auth-callback?state=…#access_token=…&refresh_token=…`.
  Patchy only accepts the link if `state` matches (so other pages can't sign it into their account), then
  refreshes so the tokens that travelled through the link are spent. Never hand over the website's own session:
  two clients sharing one Supabase session log each other out when refresh tokens rotate.
- `patchy://sign-in?email=…` (the website's "Open Patchy") starts that flow when the app is signed out.
  The in-app email/password form is kept as a fallback behind "Use email and password here instead".
- Supabase dashboard setup: Authentication -> URL Configuration: Site URL = `VITE_PATCHY_SITE_URL`, add
  `<site>/**` to Redirect URLs (email confirmation lands on `/account`, password reset on `/reset-password`).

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
6. Actions: general workflows (open / search / plan / copy) with an approval card, plus follow-up memory. (built)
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
npm run dev         # app with hot reload; --watch also restarts it when main/preload code changes
npm run typecheck   # main/preload and renderer projects
npm run build       # production bundle in out/
```

- Versions in use: Electron 45, electron-vite 6, Vite 8, React 19, Tailwind 4, TypeScript 7.
- If `npm run dev` fails with `Error: Electron uninstall`, the Electron binary didn't download: run
  `node node_modules/electron/install.js`.
- If it fails with `Cannot read properties of undefined (reading 'on')` on `electron.app`, the shell has
  `ELECTRON_RUN_AS_NODE=1` (set inside VS Code extension processes). Run `env -u ELECTRON_RUN_AS_NODE npm run dev`.
- Events are stored in `~/.config/Patchy/events.jsonl` on Linux.
- Website: `cd website && npm install && npm run dev` (http://localhost:3000; 5173 is the desktop dev server).
  `npm run build` there type-checks and outputs `website/dist` (SPA: `vercel.json` / `_redirects` included).
- Patchy allows one running copy per data folder. To run a second dev copy beside your everyday one, give it its own
  folder: `PATCHY_USER_DATA_DIR=/tmp/patchy-dev npm run dev`.

## Code style

- TypeScript strict. Clear names over short ones. Small functions. Comments explain why, not what.
- Secrets and child processes live only in the main process. Renderers use `contextIsolation: true`,
  `nodeIntegration: false`, `sandbox: true`, and talk through the typed preload API.
- Commit after every step that works.
