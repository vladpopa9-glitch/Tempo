import type { ProtocolTemplate, UserProgram, Workout } from '@/types';
import { newId } from '@/lib/id';

export function cloneWorkouts(workouts: Workout[]): Workout[] {
  return workouts.map((w) => ({
    ...w,
    id: newId('wk'),
    slots: w.slots.map((s) => ({ ...s, id: newId('slot'), waveScheme: s.waveScheme?.map((x) => [...x]) })),
  }));
}

export function programFromTemplate(template: ProtocolTemplate, daysPerWeek?: number): UserProgram {
  return {
    id: newId('prog'),
    sourceTemplateId: template.slug,
    name: template.name,
    goal: template.goal,
    daysPerWeek: daysPerWeek ?? template.daysPerWeek[0] ?? 3,
    createdBy: 'template',
    workouts: cloneWorkouts(template.sampleWorkouts),
    createdAt: Date.now(),
  };
}

export function blankProgram(name: string): UserProgram {
  return {
    id: newId('prog'),
    name,
    goal: 'hypertrophy',
    daysPerWeek: 3,
    createdBy: 'custom',
    workouts: [],
    createdAt: Date.now(),
  };
}
