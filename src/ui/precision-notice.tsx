import { precisionNotice, type BackgroundPrecision, type TimerConfig } from '../core';

export function PrecisionNotice({
  config,
  precision,
  onApply,
}: {
  config: TimerConfig;
  precision: BackgroundPrecision;
  onApply: (precision: BackgroundPrecision) => void;
}) {
  const notice = precisionNotice(config, precision);
  return (
    <div class="banner notice" role={notice.actionLabel ? 'status' : undefined}>
      <p>{notice.message}</p>
      {notice.actionLabel ? (
        <button type="button" onClick={() => onApply(notice.recommended)}>
          {notice.actionLabel}
        </button>
      ) : null}
    </div>
  );
}
