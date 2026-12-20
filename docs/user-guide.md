# Bugle user guide

Bugle tells you how much time is left without making you watch a clock. You set a session, press Start, and keep doing what you were doing. Sounds mark the points you care about. The timer keeps running after you close the small window.

You can use it for games, screen time, study, homework, meetings, practice interviews, workouts, cooking, or taking turns. Nothing in the timer is locked to one of those activities.

## Install

1. Open Chrome.
2. If you received a folder named `dist`, go to `chrome://extensions`.
3. Turn on Developer mode.
4. Choose Load unpacked and select that `dist` folder.
5. Click the Bugle icon in the toolbar. Pin it if you want the remaining time on the icon. The icon opens the quick view for the setup you already have.

A version from the Chrome Web Store, once it is published, installs from the store listing. You will not need Developer mode.

Bugle does not ask you to create an account. Your timers stay on this computer.

## The screens

The toolbar icon opens one window. It starts with the quick view: a large timer, the name of the setup under it, and one button that says Start, then Pause, then Resume. While a session runs, small Skip interval, Restart, and Stop buttons appear next to it, with a thin progress bar above. The timer is brass while running, teal during a break, and copper in the last minute. Pressing Start or Restart closes the window. Pause, Resume, and Stop leave it open.

The top of the quick view has three small controls. The screen icon cycles the theme: System, Light, Dark. The bugle pill switches the call tone between Gentle and Bright and plays a short preview; it only shows when the setup uses Bugle or Army calls. The gear opens Settings in a tab. All three are the same settings you find in Settings.

Click the setup name to open the setup view in that same window. There you pick a preset (its ⋯ menu has Share, Duplicate, Delete, and Reset built-in presets), edit the session length, turn intervals on or off, choose the sound set and tone, and turn speech on or off. The voice language is set in Settings. Start, at the bottom, closes the window. The back arrow returns to the quick view. The rest of this guide calls the setup view the popup.

Settings is a full browser tab. Open it with the gear in the popup. It has five tabs: Session (length, intervals, break), Alerts, Sounds, Presets, and General (voice language, theme, background timing, background sound, notifications). Session, Alerts, and Sounds edit the preset in use; General applies to every session. The top bar always shows the theme and Start session.

You can start the current setup from the icon and never open the popup or Settings.

## Create a basic timer

1. Click the Bugle icon.
2. If the named setup is the one you want, press Start. To pick another or edit the length, click the setup name.
3. In the popup, pick a preset, or choose Custom setup and set Session length.
4. Turn the Intervals switch off for one continuous session.
5. Press Start with this setup. The window closes. You hear the session-started sound when Play sounds is on, and "Session started" plus the length when speech is on. A split session also names the first part. Either switch can be off on its own.

Open the icon again. The line under the setup name says Running, or which interval you are in. The big numbers are the time left in the current part. They count down. The toolbar icon keeps counting after that window closes. It shows whole minutes left, and hovering the icon shows the time to the second.

Press Pause to freeze the remaining time. Pause does not play a sound or speak, and it stops an announcement that is still going. Press Resume to continue. Resume stays quiet too. Time spent paused is not subtracted from the session. A reminder that was already due can play when you resume.

Press Stop to finish the session now. You hear the session-finished sound and, when speech is on, "Session completed." The status line says Session done. Press Restart to run this timer again from the beginning, using the setup it started with.

While the quick view is open, the Space key starts, pauses, or resumes when you are not typing in a field or sitting on a button.

Alt+Shift+S pauses or resumes while Chrome is the active window, including when the popup is closed. You can change shortcuts at `chrome://extensions/shortcuts`. Skip and cancel have no keys until you assign them there.

## Split a session

Turn on "Split into intervals". The session becomes two equal parts. You can change the number of intervals from 2 to 24.

Example: 60 minutes and 2 intervals gives two 30-minute parts. Each part gets its own alerts.

The popup shows which part you are in, such as "2 of 2", and the session time still left.

Skip moves to the next part. On the last part, Skip finishes the session and, when speech is on, says "Session skipped."

## Equal and custom intervals

Open Settings, then Intervals.

