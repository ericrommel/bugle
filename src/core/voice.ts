import { intervalLabel } from './intervals';
import type { SpeechLanguage } from './types';
import type { AlertRule, Interval, Occurrence } from './types';

export function sessionEndPhrase(
  reason: 'completed' | 'skipped',
  language: SpeechLanguage = 'en',
): string {
  if (language === 'es') return reason === 'skipped' ? 'Sesión saltada.' : 'Sesión completada.';
  if (language === 'pt-BR') return reason === 'skipped' ? 'Sessão pulada.' : 'Sessão concluída.';
  return reason === 'skipped' ? 'Session skipped.' : 'Session completed.';
}

export function sessionStartPhrase(
  durationMs: number,
  intervalName: string | null,
  language: SpeechLanguage = 'en',
): string {
  const length = durationWords(durationMs, language);
  if (language === 'es') {
    return intervalName
      ? `Sesión iniciada. ${intervalName}, ${length}.`
      : `Sesión iniciada. ${length}.`;
  }
  if (language === 'pt-BR') {
    return intervalName
      ? `Sessão iniciada. ${intervalName}, ${length}.`
      : `Sessão iniciada. ${length}.`;
  }
  if (intervalName) return `Session started. ${intervalName}, ${length}.`;
  return `Session started. ${length}.`;
}

export function sessionPausePhrase(language: SpeechLanguage = 'en'): string {
  if (language === 'es') return 'Sesión en pausa.';
  if (language === 'pt-BR') return 'Sessão pausada.';
  return 'Session paused.';
}

export function sessionResumePhrase(language: SpeechLanguage = 'en'): string {
  if (language === 'es') return 'Sesión reanudada.';
  if (language === 'pt-BR') return 'Sessão retomada.';
  return 'Session resumed.';
}

export function noSessionPhrase(language: SpeechLanguage = 'en'): string {
  if (language === 'es') return 'No hay una sesión activa.';
  if (language === 'pt-BR') return 'Nenhuma sessão está ativa.';
  return 'No session is active.';
}

export function breakPhrase(language: SpeechLanguage = 'en'): string {
  if (language === 'es' || language === 'pt-BR') return 'Pausa.';
  return 'Break.';
}

export function voicePreviewPhrase(language: SpeechLanguage = 'en'): string {
  return liveRemainingPhrase(5 * 60_000, 'interval', language);
}

export function rulePhrase(
  rule: AlertRule,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
  language: SpeechLanguage = 'en',
): string {
  if (rule.type === 'percent_remaining') {
    return percentPhrase(rule.value, atMs, durationMs, scope, language);
  }
  if (rule.type === 'absolute_remaining') return liveRemainingPhrase(rule.value, scope, language);
  const elapsed = rule.type === 'recurring' ? atMs : rule.value;
  return liveElapsedPhrase(elapsed, scope, language);
}

export function intervalCompletePhrase(
  interval: Interval,
  index: number,
  language: SpeechLanguage = 'en',
): string {
  const label = spokenIntervalLabel(interval, index, language);
  if (language === 'es') return `${label} completado.`;
  if (language === 'pt-BR') return `${label} concluído.`;
  return `${label} completed.`;
}

export function intervalStartingPhrase(label: string, language: SpeechLanguage = 'en'): string {
  if (language === 'es') return `${label} empieza.`;
  if (language === 'pt-BR') return `${label} começa.`;
  return `${label} starting.`;
}

export function ruleLogMessage(
  rule: AlertRule,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
  language: SpeechLanguage = 'en',
): string {
  if (rule.type === 'percent_remaining') {
    return percentPhrase(rule.value, atMs, durationMs, scope, language);
  }
  if (rule.type === 'absolute_remaining') return liveRemainingPhrase(rule.value, scope, language);
  if (rule.type === 'elapsed') return liveElapsedPhrase(rule.value, scope, language);
  const when = durationWords(atMs, language);
  if (language === 'es') return `Recordatorio cada ${when}.`;
  if (language === 'pt-BR') return `Lembrete a cada ${when}.`;
  return `Recurring reminder at ${when}.`;
}

/** The time left as it should be spoken after a late alert, not the scheduled phrase. */
export function liveRemainingPhrase(
  remainingMs: number,
  scope: 'interval' | 'session',
  language: SpeechLanguage = 'en',
): string {
  if (remainingMs < 1000) {
    return scope === 'session'
      ? sessionEndPhrase('completed', language)
      : genericIntervalComplete(language);
  }
  const spoken = durationWords(remainingMs, language);
  if (language === 'es') {
    const verb = singularDuration(remainingMs) ? 'Queda' : 'Quedan';
    return scope === 'session' ? `${verb} ${spoken} de la sesión.` : `${verb} ${spoken}.`;
  }
  if (language === 'pt-BR') {
    const verb = singularDuration(remainingMs) ? 'Falta' : 'Faltam';
    return scope === 'session' ? `${verb} ${spoken} da sessão.` : `${verb} ${spoken}.`;
  }
  return `${spoken} remaining.`;
}

