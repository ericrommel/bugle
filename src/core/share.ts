import { freshConfig, defaultSounds } from './presets';
import { LIMITS } from './limits';
import { materializeEqual } from './intervals';
import { formatWords } from './time';
import type { AlertRule, AlertScope, AlertType, SoundSettings, TimerConfig } from './types';
import { SOUND_IDS } from './types';
import { validateConfig } from './validate';

/** Printed at the start of every share code. Version 1 of the preset payload. */
export const SHARE_PREFIX = 'BUGLE1:';

const MAX_CODE_LENGTH = 20_000;
const MAX_JSON_BYTES = 80_000;
const MAX_ERRORS = 12;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BUILTIN_SOUNDS = new Set<string>(SOUND_IDS);

const SOUND_ID_KEYS = [
  'sessionStartSoundId',
  'sessionPauseSoundId',
  'sessionResumeSoundId',
  'intervalStartSoundId',
  'intervalCompleteSoundId',
  'sessionCompleteSoundId',
  'transitionSoundId',
] as const satisfies readonly (keyof SoundSettings)[];

const SOUND_SWITCHES = [
  'masterEnabled',
  'voiceEnabled',
  'announceIntervalStart',
  'sessionStartEnabled',
  'sessionStartVoiceEnabled',
  'sessionPauseEnabled',
  'sessionPauseVoiceEnabled',
  'sessionResumeEnabled',
  'sessionResumeVoiceEnabled',
  'intervalStartEnabled',
  'intervalCompleteEnabled',
  'intervalCompleteVoiceEnabled',
  'sessionCompleteEnabled',
  'sessionCompleteVoiceEnabled',
  'transitionEnabled',
  'transitionVoiceEnabled',
] as const satisfies readonly (keyof SoundSettings)[];

type SoundSwitch = (typeof SOUND_SWITCHES)[number];

export interface ImportedPreset {
  ok: true;
  name: string;
  config: TimerConfig;
  totalDurationMs: number;
  intervalCount: number;
  summary: string;
}

export interface ShareFailure {
  ok: false;
  errors: string[];
}

export type ShareImport = ImportedPreset | ShareFailure;

export type DecodedShare = (ImportedPreset & { wire: unknown }) | ShareFailure;

/**
 * Compact code for one preset. Custom audio ids become the built-in sound for that slot.
 * Alert rules that pointed at an uploaded file use the chime.
 */
export async function encodeShareCode(preset: {
  name: string;
  config: TimerConfig;
}): Promise<string> {
  if (!codecReady()) throw new Error('This browser cannot prepare a share code.');
  const bytes = new TextEncoder().encode(JSON.stringify(wireFromPreset(preset)));
  const packed = await deflateRaw(bytes);
  if (!packed) throw new Error('The share code could not be prepared.');
  return `${SHARE_PREFIX}${encodeBase64Url(packed)}`;
}

/** Read a code, or a URL whose hash or query contains one. Never throws. */
export async function decodeShareCode(input: string): Promise<DecodedShare> {
  const trimmed = input.trim();
  if (!trimmed) return fail('Paste a Bugle share code.');

  const collapsed = trimmed.replace(/\s+/g, '');
  if (collapsed.startsWith(SHARE_PREFIX)) {
    if (/^BUGLE1:[A-Za-z0-9_-]+$/.test(collapsed)) return decodePacked(collapsed);
    const token = /^BUGLE1:[A-Za-z0-9_-]+/.exec(collapsed);
    if (!token) return fail('This share code is damaged and could not be read.');
    return decodePacked(token[0]);
  }

  const code = extractShareCode(trimmed);
  if (!code) return fail('This is not a Bugle share code. It should start with BUGLE1:.');
  return decodePacked(code);
}

async function decodePacked(code: string): Promise<DecodedShare> {
  if (code.length > MAX_CODE_LENGTH) return fail('This share code is too long.');
  if (!codecReady()) return fail('This browser cannot read a share code.');
  const packed = decodeBase64Url(code.slice(SHARE_PREFIX.length));
  if (!packed) return fail('This share code is damaged and could not be read.');
  const jsonBytes = await inflateRaw(packed);
  if (!jsonBytes) return fail('This share code is damaged and could not be read.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(jsonBytes));
  } catch {
    return fail('This share code is damaged and could not be read.');
  }
  const imported = importSharePayload(parsed);
  if (!imported.ok) return imported;
  return { ...imported, wire: parsed };
}

/**
 * Check a decoded payload. Unknown sound ids become built-in sounds.
 * A damaged or out-of-range preset returns human-readable errors and no config.
 */
