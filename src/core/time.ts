export interface Hms {
  hours: number;
  minutes: number;
  seconds: number;
}

export function durationFromHms(parts: Hms): number {
  const hours = clampInt(parts.hours);
  const minutes = clampInt(parts.minutes);
  const seconds = clampInt(parts.seconds);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

export function splitHms(ms: number): Hms {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return { hours, minutes, seconds };
}

/** Countdown display. Partial seconds round up so the last second stays visible until it ends. */
export function formatClock(ms: number): string {
  const total = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${minutes}:${pad(seconds)}`;
}

/** Toolbar badge text. Chrome shows about four characters. */
export function formatBadge(ms: number): string {
  const total = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours >= 1) return `${hours}h`;
  if (minutes >= 10) return `${minutes}m`;
  return `${minutes}:${pad(seconds)}`;
}

export function formatWords(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds} ${seconds === 1 ? 'second' : 'seconds'}`);
  }
  return parts.join(' ');
}

export function speakDuration(ms: number): string {
  return formatWords(ms);
}

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

function clampInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}
