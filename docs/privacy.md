# Privacy Policy for Bugle

Last updated: 2026-12-20

Bugle is a timer that runs in Chrome. It keeps your setups and the running session on your device. It does not collect personal data, browsing history, or page contents. It does not send data to the developer or to any other server.

## What stays on your device

Bugle stores:

- Timer setups you create, including names, durations, intervals, alert rules, and sound choices.
- Built-in presets you have edited, duplicated, or deleted.
- The active session, so the timer can continue after the popup closes or Chrome restarts.
- Display choices such as theme, notification options, precise or battery-saver timing, announcement language, and an optional voice name.
- Audio files you choose to add, up to eight files and 1.5 MB each. Those files are stored in a local database in the extension, separate from the timer data. The extension does not request unlimited storage. A missing file is not uploaded anywhere. The timer falls back to a built-in chime.
- A short local note of the latest playback request, so a failed alert can be retried on this device. That note is not analytics and is not sent anywhere.

Timer data and the playback note are stored by Chrome for this extension only, on this device. The extension does not use `chrome.storage.sync`, so the data is not copied to a Google account by Bugle.

A light or dark appearance is also copied into the extension page's own storage, under the key `bugle-theme`, so the screen can match before the timer data loads. That copy stays on this device. Choosing the system appearance removes it.

Spoken alerts use a voice installed on the computer. You can choose English, Spanish, or Brazilian Portuguese, and a woman's or a man's voice from that computer. The words are generated locally. They are not sent to a speech service, and online voices are never used. If no matching voice is available, Bugle plays the alert sound without speech.

Brown noise and pink noise, when you choose them in Precise mode, are generated in the extension while the timer runs. They are not downloaded and they are not saved as audio files.

## What the extension can see

Bugle does not read the web pages you visit. It does not ask for access to your browsing history, cookies, bookmarks, or accounts. It does not include analytics.

Chrome itself must be running for the timer to play sounds. That requirement does not give Bugle the contents of your tabs.

## How the data is used

Saved setups exist so you can start the same timer again. The active session exists so closing the popup does not reset the countdown and so alerts are not played twice. Audio files exist so a rule can play a sound you supplied.

## Third-party services

Bugle does not use third-party services, advertising, or crash reporting.

## Sharing

Bugle does not sell, rent, or share data with third parties. The developer does not receive a copy of your timers or audio files.

If you press Share on a preset, Bugle builds a code on this device. It does not upload that code. The code leaves the device only when you copy it and paste or send it yourself. The code contains the preset name, the session length, the interval names and lengths, the break, and the alert rules. It does not contain theme, focus sound, or speech choices, and it does not contain audio files you added. Those sounds become built-in sounds when the code is imported.

## How long it is kept, and how to remove it

Data remains until you change it, delete a preset or a custom sound, reset a built-in preset, or remove the extension. Removing Bugle from Chrome deletes the extension's local storage, including custom sounds, the theme copy, and the active session.

There is no account to delete and no server copy to erase.

## Changes to this policy

If a later version stores or transmits data differently, this policy will be updated before that version is published, and the store listing will point at the updated text. Version 1.1.0 matches the behavior described above.

## Contact

Eric Dantas, [ericrommel@gmail.com](mailto:ericrommel@gmail.com)
