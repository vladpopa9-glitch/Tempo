import Dexie, { type EntityTable } from 'dexie';
import type {
  Exercise,
  Measurement,
  NutritionDay,
  ProtocolTemplate,
  SessionLog,
  SetLog,
  Settings,
  UserProgram,
} from '@/types';
import type { PersistedActiveSession } from '@/engine/machine';

export class TempoDB extends Dexie {
  protocolTemplates!: EntityTable<ProtocolTemplate, 'id'>;
  userPrograms!: EntityTable<UserProgram, 'id'>;
  exercises!: EntityTable<Exercise, 'id'>;
  sessionLogs!: EntityTable<SessionLog, 'id'>;
  setLogs!: EntityTable<SetLog, 'id'>;
  measurements!: EntityTable<Measurement, 'id'>;
  activeSession!: EntityTable<PersistedActiveSession, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  nutritionDays!: EntityTable<NutritionDay, 'id'>;

  constructor() {
    super('tempo');
    this.version(1).stores({
      protocolTemplates: 'id, slug, goal, level',
      userPrograms: 'id, goal, createdBy, createdAt',
      exercises: 'id, pattern, name',
      sessionLogs: 'id, programId, workoutId, startedAt',
      setLogs: 'id, sessionId, exerciseId, completedAt, [exerciseId+completedAt]',
      measurements: 'id, kind, date, [kind+date]',
      activeSession: 'id',
      settings: 'id',
      nutritionDays: 'id',
    });
  }
}

export const db = new TempoDB();
