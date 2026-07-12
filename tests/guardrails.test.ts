import { describe, expect, it } from 'vitest';
import { checkProgram, checkWorkout } from '@/engine/guardrails';
import type { Exercise, Pattern, UserProgram, Workout } from '@/types';

function ex(id: string, pattern: Pattern): Exercise {
  return {
    id,
    name: id,
    aliases: [],
    pattern,
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: [],
    cues: ['a', 'b'],
    commonFaults: ['a', 'b'],
    unilateral: false,
    substitutions: [],
  };
}

const exMap = new Map<string, Exercise>([
  ['squat', ex('squat', 'squat')],
  ['rdl', ex('rdl', 'hinge')],
  ['bench', ex('bench', 'push_h')],
  ['press', ex('press', 'push_v')],
  ['row', ex('row', 'pull_h')],
]);

function w(slots: Partial<Workout['slots'][number]>[], type: Workout['type'] = 'standard'): Workout {
  return {
    id: 'w1',
    name: 'test',
    type,
    slots: slots.map((s, i) => ({
      id: `s${i}`,
      order: i,
      block: 'A1',
      exerciseId: 'squat',
      sets: 3,
      repRangeMin: 8,
      repRangeMax: 12,
      tempo: '4010',
      restSeconds: 60,
      ...s,
    })),
  };
}

describe('guardrails', () => {
  it('flags a long-rest outlier in a GBC workout with the WHY', () => {
    const workout = w([
      { block: 'A1', restSeconds: 180 },
      { block: 'A2', exerciseId: 'rdl', restSeconds: 60 },
      { block: 'B1', exerciseId: 'bench', restSeconds: 60 },
      { block: 'B2', exerciseId: 'row', restSeconds: 60 },
    ]);
    const warnings = checkWorkout(workout, 'gbc', exMap).filter((x) => x.id.startsWith('rest-'));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.message).toContain('lactat');
  });

  it('does not flag long rests on strength methods', () => {
    expect(checkWorkout(w([{ block: 'A1', restSeconds: 180 }]), 'wave', exMap)).toHaveLength(0);
  });

  it('does not flag a strength phase inside a mixed program (all rests long by design)', () => {
    const workout = w([
      { block: 'A1', restSeconds: 100 },
      { block: 'A2', exerciseId: 'rdl', restSeconds: 100 },
      { block: 'B1', exerciseId: 'bench', restSeconds: 120 },
    ]);
    expect(checkWorkout(workout, 'gbc', exMap).filter((x) => x.id.startsWith('rest-'))).toHaveLength(0);
  });

  it('does not flag prescribed between-round rests in tri/giant sets', () => {
    const workout = w(
      [
        { block: 'A1', restSeconds: 10 },
        { block: 'A2', exerciseId: 'rdl', restSeconds: 10 },
        { block: 'A3', exerciseId: 'bench', restSeconds: 180 },
      ],
      'tri_set',
    );
    expect(checkWorkout(workout, '6-12-25', exMap).filter((x) => x.id.startsWith('rest-'))).toHaveLength(0);
  });

  it('flags two pushes paired as A1/A2', () => {
    const workout = w([
      { block: 'A1', exerciseId: 'bench' },
      { block: 'A2', exerciseId: 'press' },
    ]);
    const warnings = checkWorkout(workout, 'wave', exMap);
    expect(warnings.some((x) => x.id.startsWith('pair-'))).toBe(true);
  });

  it('accepts a genuine antagonist pair', () => {
    const workout = w([
      { block: 'A1', exerciseId: 'bench' },
      { block: 'A2', exerciseId: 'row' },
    ]);
    expect(checkWorkout(workout, 'wave', exMap).filter((x) => x.id.startsWith('pair-'))).toHaveLength(0);
  });

  it('flags a program with pushing but zero pulling', () => {
    const program: UserProgram = {
      id: 'p1',
      name: 'test',
      goal: 'strength',
      daysPerWeek: 3,
      createdBy: 'custom',
      createdAt: 0,
      workouts: [w([{ block: 'A1', exerciseId: 'bench' }, { block: 'B1', exerciseId: 'squat' }, { block: 'B2', exerciseId: 'rdl' }])],
    };
    const warnings = checkProgram(program, exMap);
    expect(warnings.some((x) => x.id === 'no-pull')).toBe(true);
  });

  it('warnings never block: they are plain data', () => {
    const workout = w([
      { block: 'A1', restSeconds: 300 },
      { block: 'A2', exerciseId: 'rdl', restSeconds: 60 },
      { block: 'B1', exerciseId: 'row', restSeconds: 45 },
    ]);
    const warnings = checkWorkout(workout, 'gbc', exMap);
    expect(warnings[0]).toHaveProperty('message');
    expect(warnings[0]).toHaveProperty('title');
  });
});
