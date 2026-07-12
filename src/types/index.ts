export type Goal = 'fat_loss' | 'hypertrophy' | 'strength' | 'athleticism' | 'recomp';
export type Level = 'intermediate' | 'advanced';
export type Pairing = 'antagonist' | 'tri_set' | 'giant_set' | 'station' | 'contrast';
export type WorkoutType = 'standard' | 'giant_set' | 'tri_set' | 'contrast' | 'wave' | 'cluster';
export type ProgramSource = 'template' | 'custom' | 'coach';

export type Pattern =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'push_h'
  | 'push_v'
  | 'pull_h'
  | 'pull_v'
  | 'carry'
  | 'core'
  | 'isolation_arm'
  | 'isolation_shoulder'
  | 'isolation_leg'
  | 'explosive';

export const ALL_PATTERNS: Pattern[] = [
  'squat', 'hinge', 'lunge', 'push_h', 'push_v', 'pull_h', 'pull_v',
  'carry', 'core', 'isolation_arm', 'isolation_shoulder', 'isolation_leg', 'explosive',
];

export interface ClusterScheme {
  repsPerCluster: number;
  intraRestSeconds: number;
}

export interface ExerciseSlot {
  id: string;
  order: number;
  block: string; // "A1", "A2", "B", "1".."6" for circuits
  exerciseId: string;
  sets: number;
  repRangeMin?: number;
  repRangeMax?: number;
  tempo: string; // "4010", "X", "3010/2010"...
  restSeconds: number;
  restSecondsBetweenRounds?: number;
  intensityNote?: string;
  waveScheme?: number[][]; // e.g. [[7,5,3],[7,5,3]] or [[1,6],[1,6],[1,6]]
  clusterScheme?: ClusterScheme;
}

export interface Workout {
  id: string;
  name: string;
  type: WorkoutType;
  slots: ExerciseSlot[];
}

export interface ProtocolParameters {
  repRange: string;
  tempoDefault: string;
  restSeconds: number;
  pairing: Pairing;
  progressionRule: string;
}

export interface ProtocolTemplate {
  id: string;
  slug: string;
  name: string;
  goal: Goal;
  level: Level;
  daysPerWeek: number[];
  phaseWeeks: number;
  methodSummary: string;
  parameters: ProtocolParameters;
  sampleWorkouts: Workout[];
}

export interface UserProgram {
  id: string;
  sourceTemplateId?: string;
  name: string;
  goal: Goal;
  daysPerWeek: number;
  createdBy: ProgramSource;
  workouts: Workout[];
  createdAt: number;
}

export interface Exercise {
  id: string;
  name: string;
  aliases: string[];
  pattern: Pattern;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  cues: string[];
  commonFaults: string[];
  tempoGuidance?: string;
  unilateral: boolean;
  substitutions: string[];
  isCustom?: boolean;
}

export type SessionStatus = 'completed' | 'abandoned';

export interface SetLog {
  id: string;
  sessionId: string;
  slotId: string;
  exerciseId: string;
  block: string;
  setNo: number;
  weightKg: number;
  reps: number;
  targetRepsMin?: number;
  targetRepsMax?: number;
  tempo: string;
  prescribedRestSeconds: number;
  actualRestSeconds?: number;
  rpe?: number;
  isPr: boolean;
  e1rm: number;
  completedAt: number;
}

export interface SessionLog {
  id: string;
  programId: string;
  programName: string;
  workoutId: string;
  workoutName: string;
  workoutType: WorkoutType;
  startedAt: number;
  endedAt: number;
  status: SessionStatus;
  tonnageKg: number;
  totalSets: number;
  restDisciplineScore: number | null; // % of rests within +10s of prescription
  prCount: number;
}

export type MeasurementKind = 'bodyweight' | 'waist';

export interface Measurement {
  id: string;
  kind: MeasurementKind;
  value: number; // kg or cm
  date: number;
}

export interface Settings {
  id: 'settings';
  units: 'kg' | 'lb';
  soundOn: boolean;
  vibrationOn: boolean;
  restAutoStart: boolean;
  nutritionEnabled: boolean;
  barWeightKg: number;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  units: 'kg',
  soundOn: true,
  vibrationOn: true,
  restAutoStart: true,
  nutritionEnabled: false,
  barWeightKg: 20,
};

/** Daily nutrition checklist entry (feature-flagged module). */
export interface NutritionDay {
  id: string; // yyyy-mm-dd
  meals: boolean[];
  waterMl: number;
  waterTargetMl: number;
  postWorkoutCarbs: boolean;
  fastLogged: boolean;
}
