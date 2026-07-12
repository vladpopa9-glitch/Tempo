import { plateBreakdown } from '@/lib/plates';
import { t } from '@/i18n/ro';

const PLATE_COLORS: Record<number, string> = {
  25: '#E5484D',
  20: '#3B82F6',
  15: '#EAB308',
  10: '#22C55E',
  5: '#E8EAED',
  2.5: '#9BA1A8',
  1.25: '#5C636B',
  0.5: '#5C636B',
};

/** Plate breakdown per side for a barbell load — tap the weight to open. */
export function PlateCalculator({ totalKg, barWeightKg }: { totalKg: number; barWeightKg: number }) {
  const { perSide, remainderKg } = plateBreakdown(totalKg, barWeightKg);
  return (
    <div className="py-2">
      <div className="flex items-baseline gap-2 mb-4">
        <span className="display-num text-5xl">{totalKg}</span>
        <span className="text-ink-muted">{t.common.kg}</span>
        <span className="text-ink-faint text-sm ml-auto">{t.workout.barbell(barWeightKg)}</span>
      </div>
      {perSide.length === 0 ? (
        <p className="text-ink-muted">{t.workout.barbell(barWeightKg)}</p>
      ) : (
        <div className="flex items-center gap-1 h-24">
          <div className="w-10 h-2 bg-ink-faint rounded-l" />
          {perSide.map((p, i) => (
            <div
              key={i}
              className="rounded-sm flex items-end justify-center pb-1"
              style={{
                backgroundColor: PLATE_COLORS[p] ?? '#9BA1A8',
                width: p >= 15 ? 18 : p >= 5 ? 14 : 10,
                height: `${Math.min(100, 30 + p * 2.8)}%`,
              }}
            >
              <span className="text-[9px] font-semibold text-black/70 rotate-90 origin-center whitespace-nowrap">
                {p}
              </span>
            </div>
          ))}
          <span className="text-ink-muted text-sm ml-3">× 2 ({t.workout.perSide})</span>
        </div>
      )}
      {remainderKg > 0.01 ? <p className="text-danger text-sm mt-2">{t.workout.cantLoad(remainderKg)}</p> : null}
    </div>
  );
}
