import type {
  ClusterScheme,
  Exercise,
  ExerciseSlot,
  Pattern,
  ProtocolTemplate,
  Workout,
} from '@/types';
import { ALL_PATTERNS } from '@/types';

/**
 * Hand-rolled structural validators for seed JSON. They gate the loaders:
 * a malformed protocol or exercise file fails loudly at seed time (and in
 * tests) instead of corrupting the database.
 */

export class ValidationError extends Error {
  constructor(public path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = 'ValidationError';
  }
}

type Raw = Record<string, unknown>;

function isObject(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function req<T>(obj: Raw, key: string, check: (v: unknown) => v is T, path: string, expected: string): T {
  const v = obj[key];
  if (!check(v)) throw new ValidationError(`${path}.${key}`, `expected ${expected}, got ${JSON.stringify(v)}`);
  return v;
}

function opt<T>(obj: Raw, key: string, check: (v: unknown) => v is T, path: string, expected: string): T | undefined {
  const v = obj[key];
  if (v === undefined || v === null) return undefined;
  if (!check(v)) throw new ValidationError(`${path}.${key}`, `expected ${expected}, got ${JSON.stringify(v)}`);
  return v;
}

const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isNumberArray = (v: unknown): v is number[] => Array.isArray(v) && v.every(isNumber);
const isWaveScheme = (v: unknown): v is number[][] => Array.isArray(v) && v.length > 0 && v.every(isNumberArray);

const GOALS = ['fat_loss', 'hypertrophy', 'strength', 'athleticism', 'recomp'] as const;
const LEVELS = ['intermediate', 'advanced'] as const;
const PAIRINGS = ['antagonist', 'tri_set', 'giant_set', 'station', 'contrast'] as const;
const WORKOUT_TYPES = ['standard', 'giant_set', 'tri_set', 'contrast', 'wave', 'cluster'] as const;

function isOneOf<T extends string>(values: readonly T[]) {
  return (v: unknown): v is T => typeof v === 'string' && (values as readonly string[]).includes(v);
}

const isPattern = isOneOf(ALL_PATTERNS as readonly Pattern[]);

/** Tempo: 4 chars of digits or X (e.g. "4010", "30X0"), "X", or slash-joined variants ("4010/3010/2010"). */
export function isValidTempo(t: string): boolean {
  return t.split('/').every((part) => part === 'X' || /^[0-9X]{4}$/.test(part.trim()));
}

function validateCluster(v: unknown, path: string): ClusterScheme {
  if (!isObject(v)) throw new ValidationError(path, 'expected clusterScheme object');
  return {
    repsPerCluster: req(v, 'repsPerCluster', isNumber, path, 'number'),
    intraRestSeconds: req(v, 'intraRestSeconds', isNumber, path, 'number'),
  };
}

/**
 * Seed slots reference exercises by human name or id; the loader resolves
 * names to encyclopedia ids. Raw seed slots therefore carry `exercise`
 * (name or id), while runtime slots carry `exerciseId`.
 */
export interface RawSeedSlot extends Omit<ExerciseSlot, 'id' | 'order' | 'exerciseId'> {
  exercise: string;
}

export interface RawSeedWorkout {
  name: string;
  type: Workout['type'];
  slots: RawSeedSlot[];
}

export function validateSeedSlot(v: unknown, path: string): RawSeedSlot {
  if (!isObject(v)) throw new ValidationError(path, 'expected slot object');
  const tempo = req(v, 'tempo', isString, path, 'string');
  if (!isValidTempo(tempo)) throw new ValidationError(`${path}.tempo`, `invalid tempo notation "${tempo}"`);
  const slot: RawSeedSlot = {
    block: req(v, 'block', isString, path, 'string'),
    exercise: req(v, 'exercise', isString, path, 'string'),
    sets: req(v, 'sets', isNumber, path, 'number'),
    repRangeMin: opt(v, 'repRangeMin', isNumber, path, 'number'),
    repRangeMax: opt(v, 'repRangeMax', isNumber, path, 'number'),
    tempo,
    restSeconds: req(v, 'restSeconds', isNumber, path, 'number'),
    restSecondsBetweenRounds: opt(v, 'restSecondsBetweenRounds', isNumber, path, 'number'),
    intensityNote: opt(v, 'intensityNote', isString, path, 'string'),
    waveScheme: opt(v, 'waveScheme', isWaveScheme, path, 'number[][]'),
    clusterScheme: v.clusterScheme === undefined ? undefined : validateCluster(v.clusterScheme, `${path}.clusterScheme`),
  };
  if (slot.repRangeMin !== undefined && slot.repRangeMax !== undefined && slot.repRangeMin > slot.repRangeMax) {
    throw new ValidationError(path, `repRangeMin ${slot.repRangeMin} > repRangeMax ${slot.repRangeMax}`);
  }
  return slot;
}

export function validateSeedWorkout(v: unknown, path: string): RawSeedWorkout {
  if (!isObject(v)) throw new ValidationError(path, 'expected workout object');
  const slots = v.slots;
  if (!Array.isArray(slots) || slots.length === 0) throw new ValidationError(`${path}.slots`, 'expected non-empty array');
  return {
    name: req(v, 'name', isString, path, 'string'),
    type: req(v, 'type', isOneOf(WORKOUT_TYPES), path, WORKOUT_TYPES.join('|')),
    slots: slots.map((s, i) => validateSeedSlot(s, `${path}.slots[${i}]`)),
  };
}

export interface RawProtocolSeed extends Omit<ProtocolTemplate, 'id' | 'sampleWorkouts'> {
  sampleWorkouts: RawSeedWorkout[];
}

export function validateProtocolSeed(v: unknown, path = 'protocol'): RawProtocolSeed {
  if (!isObject(v)) throw new ValidationError(path, 'expected protocol object');
  const params = v.parameters;
  if (!isObject(params)) throw new ValidationError(`${path}.parameters`, 'expected object');
  const sampleWorkouts = v.sampleWorkouts;
  if (!Array.isArray(sampleWorkouts)) throw new ValidationError(`${path}.sampleWorkouts`, 'expected array');
  return {
    slug: req(v, 'slug', isString, path, 'string'),
    name: req(v, 'name', isString, path, 'string'),
    goal: req(v, 'goal', isOneOf(GOALS), path, GOALS.join('|')),
    level: req(v, 'level', isOneOf(LEVELS), path, LEVELS.join('|')),
    daysPerWeek: req(v, 'daysPerWeek', isNumberArray, path, 'number[]'),
    phaseWeeks: req(v, 'phaseWeeks', isNumber, path, 'number'),
    methodSummary: req(v, 'methodSummary', isString, path, 'string'),
    parameters: {
      repRange: req(params, 'repRange', isString, `${path}.parameters`, 'string'),
      tempoDefault: req(params, 'tempoDefault', isString, `${path}.parameters`, 'string'),
      restSeconds: req(params, 'restSeconds', isNumber, `${path}.parameters`, 'number'),
      pairing: req(params, 'pairing', isOneOf(PAIRINGS), `${path}.parameters`, PAIRINGS.join('|')),
      progressionRule: req(params, 'progressionRule', isString, `${path}.parameters`, 'string'),
    },
    sampleWorkouts: sampleWorkouts.map((w, i) => validateSeedWorkout(w, `${path}.sampleWorkouts[${i}]`)),
  };
}

export function validateExercise(v: unknown, path = 'exercise'): Exercise {
  if (!isObject(v)) throw new ValidationError(path, 'expected exercise object');
  const ex: Exercise = {
    id: req(v, 'id', isString, path, 'string'),
    name: req(v, 'name', isString, path, 'string'),
    aliases: req(v, 'aliases', isStringArray, path, 'string[]'),
    pattern: req(v, 'pattern', isPattern, path, ALL_PATTERNS.join('|')),
    primaryMuscles: req(v, 'primaryMuscles', isStringArray, path, 'string[]'),
    secondaryMuscles: req(v, 'secondaryMuscles', isStringArray, path, 'string[]'),
    equipment: req(v, 'equipment', isStringArray, path, 'string[]'),
    cues: req(v, 'cues', isStringArray, path, 'string[]'),
    commonFaults: req(v, 'commonFaults', isStringArray, path, 'string[]'),
    tempoGuidance: opt(v, 'tempoGuidance', isString, path, 'string'),
    unilateral: req(v, 'unilateral', isBoolean, path, 'boolean'),
    substitutions: req(v, 'substitutions', isStringArray, path, 'string[]'),
  };
  if (!/^[a-z0-9-]+$/.test(ex.id)) throw new ValidationError(`${path}.id`, `id "${ex.id}" is not kebab-case`);
  if (ex.cues.length < 2) throw new ValidationError(`${path}.cues`, 'at least 2 cues required');
  if (ex.commonFaults.length < 2) throw new ValidationError(`${path}.commonFaults`, 'at least 2 common faults required');
  return ex;
}

/** Cross-file integrity: every substitution id must resolve to a known exercise. */
export function assertSubstitutionsResolve(exercises: Exercise[]): void {
  const ids = new Set(exercises.map((e) => e.id));
  for (const ex of exercises) {
    for (const sub of ex.substitutions) {
      if (!ids.has(sub)) {
        throw new ValidationError(`exercise.${ex.id}.substitutions`, `unknown exercise id "${sub}"`);
      }
    }
  }
}

/** Preset user programs (recomp 12S) ship as full workouts in seed form. */
export interface RawProgramPreset {
  name: string;
  goal: ProtocolTemplate['goal'];
  daysPerWeek: number;
  sourceTemplateSlug: string;
  workouts: RawSeedWorkout[];
}

export function validateProgramPreset(v: unknown, path = 'preset'): RawProgramPreset {
  if (!isObject(v)) throw new ValidationError(path, 'expected preset object');
  const workouts = v.workouts;
  if (!Array.isArray(workouts) || workouts.length === 0) throw new ValidationError(`${path}.workouts`, 'expected non-empty array');
  return {
    name: req(v, 'name', isString, path, 'string'),
    goal: req(v, 'goal', isOneOf(GOALS), path, GOALS.join('|')),
    daysPerWeek: req(v, 'daysPerWeek', isNumber, path, 'number'),
    sourceTemplateSlug: req(v, 'sourceTemplateSlug', isString, path, 'string'),
    workouts: workouts.map((w, i) => validateSeedWorkout(w, `${path}.workouts[${i}]`)),
  };
}
