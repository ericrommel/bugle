import { describe, expect, it } from 'vitest';
import {
  createBuiltinPresets,
  createInitialState,
  decodeShareCode,
  defaultSounds,
  encodeShareCode,
  importSharePayload,
  importedPresetName,
  reduce,
  sharePresetUrl,
  SHARE_PREFIX,
  type TimerConfig,
} from '../../src/core';
import { rule, singleConfig, testState } from '../helpers';

describe('share codes', () => {
  it('round-trips every built-in preset', async () => {
    for (const preset of createBuiltinPresets()) {
      const code = await encodeShareCode(preset);
      expect(code.startsWith(SHARE_PREFIX)).toBe(true);
      expect(code.slice(SHARE_PREFIX.length)).toMatch(/^[A-Za-z0-9_-]+$/);
      const decoded = await decodeShareCode(code);
      expect(decoded.ok, preset.name).toBe(true);
      if (!decoded.ok) continue;
      expect(decoded.name).toBe(preset.name);
      expect(decoded.summary).toContain(preset.name);
      expect(decoded.config.totalDurationMs).toBe(preset.config.totalDurationMs);
      expect(decoded.config.transitionMs).toBe(preset.config.transitionMs);
      expect(decoded.config.splitEnabled).toBe(preset.config.splitEnabled);
      expect(decoded.config.intervalMode).toBe(preset.config.intervalMode);
      expect(decoded.config.intervals.map((interval) => interval.name)).toEqual(
        preset.config.intervals.map((interval) => interval.name),
      );
      expect(decoded.config.intervals.map((interval) => interval.durationMs)).toEqual(
        preset.config.intervals.map((interval) => interval.durationMs),
      );
      expect(
        decoded.config.rules.map((item) => [item.type, item.value, item.scope, item.soundId]),
      ).toEqual(
        preset.config.rules.map((item) => [item.type, item.value, item.scope, item.soundId]),
      );
      expect(decoded.config.sounds).toEqual(preset.config.sounds);
      expect(decoded.config.intervals.map((interval) => interval.id)).not.toEqual(
        preset.config.intervals.map((interval) => interval.id),
      );
    }
  });

  it('keeps an interval alert pointed at the same part after ids change', async () => {
    const workout = createBuiltinPresets().find((preset) => preset.builtinId === 'workout');
    if (!workout) throw new Error('Missing workout preset.');
    const decoded = await decodeShareCode(await encodeShareCode(workout));
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    const work = decoded.config.intervals[1];
    const ruleForWork = decoded.config.rules.find((item) => item.scope === 'interval');
    expect(work?.name).toBe('Work');
    expect(work?.durationMs).toBe(8 * 60_000);
    expect(ruleForWork?.intervalId).toBe(work?.id);
    expect(ruleForWork?.soundId).toBe('bugle-lastmin');
  });

  it('replaces uploaded sounds on export and again on import', async () => {
    const quick = createBuiltinPresets().find((preset) => preset.builtinId === 'quick');
    if (!quick) throw new Error('Missing quick preset.');
    const config: TimerConfig = {
      ...quick.config,
      sounds: { ...quick.config.sounds, sessionCompleteSoundId: 'uploaded-wav' },
      rules: quick.config.rules.map((item, index) =>
        index === 0 ? { ...item, soundId: 'uploaded-chime' } : item,
      ),
    };
    const code = await encodeShareCode({ name: quick.name, config });
    const json = await unpack(code);
    expect(json).not.toContain('uploaded-wav');
    expect(json).not.toContain('uploaded-chime');
    const decoded = await decodeShareCode(code);
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    expect(decoded.config.sounds.sessionCompleteSoundId).toBe('bugle-done');
    expect(decoded.config.rules[0]?.soundId).toBe('chime');
    expect(quick.config.sounds.sessionCompleteSoundId).toBe('bugle-done');

    const handBuilt = await pack({
      ...JSON.parse(json),
      sounds: { ...decoded.config.sounds, transitionSoundId: 'my-file' },
      rules: decoded.config.rules.map((item) => ({ ...item, soundId: 'my-file' })),
    });
    const imported = await decodeShareCode(handBuilt);
    if (!imported.ok) throw new Error(imported.errors.join(' '));
    expect(imported.config.sounds.transitionSoundId).toBe(defaultSounds().transitionSoundId);
    expect(imported.config.rules.every((item) => item.soundId === 'chime')).toBe(true);
    expect(imported.config.rules[0]?.soundId).toBe('chime');
  });

  it('keeps the built-in none sound', async () => {
    const config = singleConfig(5_000, [
      rule({ id: 'quiet', type: 'percent_remaining', value: 0, soundId: 'none' }),
    ]);
    const decoded = await decodeShareCode(await encodeShareCode({ name: 'Quiet', config }));
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    expect(decoded.config.rules[0]?.soundId).toBe('none');
  });

  it('reads a code wrapped in whitespace or a URL hash', async () => {
    const config = singleConfig(5_000, []);
    const code = await encodeShareCode({ name: 'Folded', config });
    const wrapped = code.replace(/(.{12})/g, '$1\n');
    const fromWrap = await decodeShareCode(wrapped);
    expect(fromWrap.ok).toBe(true);

    const link = sharePresetUrl('https://example.com/bugle', code);
    expect(link).toContain('#preset=BUGLE1:');
    const fromLink = await decodeShareCode(`See this ${link} thanks`);
    if (!fromLink.ok) throw new Error(fromLink.errors.join(' '));
    expect(fromLink.name).toBe('Folded');
    expect(fromLink.totalDurationMs).toBe(5_000);
    expect(fromLink.intervalCount).toBe(1);
    expect(fromLink.summary).toBe('Folded · 5 seconds · 1 interval');
  });

  it('rejects a damaged, unknown, or empty code', async () => {
    expect(await errorsOf('')).toEqual(['Paste a Bugle share code.']);
    expect((await errorsOf('not a code'))[0]).toMatch(/BUGLE1:/);
    expect((await errorsOf('BUGLE2:abc'))[0]).toMatch(/BUGLE1:/);
    expect((await errorsOf(`${SHARE_PREFIX}!!!!`))[0]).toMatch(/damaged/);
    expect((await errorsOf(`${SHARE_PREFIX}${'A'.repeat(MAX_PAST_LIMIT)}`))[0]).toMatch(/too long/);
    const notJson = await packText('hello');
    expect((await errorsOf(notJson))[0]).toMatch(/damaged/);
    const wrongVersion = await pack({ v: 2, name: 'Later' });
    expect((await errorsOf(wrongVersion))[0]).toMatch(/version/);
    const list = await pack([]);
    expect((await errorsOf(list))[0]).toMatch(/does not contain a preset/);
  });

  it('rejects duration, interval, rule, and sum boundaries', async () => {
    const day = 24 * 60 * 60 * 1000;
    expect(await errorsOf(await pack(wire({ totalDurationMs: day + 1 })))).toContain(
      'Session length must be 24 hours or less.',
    );
    expect(await errorsOf(await pack(wire({ totalDurationMs: 999 })))).toContain(
      'Session length must be at least 1 second.',
    );
    expect(await errorsOf(await pack(wire({ totalDurationMs: day })))).toEqual([]);
    expect(await errorsOf(await pack(wire({ totalDurationMs: 1000 })))).toEqual([]);

    const tooMany = Array.from({ length: 25 }, (_, index) => ({
      id: `i${index}`,
      name: '',
      durationMs: 1000,
    }));
    expect(
      await errorsOf(
        await pack(
          wire({
            splitEnabled: true,
            intervalMode: 'manual',
            intervals: tooMany,
            totalDurationMs: 25_000,
          }),
        ),
      ),
    ).toContain('A session can have at most 24 intervals.');

    const maxIntervals = Array.from({ length: 24 }, (_, index) => ({
      id: `i${index}`,
      name: index === 0 ? 'First' : '',
      durationMs: 1000,
    }));
    expect(
      await errorsOf(
        await pack(
          wire({
            splitEnabled: true,
            intervalMode: 'manual',
            intervals: maxIntervals,
            totalDurationMs: 24_000,
          }),
        ),
      ),
    ).toEqual([]);

    const rules = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: `r${index}`,
        enabled: true,
        type: 'percent_remaining',
        value: 50,
        scope: 'every_interval',
        intervalId: null,
        soundId: 'chime',
        soundEnabled: true,
        voiceEnabled: false,
      }));
    expect(await errorsOf(await pack(wire({ rules: rules(40) })))).toEqual([]);
    expect(await errorsOf(await pack(wire({ rules: rules(41) })))).toContain(
      'You can have at most 40 alert rules.',
    );

    expect(
      (
        await errorsOf(
          await pack(
            wire({
              splitEnabled: true,
              intervalMode: 'manual',
              totalDurationMs: 5_000,
              intervals: [
                { id: 'a', name: 'A', durationMs: 1000 },
                { id: 'b', name: 'B', durationMs: 1000 },
              ],
            }),
          ),
        )
      ).join(' '),
    ).toMatch(/add up to 2 seconds/);

    expect(await errorsOf(await pack(wire({ name: '   ' })))).toContain('Give the preset a name.');
    expect(await errorsOf(await pack(wire({ transitionMs: 10 * 60_000 + 1 })))).toContain(
      'The break between intervals must be 10 minutes or less.',
    );
    expect(
      await errorsOf(
        await pack(
          wire({
            totalDurationMs: 5_000,
            intervals: [{ id: 'a', name: 'Focus', durationMs: 4_000 }],
          }),
        ),
      ),
    ).toContain('The interval length must match the session length.');
    expect(
      await errorsOf(
        await pack(
          wire({
            splitEnabled: false,
            totalDurationMs: 5_000,
            intervals: [
              { id: 'a', name: 'A', durationMs: 2_000 },
              { id: 'b', name: 'B', durationMs: 3_000 },
            ],
          }),
        ),
      ),
    ).toContain('A single session can have only one interval.');
    expect(
      await errorsOf(
        await pack(
          wire({
            splitEnabled: true,
            totalDurationMs: 5_000,
            intervals: [{ id: 'a', name: 'Only', durationMs: 5_000 }],
          }),
        ),
      ),
    ).toContain('A split session needs at least two intervals.');
  });

  it('rebuilds equal parts so they add up to the session', async () => {
    const decoded = await decodeShareCode(
      await pack(
        wire({
          splitEnabled: true,
          intervalMode: 'equal',
          totalDurationMs: 10_000,
          intervals: [
            { id: 'a', name: 'A', durationMs: 1_000 },
            { id: 'b', name: 'B', durationMs: 1_000 },
          ],
        }),
      ),
    );
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    expect(decoded.config.intervals.map((interval) => interval.durationMs)).toEqual([5_000, 5_000]);
    expect(decoded.config.intervals.map((interval) => interval.name)).toEqual(['A', 'B']);
  });

  it('names a duplicate import without colliding', () => {
    expect(importedPresetName('Coach plan', ['Gaming session'])).toBe('Coach plan');
    expect(importedPresetName('Gaming session', ['Gaming session'])).toBe(
      'Gaming session (Imported)',
    );
    expect(
      importedPresetName('Gaming session', ['Gaming session', 'Gaming session (Imported)']),
    ).toBe('Gaming session (Imported 2)');
    const long = 'A'.repeat(60);
    const renamed = importedPresetName(long, [long]);
    expect(renamed.length).toBeLessThanOrEqual(60);
    expect(renamed.endsWith('(Imported)')).toBe(true);
    expect(renamed).not.toBe(long);
  });

  it('saves an imported preset under a free name and leaves the running clock alone', async () => {
    const workout = createBuiltinPresets().find((preset) => preset.builtinId === 'workout');
    if (!workout) throw new Error('Missing workout preset.');
    const decoded = await decodeShareCode(await encodeShareCode(workout));
    if (!decoded.ok) throw new Error(decoded.errors.join(' '));
    const started = reduce(testState(singleConfig(60_000, [])), { type: 'START' }, 1_000);
    const imported = reduce(started.state, { type: 'IMPORT_PRESET', payload: decoded.wire }, 1_500);
    expect(imported.error).toBeNull();
    const added = imported.state.presets.find((preset) => preset.name === 'Workout (Imported)');
    expect(added?.builtinId).toBeNull();
    expect(added?.config.intervals.map((interval) => interval.name)).toEqual(
      workout.config.intervals.map((interval) => interval.name),
    );
    expect(imported.state.selectedPresetId).toBe(added?.id);
    expect(imported.state.draft.totalDurationMs).toBe(workout.config.totalDurationMs);
    expect(imported.state.session?.id).toBe(started.state.session?.id);
    expect(imported.state.session?.phase).toBe('running');

    const again = reduce(imported.state, { type: 'IMPORT_PRESET', payload: decoded.wire }, 1_600);
    expect(again.state.presets.some((preset) => preset.name === 'Workout (Imported 2)')).toBe(true);

    const rejected = reduce(
      createInitialState(),
      { type: 'IMPORT_PRESET', payload: { v: 1 } },
      1_700,
    );
    expect(rejected.error).toBeTruthy();
    expect(rejected.state.presets).toHaveLength(createInitialState().presets.length);

    const direct = importSharePayload({ v: 9 });
    expect(direct.ok).toBe(false);
  });
});

