import { useEffect, useRef } from 'preact/hooks';
import { CHANGELOG, LATEST_CHANGES_VERSION } from '../core';

/**
 * What changed, newest first, in a dialog. Opening it records the newest version as seen,
 * so the reminder in the popup and the dot in Settings go away.
 */
export function WhatsNewDialog({
  open,
  onClose,
  onSeen,
}: {
  open: boolean;
  onClose: () => void;
  onSeen: (version: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      onSeen(LATEST_CHANGES_VERSION);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      id="whats-new"
      class="whats-new"
      closedby="any"
      aria-labelledby="whats-new-title"
      onClose={onClose}
    >
      <h2 id="whats-new-title">What’s new in Bugle</h2>
      <div class="whats-new-body">
        {CHANGELOG.map((entry) => (
          <section key={entry.version} aria-labelledby={`changes-${entry.version}`}>
            <h3 id={`changes-${entry.version}`}>
              {entry.version}
              <span class="muted"> · {entry.date ? formatDate(entry.date) : 'This version'}</span>
            </h3>
            <ul>
              {entry.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <form method="dialog" class="dialog-actions">
        <button type="submit" class="primary" autofocus>
          Close
        </button>
      </form>
    </dialog>
  );
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}
