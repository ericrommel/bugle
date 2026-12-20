# Bugle manual testing checklist

Use this after `npm run build`, with `dist/` loaded as an unpacked extension in Chrome 120 or newer. Automated tests cover the timer math, the popup quick view and setup view, the toolbar badge, and the settings page, including theme, preset edits, and reset. This list is the part that needs ears, a real toolbar, and a real desktop.

Mark each item pass or fail, and note the Chrome version and operating system.

## Setup

- [ ] The toolbar shows the gold bugle (coil and bell) on a dark square, sharp at normal and high-DPI sizes. The badge does not cover the bell.
- [ ] The icon opens the quick view: a large centered timer, "Gaming session ▾" under it, and one brass Start button. Skip, Restart, and Stop are hidden until a session runs. Clicking the setup name opens the setup view in the same window, with the back arrow, Setup, and a gear. The back arrow returns to the quick view. No second window opens.
- [ ] From the quick view, start a short session. The window closes. Open the icon again. The timer is brass, a thin progress bar shows, and the button says Pause.
- [ ] Drag the progress bar forward past the halfway point: nothing plays, the timer jumps, and the halfway alert never plays. Alerts after the new spot still play. Drag back before halfway: the halfway alert plays again when reached. Focus the bar and use the arrow keys, Home and End: End stops one second before the end. Moving a paused session keeps it paused. Pause turns it into Resume and greys the timer. Stop finishes the session. Restart runs the setup that session started with.
- [ ] In the setup view while a session runs, a slim strip under the header shows the time left and the state. Clicking it returns to the quick view. The footer says "Changes apply the next time you start" instead of the Start button.
- [ ] Preset ⋯ menu: Share copies a code, Duplicate adds a copy, Delete and Reset built-in presets each ask inside the popup first (no browser dialog).
- [ ] Settings opens in a browser tab and shows Timer, Intervals, Alerts, Sounds, and Presets.
- [ ] The quick view header's theme toggle cycles System, Light, Dark, and its tooltip says the current one. Settings shows sun, moon, and system buttons. Changing either updates the other.
- [ ] Keyboard: Tab reaches every popup control, each with a visible brass focus ring. Space starts and pauses when focus is not in a field. On Settings, arrow keys move across the tabs when the browser does not do that itself.

## A simple session

- [ ] Set 0 hours, 0 minutes, 10 seconds, leave split off, and start from the popup. The window closes. Open the icon. The status is Running and the clock counts down. You hear the session-started sound. With speech on, it says "Session started" and the length. Starting from Settings leaves that tab open.
- [ ] Turn off Play sounds and start again. You hear speech only when speech is on. Turn off speech and leave Play sounds on. You hear the sound only. With both off, Start is silent.
- [ ] Restart plays the session-started announcement again.
- [ ] The toolbar badge shows whole minutes left in brass and keeps changing after the window closes. It turns copper in the final minute. The tooltip reads "Bugle · 18:42 left · Running" and updates about once a minute, not every second.
- [ ] With Gaming session selected, the popup says Precise mode is on and does not offer a switch.
- [ ] Switch to Professional task. The notice offers Use Battery saver. After choosing it, the notice says Battery saver is on.
- [ ] Set a 1-minute session while Battery saver is on. The notice offers Use Precise mode.
- [ ] Pause. The status is Paused, the badge turns grey, the tooltip says "Bugle · Paused", and the clock stops. You do not hear an alert or speech. An announcement that was still playing stops.
- [ ] Resume stays quiet. In Settings, under Sounds, turn on Session paused and Session resumed, start again, and hear only the parts you enabled.
- [ ] Wait several seconds, resume, and confirm the remaining time did not drop during the pause.
- [ ] Restart returns the clock to the original length and status Running.
- [ ] Stop finishes the session. The status says ✓ Session done, the badge says Done, and speech says "Session completed."
- [ ] Let a 10-second session finish. The session-finished sound plays once, the status becomes ✓ Session done, and the badge says Done. About 5 minutes later the badge is clear. A session that ended while Chrome was quit, more than 5 minutes before you reopen it, does not show Done.

## Popup closed and other windows

- [ ] Start a 30-second session, close the popup immediately, and do not reopen it until the end. The finished sound still plays and the badge reaches Done.
- [ ] Start a 45-second session, close the window, and do not open it again. The badge keeps counting. An alert still plays.
- [ ] Switch to another Chrome window and confirm the same.
- [ ] Minimize Chrome and confirm the alert still plays while another desktop app is in front.
- [ ] Start a short session, open a full-screen video or game, and confirm the end sound plays without leaving full screen.
- [ ] Pause with Alt+Shift+S while the popup is closed. The badge turns grey. Press the shortcut again and the countdown continues.

