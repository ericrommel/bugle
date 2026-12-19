# Bugle

Bugle is an audio-first session and interval timer for Chrome. You set a length, optionally split it into named parts, and hear alerts as time runs down. The countdown keeps going after the popup closes, after you switch tabs or windows, and while Chrome is minimized.

The first use case was a parent and a child with ADHD sharing a gaming session. The timer itself is general purpose: study, presentations, workouts, cooking, screen time, and any other block of time you want to hear rather than watch.

Version 1.0.0 is a local Chrome extension. It does not need an account, a server, or a network connection.

## Main features

- Set a session in hours, minutes, and seconds, from 1 second to 24 hours.
- Run one continuous block, or split it into 2–24 intervals. Splitting defaults to two equal parts.
- Name intervals, or give them different lengths. Custom lengths must add up to the session length before the timer can start.
- Start, pause, resume, restart, stop, and skip to the next interval. Each of those moments can play a sound, speak, or both. Pause and resume stay quiet until you turn them on. Start and Restart in the popup close that window once the new session is running. Starting from Settings leaves the tab open.
- Hear alerts by percent remaining, time remaining, elapsed time, or a repeating interval. Rules can apply to every interval, one interval, or the whole session.
- Default percent alerts are 50%, 25%, 10%, 5%, and 0% remaining. A 60-minute session split into two 30-minute intervals therefore alerts at 15:00, 7:30, 3:00, 1:30, and 0:00 in each half. A percent alert speaks the time left, such as "15 minutes remaining."
- When several rules land on the same moment, Bugle plays at most two sounds in sequence and one spoken line.
- Between intervals, play the interval-finished sound, wait a break you configure (5 seconds by default, or 0 to skip it), then start the next interval. With speech on, the break counts its last 5 seconds with the clock. The break is extra time.
- When the last interval ends, play a distinct session-finished sound and stop.
- Built-in sounds work immediately. You can preview them, change volume, turn sounds off, and add up to eight of your own audio files.
- Optional spoken announcements use an English voice already installed on the computer. Play sounds and speech are separate: you can hear the chime, the spoken line, or both.
- Seven built-in presets you can change: Gaming session, Study session, Quick focus session, Presentation, Workout, Professional task, and Children's screen time. While one is selected, edits save into that preset as you make them. Custom setup is a next session of its own, and saved presets stay as they are. Reset built-in presets restores each built-in that is still listed. Presets you created stay, and a built-in you deleted stays deleted until you restore that one.
- The toolbar icon shows remaining time, `Hold` while paused, or `Done` for about 5 minutes after the session finishes. Clicking it opens Start, Pause, Stop, and Restart for the current setup. Change setup shows the preset and the session length in that same window.
- Light, dark, and system appearance, from sun, moon, and system buttons in the popup and in Settings. The choice applies at once, including during a session, and is stored on this device.
- Preferences, presets, and the active session are stored on the device and survive closing the popup and restarting the browser.

## Technology stack

- TypeScript, with strict checking and `noUncheckedIndexedAccess`.
- A platform-independent timer core in `src/core`. It does not import Chrome or the DOM.
- Chrome Manifest V3: a module service worker, an offscreen document for audio, `chrome.storage.local`, `chrome.alarms`, and notifications.
- Preact and Vite for the popup and the settings page. Styling is plain CSS.
- Vitest for deterministic unit tests. Playwright loads the unpacked extension for five end-to-end flows.
- ESLint 9, Prettier, Husky, and lint-staged.

Node.js 20 or newer is required. Development on this project used Node 26.

## Feasibility

The hard requirements are feasible on Chrome, with limits that belong in the documentation rather than in a redesign.

What works:

- The session is a timestamp state machine. Remaining time is computed from wall-clock anchors, so a restarted service worker can restore it.
- Alert audio plays from an offscreen document, so the popup does not have to stay open.
- In Precise mode (the default), a very quiet loop keeps that document alive so short alerts and the 5-second break stay on time.
- A one-shot alarm at the next deadline, plus a 30-second watchdog alarm, rebuilds the audio document if Chrome suspended it.
- Closing Chrome, sleeping the computer, or leaving a session suspended fast-forwards the session when Chrome runs again. Alerts that are already more than a few seconds late are marked as delivered without a burst of sound. If the session finished while Chrome was unavailable, and notifications are on, one notification says the session ended.

