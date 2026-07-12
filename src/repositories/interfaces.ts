import type {
  Exercise,
  Measurement,
  MeasurementKind,
  NutritionDay,
  Pattern,
  ProtocolTemplate,
  SessionLog,
  SetLog,
  Settings,
  UserProgram,
} from '@/types';
import type { PersistedActiveSession } from '@/engine/machine';

/**
 * All data access goes through these interfaces. v1 backs them with Dexie;
 * a v2 sync backend only needs new implementations — features are untouched.
 */

export interface ProtocolRepository {
  list(): Promise<ProtocolTemplate[]>;
  getBySlug(slug: string): Promise<ProtocolTemplate | undefined>;
  get(id: string): Promise<ProtocolTemplate | undefined>;
  replaceAll(templates: ProtocolTemplate[]): Promise<void>;
  count(): Promise<number>;
}

export interface ProgramRepository {
  list(): Promise<UserProgram[]>;
  get(id: string): Promise<UserProgram | undefined>;
  create(program: UserProgram): Promise<void>;
  update(program: UserProgram): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface ExerciseFilter {
  query?: string;
  pattern?: Pattern;
  muscle?: string;
  equipment?: string;
  unilateral?: boolean;
}

export interface ExerciseRepository {
  list(filter?: ExerciseFilter): Promise<Exercise[]>;
  get(id: string): Promise<Exercise | undefined>;
  getMany(ids: string[]): Promise<Map<string, Exercise>>;
  add(exercise: Exercise): Promise<void>;
  update(exercise: Exercise): Promise<void>;
  replaceSeed(exercises: Exercise[]): Promise<void>;
  count(): Promise<number>;
}

export interface SessionRepository {
  getActive(): Promise<PersistedActiveSession | undefined>;
  saveActive(state: PersistedActiveSession): Promise<void>;
  clearActive(): Promise<void>;
  addCompleted(session: SessionLog, sets: SetLog[]): Promise<void>;
  listSessions(limit?: number): Promise<SessionLog[]>;
  listSessionsForProgram(programId: string): Promise<SessionLog[]>;
  setsForSession(sessionId: string): Promise<SetLog[]>;
  setsForExercise(exerciseId: string, limit?: number): Promise<SetLog[]>;
  lastExposure(workoutId: string, programId: string): Promise<{ session: SessionLog; sets: SetLog[] } | undefined>;
  allSets(): Promise<SetLog[]>;
  bestE1rm(exerciseId: string): Promise<number>;
}

export interface MeasurementRepository {
  list(kind?: MeasurementKind): Promise<Measurement[]>;
  add(m: Measurement): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  update(patch: Partial<Settings>): Promise<Settings>;
}

export interface NutritionRepository {
  getDay(dayKey: string): Promise<NutritionDay | undefined>;
  saveDay(day: NutritionDay): Promise<void>;
}

export interface Repositories {
  protocols: ProtocolRepository;
  programs: ProgramRepository;
  exercises: ExerciseRepository;
  sessions: SessionRepository;
  measurements: MeasurementRepository;
  settings: SettingsRepository;
  nutrition: NutritionRepository;
}
