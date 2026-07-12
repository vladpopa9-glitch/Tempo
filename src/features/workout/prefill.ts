import type { SetLog } from '@/types';
import type { SetStep } from '@/engine/compile';

/**
 * Weight prefill for the upcoming set, in priority order:
 * 1. wave 2+ steps: the same step of the previous wave this session,
 *    +2.5kg when that step was clean (hit its target reps);
 * 2. same slot + set number from the last exposure;
 * 3. the last set of this slot in the current session;
 * 4. the most recent weight on this exercise from any log.
 */
export function prefillWeight(
  step: SetStep,
  sessionLogs: SetLog[],
  lastExposure: SetLog[],
  lastAnyWeight = 0,
): number {
  if (step.wave && step.wave.waveNo > 1) {
    const prevWaveSetNo = step.setNo - step.wave.ofSteps;
    const prevWaveLog = sessionLogs.find((l) => l.slotId === step.slotId && l.setNo === prevWaveSetNo);
    if (prevWaveLog) {
      const clean = prevWaveLog.targetRepsMin === undefined || prevWaveLog.reps >= prevWaveLog.targetRepsMin;
      return prevWaveLog.weightKg + (clean ? 2.5 : 0);
    }
  }
  const sameSlotSameSet = lastExposure.find((l) => l.slotId === step.slotId && l.setNo === step.setNo);
  if (sameSlotSameSet) return sameSlotSameSet.weightKg;
  const sameExerciseSameSet = lastExposure.find((l) => l.exerciseId === step.exerciseId && l.setNo === step.setNo);
  if (sameExerciseSameSet) return sameExerciseSameSet.weightKg;
  const thisSession = [...sessionLogs].reverse().find((l) => l.slotId === step.slotId);
  if (thisSession) return thisSession.weightKg;
  const lastExposureAny = [...lastExposure].reverse().find((l) => l.exerciseId === step.exerciseId);
  if (lastExposureAny) return lastExposureAny.weightKg;
  return lastAnyWeight;
}

export function prefillReps(step: SetStep): number {
  return step.targetRepsMax ?? step.targetRepsMin ?? 10;
}