## Intervals and breaks

- [ ] Start Gaming session. The popup shows interval 1 of 2.
- [ ] Skip. The interval-finished sound plays, the status says Between intervals, and the next interval name is shown. With Gaming session's speech on, the 5-second break counts "5", "4", "3", "2", "1" with the clock, then says the next part's name when that part starts.
- [ ] The following interval's clock starts at 30:00 after the break, not at 29:55.
- [ ] Set the break to 0 and skip again. The next interval starts without a Between intervals pause.
- [ ] Skip the last interval. The session-finished sound plays and the status is Skipped. Speech says "Session skipped." There is no extra break.
- [ ] Build two custom intervals, 20 seconds and 40 seconds, with the session at 1 minute. Start succeeds.
- [ ] Change one interval so the totals differ. Start is refused and the message names both totals.
- [ ] Use this total, or Split equally, and start succeeds.

## Bugle calls

Listen with the volume at a normal level. Each call is about one and a half seconds or less.

- [ ] In Settings, Sounds, every "Bugle call" entry in a sound picker previews with its Preview button: Start rises, Interval is bright, Break falls, Last minute repeats one note three times, Done rises and holds.
- [ ] Switch Bugle call tone between Gentle and Bright. Each change plays the Interval call in the new tone. Bright sounds edgier.
- [ ] In the popup header, the bugle pill shows the same tone. Clicking it switches the tone, plays the Interval call, and the timer glows briefly. Settings shows the new tone without a reload.
- [ ] Choose Chimes as the sound set in the popup. The bugle pill and the Tone control disappear. Choose Bugle calls again and they return.
- [ ] Start Gaming session: you hear Start. Skip: you hear the Skip call (a quick hop up), not Break. After the break: Interval. Let a short session finish: Done. Skipping the last interval plays Done.
- [ ] A 50% alert plays the one-note Checkpoint call. With Bright tone and volume at 50%, Skip and Checkpoint follow both.
- [ ] Add an alert for 1 minute remaining. Switching the set to Bugle calls gives it the Last minute call, and every other built-in alert gets Checkpoint. No chime is left in a Bugle setup.

## Army calls

- [ ] Settings, Sounds: choose Army calls. Army shows "Follows voice language". Hear every call lists six calls for each army; every Preview button plays something.
- [ ] Português (Brasil) as voice language: Start is Alvorada and ends on a held low C, not on the high G. A new interval is Instrução ou Exercício, a break is Rancho, a 1-minute alert is Revista do Recolher, Done is Retirar.
- [ ] Español: Start is Diana, a new interval is Llamada, a break is Fajina, a 1-minute alert is Atención (very short), Done is Retreta.
- [ ] English: Start is Reveille, a new interval is Fatigue Call, a break is Mess Call, a 1-minute alert is First Call, Done is Recall. No moment falls back to a Bugle call.
- [ ] Turn on Play end-of-day call: a finished session plays Taps (English), Silencio (Español) or Silêncio (Português (Brasil)) instead of Done. Taps holds its long note about 2.4 s. Off by default.
- [ ] Skip in an Army session plays Bugle's Skip call. Tone and volume apply to Army calls. A call never plays twice for one moment.
- [ ] With speech on, the call plays first and the voice follows.
- [ ] With the popup open while a call plays, the timer pulses once. With reduced motion on in the system, it does not.
- [ ] Volume at 0 silences the calls. A call is never heard twice for one moment.

## Alerts you can hear

Use a 1-minute session so the wait stays short. Turn on speech for one rule if a voice for the selected language is installed.

- [ ] Percent: on a 1-minute session, the 50% alert plays near 0:30 and speech says "30 seconds remaining."
- [ ] Time remaining: 10 seconds remaining plays near 0:10.
- [ ] Elapsed: 15 seconds after the start plays near 0:45 left on a 1-minute session.
- [ ] Repeating: every 15 seconds plays more than once. That reminder does not play at the instant you press Start. The session-started sound can.
- [ ] A rule set to one interval does not play during the other interval.
- [ ] A whole-session rule measures the full session. A 5-second break between intervals does not eat into that timeline.
- [ ] Two rules at the same moment do not play on top of each other. You get at most two sounds in a row and one spoken line.
- [ ] The 0% alert and the interval-finished sound do not both blast at once.
- [ ] With no session, Preview (next to the sound set in the popup) plays the alert and then says "No session is active." Turn off Play sounds and it speaks only. Turn off speech and it plays only the alert.
- [ ] Start a session and press Preview again. The spoken line matches the timer on screen.
- [ ] Preview on the Sounds page plays the sound next to that button.
- [ ] Volume at 0 is silent. Turning Play sounds off is silent. A single rule can have its sound off while others play.
- [ ] Add a short WAV or MP3 under 1.5 MB, preview it, assign it to a rule, and hear it during a session.
- [ ] A file that is too large or the wrong type shows an error and is not added.

