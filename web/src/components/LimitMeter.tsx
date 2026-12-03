/**
 * A plain length readout, e.g. "52 characters · limit 60". No progress chrome: the numbers
 * are enough for a reviewer, and a <meter> stays for assistive tech only.
 */
export function LimitMeter({
  label,
  value,
  min = 0,
  max,
  unit,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  unit: string;
}) {
  const ok = value >= min && value <= max;
  const limit = min > 0 ? `${min}–${max}` : String(max);
  return (
    <div className="flex items-center gap-2 text-xs text-ink-600">
      <meter
        className="sr-only"
        aria-label={label}
        min={0}
        max={Math.round(max * 1.25)}
        low={min > 0 ? min : undefined}
        high={max}
        optimum={min > 0 ? (min + max) / 2 : max / 2}
        value={value}
      />
      <span
        className={`whitespace-nowrap tabular-nums ${ok ? '' : 'font-semibold text-oxblood-600'}`}
      >
        {value} {unit}
        <span className="font-normal text-ink-600"> · limit {limit}</span>
      </span>
    </div>
  );
}
