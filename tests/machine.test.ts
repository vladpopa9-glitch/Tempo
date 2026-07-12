import { describe, expect, it } from 'vitest';
import { compileWorkout } from '@/engine/compile';
import {
  currentSetStep,
  reduce,
  restOverrunMs,
  restRemainingMs,
  startSession,
  summarize,
  type ActiveSessionState,
} from '@/engine/machine';
import type { Workout } from '@/types';

const T0 = 1_700_000_000_000;

const gbcWorkout: Workout = {
  id: 'w1',
  name: 'GBC A',
  type: 'standard',
  slots: [
    { id: 's1', order: 0, block: 'A1', exerciseId: 'back-squat', sets: 2, repRangeMin: 10, repRangeMax: 12, tempo: '4010', restSeconds: 60 },
    { id: 's2', order: 1, block: 'A2', exerciseId: 'chin-up-supinated', sets: 2, repRangeMin: 10, repRangeMax: 12, tempo: '4010', restSeconds: 60 },
  ],
};

function boot(bestE1rms: Record<string, number> = {}): ActiveSessionState {
  return startSession({
    programId: 'p1',
    programName: 'Prog',
    workoutId: gbcWorkout.id,
    workoutName: gbcWorkout.name,
    workoutType: gbcWorkout.type,
    steps: compileWorkout(gbcWorkout),
    bestE1rms,
    now: T0,
  });
}

describe('session machine', () => {
  it('starts working on the first set', () => {
    const s = boot();
    expect(s.phase).toBe('working');
    expect(currentSetStep(s)?.block).toBe('A1');
  });

  it('completing a set starts a timestamp-based rest', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 + 40_000 });
    expect(s.phase).toBe('resting');
    expect(s.restEndsAt).toBe(T0 + 40_000 + 60_000);
    expect(restRemainingMs(s, T0 + 70_000)).toBe(30_000);
  });

  it('rest survives arbitrary clock gaps (screen lock / app kill)', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    // App killed and reopened 3 minutes later: remaining derives purely from endsAt.
    const rehydrated: ActiveSessionState = JSON.parse(JSON.stringify(s));
    expect(restRemainingMs(rehydrated, T0 + 180_000)).toBe(-120_000);
    expect(restOverrunMs(rehydrated, T0 + 180_000)).toBe(120_000);
  });

  it('logs actual rest on the following set, overrun included', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    // user starts next set 95s later instead of 60s
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 95_000 });
    expect(s.phase).toBe('working');
    expect(currentSetStep(s)?.block).toBe('A2');
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 60, reps: 12, now: T0 + 130_000 });
    const chinLog = s.logs[1]!;
    expect(chinLog.actualRestSeconds).toBe(95);
    expect(chinLog.prescribedRestSeconds).toBe(60);
  });

  it('ADJUST_REST shifts the deadline', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    s = reduce(s, { type: 'ADJUST_REST', deltaSeconds: 15 });
    expect(s.restEndsAt).toBe(T0 + 75_000);
  });

  it('pause freezes remaining time; resume re-anchors it', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    s = reduce(s, { type: 'PAUSE', now: T0 + 20_000 });
    expect(restRemainingMs(s, T0 + 500_000)).toBe(40_000); // frozen
    s = reduce(s, { type: 'RESUME', now: T0 + 500_000 });
    expect(s.restEndsAt).toBe(T0 + 540_000);
  });

  it('walks the full session to summary and computes tonnage + discipline', () => {
    let s = boot();
    const now = { t: T0 };
    const completeAll = () => {
      let guard = 0;
      while (s.phase !== 'summary' && guard < 50) {
        guard++;
        if (s.phase === 'working') {
          s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: now.t });
        } else if (s.phase === 'resting') {
          now.t += 65_000; // 65s actual rest, within +10s of 60s prescription
          s = reduce(s, { type: 'START_NEXT_SET', now: now.t });
        }
      }
    };
    completeAll();
    expect(s.phase).toBe('summary');
    const sum = summarize(s, now.t);
    expect(sum.totalSets).toBe(4);
    expect(sum.tonnageKg).toBe(4 * 100 * 12);
    expect(sum.restDisciplineScore).toBe(100);
  });

  it('rest discipline drops when a rest exceeds prescription by more than 10s', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 90_000 }); // 90s vs 60s prescribed
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 60, reps: 12, now: T0 + 120_000 });
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 180_000 }); // 60s, clean
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 + 200_000 });
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 260_000 });
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 60, reps: 12, now: T0 + 280_000 });
    const sum = summarize(s, T0 + 280_000);
    expect(sum.restDisciplineScore).toBe(Math.round((2 / 3) * 100));
  });

  it('detects PRs against the session-start baseline and updates it', () => {
    let s = boot({ 'back-squat': 130 });
    // 100x12 -> e1RM 140 > 130 => PR
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    expect(s.logs[0]!.isPr).toBe(true);
    expect(s.bestE1rms['back-squat']).toBe(140);
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 60_000 });
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 50, reps: 10, now: T0 + 90_000 });
    expect(s.logs[1]!.isPr).toBe(true); // first chin-up entry beats baseline 0
    s = reduce(s, { type: 'START_NEXT_SET', now: T0 + 150_000 });
    // same squat weight again -> equal e1RM, not a PR
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 + 180_000 });
    expect(s.logs[2]!.isPr).toBe(false);
  });

  it('abandon ends the session keeping completed logs', () => {
    let s = boot();
    s = reduce(s, { type: 'COMPLETE_SET', weightKg: 100, reps: 12, now: T0 });
    s = reduce(s, { type: 'ABANDON', now: T0 + 10_000 });
    expect(s.phase).toBe('summary');
    expect(s.logs).toHaveLength(1);
  });
});