## Persistence

- [ ] Pause a session, close the popup, reopen it. Status is Paused and the clock matches.
- [ ] Start a session, quit Chrome completely, open Chrome again before the session should end. The session is still running and the remaining time matches the clock, not "frozen at quit".
- [ ] Pause a session, quit Chrome, reopen later. The remaining time matches the pause, not the time you were away.
- [ ] Let a session expire while Chrome is quit. On the next launch the status is Completed. You do not hear a burst of every missed alert. With the sleep notification setting on, one notification reports that the session ended.
- [ ] Create a preset, restart Chrome, and confirm the preset is still listed.
- [ ] Delete a built-in preset, restart Chrome, and confirm it stays deleted until you press Restore.
- [ ] With Gaming session selected, change the session length. The fields stay editable, the preset line still says Gaming session, and the new length is still there after you reopen the popup.
- [ ] Choose Custom setup, change the length again, and confirm Gaming session still has the previous length.
- [ ] Reset built-in presets and confirm Gaming session is 60 minutes again. A preset you created is unchanged. A built-in you already deleted stays deleted. Keep cancels the reset.
- [ ] On Settings, then Presets, press Share on a preset. The page says Copied! Paste that code into Import a preset, preview it, and save it. The new preset has the same lengths. If the name already exists, the new one ends with (Imported). Open the copied link in a new tab and confirm the preview appears, and that the preset is not saved until you press Save.
- [ ] While a session is running, switch among sun, moon, and system. The screen changes immediately and the clock keeps its current time.
- [ ] Start a session, change the length, and confirm the fields stay editable and the clock does not jump. Start stays unavailable until you stop. Stop, then Start, and confirm the new length is what runs.
- [ ] Start a session, change the length, press Restart, and confirm the clock returns to the length that session started with.

## Resume and duplicates

- [ ] Hear the halfway alert, pause, wait, resume. The halfway alert does not play again.
- [ ] Skip before a later alert. That alert does not play after the skip.
- [ ] Stop during a session. No further alerts from that session play.

## What this list does not prove

A pass on one machine does not promise audio on every machine. Muted output, Bluetooth devices, Do Not Disturb, and Chrome's notification settings can hide sound. Hearing a chime is a different check from the playback record used by the automated tests. That record only says the audio component accepted, finished, failed, or gave up on a request. Record the Chrome version, the operating system, Precise or Battery saver, and whether the extension was unpacked or installed from a package.

## Packed extension

Playwright loads Bugle unpacked, with `--load-extension`. That is not the same as a Chrome Web Store install. Current Chrome alarm documentation says an alarm fires at most once a second and may be delayed by an arbitrary amount. It does not publish a separate packed-extension number. Older Chrome material described a roughly 30-second clamp for packed alarms and an exemption for unpacked loads. Do not treat that historical figure as a measurement of this build.

A side-loaded `.crx` is often rejected by current Chrome. This repository does not automate a store-installed package. Use this procedure on a machine where you can install the package the way a user will, or load `dist/` only as a development comparison and label it unpacked.

1. Build with `npm run package`. The zip is `bugle-<version>.zip` in the project root. For a store test, upload that zip to the developer dashboard and install it from the store, or from a trusted tester release. Write down the version.
2. In Settings, Timer, note whether Precise mode or Battery saver is on.
3. Start a 20-second session with split off and speech on. Write the clock time when you press Start, when you hear the end, and what the toolbar badge shows. The end should be close to 20 seconds in Precise mode. In Battery saver, write the delay you actually heard. Do not fill in an expected delay from this document.
4. Repeat with a 2-minute session that has a 10-second warning. Note when the warning was scheduled and when you heard it. The spoken line should match the time still left, not the scheduled "10 seconds" if it was late.
5. Start Gaming session, skip once, and listen for the 5-second break. In Precise mode the count should follow the clock. In Battery saver, write whether any digits were late, skipped, or spoken together.
6. Start a 10-minute session, close the popup, and check the badge after a minute. It should have moved. Write the badge text and the popup clock if you open it.
7. Leave a 1-minute session running, quit Chrome, and open it again after the minute. The status should be Completed. You should not hear every missed alert. With the sleep notification on, one notice can say the session ended.
8. Repeat one short session in the other timing mode.

Compare the notes. A difference between unpacked and store-installed copies is a result only if you ran both and wrote both down.

## Alert names and What's new

