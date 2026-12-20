import { useEffect, useRef, useState } from 'preact/hooks';
import { decodeShareCode, encodeShareCode, importedPresetName, sharePresetUrl } from '../core';
import type { Preset } from '../core';

/**
 * Share and import stay on the Presets tab.
 * Copy uses the async clipboard from the click, and shows the same words when it fails.
 * Invoker commands need Chrome 135; this extension still supports Chrome 120, so the buttons use click.
 */
export function PresetShareButtons({ preset }: { preset: Preset }) {
  const [notice, setNotice] = useState('');
  const [failedText, setFailedText] = useState('');
  const clearTimer = useRef(0);
  const lastNotice = useRef('');

  useEffect(
    () => () => {
      window.clearTimeout(clearTimer.current);
    },
    [],
  );

  function show(message: string): void {
    window.clearTimeout(clearTimer.current);
    let next = message;
    if (next === lastNotice.current) next += '\u00A0';
    lastNotice.current = next;
    setNotice('');
    window.requestAnimationFrame(() => {
      setNotice(next);
      clearTimer.current = window.setTimeout(() => setNotice(''), 2000);
    });
  }

  async function copyText(text: string, success: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setFailedText('');
      show(success);
    } catch {
      setFailedText(text);
      show('Copy failed');
    }
  }

  async function copyCode(): Promise<void> {
    try {
      const code = await encodeShareCode({ name: preset.name, config: preset.config });
      await copyText(code, 'Copied!');
    } catch {
      setFailedText('');
      show('Copy failed');
    }
  }

  async function copyLink(): Promise<void> {
    try {
      const code = await encodeShareCode({ name: preset.name, config: preset.config });
      const link = sharePresetUrl(chrome.runtime.getURL('options.html'), code);
      await copyText(link, 'Copied!');
    } catch {
      setFailedText('');
      show('Copy failed');
    }
  }

  return (
    <>
      <div class="row">
        <button type="button" onClick={() => void copyCode()}>
          Share {preset.name}
        </button>
        <button type="button" onClick={() => void copyLink()}>
          Copy link for {preset.name}
        </button>
      </div>
      <p class="hint" role="status" data-empty={notice ? undefined : ''}>
        {notice}
      </p>
      {failedText ? (
        <label class="choice">
          Copy this for {preset.name}
          <input
            type="text"
            readOnly
            value={failedText}
            spellcheck={false}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      ) : null}
    </>
  );
}

export function PresetImport({
  existingNames,
  initialCode,
  onSave,
}: {
  existingNames: readonly string[];
  initialCode: string | null;
  onSave: (wire: unknown) => Promise<{ error: string | null; savedName: string | null }>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initialCode ?? '');
  const [wire, setWire] = useState<unknown>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const invalid = errors.length > 0;

  useEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.setCustomValidity(invalid ? (errors[0] ?? 'This share code could not be imported.') : '');
  }, [invalid, errors]);

  useEffect(() => {
    if (!initialCode) return;
    void runPreview(initialCode);
  }, [initialCode]);

  function remember(value: string): void {
    setText(value);
    setWire(null);
    setErrors([]);
    setNotice('');
    inputRef.current?.setCustomValidity('');
  }

  async function runPreview(source = text): Promise<void> {
    const result = await decodeShareCode(source);
    if (!result.ok) {
      setWire(null);
      setNotice('');
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    setWire(result.wire);
    const savedName = importedPresetName(result.name, existingNames);
    setNotice(
      savedName === result.name ? result.summary : `${result.summary} Saves as ${savedName}.`,
    );
  }

  async function save(): Promise<void> {
    if (wire === null || saving) return;
    setSaving(true);
    try {
      const result = await onSave(wire);
      if (result.error) {
        setErrors([result.error]);
        setNotice('');
        return;
      }
      setText('');
      setWire(null);
      setErrors([]);
      setNotice(result.savedName ? `Saved as ${result.savedName}.` : 'Saved.');
      if (window.location.hash.includes('preset=')) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2>Import a preset</h2>
      <label class="choice" for="import-preset">
        Share code or link
        <input
          ref={inputRef}
          id="import-preset"
          type="text"
          value={text}
          spellcheck={false}
          autocomplete="off"
          aria-invalid={invalid ? 'true' : 'false'}
          aria-describedby={invalid ? 'import-hint import-error' : 'import-hint'}
          onInput={(event) => remember(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            void runPreview();
          }}
        />
      </label>
      <p class="hint" id="import-hint">
        Paste a BUGLE1 code, or a link that contains one. Preview it, then save it on this device.
        Custom audio files are left out and become built-in sounds. Nothing is uploaded.
      </p>
      {invalid ? (
        <div class="alert" id="import-error" role="alert" key={errors.join('|')}>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p class="hint" id="import-summary" role="status" data-empty={notice ? undefined : ''}>
        {notice}
      </p>
      <div class="row">
        <button type="button" onClick={() => void runPreview()}>
          Preview import
        </button>
        <button
          type="button"
          disabled={wire === null || saving}
          aria-describedby={wire === null ? 'import-hint' : undefined}
          onClick={() => void save()}
        >
          Save imported preset
        </button>
      </div>
    </>
  );
}