- Equal parts divides the session length evenly. If the length is a whole number of seconds, every part is whole seconds, and any leftover seconds go to the last parts. 100 seconds in three parts is 33, 33, and 34 seconds.
- Custom lengths lets each part have its own time. Name a part if you want. An empty name shows as Interval 1, Interval 2, and so on.

Custom lengths must add up to the session length. If they do not, the page says both totals and Start stays off until they match. When a preset is selected, that preset keeps the mismatch until you fix it or restore the preset. "Use this total" sets the session length to the sum of the parts. "Split equally" divides the session length across the parts you already have.

Each part must be at least 1 second. Names can be up to 40 characters.

The popup only edits the interval count for equal splits. For custom lengths it links you to Settings, so a quick edit cannot wipe the lengths you typed.

## How alerts work

Open Settings, then Alerts. A new timer starts with these percent alerts, applied to every interval:

- 50% remaining
- 25% remaining
- 10% remaining
- 5% remaining
- 0% remaining, when the interval finishes

On a 30-minute interval those moments are 15 minutes, 7 minutes 30 seconds, 3 minutes, 1 minute 30 seconds, and the end. Speech says that time, such as "15 minutes remaining." The recent-alerts list and a notification use the same words.

Each rule is named by what it does, such as Halfway, 25% left, Last minute, After 10 minutes, or Every 15 minutes. In a split session the name also says where it applies: each interval, the whole session, or one named interval. You can turn a rule off, edit it, delete it, or add another. A session can have up to 40 rules. Rules combine. A Gaming session can have the percent alerts and also a spoken reminder at 1 minute remaining.

### Percent remaining

Fires when that fraction of the current scope is still left. 20% remaining on a 10-minute interval fires with 2 minutes left, and the spoken line is "2 minutes remaining." The 0% moment uses the interval-finished or session-finished line.

### Time remaining

Fires when that much time is left. "10 minutes remaining" fires once, at 10:00 left, whether the session is 15 minutes or 2 hours. If the interval is shorter than the time you entered, the alert cannot fire. Settings warns you.

### Elapsed time

Fires that long after the interval or the session starts. "5 minutes elapsed" on an interval fires 5 minutes into each interval you apply it to.

### Repeating

Fires on a steady gap, such as every 15 minutes or every 30 seconds. The shortest gap is 5 seconds. The first chime waits one full gap after the start.

### Where a rule applies

- Every interval uses the rule again in each part.
- One interval uses it only in the part you pick.
- Whole session ignores the parts and measures the full session. Breaks between intervals do not count as session time.

The 0% rule shares its moment with the interval-finished sound. You hear the finished sound, not two endings at once. On the last interval the session-finished sound wins. If that sound is turned off, the rule's own sound plays.

If several rules share a moment, Bugle plays up to two sounds, one after the other, and at most one spoken line. It prefers the session ending, then the interval ending, then the session-started sound, then the most urgent rule.

An alert that already played will not play again when you resume. Skip marks alerts you never reached as already handled, so going backward is not possible and they do not fire late.

## Sounds

Open Settings, then Sounds.

New setups use **Bugle calls**: five short brass calls made in the extension, with no audio files.

| Moment                             | Call        |
| ---------------------------------- | ----------- |
| The session starts                 | Start       |
| A new work interval starts         | Interval    |
| A break starts                     | Break       |
| One minute left (a 1-minute alert) | Last minute |
| The session finishes               | Done        |
| You press Skip                     | Skip        |
| A progress alert (50%, 25%, ...)   | Checkpoint  |

The **Sound set** choice, in Sounds and in the popup, switches every sound at once between Bugle calls, Army calls, and Chimes, so sets never mix. An alert with one minute or less to go gets the Last minute call; the other built-in alerts get the short Checkpoint call (or the chime, in Chimes). A file you added to an alert stays. Setups saved before Bugle calls that still had the untouched old chimes were switched to Bugle calls once; setups you had changed by hand stayed as they were.

When you press Skip, the Skip call plays in place of the normal Interval or Break call. Skipping the last interval still plays Done.

### Army calls

