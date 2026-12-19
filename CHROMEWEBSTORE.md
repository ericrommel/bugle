# Chrome Web Store Listing — Bugle

> Last Updated: 2026-12-19

This file is for the publisher. It is not shipped inside `bugle-1.0.0.zip`. The package script zips only `dist/`.

Before submission, replace every `[PUBLISHER: …]` field, host `docs/privacy.md` at a public URL, and add at least one screenshot at 1280×800 or 640×400.

## Store Listing

**Extension Name** [REQUIRED]

Bugle

**Short Description** [REQUIRED]

<!-- 107 characters. Must stay within 132. -->

Hear session and interval timers while you work, play, or study. Alerts keep running with the popup closed.

**Detailed Description** [REQUIRED]

<!-- Copy the text below into the store form. The store does not keep Markdown. -->

```
Bugle is a countdown you can hear. Set a session, press Start, and keep working, playing, or studying. Sounds tell you how much time is left, so you do not have to watch the clock.

Split a session into equal parts or into parts with their own lengths and names. Alerts can fire at a percent remaining, at a time remaining, after time has passed, or on a repeating schedule. A percent alert speaks the time that is left, such as "5 minutes remaining." Use the same alerts for every part, for one part, or for the whole session. A short break between parts is optional and counts down its last few seconds. The break does not shorten the next part.

Built-in sounds work right away. Change the sound, the volume, or add your own audio file. Each moment, including start, pause, resume, and the end, can play a sound, speak, or both. Pause and resume stay quiet unless you turn them on. Optional spoken reminders, such as "Five minutes remaining," use an English voice on your computer.

Start from a ready-made setup for a game, a study block, a presentation, a workout, an hourly task, or screen time, then change it. Changes save as you make them and update that setup. Reset built-in presets restores the ones still in your list. A timer that is already running keeps the setup it started with.

The toolbar icon opens Start, Pause, Stop, and Restart for the setup you already chose. Change setup stays in that window so you can pick another or edit it. Press Start and that window closes. The timer keeps going after that, and also after you switch tabs, minimize Chrome, or use another app. The icon keeps showing the time left after you close the window, and Done stays for about 5 minutes after a session finishes. Sun, moon, and system buttons in the timer and in Settings choose the appearance. Your setups stay on this device. Bugle has no account and does not send your timers anywhere.

Anyone using this Chrome profile can pause or stop a timer. Bugle does not block apps or lock the computer.

Precise timing keeps short alerts on time, and it stays quiet between alerts. Battery saver is for long timers, and after a store install those alerts can be up to about 30 seconds late. Sounds play only while Chrome is running and the computer is awake.
```

**Category** [REQUIRED]

Productivity

**Single Purpose** [REQUIRED]

Plays configurable countdown and interval alerts while the user keeps working in Chrome or another application.

**Primary Language** [REQUIRED]

English

## Graphics & Assets

| Asset                          | Dimensions          | Status         | Filename                                                                       |
| ------------------------------ | ------------------- | -------------- | ------------------------------------------------------------------------------ |
| Store Icon [REQUIRED]          | 128×128 PNG         | ✅ Ready       | `public/icons/icon-128.png` (copied to `dist/icons/icon-128.png` by the build) |
| Screenshot 1 [REQUIRED]        | 1280×800 or 640×400 | ⬜ Not created | Quick controls with a running countdown, and the toolbar badge                 |
| Screenshot 2 [RECOMMENDED]     | 1280×800 or 640×400 | ⬜ Not created | Settings, Alerts, showing mixed alert types                                    |
| Screenshot 3 [RECOMMENDED]     | 1280×800 or 640×400 | ⬜ Not created | Settings, Presets, showing the built-in list                                   |
| Screenshot 4                   | 1280×800 or 640×400 | ⬜ Not created |                                                                                |
| Screenshot 5                   | 1280×800 or 640×400 | ⬜ Not created |                                                                                |
| Small Promo Tile [RECOMMENDED] | 440×280             | ⬜ Not created |                                                                                |
| Marquee Promo Tile             | 1400×560            | ⬜ Not created |                                                                                |

### Screenshot Notes

