import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Icon } from './icons';

/** A titled section of the Settings page: a heading, then a card of rows. */
export function Group({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ComponentChildren;
}) {
  const headingId = useId();
  return (
    <section class="group" id={id} aria-labelledby={headingId}>
      <h2 class="group-title" id={headingId}>
        {title}
      </h2>
      <div class="group-card">{children}</div>
    </section>
  );
}

/** Label on the left, control on the right. Stacks on narrow windows. */
export function SettingRow({
  label,
  htmlFor,
  hint,
  hintId,
  children,
}: {
  label: ComponentChildren;
  htmlFor?: string;
  hint?: ComponentChildren;
  hintId?: string;
  children: ComponentChildren;
}) {
  return (
    <div class="setting-row">
      {htmlFor ? (
        <label class="label" for={htmlFor}>
          {label}
        </label>
      ) : (
        <span class="label">{label}</span>
      )}
      <div class="control">{children}</div>
      {hint ? (
        <p class="hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** An on/off switch. The visible label is the row's label, joined by aria-labelledby. */
export function Switch({
  id,
  checked,
  label,
  describedBy,
  onChange,
}: {
  id: string;
  checked: boolean;
  label: string;
  describedBy?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      class="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
    />
  );
}

/** A switch row: label, switch at the end, optional hint below. */
export function SwitchRow({
  id,
  label,
  checked,
  hint,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  hint?: ComponentChildren;
  onChange: (checked: boolean) => void;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div class="switch-row">
      <label class="label" for={id}>
        {label}
      </label>
      <Switch id={id} label={label} checked={checked} describedBy={hintId} onChange={onChange} />
      {hint ? (
        <p class="hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A short choice of two or three options, as a radio group styled like a pill. */
export function Segmented<T extends string>({
  name,
  legend,
  value,
  options,
  disabled,
  onChange,
}: {
  name: string;
  legend: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="segmented" disabled={disabled}>
      <legend class="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.id}>
          <input
            type="radio"
            name={name}
            value={option.id}
            checked={value === option.id}
            onChange={() => onChange(option.id)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/** A slider with its value at the end, in percent. */
export function RangeRow({
  id,
  value,
  disabled,
  describedBy,
  onChange,
}: {
  id: string;
  value: number;
  disabled?: boolean;
  describedBy?: string;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <div class="range-row">
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        disabled={disabled}
        aria-valuetext={`${percent}%`}
        aria-describedby={describedBy}
        onInput={(event) => onChange(Number(event.currentTarget.value) / 100)}
      />
      <output for={id}>{percent}%</output>
    </div>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Draw a divider before this item. */
  separated?: boolean;
}

/** A ⋯ button that opens a short menu of actions, the same pattern as the popup's preset menu. */
export function ActionMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    wrapRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  function close(focusButton = true): void {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const entries = Array.from(
      wrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        [],
    );
    const index = entries.indexOf(document.activeElement as HTMLButtonElement);
    let next = index;
    if (event.key === 'ArrowDown') next = (index + 1) % entries.length;
    if (event.key === 'ArrowUp') next = (index - 1 + entries.length) % entries.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = entries.length - 1;
    entries[next]?.focus();
  }

  return (
    <div class="menu-wrap" ref={wrapRef} onKeyDown={onKey}>
      <button
        ref={buttonRef}
        type="button"
        class="icon-button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="more" />
      </button>
      {open ? (
        <div class="menu" role="menu" id={menuId} aria-label={label}>
          {items.map((item) => (
            <Fragment key={item.label}>
              {item.separated ? <hr /> : null}
              <button
                type="button"
                role="menuitem"
                class={item.danger ? 'danger-text' : undefined}
                disabled={item.disabled}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
}
