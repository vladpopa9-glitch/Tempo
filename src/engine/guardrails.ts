import type { Exercise, Pattern, UserProgram, Workout } from '@/types';
import { computeVolumeBalance } from './volume';
import { methodForTemplate, type Method } from './progression';

/**
 * Coach guardrails: dismissible warnings when an edit breaks a method rule.
 * They explain WHY and never block the save.
 */

export interface CoachWarning {
  id: string;
  scope: 'slot' | 'workout' | 'program';
  workoutId?: string;
  block?: string;
  title: string;
  message: string;
}

const PUSH: Pattern[] = ['push_h', 'push_v'];
const PULL: Pattern[] = ['pull_h', 'pull_v'];

function pairGroups(workout: Workout): Map<string, Workout['slots']> {
  const groups = new Map<string, Workout['slots']>();
  for (const slot of workout.slots) {
    const key = slot.block.match(/^[A-Za-z]+/)?.[0]?.toUpperCase() ?? '#';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(slot);
  }
  return groups;
}

export function checkWorkout(
  workout: Workout,
  method: Method,
  exMap: Map<string, Exercise>,
): CoachWarning[] {
  const warnings: CoachWarning[] = [];
  const lactateMethod = method === 'gbc' || method === '6-12-25';
  // The lactate rule targets GBC-style short-rest workouts. Circuits carry
  // their own long between-round rests, and strength phases inside a mixed
  // program (recomp 12S) legitimately rest 100s+ — so gate on the workout's
  // typical rest, and only flag outlier slots.
  const rests = workout.slots.map((s) => s.restSeconds).sort((a, b) => a - b);
  const medianRest = rests.length === 0 ? 0 : rests[Math.floor(rests.length / 2)]!;
  const lactateWorkout = lactateMethod && workout.type === 'standard' && medianRest <= 60;

  for (const slot of workout.slots) {
    if (lactateWorkout && slot.restSeconds > 90) {
      warnings.push({
        id: `rest-${workout.id}-${slot.id}`,
        scope: 'slot',
        workoutId: workout.id,
        block: slot.block,
        title: 'Pauza prea lunga pentru metoda',
        message: `GBC functioneaza prin acumulare de lactat — pauza de ${slot.restSeconds}s anuleaza mecanismul. Tine pauzele la 30-60s.`,
      });
    }
    if (method === 'gvt' && slot.block.startsWith('A') && slot.sets !== 10 && workout.type === 'standard') {
      warnings.push({
        id: `gvt-${workout.id}-${slot.id}`,
        scope: 'slot',
        workoutId: workout.id,
        block: slot.block,
        title: 'GVT inseamna 10 seturi',
        message: `Blocul ${slot.block} are ${slot.sets} seturi. Metoda functioneaza prin volumul brutal al celor 10 seturi pe acelasi pattern — sub 10, e alt program.`,
      });
    }
  }

  for (const [key, slots] of pairGroups(workout)) {
    if (slots.length < 2 || workout.type === 'tri_set' || workout.type === 'giant_set') continue;
    const patterns = slots.map((s) => exMap.get(s.exerciseId)?.pattern).filter(Boolean) as Pattern[];
    const allPush = patterns.length >= 2 && patterns.every((p) => PUSH.includes(p));
    const allPull = patterns.length >= 2 && patterns.every((p) => PULL.includes(p));
    if (allPush || allPull) {
      warnings.push({
        id: `pair-${workout.id}-${key}`,
        scope: 'workout',
        workoutId: workout.id,
        block: key,
        title: 'Perechea nu este antagonista',
        message: `Blocul ${key} pune ${allPush ? 'doua impingeri' : 'doua trageri'} in aceeasi pereche. Alternarea antagonista lasa un pattern sa isi revina in timp ce celalalt lucreaza — asa se tine densitatea fara sa scada greutatea.`,
      });
    }
  }

  return warnings;
}

export function checkProgram(program: UserProgram, exMap: Map<string, Exercise>): CoachWarning[] {
  const method = methodForTemplate(program.sourceTemplateId);
  const warnings = program.workouts.flatMap((w) => checkWorkout(w, method, exMap));

  const v = computeVolumeBalance(program.workouts, exMap);
  if (v.pullSets === 0 && v.pushSets > 0) {
    warnings.push({
      id: 'no-pull',
      scope: 'program',
      title: 'Zero trageri in program',
      message: 'Fara volum de tras, umerii migreaza anterior si presele stagneaza. Tinteste raport tras/impins 1:1.',
    });
  } else if (v.pushSets > 0 && v.pullSets > 0 && v.pushSets / v.pullSets > 1.5) {
    warnings.push({
      id: 'push-pull-imbalance',
      scope: 'program',
      title: 'Dezechilibru impins/tras',
      message: `${v.pushSets} seturi impins vs ${v.pullSets} seturi tras. Peste 1.5:1, echilibrul structural sufera — adauga trageri orizontale.`,
    });
  }
  if (v.quadSets > 0 && v.hingeSets === 0) {
    warnings.push({
      id: 'no-hinge',
      scope: 'program',
      title: 'Lant posterior absent',
      message: 'Genuflexiuni fara hinge inseamna cvadriceps dominant si ischiogambieri neglijati — adauga RDL, back extension sau leg curl.',
    });
  }
  return warnings;
}
