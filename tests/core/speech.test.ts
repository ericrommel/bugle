import { describe, expect, it } from 'vitest';
import {
  hydrate,
  liveRemainingPhrase,
  noSessionPhrase,
  reduce,
  rulePhrase,
  chooseVoice,
  isNoveltyVoice,
  presetOfVoice,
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
  const mac = [
    voice({
      voiceURI: 'eddy-br',
      name: 'Eddy (Português (Brasil))',
      lang: 'pt-BR',
      localService: true,
    }),
    voice({ voiceURI: 'luciana', name: 'Luciana', lang: 'pt-BR', localService: true }),
    voice({ voiceURI: 'joana', name: 'Joana', lang: 'pt-PT', localService: true }),
    voice({ voiceURI: 'google-br', name: 'Google português do Brasil', lang: 'pt-BR' }),
    voice({
      voiceURI: 'eddy-es',
      name: 'Eddy (Español (España))',
      lang: 'es-ES',
      localService: true,
    }),
    voice({ voiceURI: 'monica', name: 'Mónica', lang: 'es-ES', localService: true }),
    voice({ voiceURI: 'jorge', name: 'Jorge (Enhanced)', lang: 'es-ES', localService: true }),
    voice({ voiceURI: 'samantha', name: 'Samantha', lang: 'en-US', localService: true }),
    voice({ voiceURI: 'daniel', name: 'Daniel', lang: 'en-GB', localService: true }),
  ];

  it('never picks a novelty voice over a natural one (the odd "Eddy" voice)', () => {
    expect(selectVoice(mac, 'pt-BR', 'woman')?.voiceURI).toBe('luciana');
    expect(selectVoice(mac, 'es', 'woman')?.voiceURI).toBe('monica');
  });

  it('picks the voice of the chosen kind for each language', () => {
    expect(chooseVoice(mac, 'es', 'man')).toEqual({ voice: mac[6], exact: true });
    expect(chooseVoice(mac, 'en', 'man')).toEqual({ voice: mac[8], exact: true });
    expect(chooseVoice(mac, 'en', 'woman')).toEqual({ voice: mac[7], exact: true });
  });

  it('falls back to the other kind, and says so, when one is not installed', () => {
    expect(chooseVoice(mac, 'pt-BR', 'man')).toEqual({ voice: mac[1], exact: false });
  });

  it('matches Windows voice names', () => {
    const windows = [
      voice({
        voiceURI: 'w-maria',
        name: 'Microsoft Maria - Portuguese (Brazil)',
        lang: 'pt-BR',
        localService: true,
      }),
      voice({
        voiceURI: 'w-daniel',
        name: 'Microsoft Daniel - Portuguese (Brazil)',
        lang: 'pt-BR',
        localService: true,
      }),
    ];
    expect(selectVoice(windows, 'pt-BR', 'woman')?.voiceURI).toBe('w-maria');
    expect(selectVoice(windows, 'pt-BR', 'man')?.voiceURI).toBe('w-daniel');
  });

  it('uses a novelty voice only when it is the only local voice', () => {
    expect(selectVoice([mac[0]!], 'pt-BR', 'woman')?.voiceURI).toBe('eddy-br');
  });

  it('prefers Brazilian voices over other Portuguese when no preset voice is found', () => {
    const plain = [
      voice({ voiceURI: 'pt-pt', name: 'Voz PT', lang: 'pt-PT', localService: true }),
      voice({ voiceURI: 'pt-br', name: 'Voz BR', lang: 'pt_BR', localService: true }),
    ];
    expect(selectVoice(plain, 'pt-BR', 'woman')?.voiceURI).toBe('pt-br');
  });

  it('never uses an online voice, so the text stays on this computer', () => {
    expect(selectVoice([mac[3]!], 'pt-BR', 'woman')).toBeNull();
    expect(selectVoice(mac, 'en', 'woman')?.voiceURI).toBe('samantha');
    expect(
      selectVoice([voice({ voiceURI: 'en', lang: 'en-US', localService: true })], 'es', 'woman'),
    ).toBeNull();
  });

  it('knows which kind a voice is, and spots novelty voices', () => {
    expect(presetOfVoice('Microsoft Pablo - Spanish (Spain)', 'es')).toBe('man');
    expect(presetOfVoice('Mónica', 'es')).toBe('woman');
    expect(presetOfVoice('Avalon', 'en')).toBeNull();
    expect(isNoveltyVoice('Grandma (Português (Brasil))')).toBe(true);
    expect(isNoveltyVoice('Luciana')).toBe(false);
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
    expect(restored.prefs.speechVoice).toBe('woman');
  });

  it('turns a voice saved by name into Woman or Man', () => {
    expect(
      hydrate({ prefs: { speechLanguage: 'es', speechVoiceURI: 'Jorge' } }).prefs.speechVoice,
    ).toBe('man');
    expect(
      hydrate({ prefs: { speechLanguage: 'pt-BR', speechVoiceURI: 'Luciana' } }).prefs.speechVoice,
    ).toBe('woman');
    expect(
      hydrate({ prefs: { speechLanguage: 'es', speechVoiceURI: 'Eddy' } }).prefs.speechVoice,
    ).toBe('woman');
    expect(hydrate({ prefs: { speechVoice: 'man' } }).prefs.speechVoice).toBe('man');
    expect(hydrate({ prefs: { speechVoice: 'robot' } }).prefs.speechVoice).toBe('woman');
    expect(hydrate({ prefs: { speechLanguage: 'fr' } }).prefs.speechLanguage).toBe('en');
  });
});
