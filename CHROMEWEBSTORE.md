# Chrome Web Store Listing — Bugle

> Last Updated: 2026-12-20

This file is for the publisher. It is not shipped inside the extension zip. The package script zips only `dist/` and names the archive `bugle-<version>.zip`. Version 1.1.0 produces `bugle-1.1.0.zip`.

Before submission, confirm the publisher name matches the Chrome Web Store account. The privacy policy is already public at https://ericrommel.github.io/bugle-privacy/. The five screenshots are in `store/screenshots/` at 1280×800. Upload a package built from this source tree. An older local zip does not include focus sound or preset sharing, and a listing that describes them would not match that zip.

Character counts below were checked against the Chrome Web Store limits in force for this listing: name 75 characters (raised from 45 in February 2024), summary 132 characters. The store name must be identical to `name` in `public/manifest.json`. `short_name` stays `Bugle` so the toolbar and other tight spaces keep the short label. The manifest `description` is the same sentence as the summary.

## Store Listing

**Extension Name** [REQUIRED]

<!-- 47 characters. Limit 75. Must match manifest.json "name" exactly. -->

Bugle — Audio Interval Timer & ADHD Focus Clock

**Short Description** [REQUIRED]

<!-- 123 characters. Limit 132. Paste this exact sentence. It matches manifest.json "description". -->

Hear spoken interval alerts for ADHD focus, study, presentations, and shared screen time. Private, offline, and no account.

**Detailed Description** [REQUIRED]

<!-- Copy the text below into the store form. The store does not keep Markdown. Do not add API names. -->

```
Bugle is an audio interval timer for people who lose track of time. It started as a way for a parent and a child with ADHD to share a gaming turn without staring at a clock. You hear the time pass, then you choose what to do next.

Bugle does not block apps or lock the computer. The person at the keyboard can pause or stop. It is a timer, not a medical device and not a parental control.

ADHD and focus
• Hear default alerts at 50%, 25%, 10%, 5%, and at the end of a part. A percent alert speaks the time left, such as "15 minutes remaining."
• Close the window, switch tabs, or use another app. The timer keeps going, and the toolbar icon keeps showing the time left.
• In Precise mode, keep a very quiet tone or switch it for brown noise or pink noise, with its own volume. The noise dips while an alert plays, then returns. Battery saver leaves that sound off.

Parents and kids
• Start from Gaming session or Children's screen time, then change the length. A turn can be split into equal parts with a short break.
• Copy a setup as a code or a link and paste it into Bugle on another computer. A parent, teacher, or ADHD coach can hand over a setup with no account.
• Nothing is uploaded. Sound files you added are left out, and the imported setup uses built-in sounds.

Presentations and work
• Presentation starts at 30 minutes and alerts when 10, 5, and 1 minute remain.
• Professional task starts at 60 minutes with a soft reminder every 15 minutes.
• Use the same alerts for every part, for one part, or for the whole session.

Workouts and cooking
• Workout starts as warm-up, work, rest, and cool-down. The break between parts does not shorten the next part.
• Name your own parts for a routine or a recipe. When parts have their own lengths, those lengths have to add up to the session.
• An alert can apply to one named part, such as the last 30 seconds of each work part.

Also included
• Add up to eight of your own sounds, 1.5 MB each. If a file is missing, Bugle plays a built-in chime.
• Spoken alerts can use an English, Spanish, or Brazilian Portuguese voice already on the computer. If none matches, the sound still plays. The words are generated on this device.
• Choose light, dark, or match the system. The choice applies right away.
• Other starting points you can change: Study session and Quick focus session. Edits save as you make them. A timer that is already running keeps the setup it started with.

How to start
1. Click the Bugle icon.
2. Pick a setup, or set the length.
3. Press Start in that window. The window closes and the timer keeps going.
4. Open Settings for intervals, alerts, sounds, and shared setups.

Privacy
Bugle has no account, no server, and no tracking. It does not read the pages you visit. Timer setups, the running session, and any sounds you add stay on this device. A share code is created here and leaves only if you copy it and send it yourself. Removing Bugle removes that local data.

Good to know
• Sounds play only while Chrome is running and the computer is awake.
• After sleep, or after Chrome was quit, the session catches up to the clock. Missed alerts are not replayed in a stack. One notice can say the session ended, when that option is on.
• Battery saver can be less exact because a wake-up may be delayed. Precise mode keeps the quiet tone, or the noise you chose, so short alerts stay closer to the clock.
• Done stays on the icon for 5 minutes after a session finishes.
• Anyone using this Chrome profile can pause or stop a timer.

For help, use the support contact on this listing.
```

**Category** [REQUIRED]

Productivity

**Single Purpose** [REQUIRED]

Plays spoken countdown and interval alerts while the user keeps working in Chrome or another application.

**Primary Language** [REQUIRED]

English

## Graphics & Assets

