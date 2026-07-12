import type { Exercise, ProtocolTemplate, UserProgram, Workout } from '@/types';
import {
  assertSubstitutionsResolve,
  validateExercise,
  validateProgramPreset,
  validateProtocolSeed,
  type RawProgramPreset,
  type RawProtocolSeed,
  type RawSeedWorkout,
} from '@/lib/validate';
import { newId } from '@/lib/id';
import type { Repositories } from '@/repositories/interfaces';

/**
 * Seed pipeline. Protocol and exercise JSON files are discovered with
 * import.meta.glob — dropping a new .json file in the folder is all it
 * takes to ship a new protocol or exercise pack.
 */

// Bump to force a re-seed of protocols + encyclopedia on next boot.
export const SEED_VERSION = '1';

const protocolModules = import.meta.glob('./protocols/*.json', { eager: true, import: 'default' });
const exerciseModules = import.meta.glob('./exercises/*.json', { eager: true, import: 'default' });
const presetModules = import.meta.glob('./recomp/*.json', { eager: true, import: 'default' });

export function loadExerciseSeeds(): Exercise[] {
  const all: Exercise[] = [];
  for (const [file, mod] of Object.entries(exerciseModules)) {
    const arr = mod as unknown[];
    if (!Array.isArray(arr)) throw new Error(`${file}: expected a JSON array`);
    arr.forEach((raw, i) => all.push(validateExercise(raw, `${file}[${i}]`)));
  }
  assertSubstitutionsResolve(all);
  const ids = new Set<string>();
  for (const ex of all) {
    if (ids.has(ex.id)) throw new Error(`duplicate exercise id "${ex.id}"`);
    ids.add(ex.id);
  }
  return all;
}

export function loadProtocolSeeds(): RawProtocolSeed[] {
  return Object.entries(protocolModules).map(([file, mod]) => validateProtocolSeed(mod, file));
}

export function loadProgramPresets(): RawProgramPreset[] {
  return Object.entries(presetModules).map(([file, mod]) => validateProgramPreset(mod, file));
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[,.].*$/, '').trim();
}

/** Resolve a seed exercise reference (id, exact name, or alias) to an Exercise. */
export function resolveExerciseRef(ref: string, exercises: Exercise[]): Exercise | undefined {
  const byId = exercises.find((e) => e.id === ref);
  if (byId) return byId;
  const q = normalize(ref);
  return (
    exercises.find((e) => normalize(e.name) === q) ??
    exercises.find((e) => e.aliases.some((a) => normalize(a) === q)) ??
    exercises.find((e) => q.includes(normalize(e.name)) || normalize(e.name).includes(q))
  );
}

export function buildWorkouts(raw: RawSeedWorkout[], exercises: Exercise[], sourceLabel: string): Workout[] {
  return raw.map((w, wi) => ({
    id: newId('wk'),
    name: w.name,
    type: w.type,
    slots: w.slots.map((s, si) => {
      const ex = resolveExerciseRef(s.exercise, exercises);
      if (!ex) throw new Error(`${sourceLabel} workout "${w.name}" slot ${s.block}: unknown exercise "${s.exercise}"`);
      const { exercise: _drop, ...rest } = s;
      return { ...rest, id: newId('slot'), order: wi * 100 + si, exerciseId: ex.id };
    }),
  }));
}

export function materializeTemplate(raw: RawProtocolSeed, exercises: Exercise[]): ProtocolTemplate {
  return {
    ...raw,
    id: raw.slug,
    sampleWorkouts: buildWorkouts(raw.sampleWorkouts, exercises, raw.slug),
  };
}

export function presetToProgram(preset: RawProgramPreset, exercises: Exercise[]): UserProgram {
  return {
    id: newId('prog'),
    sourceTemplateId: preset.sourceTemplateSlug,
    name: preset.name,
    goal: preset.goal,
    daysPerWeek: preset.daysPerWeek,
    createdBy: 'template',
    workouts: buildWorkouts(preset.workouts, exercises, preset.name),
    createdAt: Date.now(),
  };
}

const SEED_FLAG = 'tempo.seedVersion';

export async function seedDatabase(repos: Repositories): Promise<void> {
  const current = typeof localStorage !== 'undefined' ? localStorage.getItem(SEED_FLAG) : null;
  const exerciseCount = await repos.exercises.count();
  if (current === SEED_VERSION && exerciseCount > 0) return;

  const exercises = loadExerciseSeeds();
  await repos.exercises.replaceSeed(exercises);

  const templates = loadProtocolSeeds().map((raw) => materializeTemplate(raw, exercises));
  await repos.protocols.replaceAll(templates);

  if (typeof localStorage !== 'undefined') localStorage.setItem(SEED_FLAG, SEED_VERSION);
}
