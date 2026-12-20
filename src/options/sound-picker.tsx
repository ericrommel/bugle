import { Icon } from '../ui/icons';

/** A sound select with a Preview button on the same line. */
export function SoundPicker({
  id,
  label,
  value,
  sounds,
  hideLabel = false,
  onChange,
  onPreview,
}: {
  id: string;
  label: string;
  value: string;
  sounds: Array<{ id: string; name: string }>;
  hideLabel?: boolean;
  onChange: (soundId: string) => void;
  onPreview: () => void;
}) {
  return (
    <div class="sound-picker">
      <label class={hideLabel ? 'sr-only' : 'label'} for={id}>
        {label}
      </label>
      <div class="sound-row">
        <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          {sounds.map((sound) => (
            <option key={sound.id} value={sound.id}>
              {sound.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={hideLabel ? `Preview ${label}` : undefined}
          title={`Preview ${label.toLowerCase()}`}
          onClick={onPreview}
        >
          <Icon name="speaker" />
          {hideLabel ? null : 'Preview'}
        </button>
      </div>
    </div>
  );
}
