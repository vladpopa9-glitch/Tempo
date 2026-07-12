import { describe, expect, it } from 'vitest';
import { compileWorkout, countSets, type PauseStep, type SetStep } from '@/engine/compile';
import type { ExerciseSlot, Workout } from '@/types';

let slotSeq = 0;
function slot(partial: Partial<ExerciseSlot> & Pick<ExerciseSlot, 'block' | 'exerciseId'>): ExerciseSlot {
  slotSeq += 1;
  return {
    id: `s${slotSeq}`,
    order: slotSeq,
    sets: 3,
    repRangeMin: 8,
    repRangeMax: 12,
    tempo: '4010',
    restSeconds: 60,
    ...partial,
  };
}

function workout(type: Workout['type'], slots: ExerciseSlot[]): Workout {
  return { id: 'w1', name: 'test', type, slots };
}

function setSteps(w: Workout): SetStep[] {
  return compileWorkout(w).filter((s): s is SetStep => s.kind === 'set');
}

describe('standard / antagonist alternation', () => {
  it('alternates A1 -> rest -> A2 -> rest -> A1', () => {
    const w = workout('standard', [
      slot({ block: 'A1', exerciseId: 'squat', sets: 2 }),
      slot({ block: 'A2', exerciseId: 'chin', sets: 2 }),
    ]);
    const steps = compileWorkout(w);
    const seq = steps.map((s) => (s.kind === 'set' ? `${s.block}#${s.setNo}` : s.kind));
    expect(seq).toEqual(['A1#1', 'rest', 'A2#1', 'rest', 'A1#2', 'rest', 'A2#2']);
  });

  it('handles uneven set counts and multiple groups in order', () => {
    const w = workout('standard', [
      slot({ block: 'A1', exerciseId: 'squat', sets: 3 }),
      slot({ block: 'A2', exerciseId: 'chin', sets: 2 }),
      slot({ block: 'B', exerciseId: 'rdl', sets: 1 }),
    ]);
    const sets = setSteps(w);
    expect(sets.map((s) => `${s.block}#${s.setNo}`)).toEqual(['A1#1', 'A2#1', 'A1#2', 'A2#2', 'A1#3', 'B#1']);
  });

  it('drops the trailing rest', () => {
    const steps = compileWorkout(workout('standard', [slot({ block: 'A', exerciseId: 'x', sets: 2 })]));
    expect(steps[steps.length - 1]!.kind).toBe('set');
  });
});

describe('tri-set circuits', () => {
  it('rounds with transitions inside and rest after the last slot', () => {
    const w = workout('tri_set', [
      slot({ block: 'A1', exerciseId: 'a', sets: 2, restSeconds: 10 }),
      slot({ block: 'A2', exerciseId: 'b', sets: 2, restSeconds: 10 }),
      slot({ block: 'A3', exerciseId: 'c', sets: 2, restSeconds: 180 }),
    ]);
    const steps = compileWorkout(w);
    const seq = steps.map((s) => (s.kind === 'set' ? s.block : `${s.kind}${s.seconds}`));
    expect(seq).toEqual(['A1', 'transition10', 'A2', 'transition10', 'A3', 'rest180', 'A1', 'transition10', 'A2', 'transition10', 'A3']);
    const sets = setSteps(w);
    expect(sets[0]!.round).toBe(1);
    expect(sets[3]!.round).toBe(2);
    expect(sets.every((s) => s.ofRounds === 2)).toBe(true);
  });

  it('compiles two separate circuits (A block then B block) independently', () => {
    const w = workout('tri_set', [
      slot({ block: 'A1', exerciseId: 'a', sets: 2, restSeconds: 10 }),
      slot({ block: 'A2', exerciseId: 'b', sets: 2, restSeconds: 180 }),
      slot({ block: 'B1', exerciseId: 'c', sets: 1, restSeconds: 10 }),
      slot({ block: 'B2', exerciseId: 'd', sets: 1, restSeconds: 180 }),
    ]);
    const sets = setSteps(w);
    expect(sets.map((s) => s.block)).toEqual(['A1', 'A2', 'A1', 'A2', 'B1', 'B2']);
  });
});

describe('giant set circuits', () => {
  it('uses restSecondsBetweenRounds for the round rest', () => {
    const w = workout('giant_set', [
      slot({ block: '1', exerciseId: 'a', sets: 2, restSeconds: 15 }),
      slot({ block: '2', exerciseId: 'b', sets: 2, restSeconds: 15 }),
      slot({ block: '3', exerciseId: 'c', sets: 2, restSeconds: 120, restSecondsBetweenRounds: 120 }),
    ]);
    const steps = compileWorkout(w);
    const rests = steps.filter((s): s is PauseStep => s.kind === 'rest');
    expect(rests).toHaveLength(1); // trailing rest dropped
    expect(rests[0]!.seconds).toBe(120);
    const transitions = steps.filter((s): s is PauseStep => s.kind === 'transition');
    expect(transitions).toHaveLength(4);
    expect(transitions.every((tr) => tr.seconds === 15)).toBe(true);
  });
});

