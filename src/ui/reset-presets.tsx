import { useRef } from 'preact/hooks';

export function ResetPresets({ onReset }: { onReset: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function close(): void {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const confirmed = dialog.returnValue === 'confirm';
    dialog.returnValue = '';
    if (confirmed) onReset();
  }

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()}>
        Reset built-in presets
      </button>
      <dialog
        ref={dialogRef}
        closedby="closerequest"
        aria-labelledby="reset-presets-title"
        onClose={close}
      >
        <h2 id="reset-presets-title">Reset built-in presets?</h2>
        <form method="dialog">
          <p>
            Built-in presets go back to their original lengths, alerts, and sounds. Presets you
            created stay. A timer that is already running keeps the setup it started with.
          </p>
          <div class="row">
            <button type="submit" value="cancel" autofocus>
              Keep
            </button>
            <button type="submit" class="danger" value="confirm">
              Reset
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