export function importSharePayload(value: unknown): ShareImport {
  const errors: string[] = [];
  if (!isRecord(value)) return fail('This share code does not contain a preset.');
  if (value.v !== 1) return fail('This share code uses a version Bugle cannot read.');

  const name = typeof value.name === 'string' ? value.name.trim() : '';
  if (!name) push(errors, 'Give the preset a name.');
  else if (name.length > LIMITS.maxPresetNameLength) {
    push(errors, `Preset names must be ${LIMITS.maxPresetNameLength} characters or fewer.`);
  }

  const totalDurationMs = wholeNumber(value.totalDurationMs);
  if (totalDurationMs === null)
    push(errors, 'Session length must be a whole number of milliseconds.');

  const transitionMs = wholeNumber(value.transitionMs);
  if (transitionMs === null)
    push(errors, 'The break between intervals must be a whole number of milliseconds.');

  const splitEnabled = value.splitEnabled;
  if (typeof splitEnabled !== 'boolean') {
    push(errors, 'Say whether this preset is split into intervals.');
  }
  const intervalMode =
    value.intervalMode === 'equal' || value.intervalMode === 'manual' ? value.intervalMode : null;
  if (!intervalMode) push(errors, 'Interval mode must be equal or custom.');

  const intervals = readIntervals(value.intervals, errors);
  const rules = readRules(value.rules, errors);
  const sounds = readSounds(value.sounds, errors);
  if (
    totalDurationMs === null ||
    transitionMs === null ||
    typeof splitEnabled !== 'boolean' ||
    !intervalMode ||
    !intervals ||
    !rules ||
    !sounds
  ) {
    return {
      ok: false,
      errors: errors.length > 0 ? errors : ['This share code does not contain a preset.'],
    };
  }

  let nextIntervals = intervals;
  if (splitEnabled && intervalMode === 'equal' && intervals.length >= LIMITS.minIntervals) {
    nextIntervals = materializeEqual(
      {
        totalDurationMs,
        splitEnabled: true,
        intervalMode: 'equal',
        intervals,
        transitionMs,
        rules,
        sounds,
      },
      intervals.length,
    );
  }

  if (!splitEnabled && nextIntervals.length !== 1) {
    push(errors, 'A single session can have only one interval.');
  } else if (!splitEnabled && nextIntervals[0] && nextIntervals[0].durationMs !== totalDurationMs) {
    push(errors, 'The interval length must match the session length.');
  }

  const config: TimerConfig = {
    totalDurationMs,
    splitEnabled,
    intervalMode,
    intervals: nextIntervals,
    transitionMs,
    rules,
    sounds,
  };
  for (const issue of validateConfig(config).errors) push(errors, issue.message);
  if (errors.length > 0) return { ok: false, errors };

  const ready = freshConfig(config);
  const intervalCount = ready.splitEnabled ? ready.intervals.length : 1;
  return {
    ok: true,
    name,
    config: ready,
    totalDurationMs: ready.totalDurationMs,
    intervalCount,
    summary: shareSummary(name, ready.totalDurationMs, intervalCount),
  };
}

/** Pull a BUGLE1 code out of plain text or a URL hash/query such as `#preset=BUGLE1:...`. */
export function extractShareCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const direct = trimmed.replace(/\s+/g, '');
  if (direct.startsWith(SHARE_PREFIX) && /^BUGLE1:[A-Za-z0-9_-]+$/.test(direct)) return direct;

  try {
    const url = new URL(trimmed);
    const fromHash = codeFromQuery(url.hash.startsWith('#') ? url.hash.slice(1) : url.hash);
    if (fromHash) return fromHash;
    const fromSearch = url.searchParams.get('preset');
    if (fromSearch) {
      const code = fromSearch.replace(/\s+/g, '');
      if (code.startsWith(SHARE_PREFIX) && /^BUGLE1:[A-Za-z0-9_-]+$/.test(code)) return code;
    }
  } catch {
    // Plain text that is not a URL still falls through to the search below.
  }

  const found = trimmed.match(/BUGLE1:[A-Za-z0-9_-]+/);
  return found?.[0] ?? null;
}

/** Options-page URL, or any other page URL, with the code in the hash. */
export function sharePresetUrl(pageUrl: string, code: string): string {
  const url = new URL(pageUrl);
  url.hash = `preset=${code}`;
  return url.href;
}

/**
 * Keep the shared name when it is free. Otherwise append " (Imported)",
 * then " (Imported 2)", trimming the base so the result still fits.
 */
