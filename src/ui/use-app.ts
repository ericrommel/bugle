import { useEffect, useRef, useState } from 'preact/hooks';
import {
  hydrate,
  projectSession,
  type Action,
  type AppState,
  type DisplayModel,
  type Preferences,
  type TimerConfig,
} from '../core';
import { STORAGE_KEY } from '../platform/schedule';
import type { ClientResponse } from '../platform/protocol';
import { applyTheme } from './apply-theme';
import { sendToBackground } from './messages';
import { NOTICE_MS, reduceNotice, type Notice } from './notice';

export interface AppController {
  state: AppState | null;
  now: number;
  error: string | null;
  display: DisplayModel | null;
  liveStatus: string;
  updateDraft: (recipe: (draft: TimerConfig) => TimerConfig) => void;
  updatePrefs: (prefs: Preferences) => void;
  dispatch: (action: Action) => Promise<ClientResponse>;
  dismissError: () => void;
}

export function useApp(): AppController {
  const [state, setState] = useState<AppState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [liveStatus, setLiveStatus] = useState('Loading timer.');
  const stateRef = useRef<AppState | null>(null);
  const pendingWrites = useRef(0);
  const liveKey = useRef('');
  const noticeToken = useRef(0);
  const commandInFlight = useRef(false);
  const error = notice?.text ?? null;
  const sessionActive = Boolean(state?.session && state.session.phase !== 'completed');

  stateRef.current = state;
  const display = state ? projectSession(state, now) : null;
  const theme = state?.prefs.theme;

  function showError(text: string): void {
    noticeToken.current += 1;
    const token = noticeToken.current;
    const at = Date.now();
    setNotice((current) => reduceNotice(current, { type: 'error', text, token, at }));
  }

  useEffect(() => {
    const onChanged: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      area,
    ) => {
      if (area !== 'local') return;
      const change = changes[STORAGE_KEY];
      if (!change) return;
      const next = hydrate(change.newValue);
      setState((current) => {
        if (!current || pendingWrites.current === 0) return next;
        // A draft write is still in flight. Keep the field values the person is editing.
        return { ...next, draft: current.draft, prefs: current.prefs };
      });
    };
    chrome.storage.onChanged.addListener(onChanged);
    let alive = true;
    void (async () => {
      const response = await sendToBackground({ type: 'GET_STATE' });
      const incoming = response.state;
      if (!alive || !incoming) {
        if (alive && response.error) showError(response.error);
        return;
      }
      setState((current) => {
        if (current && pendingWrites.current > 0) {
          return { ...incoming, draft: current.draft, prefs: current.prefs };
        }
        return incoming;
      });
      if (!response.ok && response.error) showError(response.error);
    })();
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(onChanged);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!display) return;
    const minute = Math.floor(display.primaryRemainingMs / 60_000);
    const key = `${display.phase}:${display.intervalIndex}:${minute}`;
    if (liveKey.current === key) return;
    liveKey.current = key;
    setLiveStatus(display.liveStatus);
  }, [display]);

  useEffect(() => {
    setNotice((current) => reduceNotice(current, { type: 'session', active: sessionActive }));
  }, [sessionActive]);

  useEffect(() => {
    if (!notice) return;
    const token = notice.token;
    const at = notice.at;
    const delay = Math.max(0, NOTICE_MS - (Date.now() - at));
    const timer = window.setTimeout(() => {
      setNotice((current) => reduceNotice(current, { type: 'expire', token, now: Date.now() }));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function dispatch(action: Action): Promise<ClientResponse> {
    const writing = action.type === 'SET_DRAFT' || action.type === 'SET_PREFS';
    const command =
      action.type === 'START' ||
      action.type === 'START_PRESET' ||
      action.type === 'PAUSE' ||
      action.type === 'RESUME' ||
      action.type === 'CANCEL' ||
      action.type === 'RESTART' ||
      action.type === 'SKIP';
    if (command && commandInFlight.current) {
      return { ok: true, error: null, state: stateRef.current };
    }
    if (command) commandInFlight.current = true;
    if (writing) pendingWrites.current += 1;
    try {
      const response = await sendToBackground(action);
      if (response.state) {
        if (writing) {
          setState((current) => {
            if (!current || !response.state) return response.state;
            const merged = { ...response.state, draft: current.draft, prefs: current.prefs };
            stateRef.current = merged;
            return merged;
          });
        } else {
          stateRef.current = response.state;
          setState(response.state);
        }
      }
      if (response.ok) {
        setNotice((current) => reduceNotice(current, { type: 'success', writing }));
      } else if (response.error) {
        showError(response.error);
      }
      return response;
    } finally {
      if (writing) pendingWrites.current -= 1;
      if (command) commandInFlight.current = false;
    }
  }

  function updateDraft(recipe: (draft: TimerConfig) => TimerConfig): void {
    const current = stateRef.current;
    if (!current) return;
    const draft = recipe(current.draft);
    const next = { ...current, draft };
    stateRef.current = next;
    setState(next);
    void dispatch({ type: 'SET_DRAFT', draft });
  }

  function updatePrefs(prefs: Preferences): void {
    const current = stateRef.current;
    if (!current) return;
    const next = { ...current, prefs };
    stateRef.current = next;
    setState(next);
    applyTheme(prefs.theme);
    void dispatch({ type: 'SET_PREFS', prefs });
  }

  function dismissError(): void {
    setNotice(null);
  }

  return {
    state,
    now,
    error,
    display,
    liveStatus,
    updateDraft,
    updatePrefs,
    dispatch,
    dismissError,
  };
}
