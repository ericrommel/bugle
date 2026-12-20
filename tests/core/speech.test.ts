import { describe, expect, it } from 'vitest';
import {
  hydrate,
  liveRemainingPhrase,
  noSessionPhrase,
  reduce,
  rulePhrase,
  selectVoice,
  sessionEndPhrase,
  sessionPausePhrase,
  sessionStartPhrase,
  testCue,
  voicePreviewPhrase,
  type ListedVoice,
} from '../../src/core';
import { playEffects, rule, singleConfig, testState } from '../helpers';

const second = 1000;

function voice(
  partial: Partial<ListedVoice> & Pick<ListedVoice, 'voiceURI' | 'lang'>,
): ListedVoice {
  return {
    name: partial.voiceURI,
    localService: false,
    ...partial,
  };
}

describe('spoken languages', () => {
  it('keeps the existing English lines', () => {
    expect(sessionStartPhrase(10 * second, null)).toBe('Session started. 10 seconds.');
    expect(sessionStartPhrase(60 * second, 'Warm-up')).toBe('Session started. Warm-up, 1 minute.');
    expect(sessionEndPhrase('completed')).toBe('Session completed.');
    expect(sessionEndPhrase('skipped')).toBe('Session skipped.');
    expect(liveRemainingPhrase(5 * 60 * second, 'interval')).toBe('5 minutes remaining.');
    expect(noSessionPhrase()).toBe('No session is active.');
    expect(voicePreviewPhrase()).toBe('5 minutes remaining.');
  });

  it('speaks Spanish and Brazilian Portuguese without saying the percent', () => {
    const percent = rule({ id: 'half', type: 'percent_remaining', value: 50 });
    expect(rulePhrase(percent, 5 * 60 * second, 10 * 60 * second, 'interval', 'es')).toBe(
      'Quedan 5 minutos.',
    );
    expect(rulePhrase(percent, 5 * 60 * second, 10 * 60 * second, 'interval', 'pt-BR')).toBe(
      'Faltam 5 minutos.',
    );
    expect(rulePhrase(percent, 5 * 60 * second, 10 * 60 * second, 'session', 'es')).toBe(
      'Quedan 5 minutos de la sesión.',
    );
    expect(sessionStartPhrase(10 * second, null, 'es')).toBe('Sesión iniciada. 10 segundos.');
    expect(sessionStartPhrase(10 * second, 'Estudo', 'pt-BR')).toBe(
      'Sessão iniciada. Estudo, 10 segundos.',
    );
    expect(sessionEndPhrase('completed', 'es')).toBe('Sesión completada.');
    expect(sessionEndPhrase('skipped', 'pt-BR')).toBe('Sessão pulada.');
    expect(sessionPausePhrase('es')).toBe('Sesión en pausa.');
    expect(sessionPausePhrase('pt-BR')).toBe('Sessão pausada.');
    expect(liveRemainingPhrase(60 * second, 'interval', 'es')).toBe('Queda 1 minuto.');
    expect(liveRemainingPhrase(60 * second, 'interval', 'pt-BR')).toBe('Falta 1 minuto.');
    expect(voicePreviewPhrase('es')).toBe('Quedan 5 minutos.');
    expect(voicePreviewPhrase('pt-BR')).toBe('Faltam 5 minutos.');
    expect(rulePhrase(percent, 5 * 60 * second, 10 * 60 * second, 'interval', 'en')).not.toMatch(
      /%|percent|Halfway/i,
    );
  });

  it('uses the selected language for pause and for the test-sound line', () => {
    const config = singleConfig(60 * second, []);
    config.sounds.voiceEnabled = true;
    config.sounds.sessionPauseEnabled = true;
    config.sounds.sessionPauseVoiceEnabled = true;
    const started = reduce(
      testState(config, (state) => {
        state.prefs.speechLanguage = 'es';
      }),
      { type: 'START' },
      0,
    );
    const paused = reduce(started.state, { type: 'PAUSE' }, 5 * second);
    expect(playEffects(paused)[0]?.voice).toBe('Sesión en pausa.');

    const idle = testState(singleConfig(10 * second, []));
    idle.draft.sounds.voiceEnabled = true;
    idle.prefs.speechLanguage = 'pt-BR';
    expect(testCue(idle, 0).voice).toBe('Nenhuma sessão está ativa.');
  });

  it('speaks a Portuguese completion when that language is selected', () => {
    const config = singleConfig(10 * second, []);
    config.sounds.voiceEnabled = true;
    const started = reduce(
      testState(config, (state) => {
        state.prefs.speechLanguage = 'pt-BR';
      }),
      { type: 'START' },
      0,
    );
    const done = reduce(started.state, { type: 'RECONCILE' }, 10 * second);
    expect(playEffects(done)[0]?.voice).toBe('Sessão concluída.');
    expect(playEffects(done)[0]?.sounds).toEqual(['success']);
  });
});

