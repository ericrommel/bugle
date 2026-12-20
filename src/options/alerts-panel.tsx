import {
  createId,
  percentRule,
  ruleNames,
  type AlertRule,
  type AlertScope,
  type AlertType,
  type TimerConfig,
} from '../core';
import { LIMITS } from '../core/limits';
import { DurationFields } from '../ui/duration-fields';
import { Icon } from '../ui/icons';
import { Switch } from '../ui/settings-parts';
import type { AppController } from '../ui/use-app';
import { SoundPicker } from './sound-picker';

/** Extra alerts at chosen moments. Each card: when, where, and how it sounds. */
export function AlertsPanel({
  app,
  sounds,
  onPreview,
}: {
  app: AppController;
  sounds: Array<{ id: string; name: string }>;
  onPreview: (soundId: string) => void;
}) {
  const { state, updateDraft } = app;
  if (!state) return null;
  const draft = state.draft;
  const full = draft.rules.length >= LIMITS.maxRules;
  const names = ruleNames(draft);
  return (
    <>
      <div class="panel-intro">
        <p class="hint">
          Alerts can overlap. Bugle plays up to two sounds and one spoken line at a time.
        </p>
        <p class="hint">Percent alerts are spoken as time left, such as “2 minutes remaining.”</p>
      </div>
      {draft.rules.length === 0 ? <p class="hint">No alerts yet.</p> : null}
      {draft.rules.map((rule, index) => (
        <article class="rule" key={rule.id} aria-labelledby={`rule-title-${rule.id}`}>
          <div class="rule-head">
            <h3 id={`rule-title-${rule.id}`}>{names[index]}</h3>
            <Switch
              id={`rule-on-${rule.id}`}
              label={`${names[index]} on`}
              checked={rule.enabled}
              onChange={(enabled) =>
                updateDraft((current) => patchRule(current, rule.id, { enabled }))
              }
            />
            <button
              type="button"
              class="icon-button"
              aria-label={`Delete ${names[index]}`}
              title={`Delete ${names[index]}`}
              onClick={() =>
                updateDraft((current) => ({
                  ...current,
                  rules: current.rules.filter((item) => item.id !== rule.id),
                }))
              }
            >
              <Icon name="trash" />
            </button>
          </div>
          <div class="rule-grid">
            <label class="choice" for={`rule-type-${rule.id}`}>
              When
              <select
                id={`rule-type-${rule.id}`}
                value={rule.type}
                onChange={(event) => {
                  const type = event.currentTarget.value as AlertType;
                  updateDraft((current) => patchRule(current, rule.id, typePatch(rule, type)));
                }}
              >
                <option value="percent_remaining">Percent left</option>
                <option value="absolute_remaining">Time left</option>
                <option value="elapsed">Time passed</option>
                <option value="recurring">Repeat every</option>
              </select>
            </label>
            {rule.type === 'percent_remaining' ? (
              <label class="choice" for={`rule-value-${rule.id}`}>
                Percent left
                <span class="suffix-input">
                  <input
                    id={`rule-value-${rule.id}`}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={rule.value}
                    onInput={(event) => {
                      const value = Number(event.currentTarget.value);
                      if (!Number.isFinite(value)) return;
                      updateDraft((current) => patchRule(current, rule.id, { value }));
                    }}
                  />
                  <span aria-hidden="true">%</span>
                </span>
              </label>
            ) : (
              <DurationFields
                idPrefix={`rule-${rule.id}`}
                legend={
                  rule.type === 'recurring'
                    ? 'Every'
                    : rule.type === 'elapsed'
                      ? 'After'
                      : 'Time left'
                }
                compact
                valueMs={rule.value}
                minimumMs={rule.type === 'recurring' ? LIMITS.minRecurringMs : 0}
                onChange={(value) =>
                  updateDraft((current) => patchRule(current, rule.id, { value }))
                }
              />
            )}
            <label class="choice" for={`rule-scope-${rule.id}`}>
              Applies to
              <select
                id={`rule-scope-${rule.id}`}
                value={rule.scope}
                onChange={(event) => {
                  const scope = event.currentTarget.value as AlertScope;
                  updateDraft((current) => patchRule(current, rule.id, scopePatch(current, scope)));
                }}
              >
                <option value="every_interval">Every interval</option>
                <option value="interval">One interval</option>
                <option value="session">Whole session</option>
              </select>
            </label>
            {rule.scope === 'interval' ? (
              <label class="choice" for={`rule-interval-${rule.id}`}>
                Interval
                <select
                  id={`rule-interval-${rule.id}`}
                  value={rule.intervalId ?? ''}
                  onChange={(event) =>
                    updateDraft((current) =>
                      patchRule(current, rule.id, {
                        intervalId: event.currentTarget.value || null,
                      }),
                    )
                  }
                >
                  {draft.intervals.map((interval, intervalIndex) => (
                    <option key={interval.id} value={interval.id}>
                      {interval.name.trim() || `Interval ${intervalIndex + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span />
            )}
          </div>
          <div class="rule-sound">
            <SoundPicker
              id={`rule-sound-${rule.id}`}
              label="Sound"
              value={rule.soundId}
              sounds={sounds}
              onChange={(soundId) =>
                updateDraft((current) => patchRule(current, rule.id, { soundId }))
              }
              onPreview={() => onPreview(rule.soundId)}
            />
            <div class="toggles">
              <label class="check-line">
                <input
                  type="checkbox"
                  checked={rule.soundEnabled}
                  onChange={(event) =>
                    updateDraft((current) =>
                      patchRule(current, rule.id, { soundEnabled: event.currentTarget.checked }),
                    )
                  }
                />
                Play sound
              </label>
              <label class="check-line">
                <input
                  type="checkbox"
                  checked={rule.voiceEnabled}
                  onChange={(event) =>
                    updateDraft((current) =>
                      patchRule(current, rule.id, { voiceEnabled: event.currentTarget.checked }),
                    )
                  }
                />
                Speak
              </label>
            </div>
          </div>
        </article>
      ))}
      <button
        type="button"
        class="add-button"
        disabled={full}
        aria-describedby={full ? 'rules-full' : undefined}
        onClick={() =>
          updateDraft((current) => ({
            ...current,
            rules: [
              ...current.rules,
              percentRule(createId('rule'), 50, { voiceEnabled: current.sounds.voiceEnabled }),
            ],
          }))
        }
      >
        Add alert
      </button>
      {full ? (
        <p class="hint" id="rules-full">
          Up to {LIMITS.maxRules} alerts.
        </p>
      ) : null}
    </>
  );
}

function patchRule(draft: TimerConfig, id: string, patch: Partial<AlertRule>): TimerConfig {
  return {
    ...draft,
    rules: draft.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
  };
}

function typePatch(rule: AlertRule, type: AlertType): Partial<AlertRule> {
  if (type === rule.type) return {};
  if (type === 'percent_remaining') return { type, value: 50 };
  if (rule.type === 'percent_remaining') return { type, value: 60_000 };
  return { type };
}

function scopePatch(draft: TimerConfig, scope: AlertScope): Partial<AlertRule> {
  if (scope === 'interval') return { scope, intervalId: draft.intervals[0]?.id ?? null };
  return { scope, intervalId: null };
}
