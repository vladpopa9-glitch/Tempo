import type { Exercise, Pattern, Workout } from '@/types';

export interface VolumeBalance {
  pushSets: number;
  pullSets: number;
  quadSets: number;
  hingeSets: number;
}

const PUSH: Pattern[] = ['push_h', 'push_v'];
const PULL: Pattern[] = ['pull_h', 'pull_v'];
const QUAD: Pattern[] = ['squat', 'lunge'];
const HINGE: Pattern[] = ['hinge'];

export function computeVolumeBalance(
  workouts: Workout[],
  patternOf: Map<string, Exercise>,
): VolumeBalance {
  const v: VolumeBalance = { pushSets: 0, pullSets: 0, quadSets: 0, hingeSets: 0 };
  for (const w of workouts) {
    for (const slot of w.slots) {
      const ex = patternOf.get(slot.exerciseId);
      if (!ex) continue;
      if (PUSH.includes(ex.pattern)) v.pushSets += slot.sets;
      if (PULL.includes(ex.pattern)) v.pullSets += slot.sets;
      if (QUAD.includes(ex.pattern)) v.quadSets += slot.sets;
      if (HINGE.includes(ex.pattern)) v.hingeSets += slot.sets;
    }
  }
  return v;
}
