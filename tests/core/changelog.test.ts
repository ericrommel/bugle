import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHANGELOG, LATEST_CHANGES_VERSION, hasUnseenChanges, hydrate } from '../../src/core';

describe('changelog', () => {
  it('matches CHANGELOG.md word for word', () => {
    const file = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
    for (const entry of CHANGELOG) {
      expect(file).toContain(`## ${entry.version} — ${entry.date ?? 'Unreleased'}`);
      for (const change of entry.changes) expect(file).toContain(`- ${change}`);
    }
  });

  it('lists the newest version first and mentions the saved-setup change', () => {
    expect(CHANGELOG[0]!.version).toBe(LATEST_CHANGES_VERSION);
    expect(CHANGELOG[0]!.changes).toContain(
      'Setups that still used the old default chimes now use Bugle calls. Setups you changed yourself were not touched.',
    );
  });

  it('shows What’s New once after an update, never on a new install', () => {
    expect(hasUnseenChanges(hydrate(undefined).prefs.whatsNewSeen)).toBe(false);
    const updated = hydrate({ prefs: { theme: 'dark' } });
    expect(hasUnseenChanges(updated.prefs.whatsNewSeen)).toBe(true);
    const seen = hydrate({ prefs: { whatsNewSeen: LATEST_CHANGES_VERSION } });
    expect(hasUnseenChanges(seen.prefs.whatsNewSeen)).toBe(false);
  });
});