**Army calls** is an optional set: short passages (about 1 to 4 s) of real military bugle calls, transcribed from official scores and played with the same synth. It follows the voice language by default (English: US Army, Español: Ejército de Tierra, Português (Brasil): Exército Brasileiro). Pick another army under Army in Sounds. Every army has a call for start, new interval, break, last minute, and done; Skip and progress alerts always use Bugle's own Skip and Checkpoint calls. **Play end-of-day call when the session finishes** (off by default) replaces Done with Taps, Silencio, or Silêncio. Hear every call opens a preview of each one by its real name. See [army-calls.md](army-calls.md) for the sources. **Tone** makes every call Gentle (softer, the default) or Bright (more edge). The popup header, the popup, and Settings share that one setting. When speech is on, the call plays first and then the voice.

Built-in sounds are the Bugle calls, the Army calls, Chime, Bell, Ding, Soft, Alarm, Success, Pop, Knock, and Silent. They are included, so the timer works before you add anything. Each one can be picked for any event or alert, and Preview plays it.

You can choose different sounds for:

- each alert rule
- the moment the session starts (Start call by default, speech on)
- pause and resume (quiet until you turn them on)
- the moment the next interval starts after a break (Interval call, speech on)
- the moment an interval finishes (Interval call by default, speech on)
- the moment the session finishes (Done call by default, speech on)
- the start of a break between intervals (Break call by default)

Preview plays one sound on the settings page. Preview, next to the sound set in the popup, and Test background playback use the timer's own player. They follow your switches. Play sounds on means you hear an alert. Speak announcements on means you also hear a short line. With a session running, paused, or between intervals, that line describes the timer now. Otherwise it says "No session is active." If a switch is off, that part stays quiet.

Volume is a slider from 0 to 100 percent. The default is 80 percent. "Play sounds" turns alert audio off or on. You can also turn off one event, such as the break sound, and leave the others on.

"Speak announcements" is the master switch for speech. Under Customize each event, each event has its own Play and Speak checkboxes. The voice language is English, Español, or Português (Brasil); it is in Settings, under General and under Sounds, and the two always match. **Voice** is Woman or Man, and each language finds its own voice for that choice: in Português (Brasil), Woman is Luciana on a Mac or Maria on Windows, and Man is Felipe or Daniel. Bugle never picks the novelty voices (Eddy, Grandma and the like) while another voice exists, and never uses an online voice, so the words stay on this computer. The line under the choice names the voice that will speak. When the kind you chose is not installed, it says which voice speaks instead and how to add the missing one in your system settings. Preview voice speaks a short sample, "Five minutes remaining" in the language you chose, before you rely on it in a session. The choice applies to the next announcement, including a session that is already running. Sounds and volume stay with the setup the session started with. If speech is unavailable, the alert sound still plays. An event can play its sound, speak, or both. Pause and resume do neither until you turn them on. In English, pause says "Session paused" and resume says "Session resumed." Spanish and Portuguese use the same moments in that language. The rest of the screens stay in English.

The next-interval event speaks the next part's name when a break ends, such as "Interval 2." Its sound stays off until you turn that on. Stop, the natural end, and skipping the last part share the session-finished event. Skipping says "Session skipped."

### Your own sounds

Use "Add your own sound" and pick an audio file. MP3, WAV, Ogg, WebM, M4A, AAC, and FLAC are accepted, up to 1.5 MB each, and up to eight files. The file stays on this computer. Preview it, then select it anywhere you can select a built-in sound. Delete removes it from the list.

A session that is already running keeps the sounds and volume it started with. Change them, then start again, to hear the new choices.

## Breaks between intervals

The break is the pause after one interval finishes and before the next one starts.

1. The interval-finished sound plays. With speech on for Interval finished or for the break, a break of 5 seconds or less counts with the clock ("5", "4", "3", "2", "1"). A longer break says "Break," then counts only the last 5 seconds. Turn both of those speech switches off and the break stays quiet apart from its chime.
2. The status changes to Between intervals, and the screen names the next part.
3. When the break ends, speech says the next part's name and that part's alerts apply.

