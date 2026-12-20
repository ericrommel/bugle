import {
  formatWords,
  setIntervalCount,
  setIntervalMode,
  setSplitEnabled,
  setTotalDuration,
  totalWorkMs,
  updateInterval,
  type IntervalMode,
} from '../core';
import { LIMITS } from '../core/limits';
import { DurationFields } from '../ui/duration-fields';
import { Icon } from '../ui/icons';
import { Group, Segmented, SettingRow, SwitchRow } from '../ui/settings-parts';
import type { AppController } from '../ui/use-app';

const MODES: ReadonlyArray<{ id: IntervalMode; label: string }> = [
  { id: 'equal', label: 'Equal' },
  { id: 'manual', label: 'Custom' },
];

/** Session length, intervals, and the break between them: everything about time. */
export function SessionPanel({ app }: { app: AppController }) {
  const { state, updateDraft } = app;
  if (!state) return null;
  const draft = state.draft;
  const sum = totalWorkMs(draft.intervals);
  const matches = sum === draft.totalDurationMs;
  const count = draft.intervals.length;

  function setCount(next: number): void {
    if (!Number.isFinite(next)) return;
    updateDraft((current) => setIntervalCount(current, next));
  }

  return (
    <>
      <Group title="Length">
        <SettingRow label="Session length">
          <DurationFields
            idPrefix="session"
            legend="Session length"
            compact
            hideLegend
            valueMs={draft.totalDurationMs}
            minimumMs={LIMITS.minDurationMs}
            maximumMs={LIMITS.maxDurationMs}
            onChange={(totalDurationMs) =>
              updateDraft((current) => setTotalDuration(current, totalDurationMs))
            }
          />
        </SettingRow>
      </Group>

      <Group title="Intervals">
        <SwitchRow
          id="split-toggle"
          label="Split into intervals"
          checked={draft.splitEnabled}
          hint={draft.splitEnabled ? undefined : 'Runs as one block.'}
          onChange={(checked) => updateDraft((current) => setSplitEnabled(current, checked))}
        />
        {draft.splitEnabled ? (
          <>
            <SettingRow label="Lengths">
              <Segmented
                name="interval-mode"
                legend="Interval lengths"
                value={draft.intervalMode}
                options={MODES}
                onChange={(mode) => updateDraft((current) => setIntervalMode(current, mode))}
              />
            </SettingRow>
            <SettingRow label="Intervals" htmlFor="interval-count">
              <div class="stepper">
                <button
                  type="button"
                  aria-label="Fewer intervals"
                  disabled={count <= LIMITS.minIntervals}
                  onClick={() => setCount(count - 1)}
                >
                  −
                </button>
                <input
                  id="interval-count"
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.minIntervals}
                  max={LIMITS.maxIntervals}
                  step={1}
                  value={count}
                  onInput={(event) => setCount(Number(event.currentTarget.value))}
                />
                <button
                  type="button"
                  aria-label="More intervals"
                  disabled={count >= LIMITS.maxIntervals}
                  onClick={() => setCount(count + 1)}
                >
                  +
                </button>
              </div>
            </SettingRow>
            <ol class="interval-list">
              {draft.intervals.map((interval, index) => (
                <li class="interval-row" key={interval.id}>
                  <span class="interval-number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <label class="sr-only" for={`interval-name-${interval.id}`}>
                    Name for interval {index + 1}
                  </label>
                  <input
                    id={`interval-name-${interval.id}`}
                    type="text"
                    maxLength={LIMITS.maxNameLength}
                    value={interval.name}
                    placeholder={`Interval ${index + 1}`}
                    onInput={(event) => {
                      const name = event.currentTarget.value;
                      updateDraft((current) => updateInterval(current, interval.id, { name }));
                    }}
                  />
                  <DurationFields
                    idPrefix={`interval-${interval.id}`}
                    legend={`Length of interval ${index + 1}`}
                    compact
                    hideLegend
                    valueMs={interval.durationMs}
                    minimumMs={LIMITS.minDurationMs}
                    onChange={(durationMs) =>
                      updateDraft((current) => updateInterval(current, interval.id, { durationMs }))
                    }
                  />
                  {count > LIMITS.minIntervals ? (
                    <button
                      type="button"
                      class="icon-button"
                      aria-label={`Remove interval ${index + 1}`}
                      title={`Remove interval ${index + 1}`}
                      onClick={() =>
                        updateDraft((current) => {
                          const intervals = current.intervals.filter(
                            (item) => item.id !== interval.id,
                          );
                          const next = { ...current, intervals };
                          return next.intervalMode === 'equal'
                            ? setIntervalMode(next, 'equal')
                            : next;
                        })
                      }
                    >
                      <Icon name="trash" />
                    </button>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ol>
            <div class="sum-row">
              <p class={matches ? 'hint' : 'hint warn'} id="interval-sum">
                {matches
                  ? `Total: ${formatWords(sum)}`
                  : `Intervals total ${formatWords(sum)}. Session is ${formatWords(draft.totalDurationMs)}.`}
              </p>
              {matches ? null : (
                <div class="row">
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((current) => ({
                        ...current,
                        totalDurationMs: totalWorkMs(current.intervals),
                      }))
                    }
                  >
                    Use {formatWords(sum)} as session length
                  </button>
                  <button
                    type="button"
                    onClick={() => updateDraft((current) => setIntervalMode(current, 'equal'))}
                  >
                    Split {formatWords(draft.totalDurationMs)} equally
                  </button>
                </div>
              )}
            </div>
          </>
        ) : null}
      </Group>

      {draft.splitEnabled ? (
        <Group title="Break between intervals">
          <SettingRow label="Break length" hint="Added between intervals. Set 0 for no break.">
            <DurationFields
              idPrefix="transition"
              legend="Break length"
              compact
              hideLegend
              valueMs={draft.transitionMs}
              minimumMs={0}
              maximumMs={LIMITS.maxTransitionMs}
              onChange={(transitionMs) => updateDraft((current) => ({ ...current, transitionMs }))}
            />
          </SettingRow>
        </Group>
      ) : null}
    </>
  );
}