const MAX_PAST_LIMIT = 20_000;

function wire(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const totalDurationMs =
    typeof overrides.totalDurationMs === 'number' ? overrides.totalDurationMs : 10_000;
  return {
    v: 1,
    name: 'Coach plan',
    totalDurationMs,
    splitEnabled: false,
    intervalMode: 'equal',
    transitionMs: 0,
    intervals: [{ id: 'a', name: 'Focus', durationMs: totalDurationMs }],
    rules: [
      {
        id: 'r',
        enabled: true,
        type: 'percent_remaining',
        value: 50,
        scope: 'every_interval',
        intervalId: null,
        soundId: 'chime',
        soundEnabled: true,
        voiceEnabled: false,
      },
    ],
    sounds: defaultSounds(),
    ...overrides,
  };
}

async function pack(value: unknown): Promise<string> {
  return packText(JSON.stringify(value));
}

async function packText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  await writer.write(copyBytes(bytes));
  await writer.close();
  const packed = new Uint8Array(await new Response(stream.readable).arrayBuffer());
  return `${SHARE_PREFIX}${Buffer.from(packed).toString('base64url')}`;
}

async function unpack(code: string): Promise<string> {
  const packed = Buffer.from(code.slice(SHARE_PREFIX.length), 'base64url');
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  await writer.write(copyBytes(packed));
  await writer.close();
  return new TextDecoder().decode(await new Response(stream.readable).arrayBuffer());
}

function copyBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new ArrayBuffer(bytes.byteLength);
  const view = new Uint8Array(copy);
  view.set(bytes);
  return view;
}

async function errorsOf(code: string): Promise<string[]> {
  const decoded = await decodeShareCode(code);
  return decoded.ok ? [] : decoded.errors;
}