describe('wave loading', () => {
  it('expands the wave scheme with per-step targets and alternates the pair', () => {
    const w = workout('wave', [
      slot({ block: 'A1', exerciseId: 'squat', sets: 6, waveScheme: [[7, 5, 3], [7, 5, 3]], repRangeMin: undefined, repRangeMax: undefined }),
      slot({ block: 'A2', exerciseId: 'chin', sets: 6, waveScheme: [[7, 5, 3], [7, 5, 3]], repRangeMin: undefined, repRangeMax: undefined }),
    ]);
    const sets = setSteps(w);
    expect(sets).toHaveLength(12);
    expect(sets.slice(0, 4).map((s) => `${s.block}:${s.targetRepsMax}`)).toEqual(['A1:7', 'A2:7', 'A1:5', 'A2:5']);
    expect(sets[0]!.wave).toEqual({ waveNo: 1, stepNo: 1, ofSteps: 3 });
    const a1Sets = sets.filter((s) => s.block === 'A1');
    expect(a1Sets[3]!.wave).toEqual({ waveNo: 2, stepNo: 1, ofSteps: 3 });
    expect(a1Sets[5]!.targetRepsMax).toBe(3);
  });
});

describe('cluster sets', () => {
  it('expands each set into single reps with micro-rests and full rest after the cluster', () => {
    const w = workout('cluster', [
      slot({
        block: 'A',
        exerciseId: 'squat',
        sets: 2,
        restSeconds: 180,
        clusterScheme: { repsPerCluster: 3, intraRestSeconds: 15 },
        repRangeMin: undefined,
        repRangeMax: undefined,
      }),
    ]);
    const steps = compileWorkout(w);
    const seq = steps.map((s) => (s.kind === 'set' ? `r${s.cluster?.repNo}` : s.kind === 'microRest' ? `m${s.seconds}` : `${s.kind}${s.seconds}`));
    expect(seq).toEqual(['r1', 'm15', 'r2', 'm15', 'r3', 'rest180', 'r1', 'm15', 'r2', 'm15', 'r3']);
    const sets = setSteps(w);
    expect(sets.every((s) => s.targetRepsMax === 1)).toBe(true);
    expect(sets[0]!.prescribedRestSeconds).toBe(15);
    expect(sets[2]!.prescribedRestSeconds).toBe(180);
  });
});

describe('contrast', () => {
  it('1-6 contrast via waveScheme alternates singles and sets of 6', () => {
    const w = workout('contrast', [
      slot({ block: 'A', exerciseId: 'bench', sets: 6, restSeconds: 180, waveScheme: [[1, 6], [1, 6], [1, 6]], repRangeMin: undefined, repRangeMax: undefined }),
    ]);
    const sets = setSteps(w);
    expect(sets.map((s) => s.targetRepsMax)).toEqual([1, 6, 1, 6, 1, 6]);
  });

  it('strength-speed pairs heavy (short rest) with explosive (long rest)', () => {
    const w = workout('contrast', [
      slot({ block: 'A1', exerciseId: 'squat', sets: 2, restSeconds: 20, repRangeMin: 3, repRangeMax: 5 }),
      slot({ block: 'A2', exerciseId: 'jump', sets: 2, restSeconds: 180, tempo: 'X', repRangeMin: 5, repRangeMax: 8 }),
    ]);
    const steps = compileWorkout(w);
    const seq = steps.map((s) => (s.kind === 'set' ? s.block : s.seconds));
    expect(seq).toEqual(['A1', 20, 'A2', 180, 'A1', 20, 'A2']);
  });
});

describe('plan integrity', () => {
  it('every pause step is followed by a set step and plan starts with a set', () => {
    const w = workout('standard', [
      slot({ block: 'A1', exerciseId: 'a', sets: 4 }),
      slot({ block: 'A2', exerciseId: 'b', sets: 4 }),
      slot({ block: 'B1', exerciseId: 'c', sets: 3 }),
    ]);
    const steps = compileWorkout(w);
    expect(steps[0]!.kind).toBe('set');
    steps.forEach((s, i) => {
      if (s.kind !== 'set') expect(steps[i + 1]!.kind).toBe('set');
    });
    expect(countSets(steps)).toBe(11);
  });
});