The default break is 5 seconds. Set Break between intervals to 0 hours, 0 minutes, and 0 seconds to start the next interval immediately. The longest break is 10 minutes. With speech on, Precise mode counts the last 5 seconds with the clock. If that cue is noticed a little late, Bugle speaks the second that is left, such as "3" when 3 seconds remain. Battery saver can miss a one-second count, because it depends on Chrome alarms. A missed second is not spoken later as a burst.

The break is added time. A 30-minute interval is still 30 minutes after a 5-second break. The session progress bar follows work time, not the break.

The last interval does not start a break. It plays the session-finished sound, shows Completed, and stops.

## Presets

A preset stores a name, the session length, the intervals, the break, the alert rules, and the sound choices.

The fields in the popup and in Settings stay editable. Changes save as you make them. When a preset is selected, those changes update that preset. Custom setup is a setup of its own, and saved presets stay as they are. Choosing another preset loads that preset into the fields.

A timer that is already running keeps the setup it started with. The new lengths apply the next time you press Start, after you stop the current timer. Restart repeats the setup that timer started with.

On the popup, Preset opens a list. The closed line shows the setup for the next session. While a timer is running, that line says Next session. Each saved setup shows its length.

On Settings, then Presets, you can:

- Add as a new preset, which stores the current setup under a name you type, once the parts add up to the session length. This creates another preset.
- Use a preset, which loads it without starting.
- Start it when the clock is free. Start waits while a timer is running, paused, or between intervals.
- Duplicate it. The copy includes the lengths and alerts that preset has now.
- Delete it. A question asks you to confirm. Keep is the default so Enter does not delete it.
- Restore original on one built-in preset, which puts that factory version back.
- Reset built-in presets, which is also under the preset list in the popup. Each built-in that is still in the list goes back to its original lengths, alerts, and sounds. A built-in you deleted stays deleted. Presets you created stay. A question asks you to confirm, and Keep is the default.
- Restore a built-in you deleted, using the buttons at the bottom of the Presets page. That also puts back the factory version of a built-in you still have.
- Share a preset. Bugle copies a code that starts with BUGLE1. Copy link copies a link to this Settings page with that code in the address. The page says Copied! when the copy works. If the browser blocks the copy, the code stays on screen so you can select it.
- Import a preset. Paste the code, or a link that contains it, then press Preview import. The page shows the name, the length, and how many intervals. Save imported preset stores it on this device. If that name is already in the list, the saved preset ends with (Imported). Opening a link fills the box and shows the preview. It does not save until you press the button.

Bugle does not upload a shared preset. The code contains the name, the session length, the interval names and lengths, the break, and the alert rules. It does not contain the theme, the focus sound, or the speech language. An audio file you added is left out. The imported preset uses the built-in sound for that moment instead.

Built-in presets you can edit:

| Preset                 | What it starts as                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gaming session         | 60 minutes, two equal 30-minute parts, 5-second breaks, percent alerts, voice on                                                                                                                          |
| Study session          | 50 minutes, two equal 25-minute parts, 5-second breaks, percent alerts, voice on                                                                                                                          |
| Quick focus session    | 15 minutes, one block, no break, percent alerts                                                                                                                                                           |
| Presentation           | 30 minutes, alerts when 10, 5, and 1 minute remain                                                                                                                                                        |
| Workout                | 30 minutes in six parts: Warm-up 5, Work 8, Rest 2, Work 8, Rest 2, Cool-down 5. 10-second breaks. A halfway alert and an end alert on every part, plus an alarm when 30 seconds remain in each Work part |
| Professional task      | 60 minutes, a soft reminder every 15 minutes                                                                                                                                                              |
| Children's screen time | 30 minutes, percent alerts plus an alarm when 1 minute remains, voice on, volume at 90 percent                                                                                                            |

These are starting points. Change a length or an alert and the preset keeps it. Reset built-in presets puts those originals back for every built-in still in the list. Duplicate a preset first when you want both versions.

Children's screen time is a timer preset. It does not lock the computer, block a game, or stop anyone from pausing or stopping the timer.

## Pause, resume, restart, and cancel

