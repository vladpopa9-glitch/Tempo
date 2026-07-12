import { db } from '@/db/schema';
import type {
  Exercise,
  Measurement,
  MeasurementKind,
  NutritionDay,
  ProtocolTemplate,
  SessionLog,
  SetLog,
  Settings,
  UserProgram,
} from '@/types';
import { DEFAULT_SETTINGS } from '@/types';
import type { PersistedActiveSession } from '@/engine/machine';
import type {
  ExerciseFilter,
  ExerciseRepository,
  MeasurementRepository,
  NutritionRepository,
  ProgramRepository,
  ProtocolRepository,
  Repositories,
  SessionRepository,
  SettingsRepository,
} from './interfaces';

const protocols: ProtocolRepository = {
  list: () => db.protocolTemplates.toArray().then((a) => a.sort((x, y) => x.name.localeCompare(y.name))),
  getBySlug: (slug) => db.protocolTemplates.where('slug').equals(slug).first(),
  get: (id) => db.protocolTemplates.get(id),
  replaceAll: async (templates: ProtocolTemplate[]) => {
    await db.transaction('rw', db.protocolTemplates, async () => {
      await db.protocolTemplates.clear();
      await db.protocolTemplates.bulkPut(templates);
    });
  },
  count: () => db.protocolTemplates.count(),
};

const programs: ProgramRepository = {
  list: () => db.userPrograms.orderBy('createdAt').reverse().toArray(),
  get: (id) => db.userPrograms.get(id),
  create: async (p: UserProgram) => {
    await db.userPrograms.put(p);
  },
  update: async (p: UserProgram) => {
    await db.userPrograms.put(p);
  },
  remove: (id) => db.userPrograms.delete(id),
};

function matchesFilter(ex: Exercise, f: ExerciseFilter): boolean {
  if (f.pattern && ex.pattern !== f.pattern) return false;
  if (f.unilateral !== undefined && ex.unilateral !== f.unilateral) return false;
  if (f.muscle && !ex.primaryMuscles.includes(f.muscle) && !ex.secondaryMuscles.includes(f.muscle)) return false;
  if (f.equipment && !ex.equipment.includes(f.equipment)) return false;
  if (f.query) {
    const q = f.query.toLowerCase();
    const hay = [ex.name, ...ex.aliases].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

const exercises: ExerciseRepository = {
  list: async (filter) => {
    const all = await db.exercises.orderBy('name').toArray();
    return filter ? all.filter((e) => matchesFilter(e, filter)) : all;
  },
  get: (id) => db.exercises.get(id),
  getMany: async (ids) => {
    const found = await db.exercises.bulkGet(ids);
    const map = new Map<string, Exercise>();
    found.forEach((e) => {
      if (e) map.set(e.id, e);
    });
    return map;
  },
  add: async (e: Exercise) => {
    await db.exercises.put(e);
  },
  update: async (e: Exercise) => {
    await db.exercises.put(e);
  },
  replaceSeed: async (seed: Exercise[]) => {
    await db.transaction('rw', db.exercises, async () => {
      // keep user-created exercises, refresh only the seeded set
      const custom = await db.exercises.filter((e) => e.isCustom === true).toArray();
      await db.exercises.clear();
      await db.exercises.bulkPut(seed);
      await db.exercises.bulkPut(custom);
    });
  },
  count: () => db.exercises.count(),
};

const sessions: SessionRepository = {
  getActive: () => db.activeSession.get('active'),
  saveActive: async (state: PersistedActiveSession) => {
    await db.activeSession.put(state);
  },
  clearActive: () => db.activeSession.delete('active'),
  addCompleted: async (session: SessionLog, sets: SetLog[]) => {
    await db.transaction('rw', db.sessionLogs, db.setLogs, async () => {
      await db.sessionLogs.put(session);
      await db.setLogs.bulkPut(sets);
    });
  },
  listSessions: (limit) => {
    const q = db.sessionLogs.orderBy('startedAt').reverse();
    return limit ? q.limit(limit).toArray() : q.toArray();
  },
  listSessionsForProgram: (programId) =>
    db.sessionLogs.where('programId').equals(programId).sortBy('startedAt'),
  setsForSession: (sessionId) => db.setLogs.where('sessionId').equals(sessionId).sortBy('completedAt'),
  setsForExercise: async (exerciseId, limit) => {
    const q = db.setLogs.where('[exerciseId+completedAt]').between([exerciseId, 0], [exerciseId, Infinity]).reverse();
    return limit ? q.limit(limit).toArray() : q.toArray();
  },
  lastExposure: async (workoutId, programId) => {
    const matches = await db.sessionLogs
      .where('workoutId')
      .equals(workoutId)
      .and((s) => s.programId === programId && s.status === 'completed')
      .toArray();
    const session = matches.sort((a, b) => b.startedAt - a.startedAt)[0];
    if (!session) return undefined;
    const sets = await db.setLogs.where('sessionId').equals(session.id).sortBy('completedAt');
    return { session, sets };
  },
  allSets: () => db.setLogs.orderBy('completedAt').toArray(),
  bestE1rm: async (exerciseId) => {
    const sets = await db.setLogs.where('exerciseId').equals(exerciseId).toArray();
    return sets.reduce((max, s) => Math.max(max, s.e1rm), 0);
  },
};

const measurements: MeasurementRepository = {
  list: async (kind?: MeasurementKind) => {
    if (kind) return db.measurements.where('kind').equals(kind).sortBy('date');
    return db.measurements.orderBy('date').toArray();
  },
  add: async (m: Measurement) => {
    await db.measurements.put(m);
  },
  remove: (id) => db.measurements.delete(id),
};

const settings: SettingsRepository = {
  get: async () => (await db.settings.get('settings')) ?? DEFAULT_SETTINGS,
  update: async (patch: Partial<Settings>) => {
    const current = (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
    const next = { ...current, ...patch, id: 'settings' as const };
    await db.settings.put(next);
    return next;
  },
};

const nutrition: NutritionRepository = {
  getDay: (dayKey) => db.nutritionDays.get(dayKey),
  saveDay: async (day: NutritionDay) => {
    await db.nutritionDays.put(day);
  },
};

export const dexieRepositories: Repositories = {
  protocols,
  programs,
  exercises,
  sessions,
  measurements,
  settings,
  nutrition,
};