What Chrome and the operating system do not allow:

- No sound plays while Chrome is quit or the computer is asleep.
- A packed extension's alarms can be about 30 seconds late. Battery saver mode relies on those alarms, so short alerts can be late after a Web Store install. Precise mode is the way to keep second-level timing.
- The operating system, a muted output device, or Do Not Disturb can block audio.
- Bugle cannot prevent sleep, block other apps, or lock a timer against the person using the computer.

The MVP stays a general-purpose timer. Parental controls and other platforms are described in [docs/roadmap.md](docs/roadmap.md) and are not implemented.

## Architecture overview

```
popup / options  --messages-->  service worker  --port-->  offscreen document
                                      |                         |
                                      |                         +-- Web Audio, speech, IndexedDB sounds
                                      |
                               chrome.storage.local  (the only timer state)
                               chrome.alarms         (deadline + watchdog)
```

The service worker is the only writer. The popup and settings page send actions. `reduce()` in `src/core/session.ts` returns the next state and a list of effects: play audio, show a notification, arm the next deadline, update the toolbar badge. The worker saves state before it asks the offscreen document to play, so a crash does not repeat an alert.

The offscreen document is not the clock. It receives a deadline and posts back when that time arrives. The worker then runs `RECONCILE`, which walks the session with `Date.now()`. While a session is running, that document sends a fresh wake about once a second, and a one-second alarm does the same if the document is asleep. Both only refresh the toolbar badge, so the icon keeps counting after the window closes.

Paused time is frozen: `runningSince` is cleared and `elapsedMs` keeps the time already spent. Resume does not replay alerts whose keys are already in `fired`. Cancel and restart replace the session, so old deadlines are cleared.

Equal splits use whole seconds when the session length is a whole number of seconds. Leftover seconds go to the last intervals. For example, 100 seconds split three ways is 33, 33, and 34. The countdown display rounds up to the next second, so 1–1000 ms still reads `0:01`.

Direct Chrome calls stay in `src/background`, `src/offscreen`, `src/platform`, and the UI. A unit test scans `src/core` and fails if that folder mentions `chrome`, `indexedDB`, `document`, `localStorage`, or `AudioContext`.

## Project structure

```
control.html, popup.html, options.html, offscreen.html   Vite entries, emitted at the dist root
public/manifest.json                       Manifest V3
public/theme-init.js                       Applies the saved theme before paint
public/icons/                              16, 48, and 128 PNG icons
src/core/                                  Timer, alerts, presets, validation, display
src/background/index.ts                    Service worker
src/offscreen/main.ts                      Audio playback and deadline timer
src/audio/                                 Synthesized sounds and the player
src/platform/                              Storage key, alarms, message types, sound files
src/control/                                Toolbar quick controls
src/popup/                                 Timer window: presets and length
src/options/                               Settings tabs
src/ui/                                    Shared theme, duration fields, storage hook
tests/                                     Vitest
e2e/                                       Playwright, unpacked extension
scripts/generate-icons.mjs                 Draws the toolbar icons
scripts/package-extension.mjs              Zips dist without source maps
docs/user-guide.md                         End-user documentation
docs/manual-testing.md                     Manual checklist
docs/roadmap.md                            Later platforms and product ideas
docs/privacy.md                            Privacy policy text to host before store submission
CHROMEWEBSTORE.md                          Listing copy and permission justifications
```

## Prerequisites

- Node.js 20 or newer, and npm.
- Google Chrome 120 or newer.
- For the end-to-end tests, a machine that can open a visible Chrome window. Playwright downloads its own Chromium.

## Clone the repository

```bash
git clone https://github.com/ericrommel/bugle.git
cd bugle
```

If the project folder is already on your machine, start at the next section.

## Install dependencies

```bash
npm install
```

The `prepare` script installs the Husky git hook. Before each commit, that hook runs Prettier on staged files, ESLint on staged TypeScript, and the unit tests.

Install the browser used by the extension tests once:

```bash
npx playwright install chromium
```

## Local development

```bash
npm run dev
```

Vite rebuilds `dist/` when source files change. There is no separate dev server. Load `dist/` as an unpacked extension (next section). After a rebuild, click Reload on `chrome://extensions`.

`npm run typecheck` runs the TypeScript checker without writing files.