Show the popup during a running split session so the countdown, interval name, progress, and primary button are visible. A second image should show alert rules. A third should show presets. Capture both light and dark if the listing allows more than one. Do not show personal tabs or account names in the browser chrome.

The 16, 48, and 128 icons are generated by `npm run icons`. Submit the 128 icon as the store icon.

## Permissions Justification

| Permission       | Type        | Justification                                                                                                                                                  |
| ---------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| storage          | permissions | Saves presets, sound choices, and the running session on the device so closing the popup or restarting Chrome does not reset the countdown or repeat an alert. |
| alarms           | permissions | Wakes the extension at the next alert and on a backup schedule so a countdown can finish after Chrome has suspended the background page.                       |
| offscreen        | permissions | Plays alert sounds while the popup is closed and the user is in another tab, window, or application.                                                           |
| notifications    | permissions | Shows a notice when a session finishes while the computer was asleep or Chrome was closed, and when the user opts in to a notice for each alert.               |
| unlimitedStorage | permissions | Stores up to eight audio files the user adds, up to 1.5 MB each, together with timer data, beyond the default local storage quota.                             |

There are no host permissions. The extension does not read websites.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

Timer setups, the active session, preferences, and optional audio files remain in Chrome's local storage for this extension. They are not transmitted off the device, not synced to a Google account by this extension, and not received by the developer.

| Data Type                    | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
| ---------------------------- | ---------- | ----------------------- | ------- | -------------------------- |
| Personally identifiable info | No         | No                      |         | No                         |
| Health info                  | No         | No                      |         | No                         |
| Financial info               | No         | No                      |         | No                         |
| Authentication info          | No         | No                      |         | No                         |
| Personal communications      | No         | No                      |         | No                         |
| Location                     | No         | No                      |         | No                         |
| Web history                  | No         | No                      |         | No                         |
| User activity                | No         | No                      |         | No                         |
| Website content              | No         | No                      |         | No                         |

Local timer configuration is not listed as collected user data because the developer never receives it and the extension never sends it. The privacy policy still describes that local storage so users know where setups live.

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]

[PUBLISHER: host `docs/privacy.md` at a stable public URL and paste that URL here. The page must be live before you submit. Replace the contact line in that file first.]

## Distribution

**Visibility**: Public

**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]

[PUBLISHER: legal name or developer account name. Do not invent one in this file.]

**Contact Email** [REQUIRED]

[PUBLISHER: public contact email for the store listing.]

**Support URL / Email** [RECOMMENDED]

[PUBLISHER: issues URL or support email. The in-repo user guide is `docs/user-guide.md`.]

**Homepage URL** [RECOMMENDED]

[PUBLISHER: project or personal site. Leave blank until one exists.]

## Version History

| Version | Date       | Changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Status |
| ------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1.0.0   | 2026-12-19 | First release. Session and interval timers, configurable alerts, built-in and custom sounds, presets, background playback, local storage only. Settings can stop the session that is running, and Start waits until that session is finished. A running timer keeps the setup it started with. The popup closes when a session starts. Percent alerts speak the time left. A break counts down its last few seconds. Sun, moon, and system buttons set the appearance from the popup and from Settings. Preset edits save as you make them, and built-in presets still in the list can be reset to their originals. The toolbar icon opens quick controls for the current setup. Change setup stays in that window. The toolbar time keeps counting after the window closes, and Done clears about 5 minutes after a session finishes. | Draft  |

## Review Notes

### Known Issues / Limitations

Reviewers should expect:

- No host permissions, no remote code, no analytics, and no account.
- Alert audio plays while the popup is closed. Precise mode keeps a tone running at a level meant to be silent, so Chrome does not suspend that audio between alerts. Battery saver does not play the tone. Alerts can then be about 30 seconds late.
- In a packed extension, Battery saver alerts can be about 30 seconds late because of Chrome's alarm interval. Precise mode is the default.
- Sounds cannot play while Chrome is quit or the computer is asleep. On the next startup the session advances to the current time. Missed alerts are not replayed in a burst. One notification can report that a session ended, when that option is on.
- The extension does not block other applications and does not provide parental controls.

### Rejection History

| Date | Reason | Fix Applied | Resubmitted |
| ---- | ------ | ----------- | ----------- |
|      |        |             |             |
