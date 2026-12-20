import { useRef } from 'preact/hooks';
import { configSummary, createBuiltinPresets, type Preset } from '../core';
import { LIMITS } from '../core/limits';
import { PresetImport, ShareNotice, usePresetShare } from '../ui/preset-share';
import { ResetPresets } from '../ui/reset-presets';
import { ActionMenu, Group } from '../ui/settings-parts';
import type { AppController } from '../ui/use-app';

/** Saved setups: use, start, share, and the built-ins at the bottom. */
export function PresetsPanel({
  app,
  presetName,
  onPresetName,
  onAskDelete,
  sessionActive,
  initialCode,
}: {
  app: AppController;
  presetName: string;
  onPresetName: (name: string) => void;
  onAskDelete: (preset: Preset) => void;
  sessionActive: boolean;
  initialCode: string | null;
}) {
  const { state, dispatch } = app;
  const nameRef = useRef<HTMLInputElement>(null);
  const nameMissing = app.error === 'Give the preset a name.';
  if (!state) return null;
  const present = new Set(state.presets.map((preset) => preset.builtinId).filter(Boolean));
  const missingBuiltins = createBuiltinPresets().filter(
    (preset) => preset.builtinId && !present.has(preset.builtinId),
  );

  function save(): void {
    const name = presetName.trim();
    void dispatch({ type: 'SAVE_PRESET', name }).then((response) => {
      if (response.ok) onPresetName('');
      else if (response.error === 'Give the preset a name.') nameRef.current?.focus();
    });
  }

  return (
    <>
      <Group title="Your presets">
        <ul class="preset-list">
          {state.presets.map((preset) => (
            <PresetRow
              key={preset.id}
              app={app}
              preset={preset}
              inUse={state.selectedPresetId === preset.id}
              sessionActive={sessionActive}
              onAskDelete={onAskDelete}
            />
          ))}
        </ul>
      </Group>

      <Group title="Save current setup">
        <div class="inline-form">
          <label class="label" for="preset-name">
            Name
          </label>
          <input
            ref={nameRef}
            id="preset-name"
            type="text"
            maxLength={LIMITS.maxPresetNameLength}
            value={presetName}
            aria-invalid={nameMissing ? 'true' : undefined}
            aria-describedby={nameMissing ? 'action-error preset-name-hint' : 'preset-name-hint'}
            onInput={(event) => {
              const value = event.currentTarget.value;
              onPresetName(value);
              if (value.trim() && app.error === 'Give the preset a name.') app.dismissError();
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              save();
            }}
          />
          <button type="button" onClick={save}>
            Save as preset
          </button>
          <p class="hint" id="preset-name-hint">
            Edits already save to the current preset. Use this to keep a copy under a new name.
          </p>
        </div>
      </Group>

      <details class="quiet group-details" open={initialCode ? true : undefined}>
        <summary>Import a shared preset</summary>
        <div class="group-card">
          <PresetImport
            existingNames={state.presets.map((preset) => preset.name)}
            initialCode={initialCode}
            onSave={async (wire) => {
              const before = new Set(state.presets.map((preset) => preset.id));
              const response = await dispatch({ type: 'IMPORT_PRESET', payload: wire });
              if (!response.ok || !response.state) {
                return {
                  error: response.error ?? 'This preset could not be imported.',
                  savedName: null,
                };
              }
              const added = response.state.presets.find((preset) => !before.has(preset.id));
              return { error: null, savedName: added?.name ?? null };
            }}
          />
        </div>
      </details>

      <Group title="Built-in presets">
        {missingBuiltins.length > 0 ? (
          <>
            <p class="hint">Restore brings back a deleted built-in preset.</p>
            <div class="row">
              {missingBuiltins.map((preset) => (
                <button
                  key={preset.builtinId}
                  type="button"
                  onClick={() => {
                    if (preset.builtinId)
                      void dispatch({ type: 'RESET_BUILTIN', builtinId: preset.builtinId });
                  }}
                >
                  Restore {preset.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p class="hint">All built-in presets are here.</p>
        )}
        <div>
          <ResetPresets onReset={() => void dispatch({ type: 'RESET_BUILTINS' })} />
        </div>
      </Group>
    </>
  );
}

function PresetRow({
  app,
  preset,
  inUse,
  sessionActive,
  onAskDelete,
}: {
  app: AppController;
  preset: Preset;
  inUse: boolean;
  sessionActive: boolean;
  onAskDelete: (preset: Preset) => void;
}) {
  const { dispatch } = app;
  const share = usePresetShare(preset);
  const builtinId = preset.builtinId;
  return (
    <li class="preset" aria-labelledby={`preset-${preset.id}`}>
      <div class="preset-main">
        <div class="preset-text">
          <h3 id={`preset-${preset.id}`}>{preset.name}</h3>
          <p class="hint">{configSummary(preset.config)}</p>
        </div>
        <div class="preset-actions">
          {inUse ? (
            <span class="pill">In use</span>
          ) : (
            <button
              type="button"
              aria-label={`Use ${preset.name}`}
              onClick={() => void dispatch({ type: 'SELECT_PRESET', presetId: preset.id })}
            >
              Use
            </button>
          )}
          <button
            type="button"
            class="outline"
            aria-label={`Start ${preset.name}`}
            disabled={sessionActive}
            aria-describedby={sessionActive ? 'session-banner' : undefined}
            onClick={() => void dispatch({ type: 'START_PRESET', presetId: preset.id })}
          >
            Start
          </button>
          <ActionMenu
            label={`More for ${preset.name}`}
            items={[
              {
                label: 'Duplicate',
                onSelect: () => void dispatch({ type: 'DUPLICATE_PRESET', presetId: preset.id }),
              },
              { label: 'Copy share code', onSelect: () => void share.copyCode() },
              { label: 'Copy link', onSelect: () => void share.copyLink() },
              ...(builtinId
                ? [
                    {
                      label: 'Restore original',
                      onSelect: () => void dispatch({ type: 'RESET_BUILTIN', builtinId }),
                    },
                  ]
                : []),
              {
                label: 'Delete…',
                danger: true,
                separated: true,
                onSelect: () => onAskDelete(preset),
              },
            ]}
          />
        </div>
      </div>
      <ShareNotice presetId={preset.id} notice={share.notice} failedText={share.failedText} />
    </li>
  );
}
