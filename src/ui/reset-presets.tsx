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
      <button type="button" class="danger-outline" onClick={() => dialogRef.current?.showModal()}>
        Reset all built-in presets…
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
            Built-in presets go back to their original settings. Your own presets stay. A running
            timer is not affected.
          </p>
          <div class="row">
            <button type="submit" value="cancel" autofocus>
              Cancel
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
