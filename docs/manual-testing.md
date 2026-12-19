# Bugle manual testing checklist

Use this after `npm run build`, with `dist/` loaded as an unpacked extension in Chrome 120 or newer. Automated tests cover the timer math, the popup, quick controls, the toolbar badge, and the settings page, including theme, preset edits, and reset. This list is the part that needs ears, a real toolbar, and a real desktop.

Mark each item pass or fail, and note the Chrome version and operating system.

## Setup

- [ ] The toolbar shows the Bugle icon at the correct size.
- [ ] The icon opens quick controls: the Gaming session name, Ready, a countdown, Start, Pause, Stop, Restart, and Change setup. Start is available. Pause, Stop, and Restart wait until a session exists. Change setup shows the preset list and the session length in that same window. Quick controls returns to the smaller controls. No second window opens.
- [ ] From quick controls, start a short session. The controls close. Open the icon again. Pause freezes the clock, Resume continues it, and Stop finishes it. Restart runs the setup that session started with.
- [ ] Settings opens in a browser tab and shows Timer, Intervals, Alerts, Sounds, and Presets.
- [ ] The popup and Settings show sun, moon, and system buttons in the top bar. Sun and moon pin the appearance. The system button follows the computer. Quick controls use that same appearance.
- [ ] Keyboard: Tab reaches the quick controls and the popup controls. Space starts and pauses when focus is not in a field. On Settings, arrow keys move across the tabs when the browser does not do that itself.

## A simple session

- [ ] Set 0 hours, 0 minutes, 10 seconds, leave split off, and start from the popup. The window closes. Open the icon. The status is Running and the clock counts down. You hear the session-started sound. With speech on, it says "Session started" and the length. Starting from Settings leaves that tab open.
- [ ] Turn off Play sounds and start again. You hear speech only when speech is on. Turn off speech and leave Play sounds on. You hear the sound only. With both off, Start is silent.
- [ ] Restart plays the session-started announcement again.
- [ ] The toolbar badge shows the remaining time and keeps changing after the window closes. The tooltip shows the full time.
- [ ] With Gaming session selected, the popup says Precise mode is on and does not offer a switch.
- [ ] Switch to Professional task. The notice offers Use Battery saver. After choosing it, the notice says Battery saver is on.
- [ ] Set a 1-minute session while Battery saver is on. The notice offers Use Precise mode.
- [ ] Pause. The status is Paused, the badge says Hold, and the clock stops. You do not hear an alert or speech. An announcement that was still playing stops.
- [ ] Resume stays quiet. In Settings, under Sounds, turn on Session paused and Session resumed, start again, and hear only the parts you enabled.
- [ ] Wait several seconds, resume, and confirm the remaining time did not drop during the pause.
- [ ] Restart returns the clock to the original length and status Running.
- [ ] Stop finishes the session. The status is Completed, the badge says Done, and speech says "Session completed."
- [ ] Let a 10-second session finish. The session-finished sound plays once, the status becomes Completed, and the badge says Done. About 5 minutes later the badge is clear. A session that ended while Chrome was quit, more than 5 minutes before you reopen it, does not show Done.

## Popup closed and other windows

- [ ] Start a 30-second session, close the popup immediately, and do not reopen it until the end. The finished sound still plays and the badge reaches Done.
- [ ] Start a 45-second session, close the window, and do not open it again. The badge keeps counting. An alert still plays.
- [ ] Switch to another Chrome window and confirm the same.
- [ ] Minimize Chrome and confirm the alert still plays while another desktop app is in front.
- [ ] Start a short session, open a full-screen video or game, and confirm the end sound plays without leaving full screen.
- [ ] Pause with Alt+Shift+S while the popup is closed. The badge says Hold. Press the shortcut again and the countdown continues.

## Intervals and breaks

- [ ] Start Gaming session. The popup shows interval 1 of 2.
- [ ] Skip. The interval-finished sound plays, the status says Between intervals, and the next interval name is shown. With Gaming session's speech on, the 5-second break counts "5", "4", "3", "2", "1" with the clock, then says the next part's name when that part starts.
- [ ] The following interval's clock starts at 30:00 after the break, not at 29:55.
- [ ] Set the break to 0 and skip again. The next interval starts without a Between intervals pause.
- [ ] Skip the last interval. The session-finished sound plays and the status is Skipped. Speech says "Session skipped." There is no extra break.
- [ ] Build two custom intervals, 20 seconds and 40 seconds, with the session at 1 minute. Start succeeds.
- [ ] Change one interval so the totals differ. Start is refused and the message names both totals.
- [ ] Use this total, or Split equally, and start succeeds.

## Alerts you can hear

Use a 1-minute session so the wait stays short. Turn on speech for one rule if an English voice is installed.

- [ ] Percent: on a 1-minute session, the 50% alert plays near 0:30 and speech says "30 seconds remaining."
- [ ] Time remaining: 10 seconds remaining plays near 0:10.
- [ ] Elapsed: 15 seconds after the start plays near 0:45 left on a 1-minute session.
- [ ] Repeating: every 15 seconds plays more than once. That reminder does not play at the instant you press Start. The session-started sound can.
- [ ] A rule set to one interval does not play during the other interval.
- [ ] A whole-session rule measures the full session. A 5-second break between intervals does not eat into that timeline.
- [ ] Two rules at the same moment do not play on top of each other. You get at most two sounds in a row and one spoken line.
- [ ] The 0% alert and the interval-finished sound do not both blast at once.
- [ ] With no session, Test sound plays the alert and then says "No session is active." Turn off Play sounds and it speaks only. Turn off speech and it plays only the alert.
- [ ] Start a session and press Test sound again. The spoken line matches the timer on screen.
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
- [ ] While a session is running, switch among sun, moon, and system. The screen changes immediately and the clock keeps its current time.
- [ ] Start a session, change the length, and confirm the fields stay editable and the clock does not jump. Start stays unavailable until you stop. Stop, then Start, and confirm the new length is what runs.
- [ ] Start a session, change the length, press Restart, and confirm the clock returns to the length that session started with.

## Resume and duplicates

- [ ] Hear the halfway alert, pause, wait, resume. The halfway alert does not play again.
- [ ] Skip before a later alert. That alert does not play after the skip.
- [ ] Stop during a session. No further alerts from that session play.

## What this list does not prove

A pass on one machine does not promise audio on every machine. Muted output, Bluetooth devices, Do Not Disturb, and Chrome's site and app notification settings can hide sound. Battery saver mode on a packed install can delay alerts by about 30 seconds. Record which timing mode you used.