| Asset                          | Dimensions  | Status         | Filename                                                                       |
| ------------------------------ | ----------- | -------------- | ------------------------------------------------------------------------------ |
| Store Icon [REQUIRED]          | 128×128 PNG | ✅ Ready       | `public/icons/icon-128.png` (copied to `dist/icons/icon-128.png` by the build) |
| Screenshot 1 [REQUIRED]        | 1280×800    | ✅ Ready       | `store/screenshots/01-hear-the-time.png`                                       |
| Screenshot 2 [RECOMMENDED]     | 1280×800    | ✅ Ready       | `store/screenshots/02-percent-alerts.png`                                      |
| Screenshot 3 [RECOMMENDED]     | 1280×800    | ✅ Ready       | `store/screenshots/03-focus-noise.png`                                         |
| Screenshot 4                   | 1280×800    | ✅ Ready       | `store/screenshots/04-share-a-setup.png`                                       |
| Screenshot 5                   | 1280×800    | ✅ Ready       | `store/screenshots/05-on-this-device.png`                                      |
| Small Promo Tile [RECOMMENDED] | 440×280     | ⬜ Not created | Bugle / Hear the time                                                          |
| Marquee Promo Tile             | 1400×560    | ⬜ Not created | An audio timer for focus, study, and shared turns                              |

The five files below are 1280×800 PNGs. Each one is a real Bugle screen, in the dark theme, centered on a plain background with one headline. Promo tiles are still optional.

### Screenshot storyboard

1. **Hear the time.** Second line: "Don't watch the clock." Running Gaming session in the popup: 30:00 on interval 1 of 2, session time left 1:00:00, Pause, Stop, Skip, and Restart. This is the search image, so the countdown is the largest text in the card.
2. **50%, 25%, 10% left.** Second line: "Spoken as time remaining." Settings, Alerts tab. Alert 1 is 50% remaining and says it is spoken as the time left. Alert 2 shows 25. The 10%, 5%, and end alerts are the next rows in that same list.
3. **Noise that steps aside.** Second line: "Brown or pink, quieter during an alert." Settings, Timer tab. Precise mode is on. Focus sound is Brown noise or Pink noise, and the volume is above zero. The quiet-tone choice can stay visible. Do not show Battery saver as if the noise were playing. Battery saver leaves that sound off.
4. **Share a setup.** Second line: "A code. Nothing uploaded." Settings, Presets tab. Show Share on one preset and the import field with its hint that nothing is uploaded. A Copied! confirmation is enough. You do not need a long code in the shot.
5. **On this device only.** Second line: "Presentation, workout, screen time." The captured file shows the popup preset list scrolled to Quick focus session, Presentation, Workout, Professional task, and Children's screen time. The header still says Gaming session. No account UI and no cloud icon.

Small promo tile, if you make one: large word "Bugle", small line "Hear the time", same icon and colors as the store icon. Marquee, if you make one: "An audio timer for focus, study, and shared turns." Leave the center quiet enough to read at half size. Do not write "Editor's Choice", "Number one", or a medical claim.

The 16, 48, and 128 icons are generated by `npm run icons`. Submit the 128 icon as the store icon.

## Permissions Justification

Paste one row into the dashboard field for that permission. There are no host permissions. `unlimitedStorage` is not requested.

| Permission    | Type        | Justification                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| storage       | permissions | Saves this extension's timer setups, preferences, and the running session on the device. Closing the popup or restarting Chrome does not reset the countdown or play the same alert twice. Bugle does not use synced storage, so this data is not copied to a Google account by the extension. A failed step can leave a short local diagnostic note. That note is not sent anywhere. |
| alarms        | permissions | Wakes the extension for the next alert, and on a half-minute backup, after Chrome suspends the background page. Battery saver depends on these wake-ups. Chrome may delay one. Precise mode still schedules them as a backup while audio is playing. They are used only for the timer.                                                                                                |
| offscreen     | permissions | Paste the block under "offscreen justification" below. The only declared reason is `AUDIO_PLAYBACK`.                                                                                                                                                                                                                                                                                  |
| notifications | permissions | Shows a notice when a session finishes while the computer was asleep or Chrome was closed, and when the person turns on a notice for each alert. Per-alert notices are off by default. Notices are not used for marketing or for anything unrelated to the timer.                                                                                                                     |

`unlimitedStorage` is not requested. Timer data in local extension storage is a small JSON document, inside the default 10 MB quota. Custom audio files, at most eight and 1.5 MB each, are stored in the extension's local database. Chrome's ordinary origin quota covers that cap. A missing file falls back to a built-in chime. There are no host permissions. The extension does not read websites.

The permission warnings a person actually sees at install are narrow. `notifications` is the one that asks to display notifications. `storage`, `alarms`, and `offscreen` do not grant access to browsing history, page contents, or accounts.

### offscreen justification

Paste this into the dashboard field for `offscreen`. It matches `chrome.offscreen.createDocument` in `src/background/index.ts`: the `reasons` array contains `AUDIO_PLAYBACK` and nothing else, and the justification string is the sentence in quotation marks.

