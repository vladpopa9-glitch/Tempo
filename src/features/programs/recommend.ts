import type { Goal, Level, ProtocolTemplate } from '@/types';

/**
 * Picker scoring: exact goal match is mandatory (recomp additionally
 * accepts fat_loss protocols as secondary options); then days/level fit.
 */
export function recommendTemplates(
  templates: ProtocolTemplate[],
  goal: Goal,
  days: number,
  level: Level,
): ProtocolTemplate[] {
  const scored = templates
    .map((tpl) => {
      let score = 0;
      if (tpl.goal === goal) score += 100;
      else if (goal === 'recomp' && tpl.goal === 'fat_loss') score += 40;
      else if (goal === 'fat_loss' && tpl.goal === 'recomp') score += 40;
      else return null;
      if (tpl.daysPerWeek.includes(days)) score += 30;
      else score -= Math.min(...tpl.daysPerWeek.map((d) => Math.abs(d - days))) * 5;
      if (tpl.level === level) score += 20;
      else if (tpl.level === 'advanced' && level === 'intermediate') score -= 25;
      return { tpl, score };
    })
    .filter((x): x is { tpl: ProtocolTemplate; score: number } => x !== null)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.tpl);
}
