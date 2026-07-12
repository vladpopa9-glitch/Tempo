/** Standard metric plate set, per side, heaviest first. */
export const PLATE_SET_KG = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] as const;

export interface PlateBreakdown {
  perSide: number[];
  /** Weight that cannot be loaded with the available plates. */
  remainderKg: number;
  barWeightKg: number;
}

/** Greedy plate breakdown per side for a barbell load. */
export function plateBreakdown(totalKg: number, barWeightKg = 20, plates: readonly number[] = PLATE_SET_KG): PlateBreakdown {
  const perSide: number[] = [];
  let side = Math.max(0, (totalKg - barWeightKg) / 2);
  for (const p of plates) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side = Math.round((side - p) * 1000) / 1000;
    }
  }
  return { perSide, remainderKg: Math.round(side * 2 * 1000) / 1000, barWeightKg };
}
