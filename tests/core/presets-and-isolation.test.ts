import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  configSummary,
  createBuiltinPresets,
  createInitialState,
  isStartable,
  reduce,
  setTotalDuration,
  totalWorkMs,
} from '../../src/core';
import { rule, singleConfig, testState } from '../helpers';

describe('built-in presets', () => {
  const presets = createBuiltinPresets();

  it('ships an editable preset for each starter use case', () => {
    expect(presets.map((preset) => preset.builtinId)).toEqual([
      'gaming',
      'study',
      'quick',
      'presentation',
      'workout',
      'professional',
      'children',
    ]);
    for (const preset of presets) {
      expect(isStartable(preset.config), preset.name).toBe(true);
    }
  });

  it('matches the documented starter shapes', () => {
    const byId = new Map(presets.map((preset) => [preset.builtinId, preset]));
    const gaming = byId.get('gaming')!;
    expect(gaming.config.totalDurationMs).toBe(60 * 60_000);
    expect(gaming.config.intervals.map((interval) => interval.durationMs)).toEqual([
      30 * 60_000,
      30 * 60_000,
    ]);
    expect(gaming.config.transitionMs).toBe(5_000);
    expect(gaming.config.rules.map((rule) => rule.value)).toEqual([50, 25, 10, 5, 0]);
    expect(gaming.config.sounds.voiceEnabled).toBe(true);

    const study = byId.get('study')!;
    expect(study.config.intervals.map((interval) => interval.durationMs)).toEqual([
      25 * 60_000,
      25 * 60_000,
    ]);

    const quick = byId.get('quick')!;
    expect(quick.config.splitEnabled).toBe(false);
    expect(quick.config.totalDurationMs).toBe(15 * 60_000);

    const presentation = byId.get('presentation')!;
    expect(presentation.config.rules.map((rule) => rule.value)).toEqual([
      10 * 60_000,
      5 * 60_000,
      60_000,
    ]);
    expect(presentation.config.splitEnabled).toBe(false);

    const workout = byId.get('workout')!;
    expect(workout.config.intervalMode).toBe('manual');
    expect(totalWorkMs(workout.config.intervals)).toBe(workout.config.totalDurationMs);
    expect(workout.config.intervals.map((interval) => interval.name)).toEqual([
      'Warm-up',
      'Work',
      'Rest',
      'Work',
      'Rest',
      'Cool-down',
    ]);

    const professional = byId.get('professional')!;
    expect(professional.config.rules[0]?.type).toBe('recurring');
    expect(professional.config.rules[0]?.value).toBe(15 * 60_000);
    expect(professional.config.rules[0]?.scope).toBe('session');

    const children = byId.get('children')!;
    expect(children.config.totalDurationMs).toBe(30 * 60_000);
    expect(children.config.sounds.voiceEnabled).toBe(true);
    expect(configSummary(children.config)).toMatch(/30 min/);
  });
});