```
The only offscreen reason is AUDIO_PLAYBACK. createDocument is called with that reason and no other. The justification stored in the extension is "Play timer alerts and ambient focus noise while the popup is closed."

The offscreen document plays the timer's alert sounds. In Precise mode it can also play the ambient focus noise the person chose: a very quiet tone, brown noise, or pink noise. The toolbar popup closes after Start, so this document keeps those sounds playing while the person is in another tab or application. The document does not read websites and has no access to page contents. Bugle closes it when the timer no longer needs audio.
```

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

Timer setups, the active session, preferences, the latest playback note, a local diagnostic note after a failure, and optional audio files remain on the device for this extension. Audio files are in the extension's local database. The other items are in this extension's local storage. They are not transmitted off the device, not synced to a Google account by this extension, and not received by the developer.

A share code is built on the device when the person presses Share. Bugle does not upload it. It leaves the device only if that person copies it and pastes or sends it. The code contains the preset name, lengths, break, and alert rules. It does not contain audio files, theme, focus sound, or speech choices. This is not collection by the extension and not off-device transmission by the extension.

Bugle does not ask for a diagnosis or any other health information. The ADHD wording in the listing describes who the timer is for. It is not a health record.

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

https://ericrommel.github.io/bugle-privacy/

The private source repository cannot turn on GitHub Pages on the current GitHub plan. The URL above is a separate public repository, [bugle-privacy](https://github.com/ericrommel/bugle-privacy), which contains only this policy. The source repository stayed private. `docs/privacy.html` is the page that was published. Keep it in step with `docs/privacy.md`, then push that HTML to `bugle-privacy` before the next submission.

A Chrome Web Store update published on 2026-12-16 says that, once the change is live and its four-week transition ends, a privacy-policy URL will be required for new submissions and updates even when "I do not collect any user data" is selected. Confirm the dashboard text at submission time. This extension has not been submitted. The policy URL already answers without a login.

The hosted policy must match this section: local storage only, no account, no analytics, no reading of web pages, optional local audio files, and a share code that Bugle itself does not upload.

## Distribution

**Visibility**: Public

**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]

Eric Dantas

**Contact Email** [REQUIRED]

ericrommel@gmail.com

**Support URL / Email** [RECOMMENDED]

ericrommel@gmail.com

**Homepage URL** [RECOMMENDED]

[PUBLISHER: project or personal site. Leave blank until one exists.]

## Version History

| Version | Date       | Changes                                                                                                                                                                                                                                                                                            | Status                                               |
| ------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1.0.0   | 2026-12-19 | First local build. Session and interval timers, configurable alerts, built-in and custom sounds, presets, background playback, local storage only. Not submitted to the store.                                                                                                                     | Draft, superseded locally by 1.1.0                   |
| 1.1.0   | 2026-12-20 | Spoken late alerts, English, Spanish, and Brazilian Portuguese, optional brown or pink noise in Precise mode, preset share codes, and removal of unlimitedStorage. This listing describes that source tree. Not submitted. Do not upload an older zip that predates focus sound or preset sharing. | Ready to package from current source. Not submitted. |

## Review Notes

### Known Issues / Limitations

Reviewers should expect:

- No host permissions, no remote code, no analytics, and no account.
- The single purpose is the timer. Brown noise, pink noise, and preset sharing are parts of that timer. The extension does not block other applications and does not provide parental controls. Children's screen time is a preset name. The listing says this in the second paragraph so the ADHD and screen-time wording is not a medical or supervision claim.
- The only offscreen reason is AUDIO_PLAYBACK. There is no other reason in the `reasons` array. The document plays alert sounds and, in Precise mode, the optional ambient focus noise (a very quiet tone, brown noise, or pink noise) while the popup is closed. The in-code justification is "Play timer alerts and ambient focus noise while the popup is closed." The document does not read websites. Bugle closes it when the timer no longer needs audio. Precise mode keeps a loop running so Chrome is less likely to throttle audio between alerts. The default is a 40 Hz tone at peak 0.002, meant to be very quiet. Silent audio is not Chrome's documented exemption for background timers, so a reviewer may ask about it. Brown noise and pink noise are optional, synthesized in the extension, and audible because the person selected them and set the volume. While that noise is playing, an alert ducks it and then restores it. The quiet tone is not ducked. Battery saver does not play the loop and relies on alarms. Chrome may delay an alarm by more than its schedule. This package does not claim a measured store-install delay.
- Sounds cannot play while Chrome is quit or the computer is asleep. On the next startup the session advances to the current time. Missed alerts are not replayed in a burst. One notification can report that a session ended, when that option is on.
- Speech uses voices installed on the computer. There is no network speech service. English, Spanish, and Brazilian Portuguese are the choices. A missing voice still plays the alert sound.
- A shared preset is a text code or a link the person copies. The extension does not upload it. Custom audio bytes are not inside the code.

### Rejection History

| Date | Reason | Fix Applied | Resubmitted |
| ---- | ------ | ----------- | ----------- |
|      |        |             |             |
