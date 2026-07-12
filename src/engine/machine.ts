import type { SessionStep, SetStep } from './compile';
import type { SetLog, WorkoutType } from '@/types';
import { e1rm } from '@/lib/e1rm';
import { newId } from '@/lib/id';

/**
 * The one state machine that drives every workout type. It is a pure
 * reducer over a compiled step list; every timing decision is based on
 * wall-clock timestamps passed in through events (never intervals), so the
 * session survives screen lock, app kill and clock display throttling.
 */

export type Phase = 'working' | 'resting' | 'paused' | 'summary';

export interface ActiveSessionState {
  programId: string;
  programName: string;
  workoutId: string;
  workoutName: string;
  workoutType: WorkoutType;
  steps: SessionStep[];
  /** Index of the current step (set step while working, pause step while resting). */
  stepIndex: number;
  phase: Phase;
  restEndsAt: number | null;
  restStartedAt: number | null;
  /** Original prescription of the running rest, for discipline scoring. */
  restPrescribedSeconds: number | null;
  alarmFired: boolean;
  pausedRemainingMs: number | null;
  startedAt: number;
  endedAt: number | null;
  logs: SetLog[];
  /** Rest actually taken before the upcoming set, captured when rest ends. */
  pendingActualRestSeconds: number | null;
  pendingPrescribedRestSeconds: number | null;
  /** Best e1RM per exercise at session start; updated as PRs land. */
  bestE1rms: Record<string, number>;
  sessionId: string;
}

export interface PersistedActiveSession extends ActiveSessionState {
  id: 'active';
}

export type SessionEvent =
  | { type: 'COMPLETE_SET'; weightKg: number; reps: number; now: number }
  | { type: 'START_NEXT_SET'; now: number }
  | { type: 'ADJUST_REST'; deltaSeconds: number }
  | { type: 'ALARM_FIRED' }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  | { type: 'ABANDON'; now: number };

export interface StartSessionInput {
  programId: string;
  programName: string;
  workoutId: string;
  workoutName: string;
  workoutType: WorkoutType;
  steps: SessionStep[];
  bestE1rms: Record<string, number>;
  now: number;
}

export function startSession(input: StartSessionInput): ActiveSessionState {
  if (input.steps.length === 0 || input.steps[0]!.kind !== 'set') {
    throw new Error('Session plan must start with a set step');
  }
  return {
    programId: input.programId,
    programName: input.programName,
    workoutId: input.workoutId,
    workoutName: input.workoutName,
    workoutType: input.workoutType,
    steps: input.steps,
    stepIndex: 0,
    phase: 'working',
    restEndsAt: null,
    restStartedAt: null,
    restPrescribedSeconds: null,
    alarmFired: false,
    pausedRemainingMs: null,
    startedAt: input.now,
    endedAt: null,
    logs: [],
    pendingActualRestSeconds: null,
    pendingPrescribedRestSeconds: null,
    bestE1rms: { ...input.bestE1rms },
    sessionId: newId('sess'),
  };
}

export function currentSetStep(state: ActiveSessionState): SetStep | null {
  const s = state.steps[state.stepIndex];
  return s && s.kind === 'set' ? s : null;
}

export function nextSetStep(state: ActiveSessionState): SetStep | null {
  for (let i = state.stepIndex + 1; i < state.steps.length; i++) {
    const s = state.steps[i]!;
    if (s.kind === 'set') return s;
  }
  return null;
}

export function restRemainingMs(state: ActiveSessionState, now: number): number {
  if (state.phase === 'paused' && state.pausedRemainingMs !== null) return state.pausedRemainingMs;
  if (state.restEndsAt === null) return 0;
  return state.restEndsAt - now;
}

/** Positive once the prescribed rest is exceeded. */
export function restOverrunMs(state: ActiveSessionState, now: number): number {
  return -restRemainingMs(state, now);
}

