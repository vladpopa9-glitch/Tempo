import type { ExerciseSlot, Workout } from '@/types';

/**
 * Session compiler: turns any Workout into a flat, ordered list of steps.
 * All pairing complexity (antagonist alternation, circuits, waves, clusters,
 * contrast) lives here; the runtime state machine only walks the list.
 */

export interface SetStep {
  kind: 'set';
  slotId: string;
  exerciseId: string;
  block: string;
  setNo: number; // 1-based within the slot
  ofSets: number;
  round?: number;
  ofRounds?: number;
  targetRepsMin?: number;
  targetRepsMax?: number;
  tempo: string;
  wave?: { waveNo: number; stepNo: number; ofSteps: number };
  cluster?: { repNo: number; ofReps: number };
  intensityNote?: string;
  prescribedRestSeconds: number; // the rest that FOLLOWS this set (0 if none)
}

export interface PauseStep {
  kind: 'rest' | 'transition' | 'microRest';
  seconds: number;
  /** Block label of the set that follows, for display. */
  nextLabel?: string;
}

export type SessionStep = SetStep | PauseStep;

/** One planned set for a slot, before pairing/interleaving. */
interface SetDescriptor {
  setNo: number;
  ofSets: number;
  targetRepsMin?: number;
  targetRepsMax?: number;
  wave?: SetStep['wave'];
  isCluster?: boolean;
}

function groupKey(block: string): string {
  return block.match(/^[A-Za-z]+/)?.[0]?.toUpperCase() ?? '#circuit';
}

/** Preserve slot order but bucket consecutive blocks into pairing groups. */
function groupSlots(slots: ExerciseSlot[]): ExerciseSlot[][] {
  const sorted = [...slots].sort((a, b) => a.order - b.order);
  const groups: ExerciseSlot[][] = [];
  const seen = new Map<string, ExerciseSlot[]>();
  for (const slot of sorted) {
    const key = groupKey(slot.block);
    let g = seen.get(key);
    if (!g) {
      g = [];
      seen.set(key, g);
      groups.push(g);
    }
    g.push(slot);
  }
  return groups;
}

function expandDescriptors(slot: ExerciseSlot): SetDescriptor[] {
  if (slot.clusterScheme) {
    return Array.from({ length: slot.sets }, (_, i) => ({
      setNo: i + 1,
      ofSets: slot.sets,
      targetRepsMin: slot.clusterScheme!.repsPerCluster,
      targetRepsMax: slot.clusterScheme!.repsPerCluster,
      isCluster: true,
    }));
  }
  if (slot.waveScheme && slot.waveScheme.length > 0) {
    const out: SetDescriptor[] = [];
    const total = slot.waveScheme.reduce((n, w) => n + w.length, 0);
    let setNo = 0;
    slot.waveScheme.forEach((wave, wi) => {
      wave.forEach((reps, si) => {
        setNo += 1;
        out.push({
          setNo,
          ofSets: total,
          targetRepsMin: reps,
          targetRepsMax: reps,
          wave: { waveNo: wi + 1, stepNo: si + 1, ofSteps: wave.length },
        });
      });
    });
    return out;
  }
  return Array.from({ length: slot.sets }, (_, i) => ({
    setNo: i + 1,
    ofSets: slot.sets,
    targetRepsMin: slot.repRangeMin,
    targetRepsMax: slot.repRangeMax,
  }));
}

function makeSetStep(slot: ExerciseSlot, d: SetDescriptor, extra?: Partial<SetStep>): SetStep {
  return {
    kind: 'set',
    slotId: slot.id,
    exerciseId: slot.exerciseId,
    block: slot.block,
    setNo: d.setNo,
    ofSets: d.ofSets,
    targetRepsMin: d.targetRepsMin,
    targetRepsMax: d.targetRepsMax,
    tempo: slot.tempo,
    wave: d.wave,
    intensityNote: slot.intensityNote,
    prescribedRestSeconds: slot.restSeconds,
    ...extra,
  };
}