describe('preset management', () => {
  it('saves, updates, duplicates, deletes, and restores presets', () => {
    let state = testState(
      singleConfig(15 * 60_000, [rule({ id: 'half', type: 'percent_remaining', value: 50 })]),
    );
    const saved = reduce(state, { type: 'SAVE_PRESET', name: 'Reading' }, 0);
    expect(saved.error).toBeNull();
    const created = saved.state.presets.find((preset) => preset.name === 'Reading');
    expect(created?.builtinId).toBeNull();
    expect(saved.state.selectedPresetId).toBe(created?.id);

    state = saved.state;
    state.draft = singleConfig(20 * 60_000, []);
    const updated = reduce(
      state,
      { type: 'UPDATE_PRESET', presetId: created!.id, name: 'Reading hour' },
      1,
    );
    expect(
      updated.state.presets.find((preset) => preset.id === created!.id)?.config.totalDurationMs,
    ).toBe(20 * 60_000);
    expect(updated.state.presets.find((preset) => preset.id === created!.id)?.name).toBe(
      'Reading hour',
    );

    const duplicated = reduce(
      updated.state,
      { type: 'DUPLICATE_PRESET', presetId: created!.id },
      2,
    );
    const copy = duplicated.state.presets.find((preset) => preset.name.startsWith('Copy of'));
    expect(copy).toBeTruthy();
    expect(copy?.config.intervals[0]?.id).not.toBe(created?.config.intervals[0]?.id);
    expect(copy?.config.rules[0]?.id).not.toBe(created?.config.rules[0]?.id);

    const removed = reduce(
      duplicated.state,
      { type: 'DELETE_PRESET', presetId: 'preset_gaming' },
      3,
    );
    expect(removed.state.presets.some((preset) => preset.builtinId === 'gaming')).toBe(false);
    expect(removed.state.dismissedBuiltinIds).toContain('gaming');

    const restored = reduce(removed.state, { type: 'RESET_BUILTIN', builtinId: 'gaming' }, 4);
    expect(restored.state.presets.some((preset) => preset.builtinId === 'gaming')).toBe(true);
    expect(restored.state.dismissedBuiltinIds).not.toContain('gaming');
    expect(restored.state.draft.totalDurationMs).toBe(60 * 60_000);
  });

  it('does not save a preset whose intervals disagree with the session length', () => {
    const state = testState(singleConfig(10_000, []));
    state.draft.splitEnabled = true;
    state.draft.intervalMode = 'manual';
    state.draft.intervals = [
      { id: 'a', name: '', durationMs: 1_000 },
      { id: 'b', name: '', durationMs: 1_000 },
    ];
    const saved = reduce(state, { type: 'SAVE_PRESET', name: 'Broken' }, 0);
    expect(saved.error).toMatch(/add up/i);
    expect(saved.state.presets.some((preset) => preset.name === 'Broken')).toBe(false);
  });

  it('updates the selected preset when the draft changes, and custom setup does not', () => {
    const state = createInitialState();
    expect(state.selectedPresetId).toBe('preset_gaming');
    const same = reduce(state, { type: 'SET_DRAFT', draft: structuredClone(state.draft) }, 0);
    expect(same.state.selectedPresetId).toBe('preset_gaming');

    const draft = structuredClone(state.draft);
    draft.totalDurationMs = 90_000;
    const edited = reduce(state, { type: 'SET_DRAFT', draft }, 0);
    expect(edited.state.selectedPresetId).toBe('preset_gaming');
    expect(edited.state.draft.totalDurationMs).toBe(90_000);
    expect(
      edited.state.presets.find((preset) => preset.id === 'preset_gaming')?.config.totalDurationMs,
    ).toBe(90_000);

    const detached = reduce(edited.state, { type: 'SELECT_PRESET', presetId: '' }, 1);
    expect(detached.error).toBeNull();
    expect(detached.state.selectedPresetId).toBeNull();
    expect(detached.state.draft.totalDurationMs).toBe(90_000);
    const customDraft = structuredClone(detached.state.draft);
    customDraft.totalDurationMs = 30_000;
    const custom = reduce(detached.state, { type: 'SET_DRAFT', draft: customDraft }, 2);
    expect(custom.state.selectedPresetId).toBeNull();
    expect(custom.state.draft.totalDurationMs).toBe(30_000);
    expect(
      custom.state.presets.find((preset) => preset.id === 'preset_gaming')?.config.totalDurationMs,
    ).toBe(90_000);

    const loaded = reduce(custom.state, { type: 'SELECT_PRESET', presetId: 'preset_study' }, 3);
    expect(loaded.state.selectedPresetId).toBe('preset_study');
    expect(loaded.state.draft.totalDurationMs).toBe(50 * 60_000);
  });

  it('resets built-in presets and leaves a running session and custom presets alone', () => {
    let state = createInitialState();
    const started = reduce(state, { type: 'START', draft: state.draft }, 0);
    expect(started.error).toBeNull();
    state = started.state;
    const sessionId = state.session?.id;
    const edited = reduce(
      state,
      { type: 'SET_DRAFT', draft: setTotalDuration(state.draft, 90_000) },
      1,
    );
    const saved = reduce(edited.state, { type: 'SAVE_PRESET', name: 'Reading' }, 2);
    expect(
      saved.state.presets.find((preset) => preset.name === 'Reading')?.config.totalDurationMs,
    ).toBe(90_000);
    const removed = reduce(saved.state, { type: 'DELETE_PRESET', presetId: 'preset_quick' }, 3);
    const reset = reduce(removed.state, { type: 'RESET_BUILTINS' }, 4);
    expect(reset.error).toBeNull();
    expect(
      reset.state.presets.find((preset) => preset.builtinId === 'gaming')?.config.totalDurationMs,
    ).toBe(60 * 60_000);
    expect(reset.state.presets.some((preset) => preset.builtinId === 'quick')).toBe(false);
    expect(
      reset.state.presets.find((preset) => preset.name === 'Reading')?.config.totalDurationMs,
    ).toBe(90_000);
    expect(reset.state.selectedPresetId).toBe(
      reset.state.presets.find((preset) => preset.name === 'Reading')?.id,
    );
    expect(reset.state.draft.totalDurationMs).toBe(90_000);
    expect(reset.state.session?.id).toBe(sessionId);
    expect(reset.state.session?.config.totalDurationMs).toBe(60 * 60_000);

    const selectedGaming = reduce(
      reset.state,
      { type: 'SELECT_PRESET', presetId: 'preset_gaming' },
      5,
    );
    const overwritten = reduce(
      selectedGaming.state,
      { type: 'SET_DRAFT', draft: setTotalDuration(selectedGaming.state.draft, 120_000) },
      6,
    );
    const restored = reduce(overwritten.state, { type: 'RESET_BUILTINS' }, 7);
    expect(restored.state.selectedPresetId).toBe('preset_gaming');
    expect(restored.state.draft.totalDurationMs).toBe(60 * 60_000);
    expect(restored.state.session?.config.totalDurationMs).toBe(60 * 60_000);
  });

  it('starts the selected preset without following a later draft edit', () => {
    const state = createInitialState();
    state.prefs.notificationsEnabled = false;
    const started = reduce(state, { type: 'START_PRESET', presetId: 'preset_quick' }, 0);
    expect(started.error).toBeNull();
    expect(started.state.session?.config.totalDurationMs).toBe(15 * 60_000);
    expect(started.effects.some((effect) => effect.type === 'arm' && effect.keepalive)).toBe(true);
  });
});

describe('core isolation', () => {
  it('keeps browser and audio playback APIs out of the timer core', () => {
    const files = walk('src/core');
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/\bchrome\b/);
      expect(source, file).not.toMatch(/\bindexedDB\b/);
      expect(source, file).not.toMatch(/\bdocument\b/);
      expect(source, file).not.toMatch(/\blocalStorage\b/);
      expect(source, file).not.toMatch(/\bAudioContext\b/);
    }
  });
});

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}
