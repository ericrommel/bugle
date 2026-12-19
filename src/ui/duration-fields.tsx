import { useRef, useState } from 'preact/hooks';
import { durationFromHms, formatWords, splitHms, type Hms } from '../core';

interface DurationFieldsProps {
  idPrefix: string;
  legend: string;
  valueMs: number;
  minimumMs?: number;
  maximumMs?: number;
  onChange: (durationMs: number) => void;
}

export function DurationFields({
  idPrefix,
  legend,
  valueMs,
  minimumMs,
  maximumMs,
  onChange,
}: DurationFieldsProps) {
  const [touched, setTouched] = useState(false);
  const parts = splitHms(valueMs);
  const latest = useRef<Hms>(parts);
  latest.current = parts;
  const problem = rangeMessage(valueMs, minimumMs, maximumMs);
  const showError = touched && problem != null;
  const helpId = `${idPrefix}-help`;

  function change(part: 'hours' | 'minutes' | 'seconds', raw: string): void {
    const parsed = raw.trim() === '' ? 0 : Number(raw);
    if (!Number.isFinite(parsed)) return;
    const nextParts = { ...latest.current, [part]: parsed };
    latest.current = nextParts;
    onChange(durationFromHms(nextParts));
  }

  return (
    <fieldset class="field" onFocusOut={() => setTouched(true)}>
      <legend>{legend}</legend>
      <div class="hms">
        <Part
          id={`${idPrefix}-hours`}
          label="Hours"
          value={parts.hours}
          helpId={helpId}
          invalid={showError}
          onChange={(raw) => change('hours', raw)}
        />
        <Part
          id={`${idPrefix}-minutes`}
          label="Minutes"
          value={parts.minutes}
          helpId={helpId}
          invalid={showError}
          onChange={(raw) => change('minutes', raw)}
        />
        <Part
          id={`${idPrefix}-seconds`}
          label="Seconds"
          value={parts.seconds}
          helpId={helpId}
          invalid={showError}
          onChange={(raw) => change('seconds', raw)}
        />
      </div>
      <span id={helpId} class={showError ? 'hint' : 'hint'}>
        {showError ? problem : formatWords(valueMs)}
      </span>
    </fieldset>
  );
}

function Part({
  id,
  label,
  value,
  helpId,
  invalid,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  helpId: string;
  invalid: boolean;
  onChange: (raw: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        value={value}
        aria-describedby={helpId}
        aria-invalid={invalid ? 'true' : undefined}
        onInput={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

function rangeMessage(valueMs: number, minimumMs?: number, maximumMs?: number): string | null {
  if (minimumMs != null && valueMs < minimumMs) return `Use at least ${formatWords(minimumMs)}.`;
  if (maximumMs != null && valueMs > maximumMs) return `Use ${formatWords(maximumMs)} or less.`;
  return null;
}
