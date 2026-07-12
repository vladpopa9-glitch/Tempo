/** Large-target stepper for weight/reps entry, one-handed friendly. */
export function NumberStepper({
  value,
  onChange,
  step = 2.5,
  min = 0,
  max = 999,
  suffix,
  onTapValue,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  onTapValue?: () => void;
}) {
  const dec = () => onChange(Math.max(min, Math.round((value - step) * 100) / 100));
  const inc = () => onChange(Math.min(max, Math.round((value + step) * 100) / 100));
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={dec} className="btn-secondary min-w-touch text-2xl font-display" aria-label="scade">
        −
      </button>
      <button
        type="button"
        onClick={onTapValue}
        className="min-w-[84px] min-h-touch px-2 text-center select-none"
      >
        <span className="display-num text-4xl">{value % 1 === 0 ? value : value.toFixed(1)}</span>
        {suffix ? <span className="text-ink-muted text-sm ml-1">{suffix}</span> : null}
      </button>
      <button type="button" onClick={inc} className="btn-secondary min-w-touch text-2xl font-display" aria-label="creste">
        +
      </button>
    </div>
  );
}