- Pause freezes the remaining time and stays quiet. The icon turns grey. Turn on Session paused in Sounds if you want a sound or "Session paused."
- Resume continues from that remaining time and stays quiet unless Session resumed is on. Alerts you already heard stay heard. Pause does not move the clock, so an alert does not become late just because you waited.
- Restart drops the current session and starts again from the beginning, using the setup that session started with. A length or alert you changed while it was running waits for the next Start after Stop.
- Stop finishes the session immediately. It plays the session-finished sound and says "Session completed." Alerts that had not arrived yet stay silent. The status line says Session done.
- Skip ends the current part. If a break is configured, the break still happens before the next part. Skipping the last part finishes the session and says "Session skipped."

While a session is running, paused, or between intervals, the popup and Settings say that edits apply next time. The fields stay editable, so you can prepare the next session. Start in the Settings header, and Start on a preset, stay unavailable until that session is stopped or finished. The sun, moon, and system buttons update the screen immediately.

## What you see

| Status line                     | Meaning                                                                |
| ------------------------------- | ---------------------------------------------------------------------- |
| (empty)                         | Nothing is running. The timer shows the length you are about to start. |
| Running, or Interval 1 · 1 of 2 | A session or interval is counting down.                                |
| Paused                          | The remaining time is frozen.                                          |
| Break · Next: …                 | A break is in progress. The next part has not started.                 |
| ✓ Session done                  | The session finished. Start begins a new one.                          |

The thin progress bar fills as work time passes. It shows only while a session is running or paused. It also moves the session: drag it or click a spot on it, or focus it and use the arrow keys (Home and End go to the start and to one second before the end). Moving plays nothing. Alerts you jump past will not play, and alerts ahead of the new spot play when you reach them, so moving back plays them again. A paused session stays paused, and a move always lands in an interval, not in a break. When a call plays with the popup open, the timer glows briefly; that pulse is off when your system asks for reduced motion.

Recent alerts, on the popup, lists what has already fired in this session.

## Background operation

Close the popup. Switch tabs. Switch windows. Minimize Chrome. Keep using a full-screen page or another application while Chrome stays open. The timer keeps going, and the sounds play when the computer is able to play Chrome's audio.

The toolbar icon is the glanceable clock:

- whole minutes left, in brass, while running
- teal during a break
- copper in the final minute
- grey while paused
- Done for about 5 minutes after the session finishes, then clear
- empty when nothing is running

The hover text says, for example, "Bugle · 18:42 left · Running", "Bugle · Paused", or "Bugle · Ready". It refreshes about once a minute. If the session finished more than 5 minutes before Chrome noticed, Done stays off. The popup can still say Session done.

The popup and the Timer page in Settings tell you which timing fits the timer on screen.

Precise mode is already selected. Keep it when the shortest moment is under 5 minutes. That includes a 5-second break, a 1-minute warning, or a short interval. Precise mode keeps a loop playing so Chrome is less likely to suspend the audio between alerts. The default loop is a very quiet 40 Hz tone. It is not one of your alerts. On the Timer page you can switch that loop to brown noise or pink noise and set its volume. The noise pauses when you pause and stops when the session ends. An alert or a spoken line lowers the noise for a moment, then brings it back. At 0 percent, Bugle uses the quiet tone again so the timer still stays awake. Battery saver does not play either loop.

Battery saver fits a timer whose shortest moment is 5 minutes or more. It does not keep that tone playing. Alerts then depend on Chrome alarms. Chrome's documentation says an alarm fires at most once a second and may be delayed further. A late alarm can still be useful when every gap is several minutes. Bugle has not measured a store-installed delay, so the screen does not promise one.

When the selected mode does not fit, the notice has one button: Use Precise mode, or Use Battery saver. The choice is saved on this computer and applies to a session that is already running.

If Chrome delivers an alert late, Bugle still plays it when the delay is inside the window for that mode. An ordinary alert stays eligible for 20 seconds in Precise mode and 60 seconds in Battery saver. An interval change or the end of the session stays eligible for 30 seconds in Precise mode and 90 seconds in Battery saver. The spoken line uses the time left at that moment, not the time that was scheduled. After a longer gap, such as sleep, Bugle marks the old alerts as done and plays at most the one that still matters. It does not play the whole stack. A session that ended outside that window can show one notification instead of a sound, when that notification setting is on.

## What's new