export function liveElapsedPhrase(
  elapsedMs: number,
  scope: 'interval' | 'session',
  language: SpeechLanguage = 'en',
): string {
  const spoken = durationWords(elapsedMs, language);
  if (language === 'es') {
    const verb = singularDuration(elapsedMs) ? 'Ha pasado' : 'Han pasado';
    return scope === 'session' ? `${verb} ${spoken} de la sesión.` : `${verb} ${spoken}.`;
  }
  if (language === 'pt-BR') {
    const verb = singularDuration(elapsedMs) ? 'Passou' : 'Passaram';
    return scope === 'session' ? `${verb} ${spoken} da sessão.` : `${verb} ${spoken}.`;
  }
  if (scope === 'session') return `${spoken} of the session elapsed.`;
  return `${spoken} elapsed.`;
}

export function spokenLiveStatus(
  status: {
    phase: string;
    primaryRemainingMs: number;
    intervalName: string;
    intervalIndex: number;
    intervalCount: number;
  },
  endReason: 'completed' | 'skipped' | null,
  language: SpeechLanguage,
): string {
  if (status.phase === 'completed') {
    return sessionEndPhrase(endReason === 'skipped' ? 'skipped' : 'completed', language);
  }
  if (status.phase === 'transitioning') {
    const left = liveRemainingPhrase(status.primaryRemainingMs, 'interval', language);
    if (language === 'en')
      return `Break. ${durationWords(status.primaryRemainingMs, 'en')} remaining.`;
    return `${breakPhrase(language)} ${left}`;
  }
  const running = status.phase !== 'paused';
  const label = statusLabel(running, language);
  if (language === 'es') {
    const sentence = liveRemainingPhrase(status.primaryRemainingMs, 'interval', language);
    if (status.intervalCount > 1) {
      const position = `${status.intervalIndex + 1} de ${status.intervalCount}`;
      return `${label}. ${sentence.replace(/\.$/, '')} en ${status.intervalName}, intervalo ${position}.`;
    }
    return `${label}. ${sentence}`;
  }
  if (language === 'pt-BR') {
    const sentence = liveRemainingPhrase(status.primaryRemainingMs, 'interval', language);
    if (status.intervalCount > 1) {
      const position = `${status.intervalIndex + 1} de ${status.intervalCount}`;
      return `${label}. ${sentence.replace(/\.$/, '')} em ${status.intervalName}, intervalo ${position}.`;
    }
    return `${label}. ${sentence}`;
  }
  const left = durationWords(status.primaryRemainingMs, 'en');
  if (status.intervalCount > 1) {
    const position = `${status.intervalIndex + 1} of ${status.intervalCount}`;
    return `${label}. ${left} remaining in ${status.intervalName}, interval ${position}.`;
  }
  return `${label}. ${left} remaining.`;
}

export function pickVoice(group: Occurrence[]): string | null {
  const speakers = group
    .filter((item) => item.voice)
    .sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || a.urgency - b.urgency);
  return speakers[0]?.voice ?? null;
}

export function kindRank(kind: Occurrence['kind']): number {
  switch (kind) {
    case 'session-complete':
      return 0;
    case 'interval-complete':
      return 1;
    case 'session-start':
      return 2;
    case 'session-pause':
      return 3;
    case 'session-resume':
      return 4;
    case 'rule':
      return 5;
    case 'transition':
      return 6;
    case 'interval-start':
      return 7;
  }
}

export function spokenIntervalLabel(
  interval: Interval,
  index: number,
  language: SpeechLanguage,
): string {
  const name = interval.name.trim();
  if (name) return name;
  if (language === 'es' || language === 'pt-BR') return `Intervalo ${index + 1}`;
  return intervalLabel(interval, index);
}

export function durationWords(ms: number, language: SpeechLanguage = 'en'): string {
  const units = UNITS[language];
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? units.hour[0] : units.hour[1]}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? units.minute[0] : units.minute[1]}`);
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds} ${seconds === 1 ? units.second[0] : units.second[1]}`);
  }
  return parts.join(' ');
}

/** A percent rule is spoken as the time still left. The end itself stays a completion line. */
function percentPhrase(
  percent: number,
  atMs: number,
  durationMs: number,
  scope: 'interval' | 'session',
  language: SpeechLanguage,
): string {
  const remaining = Math.max(0, durationMs - atMs);
  if (percent === 0 || remaining < 1000) {
    return scope === 'session'
      ? sessionEndPhrase('completed', language)
      : genericIntervalComplete(language);
  }
  return liveRemainingPhrase(remaining, scope, language);
}

function genericIntervalComplete(language: SpeechLanguage): string {
  if (language === 'es') return 'Intervalo completado.';
  if (language === 'pt-BR') return 'Intervalo concluído.';
  return 'Interval completed.';
}

function statusLabel(running: boolean, language: SpeechLanguage): string {
  if (language === 'es') return running ? 'En curso' : 'En pausa';
  if (language === 'pt-BR') return running ? 'Em andamento' : 'Em pausa';
  return running ? 'Running' : 'Paused';
}

/** One hour, one minute, or one second, with no smaller unit beside it. */
function singularDuration(ms: number): boolean {
  const total = Math.max(0, Math.round(ms / 1000));
  return total === 1 || total === 60 || total === 3600;
}

const UNITS: Record<
  SpeechLanguage,
  { hour: [string, string]; minute: [string, string]; second: [string, string] }
> = {
  en: { hour: ['hour', 'hours'], minute: ['minute', 'minutes'], second: ['second', 'seconds'] },
  es: { hour: ['hora', 'horas'], minute: ['minuto', 'minutos'], second: ['segundo', 'segundos'] },
  'pt-BR': {
    hour: ['hora', 'horas'],
    minute: ['minuto', 'minutos'],
    second: ['segundo', 'segundos'],
  },
};