- [ ] Settings, Alerts: each card is named by what it does (Halfway, 25% left, Last minute, After 10 minutes, Every 15 minutes), with "each interval", "whole session" or the interval's name in a split session. Two identical alerts read "Halfway" and "Halfway (2)".
- [ ] After an update (or with `whatsNewSeen` cleared in storage), the popup shows "Bugle was updated. See what's new" and Settings shows a dot by What's new. The link opens Settings with the What's New screen open. Closing it removes the reminder in both places. A fresh install shows neither.

## Announcement language

These need a machine with the voices installed. The automated test only checks that the choice is saved.

- [ ] The voice language select appears only in Settings → General and Settings → Sounds, with English, Español, and Português (Brasil). Changing one changes the other. The Settings top bar and the popup setup view have no voice language select. Preview voice speaks the sample for the selected language.
- [ ] Choose Spanish, reload Settings, and confirm Spanish is still selected. Repeat for Portuguese (Brazil).
- [ ] With speech on, a short session speaks the start and the end in the selected language. The buttons and headings stay in English.
- [ ] Sounds, Voice: Woman and Man. On a Mac with only the built-in voices, Português (Brasil) with Woman says "Speaks with Luciana." and Preview speaks with Luciana, not Eddy. Español with Woman speaks with Mónica.
- [ ] Choose Man in Português (Brasil) without Felipe installed: the line says no man's voice is installed, that Luciana speaks, and how to add Felipe. Install Felipe, reopen Chrome, and the line says "Speaks with Felipe." On Windows the same with Maria and Daniel.
- [ ] Novelty voices (Eddy, Grandma, Rocko and the like) and online voices such as "Google português do Brasil" are never used.
- [ ] Turn speech off. The alert sound still plays and nothing is spoken.
- [ ] Settings, General, Background sound: Near-silent tone is selected. Choose Brown noise, set the volume near 25 percent, and press Preview. Pink noise is a different sound. At 0 percent the preview is the quiet tone again.
- [ ] Start a short Precise session with brown noise. The noise plays, pauses with the timer, and stops when the session ends. An alert or spoken line lowers the noise and then brings it back. Battery saver does not play it.

## Daily acceptance

Run this before asking someone to use a build every day. Mark each line pass, fail, or not run. Lines that need ears, sleep, another application, or a store install cannot be closed by the unit tests.

| Check                                                              | Where it can be closed                                   | Needs a person                                                 |
| ------------------------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------- |
| 10-second timer, popup closed, one end sound, badge Done           | Playwright starts a short session; you confirm the sound | Speaker                                                        |
| Several alerts in one minute, no doubled chime                     | Unit tests; you listen                                   | Speaker                                                        |
| 30-minute session left running with the popup closed               | Manual                                                   | Time and speaker                                               |
| Two equal intervals and a short break                              | Playwright sees the break text; you listen to the count  | Speaker for the digits                                         |
| Two unequal intervals, such as 20 seconds and 40 seconds           | Unit tests and the intervals screen                      | Start it once by hand                                          |
| Break set to 0, 5 seconds, and 10 seconds                          | Unit tests; listen to 5 seconds in Precise mode          | Speaker                                                        |
| Popup closed, another Chrome window, Chrome minimized              | Manual                                                   | Desktop                                                        |
| Fullscreen video or game, end sound still plays                    | Manual                                                   | Desktop and speaker                                            |
| Another desktop application in front                               | Manual                                                   | Desktop and speaker                                            |
| Spoken English, Spanish, and Portuguese lines                      | Unit tests for the words; you confirm the voice          | Installed voices and speaker                                   |
| Your own short sound file on one alert                             | Manual                                                   | A file and speaker                                             |
| Pause, resume, skip, stop, restart                                 | Playwright drives the controls                           | Ears if sounds are on                                          |
| Quit Chrome and open it again during a session                     | Manual                                                   | Browser restart                                                |
| Sleep the computer during a session, then wake it                  | Manual                                                   | The device                                                     |
| Precise mode and Battery saver, each with a short and a long timer | Unit tests for the policy; you time what you hear        | Both modes, and a packed install if you are checking the store |
| Brown or pink focus noise pauses, ducks for an alert, and stops    | Unit tests for the choice and the gain                   | Speaker, Precise mode                                          |
| Toolbar badge while the window is closed                           | Playwright reads the badge text                          | You can still look at the icon                                 |

## What was not verified in automation

The Playwright suite loads an unpacked extension in headed Chromium. It checks timer state, settings, the badge, an offscreen document, and a local playback record. It does not prove that sound left the speakers. It does not install a packed or store copy. It does not minimize the OS window, play a fullscreen game, sleep the machine, or switch the output device. Those rows stay in the table above.