## Build

```bash
npm run build
```

This typechecks, regenerates the icons, and writes a production build to `dist/`.

Other commands:

| Command                | What it does                       |
| ---------------------- | ---------------------------------- |
| `npm run lint`         | ESLint                             |
| `npm run format`       | Prettier write                     |
| `npm run format:check` | Prettier check                     |
| `npm test`             | Unit tests                         |
| `npm run test:e2e`     | Build, then Playwright             |
| `npm run icons`        | Regenerate PNG icons only          |
| `npm run package`      | Build and create `bugle-1.0.0.zip` |

## Load the unpacked extension

1. Run `npm run build`.
2. Open `chrome://extensions`.
3. Turn on Developer mode.
4. Choose Load unpacked and select the `dist` folder inside this project.
5. Pin Bugle if you want the badge visible in the toolbar.
6. Click the icon for quick controls. Change setup shows the preset and the session length in that same window. Use Settings for intervals, alerts, sounds, and presets.

Quick controls start, pause, stop, and restart the setup already chosen. Change setup stays in the icon window. Settings opens in a full tab (`options.html`).

Optional shortcuts live at `chrome://extensions/shortcuts`. Pause or resume is suggested as Alt+Shift+S. Skip and cancel have no default keys until you assign them.

## Automated tests

Unit tests inject a clock. They do not wait for a real session.

```bash
npm test
```

They cover single sessions, equal and unequal intervals, every alert type, combined rules, interval-specific and session-wide alerts, transitions, pause and resume, restart and cancel, completion, duplicate alerts, saved and restored state, invalid configurations, rounding, and presets. Preset tests check that an edit updates the selected preset, that Custom setup leaves presets unchanged, and that resetting built-ins restores factory setups while a running session and a preset you created stay as they are. `tests/core/presets-and-isolation.test.ts` also checks that the core stays free of browser APIs. Icon tests check that each PNG has the right pixel size. Schedule tests check alarm timing and the past-deadline guard.

End-to-end tests load `dist/` in a persistent Chromium profile and open the popup page in the extension origin:

```bash
npm run test:e2e
```

One test checks the popup theme buttons, shortens Gaming session to 3 seconds while that preset stays selected, starts it, and expects Completed after the page is closed. Another selects Study session, shortens it to 40 seconds, pauses, and expects the same remaining time after the page is closed. A third opens Settings and checks light, dark, and system colors, then Intervals, Alerts, Sounds, and Presets. It confirms the length fields stay editable during a session, Start waits while that session owns the clock and while custom intervals disagree with the session length, and resetting built-in presets restores Gaming session while a duplicated preset remains. A fourth opens the quick controls, checks Start, Pause, Stop, and Restart, and shows the preset and session length from Change setup in that same page. A fifth starts a 30-second session, closes the window, and expects the toolbar badge to change without opening it again. These tests need a display because the browser is headed. Headless Chrome does not reliably load extensions.

The manual checklist for minimized windows, fullscreen, and audible alerts is [docs/manual-testing.md](docs/manual-testing.md).

## Production build and packaging

```bash
npm run package
```

This runs the production build and writes `bugle-1.0.0.zip` in the project root. The archive contains the contents of `dist/` and leaves out source maps. The zip is gitignored. Do not ship `node_modules`, `.git`, or `CHROMEWEBSTORE.md` inside the package. The script already zips only `dist/`.

Store listing text, permission justifications, and the privacy checklist are in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md). Host [docs/privacy.md](docs/privacy.md) at a public URL and fill in the publisher fields before submission. Screenshots at 1280×800 or 640×400 are still required by the store and are not generated here.

## Known limitations