export function importedPresetName(name: string, existing: readonly string[]): string {
  const taken = new Set(existing);
  if (!taken.has(name)) return name;
  for (let number = 1; number <= 50; number += 1) {
    const suffix = number === 1 ? ' (Imported)' : ` (Imported ${number})`;
    const room = LIMITS.maxPresetNameLength - suffix.length;
    const base = name.slice(0, Math.max(0, room)).trimEnd();
    const candidate = `${base}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return name.slice(0, LIMITS.maxPresetNameLength);
}

export function shareSummary(name: string, totalDurationMs: number, intervalCount: number): string {
  const label = intervalCount === 1 ? '1 interval' : `${intervalCount} intervals`;
  return `${name} · ${formatWords(totalDurationMs)} · ${label}`;
}

function wireFromPreset(preset: { name: string; config: TimerConfig }): Record<string, unknown> {
  const { config } = preset;
  return {
    v: 1,
    name: preset.name.trim(),
    totalDurationMs: config.totalDurationMs,
    splitEnabled: config.splitEnabled,
    intervalMode: config.intervalMode,
    transitionMs: config.transitionMs,
    intervals: config.intervals.map((interval) => ({
      id: interval.id,
      name: interval.name,
      durationMs: interval.durationMs,
    })),
    rules: config.rules.map((rule) => ({
      id: rule.id,
      enabled: rule.enabled,
      type: rule.type,
      value: rule.value,
      scope: rule.scope,
      intervalId: rule.intervalId,
      soundId: builtinSound(rule.soundId, 'chime'),
      soundEnabled: rule.soundEnabled,
      voiceEnabled: rule.voiceEnabled,
    })),
    sounds: wireSounds(config.sounds),
  };
}

function wireSounds(sounds: SoundSettings): SoundSettings {
  const defaults = defaultSounds();
  const next: SoundSettings = { ...sounds };
  for (const key of SOUND_ID_KEYS) next[key] = builtinSound(sounds[key], defaults[key]);
  return next;
}

function readIntervals(value: unknown, errors: string[]): TimerConfig['intervals'] | null {
  if (!Array.isArray(value)) {
    push(errors, 'This preset is missing its intervals.');
    return null;
  }
  if (value.length > LIMITS.maxIntervals) {
    push(errors, `A session can have at most ${LIMITS.maxIntervals} intervals.`);
    return null;
  }
  const intervals: TimerConfig['intervals'] = [];
  const seen = new Set<string>();
  value.forEach((item, index) => {
    const label = `Interval ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} is missing.`);
      return;
    }
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || id.length > 80) {
      push(errors, `${label} is missing an id.`);
      return;
    }
    if (seen.has(id)) push(errors, 'Two intervals share the same id.');
    seen.add(id);
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (item.name !== undefined && typeof item.name !== 'string') {
      push(errors, `${label} has a name that is not text.`);
    }
    const durationMs = wholeNumber(item.durationMs);
    if (durationMs === null) {
      push(errors, `${label} must be a whole number of milliseconds.`);
      return;
    }
    intervals.push({ id, name, durationMs });
  });
  if (intervals.length !== value.length) return null;
  return intervals;
}

function readRules(value: unknown, errors: string[]): AlertRule[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    push(errors, 'Alert rules must be a list.');
    return null;
  }
  if (value.length > LIMITS.maxRules) {
    push(errors, `You can have at most ${LIMITS.maxRules} alert rules.`);
    return null;
  }
  const rules: AlertRule[] = [];
  let complete = true;
  value.forEach((item, index) => {
    const label = `Alert ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} is missing.`);
      complete = false;
      return;
    }
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const type = alertType(item.type);
    const scope = alertScope(item.scope);
    const amount =
      typeof item.value === 'number' && Number.isFinite(item.value) ? item.value : null;
    if (!id || id.length > 80 || !type || !scope || amount === null) {
      push(errors, `${label} is incomplete.`);
      complete = false;
      return;
    }
    let intervalId: string | null = null;
    if (item.intervalId === null || item.intervalId === undefined) intervalId = null;
    else if (typeof item.intervalId === 'string' && item.intervalId.trim())
      intervalId = item.intervalId.trim();
    else {
      push(errors, `${label} points at an interval that is not valid.`);
      complete = false;
      return;
    }
    const enabled = optionalBoolean(
      item.enabled,
      true,
      errors,
      `${label} must say whether it is on.`,
    );
    const soundEnabled = optionalBoolean(
      item.soundEnabled,
      true,
      errors,
      `${label} must say whether its sound is on.`,
    );
    const voiceEnabled = optionalBoolean(
      item.voiceEnabled,
      true,
      errors,
      `${label} must say whether speech is on.`,
    );
    if (enabled === null || soundEnabled === null || voiceEnabled === null) {
      complete = false;
      return;
    }
    rules.push({
      id,
      enabled,
      type,
      value: amount,
      scope,
      intervalId,
      soundId: builtinSound(item.soundId, 'chime'),
      soundEnabled,
      voiceEnabled,
    });
  });
  return complete ? rules : null;
}

function readSounds(value: unknown, errors: string[]): SoundSettings | null {
  if (value === undefined) return defaultSounds();
  if (!isRecord(value)) {
    push(errors, 'Sound choices must be an object.');
    return null;
  }
  const defaults = defaultSounds();
  const sounds: SoundSettings = { ...defaults };
  let ok = true;
  for (const key of SOUND_ID_KEYS) {
    const current = value[key];
    if (current === undefined) continue;
    if (typeof current !== 'string') {
      push(errors, 'A sound choice must be text.');
      ok = false;
      continue;
    }
    sounds[key] = builtinSound(current, defaults[key]);
  }
  if (value.volume !== undefined) {
    if (typeof value.volume !== 'number' || !Number.isFinite(value.volume)) {
      push(errors, 'Volume must be a number from 0 to 1.');
      ok = false;
    } else sounds.volume = value.volume;
  }
  for (const key of SOUND_SWITCHES) {
    const current = value[key];
    if (current === undefined) continue;
    if (typeof current !== 'boolean') {
      push(errors, 'A sound switch must be true or false.');
      ok = false;
      continue;
    }
    writeSwitch(sounds, key, current);
  }
  return ok ? sounds : null;
}

function writeSwitch(sounds: SoundSettings, key: SoundSwitch, value: boolean): void {
  const switches = sounds as Record<SoundSwitch, boolean>;
  switches[key] = value;
}

function builtinSound(value: unknown, fallback: string): string {
  if (typeof value === 'string' && BUILTIN_SOUNDS.has(value)) return value;
  return BUILTIN_SOUNDS.has(fallback) ? fallback : 'chime';
}

function optionalBoolean(
  value: unknown,
  fallback: boolean,
  errors: string[],
  message: string,
): boolean | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') {
    push(errors, message);
    return null;
  }
  return value;
}

function alertType(value: unknown): AlertType | null {
  if (
    value === 'percent_remaining' ||
    value === 'absolute_remaining' ||
    value === 'elapsed' ||
    value === 'recurring'
  ) {
    return value;
  }
  return null;
}

function alertScope(value: unknown): AlertScope | null {
  if (value === 'every_interval' || value === 'interval' || value === 'session') return value;
  return null;
}

function wholeNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value;
}

function codeFromQuery(query: string): string | null {
  if (!query) return null;
  const preset = new URLSearchParams(query).get('preset');
  if (!preset) return null;
  const code = preset.replace(/\s+/g, '');
  if (!code.startsWith(SHARE_PREFIX) || !/^BUGLE1:[A-Za-z0-9_-]+$/.test(code)) return null;
  return code;
}

function fail(message: string): ShareFailure {
  return { ok: false, errors: [message] };
}

function push(errors: string[], message: string): void {
  if (errors.length >= MAX_ERRORS || errors.includes(message)) return;
  errors.push(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function codecReady(): boolean {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    return await pipeBytes(bytes, new CompressionStream('deflate-raw'));
  } catch {
    return null;
  }
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    return await pipeBytes(bytes, new DecompressionStream('deflate-raw'));
  } catch {
    return null;
  }
}

async function pipeBytes(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array | null> {
  // Pull output while writing. Closing first can leave the stream waiting on itself.
  const collected = readLimited(stream.readable, MAX_JSON_BYTES);
  try {
    const writer = stream.writable.getWriter();
    await writer.write(copyBytes(bytes));
    await writer.close();
    return await collected;
  } catch (error) {
    await collected.catch(() => null);
    throw error;
  }
}

function copyBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new ArrayBuffer(bytes.byteLength);
  const view = new Uint8Array(copy);
  view.set(bytes);
  return view;
}

async function readLimited(
  readable: ReadableStream<Uint8Array>,
  max: number,
): Promise<Uint8Array | null> {
  const reader = readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      total += step.value.byteLength;
      if (total > max) {
        await reader.cancel();
        return null;
      }
      chunks.push(step.value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // cancel() can release the reader before this runs.
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = index + 1 < bytes.length ? bytes[index + 1] : undefined;
    const third = index + 2 < bytes.length ? bytes[index + 2] : undefined;
    const triple = (first << 16) | ((second ?? 0) << 8) | (third ?? 0);
    out += ALPHABET.charAt((triple >> 18) & 63);
    out += ALPHABET.charAt((triple >> 12) & 63);
    if (second !== undefined) out += ALPHABET.charAt((triple >> 6) & 63);
    if (third !== undefined) out += ALPHABET.charAt(triple & 63);
  }
  return out;
}

function decodeBase64Url(input: string): Uint8Array | null {
  if (!input || input.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const lookup = new Int16Array(128);
  lookup.fill(-1);
  for (let index = 0; index < ALPHABET.length; index += 1) {
    lookup[ALPHABET.charCodeAt(index)] = index;
  }
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of input) {
    const code = char.charCodeAt(0);
    const value = code < lookup.length ? lookup[code] : -1;
    if (value === undefined || value < 0) return null;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(output);
}