function completeSet(state: ActiveSessionState, weightKg: number, reps: number, now: number): ActiveSessionState {
  const step = currentSetStep(state);
  if (!step) return state;

  const estimated = e1rm(weightKg, reps);
  const best = state.bestE1rms[step.exerciseId] ?? 0;
  const isPr = estimated > 0 && estimated > best;

  const log: SetLog = {
    id: newId('set'),
    sessionId: state.sessionId,
    slotId: step.slotId,
    exerciseId: step.exerciseId,
    block: step.block,
    setNo: step.setNo,
    weightKg,
    reps,
    targetRepsMin: step.targetRepsMin,
    targetRepsMax: step.targetRepsMax,
    tempo: step.tempo,
    prescribedRestSeconds: state.pendingPrescribedRestSeconds ?? 0,
    actualRestSeconds: state.pendingActualRestSeconds ?? undefined,
    isPr,
    e1rm: estimated,
    completedAt: now,
  };

  const bestE1rms = isPr ? { ...state.bestE1rms, [step.exerciseId]: estimated } : state.bestE1rms;
  const logs = [...state.logs, log];
  const nextIndex = state.stepIndex + 1;
  const next = state.steps[nextIndex];

  if (!next) {
    return { ...state, logs, bestE1rms, stepIndex: nextIndex, phase: 'summary', endedAt: now, restEndsAt: null, restStartedAt: null, restPrescribedSeconds: null, pendingActualRestSeconds: null, pendingPrescribedRestSeconds: null };
  }
  if (next.kind === 'set') {
    return { ...state, logs, bestE1rms, stepIndex: nextIndex, phase: 'working', pendingActualRestSeconds: null, pendingPrescribedRestSeconds: null };
  }
  return {
    ...state,
    logs,
    bestE1rms,
    stepIndex: nextIndex,
    phase: 'resting',
    restStartedAt: now,
    restEndsAt: now + next.seconds * 1000,
    restPrescribedSeconds: next.seconds,
    alarmFired: false,
    pendingActualRestSeconds: null,
    pendingPrescribedRestSeconds: null,
  };
}

function startNextSet(state: ActiveSessionState, now: number): ActiveSessionState {
  const step = state.steps[state.stepIndex];
  if (!step || step.kind === 'set') return state;
  const actualRest = state.restStartedAt !== null ? Math.round((now - state.restStartedAt) / 1000) : null;
  const nextIndex = state.stepIndex + 1;
  const next = state.steps[nextIndex];
  if (!next || next.kind !== 'set') {
    // finalize() guarantees a set follows every pause; guard for corrupt state
    return { ...state, phase: 'summary', endedAt: now };
  }
  return {
    ...state,
    stepIndex: nextIndex,
    phase: 'working',
    restEndsAt: null,
    restStartedAt: null,
    restPrescribedSeconds: null,
    alarmFired: false,
    pendingActualRestSeconds: actualRest,
    pendingPrescribedRestSeconds: state.restPrescribedSeconds,
  };
}

export function reduce(state: ActiveSessionState, event: SessionEvent): ActiveSessionState {
  switch (event.type) {
    case 'COMPLETE_SET':
      if (state.phase !== 'working') return state;
      return completeSet(state, event.weightKg, event.reps, event.now);
    case 'START_NEXT_SET':
      if (state.phase !== 'resting') return state;
      return startNextSet(state, event.now);
    case 'ADJUST_REST':
      if (state.phase !== 'resting' || state.restEndsAt === null) return state;
      return { ...state, restEndsAt: state.restEndsAt + event.deltaSeconds * 1000, alarmFired: false };
    case 'ALARM_FIRED':
      return { ...state, alarmFired: true };
    case 'PAUSE': {
      if (state.phase === 'paused' || state.phase === 'summary') return state;
      const remaining = state.restEndsAt !== null ? state.restEndsAt - event.now : null;
      return { ...state, phase: 'paused', pausedRemainingMs: remaining };
    }
    case 'RESUME': {
      if (state.phase !== 'paused') return state;
      if (state.pausedRemainingMs !== null && state.restEndsAt !== null) {
        return {
          ...state,
          phase: 'resting',
          restEndsAt: event.now + state.pausedRemainingMs,
          // keep restStartedAt so actual-rest accounting spans the pause
          pausedRemainingMs: null,
        };
      }
      return { ...state, phase: 'working', pausedRemainingMs: null };
    }
    case 'ABANDON':
      return { ...state, phase: 'summary', endedAt: event.now };
    default:
      return state;
  }
}

export interface SessionSummary {
  tonnageKg: number;
  totalSets: number;
  durationMs: number;
  prCount: number;
  /** % of rests within prescription + 10s; null when no rest was measured. */
  restDisciplineScore: number | null;
}

export function summarize(state: ActiveSessionState, now: number): SessionSummary {
  const tonnageKg = state.logs.reduce((t, l) => t + l.weightKg * l.reps, 0);
  const measured = state.logs.filter((l) => l.actualRestSeconds !== undefined && l.prescribedRestSeconds > 0);
  const disciplined = measured.filter((l) => l.actualRestSeconds! <= l.prescribedRestSeconds + 10);
  return {
    tonnageKg: Math.round(tonnageKg),
    totalSets: state.logs.length,
    durationMs: (state.endedAt ?? now) - state.startedAt,
    prCount: state.logs.filter((l) => l.isPr).length,
    restDisciplineScore: measured.length === 0 ? null : Math.round((disciplined.length / measured.length) * 100),
  };
}