- Audio is not guaranteed. Chrome must be running, the output device must be available, and the system must not be silencing notifications or audio.
- Sleep and quitting Chrome pause playback. On the next wake or startup, elapsed wall-clock time counts. Missed alerts are not replayed as a stack of sounds. A session that ended while Chrome was unavailable is marked complete, and a notification is shown when that setting is on. The completion sound still plays if the end was noticed within 30 seconds. Other alerts still play if they are noticed within 5 seconds.
- Precise mode keeps a 40 Hz tone running at about -57 dBFS so Chrome still treats the audio document as playing. That level is meant to be silent to a person. Battery saver does not play it. After a Web Store install, Battery saver alerts can be up to about 30 seconds late. Unpacked development builds can schedule alarms sooner.
- Changing the system clock moves the session, because remaining time is derived from timestamps. Setting the clock backward does not undo time already counted in the current segment.
- Spoken alerts need a local English voice. If none is installed, speech is skipped and the sound still plays.
- A running session keeps the configuration it started with. Edits, including edits that update the selected preset, apply the next time you start. Restart repeats the setup that session started with. Volume is part of that snapshot. Length fields stay editable while the timer runs. Start waits until that session is finished or stopped, and until the draft is valid.
- The toolbar icon keeps counting after the window closes. Under 10 minutes it shows seconds. Longer sessions show whole minutes or hours, and the hover shows the full time. A packed install can move that icon a little late, because Chrome alarms can be delayed.
- Done stays on the toolbar icon for 5 minutes after the session's real end time. A packed install can clear it a little later, because Chrome alarms can be late. A session that ended more than 5 minutes before Chrome noticed does not show Done.
- Custom sounds are decoded in the extension. If a file cannot be decoded, the player falls back to the chime. Accepted types are MP3, WAV, Ogg, WebM, M4A, AAC, and FLAC, up to 1.5 MB, with at most eight files.
- Repeating alerts must be at least 5 seconds apart. A session can have at most 40 rules and 24 intervals.
- Firefox, Safari, mobile, and desktop shells are not implemented. `chrome.offscreen` is Chrome-specific.

## Troubleshooting

- **No icon after load.** Confirm you selected `dist/`, not the repository root. `dist/manifest.json` must sit next to `background.js` and the icon files.
- **The popup is blank after a rebuild.** Reload the extension on `chrome://extensions`. A stale service worker can still be running the previous script.
- **Settings still shows the previous screen after a rebuild.** Close that tab and open Settings again after you reload the extension.
- **Start stays off.** The session length, interval lengths, or an alert rule failed validation. Settings lists every issue under "Check before starting". The popup shows the first issue above the form. The usual case is custom intervals that do not add up to the session length.
- **The timer finishes late.** Settings, Timer, Background timing: choose Precise. Battery saver depends on Chrome alarms.
- **A steady noise starts with the timer.** Precise mode's keepalive should be silent. Switch to Battery saver, then reload the extension. Alerts still play in Battery saver. They can be later.
- **No voice.** Install an English voice in the operating system, turn on "Speak announcements after the sound", and turn on "Also speak this alert" for the rule. Use Preview voice in Settings.
- **A custom sound is silent.** Preview it. If decoding fails, Bugle plays the chime instead. Re-export the file as WAV or MP3 under 1.5 MB.
- **The session jumped forward.** The computer slept, Chrome was quit, or the clock changed. Paused sessions do not move. A running session uses the real clock.
- **Alerts fired twice.** They should not. Each alert has a stable key stored on the session before the sound is requested. If you can reproduce a double play, include the Recent alerts list and whether Precise mode was on.
- **Service worker inspection.** On `chrome://extensions`, open the Bugle service worker. Failures calling Chrome APIs are also written to local storage under the key `diagnostics`.

## Contributing

1. Branch from the current main line.
2. Keep timer rules in `src/core`. Pass Chrome, audio, and storage work through the platform and background layers.
3. Add or update a Vitest test when you change session, alert, preset, or validation behavior. Prefer an injected `now` over a real delay.
4. Run `npm test`, `npm run lint`, and `npm run build` before opening a review.
5. Match the existing Prettier style: 100 columns, single quotes, semicolons, trailing commas.
6. UI changes should keep native form controls and visible labels. The light, dark, and system buttons are the appearance control. The popup clock is decorative for assistive tech. The polite status text changes by phase or minute, not every second.
7. Do not add a backend, analytics, or host permissions for a local timer change.

## Future platforms

Edge, Brave, and Opera can load a Manifest V3 Chromium extension with little or no change, but that has not been verified here. Firefox and Safari need a different background and audio design because they do not offer the same offscreen-document model. Android, iOS, and a standalone desktop app would reuse `src/core` and replace `src/background`, `src/offscreen`, and `src/platform`.

Details, including product ideas that are intentionally out of this version, are in [docs/roadmap.md](docs/roadmap.md).

People using the timer should start with [docs/user-guide.md](docs/user-guide.md).
