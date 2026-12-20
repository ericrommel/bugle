# Bugle roadmap

This file records work that is intentionally outside the packaged 1.1.0 extension, plus later ideas. Version 1.1.0 is a general-purpose timer.

Last updated: 2026-12-20.

## Done in 1.1.0

- Late alerts are recovered, superseded, or missed instead of being marked fired with no sound after a few seconds.
- A playback request can be retried until the audio component accepts it. That is not a guarantee of speaker output.
- Announcements can use English, Spanish, or Brazilian Portuguese voices installed on the computer. The rest of the interface is still English.
- `unlimitedStorage` is not requested. Custom sounds stay in the local sound database, with the existing size cap.
- GitHub Actions runs typecheck, lint, format, unit tests, the production build, packaging, and Playwright.

## In the working tree, not in the 1.1.0 package

- A preset can be copied as a code or a Settings link and imported on another Bugle install. Bugle does not upload it. Custom audio files are left out and become built-in sounds. The packaged 1.1.0 zip does not include this.

## Near-term product improvements

- Store screenshots and a hosted privacy-policy URL, then submit the package described in `CHROMEWEBSTORE.md`.
- A small history of completed sessions on this device: name, planned length, and when it finished. Still local, still optional.
- Richer spoken phrases per rule, still using the operating system's voices.
- Assign default shortcuts for skip and cancel only if testing shows they do not collide with common Chrome shortcuts.

## Other browsers and devices

The timer rules in `src/core` are the piece to reuse. Scheduling, audio, storage, and the interface are the pieces to replace.

| Platform                     | Notes                                                                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Microsoft Edge, Brave, Opera | Chromium can load Manifest V3 extensions. Confirm offscreen audio, alarms, and the badge on each browser before claiming support. |
| Firefox                      | Needs a background design that does not depend on `chrome.offscreen`. The core library can stay.                                  |
| Safari                       | A separate extension project. Desktop Safari and iOS Safari have different limits. Do not assume the Chrome audio approach ports. |
| Android                      | A foreground service, or the platform's exact equivalent, would be required for reliable audio while the app is backgrounded.     |
| iOS and iPadOS               | Background audio and timers are constrained by the system. Investigate current platform rules before designing the interface.     |
| Desktop app                  | A shell around the same core, with a normal audio API, if a browser extension is the wrong home for a use case.                   |

Only Chrome is supported in 1.1.0. Edge, Brave, and Opera are still unverified.

## Supervised use, later and only after a real design

A parent timing a child's game was the original motivation. Version 1.1.0 does not lock, block, or supervise anything. Children's screen time is only a preset. The person at the computer can pause, stop, or change the timer.

A future supervised mode could explore:

- Setups saved by a parent.
- A PIN on settings, and a way to stop an active timer from being cancelled without that PIN.
- A request for more time that waits for approval.
- Remote status for a session that is already running.
- A local history of supervised sessions.

Those features need their own threat model. A PIN inside an extension can be removed by a person who can turn the extension off or use another profile. It is not a device lock.

Device-level parental controls, application blocking, and console integration are separate products. PlayStation 5 and other consoles may not offer a public API that lets a third-party timer start, stop, or observe a game. Do not promise that integration until the vendor's current terms and APIs have been read. Do not assume an extension can block a fullscreen game or another application.

If supervised mode is built, the unsupervised timer should remain available. Bugle's job is to make time audible, not to police it.

## Technical follow-ups

- Measure real alert latency on a packed or store-installed build in Precise mode and in Battery saver, on Windows and macOS, and publish the numbers next to the known limitations. The manual procedure is in `docs/manual-testing.md`. Do not publish a number that was not measured. Current Chrome alarm documentation allows an arbitrary delay and does not state a 30-second packed floor.
- Keep the quiet 40 Hz keepalive as the Precise-mode default. Brown and pink noise are optional focus loops on that same path. Removing Precise mode still needs a replacement that delivers short alerts.
- Revisit Chrome's alarm and offscreen lifetimes when the minimum Chrome version moves forward.
- Translate the rest of the interface. The speech catalog is ready for more announcement languages. The screens are still English on purpose.
- Host the privacy policy and fill the publisher fields in `CHROMEWEBSTORE.md` before any store submission.