/**
 * Cluster sets expand to single-rep steps with a micro-rest between reps.
 * Rep targets of 1 each; the full prescribed rest follows the last rep.
 */
function emitClusterSet(slot: ExerciseSlot, d: SetDescriptor): SessionStep[] {
  const { repsPerCluster, intraRestSeconds } = slot.clusterScheme!;
  const steps: SessionStep[] = [];
  for (let rep = 1; rep <= repsPerCluster; rep++) {
    steps.push(
      makeSetStep(slot, d, {
        targetRepsMin: 1,
        targetRepsMax: 1,
        cluster: { repNo: rep, ofReps: repsPerCluster },
        prescribedRestSeconds: rep < repsPerCluster ? intraRestSeconds : slot.restSeconds,
      }),
    );
    if (rep < repsPerCluster) {
      steps.push({ kind: 'microRest', seconds: intraRestSeconds, nextLabel: slot.block });
    }
  }
  return steps;
}

/**
 * Standard / antagonist / wave / cluster / contrast pairing:
 * within a block group, alternate slots set-by-set (A1 s1 -> rest -> A2 s1 -> rest -> A1 s2 ...).
 */
function compileInterleaved(group: ExerciseSlot[]): SessionStep[] {
  const steps: SessionStep[] = [];
  const descriptors = group.map(expandDescriptors);
  const maxLen = Math.max(...descriptors.map((d) => d.length));
  for (let i = 0; i < maxLen; i++) {
    group.forEach((slot, gi) => {
      const d = descriptors[gi]?.[i];
      if (!d) return;
      if (d.isCluster) {
        steps.push(...emitClusterSet(slot, d));
      } else {
        steps.push(makeSetStep(slot, d));
      }
      steps.push({ kind: 'rest', seconds: slot.restSeconds });
    });
  }
  return steps;
}

/**
 * Tri-sets and giant sets: rounds through every slot in the group with short
 * transitions between exercises; the last slot's rest closes the round
 * (restSecondsBetweenRounds wins when present).
 */
function compileCircuit(group: ExerciseSlot[]): SessionStep[] {
  const steps: SessionStep[] = [];
  const rounds = Math.max(...group.map((s) => s.sets));
  for (let round = 1; round <= rounds; round++) {
    group.forEach((slot, gi) => {
      if (round > slot.sets) return;
      const isLastInRound = gi === group.length - 1;
      const roundRest = slot.restSecondsBetweenRounds ?? slot.restSeconds;
      steps.push(
        makeSetStep(
          slot,
          {
            setNo: round,
            ofSets: slot.sets,
            targetRepsMin: slot.repRangeMin,
            targetRepsMax: slot.repRangeMax,
          },
          {
            round,
            ofRounds: rounds,
            prescribedRestSeconds: isLastInRound ? roundRest : slot.restSeconds,
          },
        ),
      );
      if (isLastInRound) {
        steps.push({ kind: 'rest', seconds: roundRest });
      } else {
        steps.push({ kind: 'transition', seconds: slot.restSeconds });
      }
    });
  }
  return steps;
}

/** Attach the upcoming set's block label to every pause step, drop trailing pause. */
function finalize(steps: SessionStep[]): SessionStep[] {
  while (steps.length > 0 && steps[steps.length - 1]!.kind !== 'set') steps.pop();
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    if (s.kind !== 'set') {
      const next = steps
        .slice(i + 1)
        .find((x): x is SetStep => x.kind === 'set');
      s.nextLabel = next ? next.block : undefined;
    }
  }
  return steps;
}

export function compileWorkout(workout: Workout): SessionStep[] {
  const groups = groupSlots(workout.slots);
  const isCircuit = workout.type === 'tri_set' || workout.type === 'giant_set';
  const steps = groups.flatMap((g) => (isCircuit ? compileCircuit(g) : compileInterleaved(g)));
  return finalize(steps);
}

export function countSets(steps: SessionStep[]): number {
  return steps.filter((s) => s.kind === 'set').length;
}
