# Bugle roadmap

This file records work that is intentionally outside version 1.0.0. The current product is a general-purpose timer for Chrome. None of the items below are implemented.

Last updated: 2026-12-19.

## Near-term product improvements

- Store screenshots and a hosted privacy-policy URL, then submit the package described in `CHROMEWEBSTORE.md`.
- A small history of completed sessions on this device: name, planned length, and when it finished. Still local, still optional.
- Export and import presets as a JSON file so a setup can move to another computer without an account.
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

Only Chrome is supported in 1.0.0.

## Supervised use, later and only after a real design

A parent timing a child's game was the original motivation. Version 1.0.0 does not lock, block, or supervise anything. The person at the computer can pause, stop, or change the timer.

A future supervised mode could explore:

- Setups saved by a parent.
- A PIN on settings, and a way to stop an active timer from being cancelled without that PIN.
- A request for more time that waits for approval.
- Remote status for a session that is already running.
- A local history of supervised sessions.

Those features need their own threat model. A PIN inside an extension can be removed by a person who can turn the extension off or use another profile. It is not a device lock.

Device-level parental controls, application blocking, and console integration are separate products. PlayStation 5 and other consoles may not offer a public API that lets a third-party timer start, stop, or observe a game. Do not promise that integration until the vendor's current terms and APIs have been read. Do not assume an extension can block a fullscreen game or another application.

If supervised mode is built, the unsupervised timer should remain available. Bugle's job in 1.0.0 is to make time audible, not to police it.

## Technical follow-ups

- Measure real alert latency on a packed build in Precise mode and in Battery saver, on Windows and macOS, and publish the numbers next to the known limitations.
- Decide whether the keepalive tone's level should be user-adjustable, or whether Battery saver plus alarms is the only quiet option.
- Add an end-to-end test for a two-interval session with a short break, if the headed runtime stays reliable in CI.
- Revisit Chrome's alarm and offscreen lifetimes when the minimum Chrome version moves forward. The 30-second packed alarm floor and the offscreen audio lifetime are browser policy, not choices in this repository.
