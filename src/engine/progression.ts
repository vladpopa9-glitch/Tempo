import type { ExerciseSlot, SetLog, WorkoutType } from '@/types';

/**
 * Method-specific progression rules, evaluated against the last exposure of
 * a workout. Pure and side-effect free; the UI renders the returned
 * suggestion as a badge next to the slot at the next exposure.
 */

export type Method = 'gbc' | 'gvt' | '6-12-25' | 'wave' | 'cluster' | 'contrast' | 'double';

export function methodForTemplate(slug: string | undefined): Method {
  switch (slug) {
    case 'gbc-classic':
    case 'recomp-12s':
      return 'gbc';
    case 'gvt-10x10':
      return 'gvt';
    case 'six-twelve-twentyfive':
      return '6-12-25';
    case 'wave-753':
      return 'wave';
    case 'cluster-5x5':
      return 'cluster';
    case 'one-six-contrast':
    case 'strength-speed-contrast':
      return 'contrast';
    default:
      return 'double';
  }
}

export type Suggestion =
  | { kind: 'weight'; deltaPercent: number; newWeightKg: number; reason: string }
  | { kind: 'rest'; newRestSeconds: number; reason: string };

function roundToHalf(kg: number): number {
  return Math.round(kg * 2) / 2;
}

function lastTopWeight(sets: SetLog[]): number {
  return sets.reduce((max, s) => Math.max(max, s.weightKg), 0);
}

function allAtTopOfRange(slot: ExerciseSlot, sets: SetLog[]): boolean {
  if (slot.repRangeMax === undefined) return false;
  if (sets.length < slot.sets) return false;
  return sets.every((s) => s.reps >= slot.repRangeMax!);
}

function weightSuggestion(deltaPercent: number, baseKg: number, reason: string): Suggestion | null {
  if (baseKg <= 0) return null;
  return {
    kind: 'weight',
    deltaPercent,
    newWeightKg: roundToHalf(baseKg * (1 + deltaPercent / 100)),
    reason,
  };
}

export interface ProgressionInput {
  method: Method;
  workoutType: WorkoutType;
  slot: ExerciseSlot;
  /** Set logs for THIS slot from the most recent exposure, in completion order. */
  lastSets: SetLog[];
}

export function suggestProgression({ method, workoutType, slot, lastSets }: ProgressionInput): Suggestion | null {
  if (lastSets.length === 0) return null;
  // Giant sets and tri-sets: density is the progression, no auto-suggestion.
  if (workoutType === 'giant_set' || workoutType === 'tri_set') return null;

  const top = lastTopWeight(lastSets);

  switch (method) {
    case 'gvt': {
      // +4-5% only when the full 10x10 was completed.
      const completed = lastSets.length >= slot.sets && lastSets.every((s) => s.reps >= 10);
      return completed && slot.sets >= 10
        ? weightSuggestion(4.5, top, 'GVT: 10x10 complet — creste greutatea 4-5%.')
        : null;
    }
    case 'wave': {
      // +2-3kg when every wave step hit its target reps.
      if (!slot.waveScheme || lastSets.length < slot.waveScheme.flat().length) return null;
      const targets = slot.waveScheme.flat();
      const clean = lastSets.slice(0, targets.length).every((s, i) => s.reps >= targets[i]!);
      if (!clean || top <= 0) return null;
      return {
        kind: 'weight',
        deltaPercent: Math.round((2.5 / top) * 1000) / 10,
        newWeightKg: roundToHalf(top + 2.5),
        reason: 'Val 1 si 2 curate — porneste cu +2.5kg pe fiecare treapta.',
      };
    }
    case 'cluster': {
      const scheme = slot.clusterScheme;
      if (!scheme) return null;
      const expected = slot.sets * scheme.repsPerCluster;
      const clean = lastSets.length >= expected && lastSets.every((s) => s.reps >= 1);
      return clean
        ? weightSuggestion(2, top, `Cluster: toate cele ${expected} repetari curate — +2%.`)
        : null;
    }
    case 'gbc': {
      // GBC ladder: first tighten rest 60 -> 45 -> 30, then add weight.
      if (!allAtTopOfRange(slot, lastSets)) return null;
      if (slot.restSeconds > 45) {
        return { kind: 'rest', newRestSeconds: 45, reason: 'GBC: intai scade pauza la 45s, apoi greutatea.' };
      }
      if (slot.restSeconds > 30) {
        return { kind: 'rest', newRestSeconds: 30, reason: 'GBC: scade pauza la 30s inainte sa cresti greutatea.' };
      }
      return weightSuggestion(2.5, top, 'Pauza la 30s si toate seturile sus — creste greutatea 2-5%.');
    }
    case 'contrast': {
      // Progression rides on the heavy element; explosive stays light.
      if (slot.tempo === 'X') return null;
      if (slot.waveScheme) {
        const targets = slot.waveScheme.flat();
        const clean = lastSets.length >= targets.length && lastSets.every((s, i) => s.reps >= (targets[i] ?? 1));
        return clean ? weightSuggestion(2, top, 'Toate seturile de 6 curate — creste greutatea pe setul de 6.') : null;
      }
      return allAtTopOfRange(slot, lastSets)
        ? weightSuggestion(2.5, top, 'Liftul greu curat la toate seturile — +2.5%.')
        : null;
    }
    case '6-12-25':
    case 'double':
    default: {
      return allAtTopOfRange(slot, lastSets)
        ? weightSuggestion(2.5, top, 'Toate seturile la capatul de sus al intervalului — +2.5%.')
        : null;
    }
  }
}
