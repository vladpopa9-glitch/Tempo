import { describe, expect, it } from 'vitest';
import { filterSwapCandidates } from '@/features/programs/swapFilter';
import type { Exercise, Pattern } from '@/types';

function ex(id: string, pattern: Pattern, substitutions: string[] = [], name = id): Exercise {
  return {
    id,
    name,
    aliases: [],
    pattern,
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: [],
    cues: ['a', 'b'],
    commonFaults: ['a', 'b'],
    unilateral: false,
    substitutions,
  };
}

const all: Exercise[] = [
  ex('back-squat', 'squat', ['front-squat', 'goblet-squat']),
  ex('front-squat', 'squat'),
  ex('goblet-squat', 'squat'),
  ex('leg-press', 'squat'),
  ex('romanian-deadlift', 'hinge'),
  ex('bench-press', 'push_h'),
];

describe('swap filtering', () => {
  const current = all[0]!;

  it('pins the substitution list on top, in order', () => {
    const { pinned } = filterSwapCandidates(current, all, '', true);
    expect(pinned.map((e) => e.id)).toEqual(['front-squat', 'goblet-squat']);
  });

  it('pattern-only mode keeps same-pattern exercises and excludes self + pinned', () => {
    const { rest } = filterSwapCandidates(current, all, '', true);
    expect(rest.map((e) => e.id)).toEqual(['leg-press']);
  });

  it('all mode includes cross-pattern candidates', () => {
    const { rest } = filterSwapCandidates(current, all, '', false);
    expect(rest.map((e) => e.id)).toEqual(['leg-press', 'romanian-deadlift', 'bench-press']);
  });

  it('query filters both pinned and rest', () => {
    const { pinned, rest } = filterSwapCandidates(current, all, 'goblet', true);
    expect(pinned.map((e) => e.id)).toEqual(['goblet-squat']);
    expect(rest).toEqual([]);
  });

  it('missing substitution ids are skipped gracefully', () => {
    const withDangling = ex('x', 'squat', ['nope', 'front-squat']);
    const { pinned } = filterSwapCandidates(withDangling, all, '', true);
    expect(pinned.map((e) => e.id)).toEqual(['front-squat']);
  });
});
