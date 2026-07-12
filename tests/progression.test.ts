import { describe, expect, it } from 'vitest';
import { methodForTemplate, suggestProgression, type Method } from '@/engine/progression';
import type { ExerciseSlot, SetLog, WorkoutType } from '@/types';

function slot(partial: Partial<ExerciseSlot> = {}): ExerciseSlot {
  return {
    id: 's1',
    order: 0,
    block: 'A1',
    exerciseId: 'back-squat',
    sets: 4,
    repRangeMin: 10,
    repRangeMax: 12,
    tempo: '4010',
    restSeconds: 60,
    ...partial,
  };
}

let logSeq = 0;
function log(weightKg: number, reps: number, extra: Partial<SetLog> = {}): SetLog {
  logSeq += 1;
  return {
    id: `l${logSeq}`,
    sessionId: 'sess',
    slotId: 's1',
    exerciseId: 'back-squat',
    block: 'A1',
    setNo: logSeq,
    weightKg,
    reps,
    tempo: '4010',
    prescribedRestSeconds: 60,
    isPr: false,
    e1rm: 0,
    completedAt: 0,
    ...extra,
  };
}

function sets(n: number, weightKg: number, reps: number): SetLog[] {
  return Array.from({ length: n }, (_, i) => log(weightKg, reps, { setNo: i + 1 }));
}

function suggest(method: Method, s: ExerciseSlot, lastSets: SetLog[], workoutType: WorkoutType = 'standard') {
  return suggestProgression({ method, workoutType, slot: s, lastSets });
}

describe('methodForTemplate', () => {
  it('maps template slugs to methods', () => {
    expect(methodForTemplate('gvt-10x10')).toBe('gvt');
    expect(methodForTemplate('gbc-classic')).toBe('gbc');
    expect(methodForTemplate('wave-753')).toBe('wave');
    expect(methodForTemplate('cluster-5x5')).toBe('cluster');
    expect(methodForTemplate('one-six-contrast')).toBe('contrast');
    expect(methodForTemplate(undefined)).toBe('double');
  });
});

describe('double progression (default)', () => {
  it('suggests +2.5% when all sets hit the top of the range', () => {
    const s = suggest('double', slot(), sets(4, 100, 12));
    expect(s).toMatchObject({ kind: 'weight', deltaPercent: 2.5, newWeightKg: 102.5 });
  });
  it('no suggestion when any set is below the top', () => {
    expect(suggest('double', slot(), [...sets(3, 100, 12), log(100, 11)])).toBeNull();
  });
  it('no suggestion when sets are missing', () => {
    expect(suggest('double', slot(), sets(3, 100, 12))).toBeNull();
  });
});

describe('GVT', () => {
  const gvtSlot = slot({ sets: 10, repRangeMin: 10, repRangeMax: 10 });
  it('suggests +4-5% only when the full 10x10 is completed', () => {
    const s = suggest('gvt', gvtSlot, sets(10, 80, 10));
    expect(s).toMatchObject({ kind: 'weight', deltaPercent: 4.5 });
    expect((s as { newWeightKg: number }).newWeightKg).toBeCloseTo(83.5, 1);
  });
  it('no suggestion when a set falls short', () => {
    expect(suggest('gvt', gvtSlot, [...sets(9, 80, 10), log(80, 8)])).toBeNull();
  });
});

describe('waves', () => {
  const waveSlot = slot({ sets: 6, repRangeMin: undefined, repRangeMax: undefined, waveScheme: [[7, 5, 3], [7, 5, 3]] });
  it('suggests +2.5kg when both waves are clean', () => {
    const lastSets = [7, 5, 3, 7, 5, 3].map((r, i) => log(100 + i, r, { setNo: i + 1, targetRepsMin: r }));
    const s = suggest('wave', waveSlot, lastSets);
    expect(s).toMatchObject({ kind: 'weight', newWeightKg: 107.5 });
  });
  it('no suggestion when a wave step misses reps', () => {
    const lastSets = [7, 5, 3, 7, 5, 2].map((r, i) => log(100, r, { setNo: i + 1 }));
    expect(suggest('wave', waveSlot, lastSets)).toBeNull();
  });
});

describe('cluster', () => {
  const clusterSlot = slot({ sets: 5, clusterScheme: { repsPerCluster: 5, intraRestSeconds: 15 }, repRangeMin: undefined, repRangeMax: undefined });
  it('suggests +2% when all 25 cluster reps are clean', () => {
    const lastSets = Array.from({ length: 25 }, (_, i) => log(150, 1, { setNo: i + 1 }));
    const s = suggest('cluster', clusterSlot, lastSets);
    expect(s).toMatchObject({ kind: 'weight', deltaPercent: 2, newWeightKg: 153 });
  });
  it('no suggestion when reps are missing', () => {
    const lastSets = Array.from({ length: 20 }, (_, i) => log(150, 1, { setNo: i + 1 }));
    expect(suggest('cluster', clusterSlot, lastSets)).toBeNull();
  });
});

describe('GBC ladder', () => {
  it('tightens rest before adding weight: 60 -> 45', () => {
    const s = suggest('gbc', slot({ restSeconds: 60 }), sets(4, 80, 12));
    expect(s).toMatchObject({ kind: 'rest', newRestSeconds: 45 });
  });
  it('45 -> 30', () => {
    const s = suggest('gbc', slot({ restSeconds: 45 }), sets(4, 80, 12));
    expect(s).toMatchObject({ kind: 'rest', newRestSeconds: 30 });
  });
  it('at 30s suggests weight', () => {
    const s = suggest('gbc', slot({ restSeconds: 30 }), sets(4, 80, 12));
    expect(s).toMatchObject({ kind: 'weight', deltaPercent: 2.5 });
  });
  it('nothing when reps are not at the top of the range', () => {
    expect(suggest('gbc', slot({ restSeconds: 60 }), sets(4, 80, 10))).toBeNull();
  });
});

describe('giant sets / tri-sets', () => {
  it('never auto-suggests', () => {
    expect(suggest('gbc', slot(), sets(4, 80, 12), 'giant_set')).toBeNull();
    expect(suggest('double', slot(), sets(4, 80, 12), 'tri_set')).toBeNull();
  });
});

describe('contrast', () => {
  it('1-6: suggests on clean waveScheme completion', () => {
    const cSlot = slot({ sets: 6, waveScheme: [[1, 6], [1, 6], [1, 6]], repRangeMin: undefined, repRangeMax: undefined });
    const lastSets = [1, 6, 1, 6, 1, 6].map((r, i) => log(140, r, { setNo: i + 1 }));
    expect(suggest('contrast', cSlot, lastSets)).toMatchObject({ kind: 'weight', deltaPercent: 2 });
  });
  it('explosive element (tempo X) never gets a suggestion', () => {
    const jumpSlot = slot({ tempo: 'X', repRangeMin: 5, repRangeMax: 8 });
    expect(suggest('contrast', jumpSlot, sets(4, 0, 8))).toBeNull();
  });
});
