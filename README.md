# Bugle

[![Unit tests](https://github.com/ericrommel/bugle/actions/workflows/unit.yml/badge.svg)](https://github.com/ericrommel/bugle/actions/workflows/unit.yml)
[![Playwright](https://github.com/ericrommel/bugle/actions/workflows/e2e.yml/badge.svg)](https://github.com/ericrommel/bugle/actions/workflows/e2e.yml)
[![Unit coverage](badges/coverage-unit.svg)](https://github.com/ericrommel/bugle/actions/workflows/unit.yml)
[![Playwright coverage](badges/coverage-e2e.svg)](https://github.com/ericrommel/bugle/actions/workflows/e2e.yml)

The two coverage figures are line coverage of `src`. Unit coverage is measured by Vitest. Playwright coverage is measured from the unpacked extension while the end-to-end tests run.

Bugle is an audio-first session and interval timer for Chrome. You set a length, optionally split it into named parts, and hear alerts as time runs down. The countdown keeps going after the popup closes, after you switch tabs or windows, and while Chrome is minimized.

The first use case was a parent and a child with ADHD sharing a gaming session. The timer itself is general purpose: study, presentations, workouts, cooking, screen time, and any other block of time you want to hear rather than watch.

Version 1.1.0 is a local Chrome extension. It does not need an account, a server, or a network connection.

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
- Bugle calls are the default sound set: short brass calls for start, new interval, break, last minute, done, a manual skip, and progress checkpoints, synthesized with the Web Audio API in the extension. An optional Army calls set plays short passages of real US, Spanish, and Brazilian army bugle calls, transcribed from official scores ([docs/army-calls.md](docs/army-calls.md)), following the voice language. A Gentle or Bright tone applies to all of them and is shared by the popup header, the setup view, and Settings. The older chimes stay available as a set, and every sound can still be picked per event.
- Built-in sounds work immediately. You can preview them, change volume, turn sounds off, and add up to eight of your own audio files.
- Optional spoken announcements use a voice already installed on the computer. English, Spanish, and Brazilian Portuguese are supported. Play sounds and speech are separate: you can hear the chime, the spoken line, or both. If no matching voice is installed, the chime still plays.
- Seven built-in presets you can change: Gaming session, Study session, Quick focus session, Presentation, Workout, Professional task, and Children's screen time. While one is selected, edits save into that preset as you make them. Custom setup is a next session of its own, and saved presets stay as they are. Reset built-in presets restores each built-in that is still listed. Presets you created stay, and a built-in you deleted stays deleted until you restore that one.
- Share a preset as a `BUGLE1` code or a Settings link. Import shows the name, length, and interval count, then saves it on this device. A matching name is saved with (Imported) at the end. Custom audio is omitted and becomes a built-in sound. Bugle does not upload the code.
- The toolbar badge shows whole minutes left: brass while running, grey while paused, copper in the final minute, and `Done` for about 5 minutes after the session finishes. The hover text reads like `Bugle · 18:42 left · Running` and refreshes about once a minute. Clicking the icon opens the quick view: a large timer, one Start / Pause / Resume button, and Skip, Restart, and Stop while a session runs. The setup name under the timer opens the setup view in that same window.
- Light, dark, and system appearance, from a quick toggle in the popup header and from the sun, moon, and system buttons in Settings. The choice applies at once, including during a session, and is stored on this device.
- Preferences, presets, and the active session are stored on the device and survive closing the popup and restarting the browser.

## Technology stack

- TypeScript, with strict checking and `noUncheckedIndexedAccess`.
- A platform-independent timer core in `src/core`. It does not import Chrome or the DOM.
- Chrome Manifest V3: a module service worker, an offscreen document for audio, `chrome.storage.local`, `chrome.alarms`, and notifications.
- Preact and Vite for the popup and the settings page. Styling is plain CSS.
- Vitest for deterministic unit tests. Playwright loads the unpacked extension for end-to-end flows.
- GitHub Actions runs the same typecheck, lint, format check, unit tests, production build, package step, and Playwright suite on pull requests and on pushes to `main`.
- ESLint 9, Prettier, Husky, and lint-staged.

Node.js 20 or newer is required. Development on this project used Node 26.

## Feasibility

The hard requirements are feasible on Chrome, with limits that belong in the documentation rather than in a redesign.

What works:

- The session is a timestamp state machine. Remaining time is computed from wall-clock anchors, so a restarted service worker can restore it.
- Alert audio plays from an offscreen document, so the popup does not have to stay open.
- In Precise mode (the default), a very quiet loop keeps that document alive so short alerts and the last few seconds of a break stay close to the clock.
- A one-shot alarm at the next deadline, plus a 30-second watchdog alarm, asks the worker to reconcile if the audio document was suspended. A separate one-shot alarm retries an alert the audio document has not accepted yet.
- Closing Chrome, sleeping the computer, or leaving a session suspended fast-forwards the session when Chrome runs again. Bugle plays at most one recovered alert. Older alerts inside the same window are marked fired and stay quiet. Alerts outside the window are missed. If the session finished while Chrome was unavailable, and the completion itself is outside that window, one notification says the session ended when that setting is on.

What Chrome and the operating system do not allow:

- No sound plays while Chrome is quit or the computer is asleep. Alarms do not wake the device. Missed alarms can fire after it wakes, and Bugle then reconciles from the wall clock.
- Chrome limits alarms to at most one a second and may delay them further by an arbitrary amount. Battery saver depends on those alarms. Precise mode is the practical way to keep short alerts close to the clock. This repository has not measured a packed-extension delay, so it does not claim one.
- The operating system, a muted output device, or Do Not Disturb can block audio. A playback result means the audio document accepted or finished the request. It does not mean a speaker made the sound audible.
- Bugle cannot prevent sleep, block other apps, or lock a timer against the person using the computer. Children's screen time is a preset name, not a parental control.

The MVP stays a general-purpose timer. Parental controls and other platforms are described in [docs/roadmap.md](docs/roadmap.md) and are not implemented.

## Architecture overview

```
popup / options  --messages-->  service worker  --port-->  offscreen document
                                      |                         |
                                      |                         +-- Web Audio, speech, IndexedDB sounds
                                      |
                               chrome.storage.local  (the only timer state)
                               chrome.alarms         (deadline, watchdog, badge, playback retry)
```

The service worker is the only writer. The popup and settings page send actions. `reduce()` in `src/core/session.ts` returns the next state and a list of effects: play audio, show a notification, arm the next deadline, update the toolbar badge. The worker saves state before it asks the offscreen document to play, so a crash does not repeat an alert that was already marked fired. A separate playback record can retry that same request until the audio document accepts it, up to three attempts and 30 seconds. After acceptance, Bugle does not send a second copy. An accepted request that never reports completion is dropped after 30 seconds. None of this is a promise that the speaker played the sound exactly once.

The offscreen document is not the clock. It receives a deadline and posts back when that time arrives. The worker then runs `RECONCILE`, which walks the session with `Date.now()`. While a session is running, that document sends a fresh wake about once a second, and an alarm set for the next minute change does the same if the document is asleep. Both only refresh the toolbar badge, so the icon keeps counting after the window closes. The worker remembers what the badge shows and only calls Chrome when the minutes, the colour, or the state change; the hover text follows a state change at once and otherwise refreshes about once a minute.

Paused time is frozen: `runningSince` is cleared and `elapsedMs` keeps the time already spent. Resume does not replay alerts whose keys are already in `fired`. Cancel and restart replace the session, so old deadlines are cleared.

Equal splits use whole seconds when the session length is a whole number of seconds. Leftover seconds go to the last intervals. For example, 100 seconds split three ways is 33, 33, and 34. The countdown display rounds up to the next second, so 1–1000 ms still reads `0:01`.

Direct Chrome calls stay in `src/background`, `src/offscreen`, `src/platform`, and the UI. A unit test scans `src/core` and fails if that folder mentions `chrome`, `indexedDB`, `document`, `localStorage`, or `AudioContext`.

## Project structure

```
pages/                                     HTML entries (popup, options, offscreen), emitted at the dist root
public/manifest.json                       Manifest V3
public/theme-init.js                       Applies the saved theme before paint
public/icons/                              icon.svg source and 16, 32, 48, and 128 PNG icons
src/core/                                  Timer, alerts, presets, share codes, validation, display
src/background/index.ts                    Service worker
src/offscreen/main.ts                      Audio playback and deadline timer
src/audio/                                 Synthesized sounds, the Bugle call synth, and the player
src/platform/                              Storage key, alarms, message types, sound files
src/popup/                                 Toolbar popup: quick view and setup view
src/options/                               Settings tabs
src/ui/                                    Shared theme, duration fields, storage hook
tests/                                     Vitest
e2e/                                       Playwright, unpacked extension
scripts/generate-icons.mjs                 Draws the toolbar icon (SVG and PNGs from one shape)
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

| Command                | What it does                           |
| ---------------------- | -------------------------------------- |
| `npm run lint`         | ESLint                                 |
| `npm run format`       | Prettier write                         |
| `npm run format:check` | Prettier check                         |
| `npm test`             | Unit tests                             |
| `npm run test:e2e`     | Build, then Playwright                 |
| `npm run icons`        | Regenerate PNG icons only              |
| `npm run package`      | Build and create `bugle-<version>.zip` |

## Load the unpacked extension

1. Run `npm run build`.
2. Open `chrome://extensions`.
3. Turn on Developer mode.
4. Choose Load unpacked and select the `dist` folder inside this project.
5. Pin Bugle if you want the badge visible in the toolbar.
6. Click the icon for the quick view. The setup name under the timer opens the setup view in that same window. Use Settings for intervals, alerts, sounds, and presets.

The quick view starts, pauses, resumes, skips, restarts, and stops the setup already chosen. The setup view stays in the icon window. Settings opens in a full tab (`options.html`).

Optional shortcuts live at `chrome://extensions/shortcuts`. Pause or resume is suggested as Alt+Shift+S. Skip and cancel have no default keys until you assign them.

## Automated tests

Unit tests inject a clock. They do not wait for a real session.

```bash
npm test
```

They cover single sessions, equal and unequal intervals, every alert type, combined rules, interval-specific and session-wide alerts, transitions, pause and resume, restart and cancel, completion, duplicate alerts, saved and restored state, invalid configurations, rounding, and presets. Recovery tests cover a late warning in Precise mode and in Battery saver, several overdue alerts, a late break countdown, and a long suspension. Playback tests cover acceptance, retry limits, a replaced request, and a session change. Speech tests cover English, Spanish, and Brazilian Portuguese, including a missing voice. Preset tests check that an edit updates the selected preset, that Custom setup leaves presets unchanged, and that resetting built-ins restores factory setups while a running session and a preset you created stay as they are. Share tests cover a round trip of every built-in preset, replacement of uploaded sound ids, a damaged code, and duration, interval, rule, and sum limits. `tests/core/presets-and-isolation.test.ts` also checks that the core stays free of browser APIs. Icon tests check that each PNG has the right pixel size. Schedule tests check alarm timing and the past-deadline guard.

End-to-end tests load `dist/` in a persistent Chromium profile and open the popup page in the extension origin:

```bash
npm run test:e2e
```

The suite starts a short session and expects Session done after the page is closed, pauses and restores the remaining time, walks Settings, checks the quick view, the setup view, and the shared tone, and expects the toolbar badge and its hover text to follow the session with the window closed. It also copies a preset code, opens that code from an address hash, and imports the preset under a separate name. It also runs a short split session through its break, pauses, resumes, skips, stops, and restarts, saves the announcement language and an alert-type edit, and reloads the extension while a session is running. A stored playback record shows that a request reached the audio component. It does not show that a speaker made sound.

These tests need a display because the browser is headed. Headless Chrome does not reliably load extensions. GitHub Actions runs them under `xvfb-run` and adds `--no-sandbox`, `--disable-gpu`, and `--disable-dev-shm-usage` when `CI` is set. A local Mac launch does not add those flags.

The manual checklist for minimized windows, fullscreen, packed installs, sleep, and audible alerts is [docs/manual-testing.md](docs/manual-testing.md).

## Continuous integration

`.github/workflows/check.yml` runs on pull requests and on pushes to `main`. The job installs from `package-lock.json`, then runs typecheck, ESLint, Prettier check, unit tests, the production build, `node scripts/package-extension.mjs`, and Playwright. The zip is uploaded as an artifact. Playwright traces and the HTML report are uploaded when that step fails.

The pre-commit hook runs lint-staged, then `vitest run`. lint-staged writes Prettier formatting and applies ESLint fixes. CI checks formatting without rewriting it, and it also typechecks, builds, packages, and runs the browser tests. Run `npm run format:check`, `npm run typecheck`, `npm run build`, and `npm run test:e2e` locally when you want the same checks before pushing. Packed-extension timing, a physical speaker, device sleep, and a fullscreen game are not part of CI.

## Production build and packaging

```bash
npm run package
```

This runs the production build and writes `bugle-<version>.zip` in the project root. The current version is 1.1.0, so the file is `bugle-1.1.0.zip`. The archive contains the contents of `dist/` and leaves out source maps. The zip is gitignored. Do not ship `node_modules`, `.git`, or `CHROMEWEBSTORE.md` inside the package. The script already zips only `dist/`. The `zip` command must be on `PATH`.

Store listing text, permission justifications, and the privacy checklist are in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md). Host [docs/privacy.md](docs/privacy.md) at a public URL and fill in the publisher fields before submission. Screenshots at 1280×800 or 640×400 are still required by the store and are not generated here.

## Delayed, missed, and recovered alerts

An alert is due when the session clock reaches it. The worker may notice it later, because Chrome delayed an alarm, restarted the service worker, or the computer woke up. `src/core/recovery.ts` then chooses one sound.

| What happened                              | Precise mode                                | Battery saver                               |
| ------------------------------------------ | ------------------------------------------- | ------------------------------------------- |
| Ordinary alert, such as a 5-minute warning | Still played when noticed within 20 seconds | Still played when noticed within 60 seconds |
| Interval finished, break, or next interval | Within 30 seconds                           | Within 90 seconds                           |
| Session finished                           | Within 30 seconds                           | Within 90 seconds                           |

A late reminder speaks the time left at the moment it is noticed. A warning that was scheduled as "5 minutes remaining" and is noticed 20 seconds late says "4 minutes 40 seconds remaining." The same rule applies in Spanish and Brazilian Portuguese.

When several alerts are overdue, Bugle plays one. Session completion wins, then the latest interval completion, then the latest other cue. The rest are superseded: they are marked fired and stay quiet. Alerts outside the window are missed. They are also marked fired, so they cannot pile up after a long sleep. A missed session completion can still post the single "session ended while suspended" notification when that setting is on.

These windows are product policy. They are not a promise that Chrome will deliver the alarm inside them. The per-second break countdown is only realistic in Precise mode. Battery saver can land too late for a one-second count to be meaningful, and a late count speaks the second that is left, or stays quiet when the break is already over.

A second reconcile does not play the same alert again. The fired key is stored on the session before the sound is requested.

## Known limitations

- Audio is not guaranteed. Chrome must be running, the output device must be available, and the system must not be silencing notifications or audio.
- Sleep and quitting Chrome pause playback. On the next wake or startup, elapsed wall-clock time counts. Bugle does not replay a stack of missed alerts. See [Delayed, missed, and recovered alerts](#delayed-missed-and-recovered-alerts).
- Precise mode keeps a loop running so Chrome is less likely to throttle the audio document. The default is a 40 Hz tone at a peak sample value of 0.002 and a gain of 1. The level is meant to be silent to a person. Settings can replace it with brown noise or pink noise at a separate volume. Those are synthesized in the extension. At 0 percent, the quiet tone plays again. An alert or spoken line lowers brown or pink noise to about one fifth for the length of the alert, then restores it. The quiet tone can still be a review question, because a silent loop is not the documented exception for background timers, and a reviewer may treat it as a hidden keepalive. Brown and pink noise are audible because the person chose them. Battery saver plays neither. Chrome's alarm documentation says an alarm may be delayed by an arbitrary amount beyond its schedule. This project has not measured that delay on a store-installed package. Do not quote a 30-second packed-alarm figure as a result from Bugle.
- Changing the system clock moves the session, because remaining time is derived from timestamps. Setting the clock backward does not undo time already counted in the current segment.
- Spoken alerts need a local voice for the selected language: English, Spanish, or Brazilian Portuguese. The rest of the interface stays English. The voice is Woman or Man, and each language picks its own installed voice for that choice from a short list of natural Apple and Microsoft voices whose gender comes from the vendors' own data ([src/core/voice-presets.ts](src/core/voice-presets.ts)). Novelty voices are skipped, and online voices are never used. If no local voice exists for the language, speech is skipped and the sound still plays. Nothing is sent to a speech service.
- A running session keeps the configuration it started with. Edits, including edits that update the selected preset, apply the next time you start. Restart repeats the setup that session started with. Volume is part of that snapshot. Length fields stay editable while the timer runs. Start waits until that session is finished or stopped, and until the draft is valid.
- The toolbar icon keeps counting after the window closes. It shows whole minutes, rounded up, so the final minute reads 1 in copper. The hover shows the time to the second, refreshed about once a minute. A packed install can move that icon a little late, because Chrome alarms can be delayed.
- Done stays on the toolbar icon for 5 minutes after the session's real end time. A packed install can clear it a little later, because Chrome alarms can be late. A session that ended more than 5 minutes before Chrome noticed does not show Done.
- Custom sounds are decoded in the extension. If a file cannot be decoded, or the file is missing, the player falls back to the chime and still finishes the request. Accepted types are MP3, WAV, Ogg, WebM, M4A, AAC, and FLAC, up to 1.5 MB, with at most eight files. The bytes live in IndexedDB (`bugle-sounds`), not in `chrome.storage.local`. The manifest does not request `unlimitedStorage`. The ordinary extension quota covers that cap. Chrome can still evict ordinary origin storage under heavy pressure. That is uncommon. A missing file falls back to the chime.
- A playback request can fail before the audio document accepts it. Bugle retries that same request up to three times, for at most 30 seconds, and not again once the document has accepted it. Pause, stop, restart, and a newer alert replace or interrupt the in-flight request. A lost completion after acceptance is not retried, because a retry could play the alert twice.
- Early builds used the working name `splittimer` for storage keys, alarms, the theme key, and the custom sound database. The worker and the pages move that data to the `bugle` names once, the first time they run, and then remove the old copies.
- Repeating alerts must be at least 5 seconds apart. A session can have at most 40 rules and 24 intervals.
- Firefox, Safari, mobile, and desktop shells are not implemented. `chrome.offscreen` is Chrome-specific.

## Troubleshooting

- **No icon after load.** Confirm you selected `dist/`, not the repository root. `dist/manifest.json` must sit next to `background.js` and the icon files.
- **The popup is blank after a rebuild.** Reload the extension on `chrome://extensions`. A stale service worker can still be running the previous script.
- **Settings still shows the previous screen after a rebuild.** Close that tab and open Settings again after you reload the extension.
- **Start stays off.** The session length, interval lengths, or an alert rule failed validation. Settings lists every issue under "Check before starting". The popup shows the first issue above the form. The usual case is custom intervals that do not add up to the session length.
- **The timer finishes late.** Settings, Timer, Background timing: choose Precise. Battery saver depends on Chrome alarms.
- **A steady noise starts with the timer.** Settings, Timer, Focus sound: Silent keepalive is the quiet tone. Brown noise and pink noise are optional and audible. Choose Silent keepalive, or switch to Battery saver. Alerts still play in Battery saver. They can be later.
- **No voice.** In Settings, Sounds, choose English, Spanish, or Portuguese (Brazil), then Preview voice. Install a matching voice in the operating system if the list says none is installed. Turn on "Speak announcements after the sound", and turn on speech for that event. The alert sound still plays when speech is unavailable.
- **A custom sound is silent.** Preview it. If decoding fails, Bugle plays the chime instead. Re-export the file as WAV or MP3 under 1.5 MB.
- **The session jumped forward.** The computer slept, Chrome was quit, or the clock changed. Paused sessions do not move. A running session uses the real clock.
- **Alerts fired twice.** The session stores each alert key before the sound is requested, and a second reconcile does not emit it again. A retry sends the same request only until the audio document accepts it. If you can reproduce two different plays, include the Recent alerts list and whether Precise mode was on.
- **Service worker inspection.** On `chrome://extensions`, open the Bugle service worker. Failures calling Chrome APIs are also written to local storage under the key `diagnostics`.

## Contributing

1. Branch from the current main line.
2. Keep timer rules in `src/core`. Pass Chrome, audio, and storage work through the platform and background layers.
3. Add or update a Vitest test when you change session, alert, preset, or validation behavior. Prefer an injected `now` over a real delay.
4. Run `npm test`, `npm run lint`, `npm run format:check`, and `npm run build` before opening a review. CI runs those, plus packaging and Playwright.
5. Match the existing Prettier style: 100 columns, single quotes, semicolons, trailing commas.
6. UI changes should keep native form controls and visible labels. The light, dark, and system buttons are the appearance control. The popup clock is decorative for assistive tech. The polite status text changes by phase or minute, not every second.
7. Do not add a backend, analytics, or host permissions for a local timer change.

## Future platforms

Edge, Brave, and Opera can load a Manifest V3 Chromium extension with little or no change, but that has not been verified here. Firefox and Safari need a different background and audio design because they do not offer the same offscreen-document model. Android, iOS, and a standalone desktop app would reuse `src/core` and replace `src/background`, `src/offscreen`, and `src/platform`.

Details, including product ideas that are intentionally out of this version, are in [docs/roadmap.md](docs/roadmap.md).

People using the timer should start with [docs/user-guide.md](docs/user-guide.md).