After Bugle updates, the popup shows "Bugle was updated. See what's new" and Settings shows a dot next to What's new. That screen lists what changed in each version, the same list as [CHANGELOG.md](../CHANGELOG.md). Opening it clears the reminder. A new install has nothing to catch up on, so it shows no reminder.

## Theme

The popup and Settings show the same three buttons in the top bar: a sun for light, a moon for dark, and a screen for the system appearance. System follows the computer. Sun and moon stay fixed until you choose the screen again. The choice is saved on this computer and applies as soon as you press it, including while a timer is running. The countdown and the setup that timer started with stay as they are.

## Notifications

Two settings sit on the Timer page:

- "Show a notification if a session ends while the computer was asleep" is on by default. If the session finishes while Chrome cannot play sound, you get one notice when Chrome is back, instead of a stack of missed chimes.
- "Also show a notification for each alert" is off by default. Turn it on if you want a banner as well as a sound.

Chrome and the operating system can still hide banners. Check that notifications for Chrome are allowed.

## Examples

**Shared game.** Load Gaming session. Each person gets 30 minutes. You both hear the halfway point and the final minutes. A 5-second break sits between the two turns. Skip if someone wants to hand over early.

**Homework block.** Load Study session, or set 25 minutes, leave split off, and start. The percent alerts mark the halfway point and the last few minutes.

**A talk.** Load Presentation. You hear a ding at 10 minutes left, a ding at 5, and an alarm at 1 minute.

**Intervals at the gym.** Load Workout. The parts already have names. Change a length in Settings if your rounds are different, then use "Use this total" or adjust the session length until the totals match.

**A one-hour task with a steady pulse.** Load Professional task. A soft sound every 15 minutes is the only reminder.

**Screen time.** Load Children's screen time. Warnings get closer together, and an alarm marks the last minute. This does not lock the computer or block the game. The person at the computer can still stop the timer.

**Cooking.** Set the session to the recipe time. Add a time-remaining alert at 2 minutes if you need to start the next step, and leave the end sound on.

## Questions

**Does the timer stop when I close the popup?**
Closing the popup is normal, and pressing Start closes it for you. The icon keeps the time, and sounds still play.

**Does it stop if I refresh a web page?**
No. Pages and tabs are separate from the timer.

**Will I hear every alert if I was away?**
You hear alerts that come due while Chrome is running and able to play sound. If the computer sleeps or Chrome is quit, time still passes on the clock. When Chrome is back, the session jumps to where it should be. Alerts that are already late are recorded and not played as a pile of sounds. If the whole session ended, you get the completion sound when it is only a few seconds late, or a notification when it ended earlier.

**Why did my paused timer stay put, but a running timer moved after sleep?**
Pause freezes the remaining time on purpose. A running timer follows the real clock.

**Can I stop someone else from cancelling a timer?**
No. Anyone who can use this Chrome profile can pause, stop, or change the timer. Bugle is not a parental lock.

**Can I use my own voice recordings?**
You can add your own alert sounds. The spoken lines use the computer's installed voices, not a recording you upload.

**Where is my data?**
On this computer, inside Chrome, for this extension. Nothing is sent to a server. Removing the extension removes that saved data.

## Limits and fixes

- Chrome has to be open. Quit Chrome and the sounds stop until you open Chrome again. The session then catches up.
- A sleeping computer cannot play sound. On wake, see the question above.
- If the speakers are muted, or Do Not Disturb is on, you may see the icon change and hear nothing.
- Starting a timer should be silent until an alert is due. If a steady noise starts with the timer, switch Background timing to Battery saver and reload the extension from `chrome://extensions`.
- If the parts do not add up to the session, Settings shows "Check before starting" and Start stays off until the totals match. The popup shows the same message and leaves Start off. Open Intervals and use "Use this total" or "Split equally".
- If a spoken alert is missing, check the announcement language, Preview voice, and that speech is enabled both for sounds in general and for that event. The chime can still play when no voice is installed.
- If a file you added does not play, try WAV or MP3 under 1.5 MB. A file the player cannot read falls back to the chime.
- Reload the extension from `chrome://extensions` after an update if the popup looks stale. Close an open Settings tab and open Settings again so that tab loads the new page.
