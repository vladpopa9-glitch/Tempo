import { describe, expect, it } from 'vitest';
import { prefillWeight } from '@/features/workout/prefill';
import type { SetStep } from '@/engine/compile';
import type { SetLog } from '@/types';

function step(partial: Partial<SetStep> = {}): SetStep {
  return {
    kind: 'set',
    slotId: 's1',
    exerciseId: 'back-squat',
    block: 'A1',
    setNo: 1,
    ofSets: 6,
    tempo: '4010',
    prescribedRestSeconds: 100,
    ...partial,
  };
}

function log(setNo: number, weightKg: number, reps: number, targetRepsMin?: number): SetLog {
  return {
    id: `l${setNo}`,
    sessionId: 'sess',
    slotId: 's1',
    exerciseId: 'back-squat',
    block: 'A1',
    setNo,
    weightKg,
    reps,
    targetRepsMin,
    tempo: '4010',
    prescribedRestSeconds: 100,
    isPr: false,
    e1rm: 0,
    completedAt: setNo,
  };
}

describe('prefill', () => {
  it('uses the last exposure for the same slot + set number', () => {
    expect(prefillWeight(step({ setNo: 2 }), [], [log(1, 100, 7), log(2, 105, 5)])).toBe(105);
  });

  it('wave 2 prefills wave 1 weight +2.5kg when wave 1 step was clean', () => {
    const sessionLogs = [log(1, 100, 7, 7), log(2, 105, 5, 5), log(3, 110, 3, 3)];
    const wave2Step7 = step({ setNo: 4, wave: { waveNo: 2, stepNo: 1, ofSteps: 3 } });
    expect(prefillWeight(wave2Step7, sessionLogs, [])).toBe(102.5);
  });

  it('wave 2 keeps the same weight when wave 1 step missed reps', () => {
    const sessionLogs = [log(1, 100, 6, 7)];
    const wave2Step7 = step({ setNo: 4, wave: { waveNo: 2, stepNo: 1, ofSteps: 3 } });
    expect(prefillWeight(wave2Step7, sessionLogs, [])).toBe(100);
  });

  it('falls back to the last set of the slot in the running session', () => {
    expect(prefillWeight(step({ setNo: 3 }), [log(1, 95, 10), log(2, 97.5, 10)], [])).toBe(97.5);
  });

  it('returns 0 with no history at all', () => {
    expect(prefillWeight(step(), [], [])).toBe(0);
  });
});