describe('voice selection', () => {
  const voices = [
    voice({ voiceURI: 'en-local', lang: 'en-US', localService: true }),
    voice({ voiceURI: 'es-remote', lang: 'es-ES', localService: false }),
    voice({ voiceURI: 'pt-pt', lang: 'pt-PT', localService: true }),
    voice({ voiceURI: 'pt-br-remote', lang: 'pt-BR', localService: false }),
    voice({ voiceURI: 'pt-br-local', lang: 'pt_BR', localService: true }),
  ];

  it('keeps a saved voice that still matches the language', () => {
    expect(selectVoice(voices, 'es', 'es-remote')?.voiceURI).toBe('es-remote');
  });

  it('ignores a saved voice from another language and prefers a local match', () => {
    expect(selectVoice(voices, 'en', 'es-remote')?.voiceURI).toBe('en-local');
  });

  it('prefers a local Brazilian voice, then any Brazilian voice, then other Portuguese', () => {
    expect(selectVoice(voices, 'pt-BR', '')?.voiceURI).toBe('pt-br-local');
    expect(
      selectVoice(
        voices.filter((item) => item.voiceURI !== 'pt-br-local'),
        'pt-BR',
        '',
      )?.voiceURI,
    ).toBe('pt-br-remote');
    expect(
      selectVoice(
        voices.filter((item) => !item.voiceURI.startsWith('pt-br')),
        'pt-BR',
        '',
      )?.voiceURI,
    ).toBe('pt-pt');
  });

  it('returns no voice when none match, which leaves the chime to play alone', () => {
    expect(selectVoice(voices, 'es', 'missing')).toBe(voices[1]);
    expect(
      selectVoice([voice({ voiceURI: 'en-local', lang: 'en-US' })], 'es', 'en-local'),
    ).toBeNull();
  });
});

describe('saved speech preferences', () => {
  it('defaults language and voice when an older save has neither', () => {
    const restored = hydrate({
      prefs: { theme: 'dark', backgroundPrecision: 'saver', notificationsEnabled: true },
    });
    expect(restored.prefs.theme).toBe('dark');
    expect(restored.prefs.backgroundPrecision).toBe('saver');
    expect(restored.prefs.speechLanguage).toBe('en');
    expect(restored.prefs.speechVoiceURI).toBe('');
  });

  it('keeps a known language and drops a voice URI that cannot be stored', () => {
    const restored = hydrate({
      prefs: { speechLanguage: 'pt-BR', speechVoiceURI: `  ${'v'.repeat(301)}  ` },
    });
    expect(restored.prefs.speechLanguage).toBe('pt-BR');
    expect(restored.prefs.speechVoiceURI).toBe('');
    const kept = hydrate({ prefs: { speechLanguage: 'es', speechVoiceURI: ' es-ES ' } });
    expect(kept.prefs.speechLanguage).toBe('es');
    expect(kept.prefs.speechVoiceURI).toBe('es-ES');
    expect(hydrate({ prefs: { speechLanguage: 'fr' } }).prefs.speechLanguage).toBe('en');
  });
});
