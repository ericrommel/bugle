/**
 * What changed, newest first. The What's New screen shows this list, and CHANGELOG.md at the
 * repository root repeats it word for word (a test checks that they match).
 */
export interface ChangelogEntry {
  version: string;
  /** ISO date of the release, or null while it is not released. */
  date: string | null;
  changes: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.2.0',
    date: null,
    changes: [
      'A new look: a brass-and-ink design, a new toolbar icon, and a quick view in the popup with the setup one click away.',
      'Bugle calls are the default sound set: short brass calls for start, a new interval, a break, the last minute, done, a skip, and progress checkpoints.',
      'Setups that still used the old default chimes now use Bugle calls. Setups you changed yourself were not touched.',
      'Army calls, an optional sound set: real US, Spanish, and Brazilian army bugle calls, transcribed from official manuals.',
      'Spoken alerts let you choose a woman’s or a man’s voice, and each language finds its own. Novelty voices such as “Eddy” are no longer picked, and online voices are never used.',
      'Drag the progress bar, or use the arrow keys on it, to move the session forward or back. Alerts you pass do not play; alerts ahead play when you reach them.',
      'Alerts are named by what they do, such as “Halfway” or “Last minute”, instead of “Alert 1”.',
      'Settings is organized into Session, Alerts, Sounds, Presets, and General. The gear in the popup opens it, and the voice language lives in General and Sounds.',
      'This What’s New screen, and a changelog.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-20',
    changes: [
      'Alerts that come late are recovered, replaced by a newer one, or marked missed, instead of being dropped silently.',
      'Spoken alerts in English, Spanish, and Brazilian Portuguese, using voices installed on the computer.',
      'Optional brown or pink noise while the timer runs in Precise mode.',
      'Presets can be shared as a code or a link and imported on another Bugle install. Nothing is uploaded.',
      'Bugle no longer asks for unlimited storage.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-19',
    changes: [
      'First version: session and interval timers, configurable alerts, built-in and custom sounds, presets, playback in the background, and local storage only.',
    ],
  },
];

export const LATEST_CHANGES_VERSION = CHANGELOG[0]!.version;

/** True when there are changes the person has not opened yet. */
export function hasUnseenChanges(seenVersion: string): boolean {
  return seenVersion !== LATEST_CHANGES_VERSION;
}
