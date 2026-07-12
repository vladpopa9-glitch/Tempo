import { describe, expect, it } from 'vitest';
import {
  buildWorkouts,
  loadExerciseSeeds,
  loadProgramPresets,
  loadProtocolSeeds,
  materializeTemplate,
  resolveExerciseRef,
} from '@/data/seed';
import { t } from '@/i18n/ro';
import type { Pattern } from '@/types';

const EXPECTED_DISTRIBUTION: Record<Pattern, number> = {
  squat: 12,
  hinge: 12,
  lunge: 8,
  push_h: 12,
  push_v: 8,
  pull_h: 12,
  pull_v: 8,
  carry: 4,
  core: 12,
  explosive: 8,
  isolation_arm: 8,
  isolation_shoulder: 8,
  isolation_leg: 8,
};

describe('exercise encyclopedia seed', () => {
  const exercises = loadExerciseSeeds();

  it('contains 120 validated exercises with the spec distribution', () => {
    expect(exercises).toHaveLength(120);
    const counts = new Map<string, number>();
    for (const e of exercises) counts.set(e.pattern, (counts.get(e.pattern) ?? 0) + 1);
    for (const [pattern, expected] of Object.entries(EXPECTED_DISTRIBUTION)) {
      expect(counts.get(pattern), pattern).toBe(expected);
    }
  });

  it('every substitution id resolves (loadExerciseSeeds throws otherwise)', () => {
    for (const e of exercises) {
      expect(e.substitutions.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('has no diacritics in any text field', () => {
    const text = JSON.stringify(exercises);
    expect(/[ăâîșțĂÂÎȘȚ]/.test(text)).toBe(false);
  });
});

describe('protocol seeds', () => {
  const exercises = loadExerciseSeeds();
  const protocols = loadProtocolSeeds();

  it('loads all 8 templates', () => {
    expect(protocols).toHaveLength(8);
    expect(new Set(protocols.map((p) => p.slug))).toEqual(
      new Set([
        'gbc-classic',
        'gvt-10x10',
        'six-twelve-twentyfive',
        'wave-753',
        'cluster-5x5',
        'one-six-contrast',
        'strength-speed-contrast',
        'recomp-12s',
      ]),
    );
  });

  it('every exercise used in Appendix A exists in the encyclopedia', () => {
    for (const p of protocols) {
      for (const w of p.sampleWorkouts) {
        for (const s of w.slots) {
          expect(resolveExerciseRef(s.exercise, exercises), `${p.slug}/${w.name}/${s.block}: ${s.exercise}`).toBeDefined();
        }
      }
    }
  });

  it('materializes templates with resolved exercise ids', () => {
    for (const p of protocols) {
      const tpl = materializeTemplate(p, exercises);
      const ids = new Set(exercises.map((e) => e.id));
      for (const w of tpl.sampleWorkouts) {
        for (const s of w.slots) expect(ids.has(s.exerciseId)).toBe(true);
      }
    }
  });
});

describe('recomp 12S presets', () => {
  const exercises = loadExerciseSeeds();
  const presets = loadProgramPresets();

  it('ships both variants complete', () => {
    expect(presets).toHaveLength(2);
    const fourDay = presets.find((p) => p.daysPerWeek === 4);
    const threeDay = presets.find((p) => p.daysPerWeek === 3);
    expect(fourDay?.workouts).toHaveLength(16); // 4 phases x 4 workouts
    expect(threeDay?.workouts).toHaveLength(6); // 3 phases x 2 workouts
    expect(fourDay?.sourceTemplateSlug).toBe('recomp-12s');
  });

  it('every preset slot resolves and builds runnable workouts', () => {
    for (const preset of presets) {
      const workouts = buildWorkouts(preset.workouts, exercises, preset.name);
      for (const w of workouts) {
        expect(w.slots.length).toBeGreaterThan(0);
        for (const s of w.slots) expect(s.exerciseId).toBeTruthy();
      }
    }
  });
});

describe('legal constraint', () => {
  it('no trademarked names anywhere in seed data or UI strings', () => {
    const corpus = [
      JSON.stringify(loadExerciseSeeds()),
      JSON.stringify(loadProtocolSeeds()),
      JSON.stringify(loadProgramPresets()),
      JSON.stringify(t),
    ]
      .join(' ')
      .toLowerCase();
    expect(corpus.includes('poliquin')).toBe(false);
    expect(corpus.includes('strength sensei')).toBe(false);
  });
});
