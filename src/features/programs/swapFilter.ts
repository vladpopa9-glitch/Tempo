import type { Exercise } from '@/types';

export interface SwapCandidates {
  /** The slot's substitution list, pinned on top, in substitution order. */
  pinned: Exercise[];
  /** Everything else, pattern-filtered when patternOnly. */
  rest: Exercise[];
}

function matchesQuery(e: Exercise, q: string): boolean {
  return q === '' || `${e.name} ${e.aliases.join(' ')}`.toLowerCase().includes(q);
}

export function filterSwapCandidates(
  current: Exercise,
  all: Exercise[],
  query: string,
  patternOnly: boolean,
): SwapCandidates {
  const q = query.trim().toLowerCase();
  const byId = new Map(all.map((e) => [e.id, e]));
  const pinned = current.substitutions
    .map((id) => byId.get(id))
    .filter((e): e is Exercise => !!e && matchesQuery(e, q));
  const pinnedIds = new Set(pinned.map((e) => e.id));
  const rest = all.filter(
    (e) =>
      e.id !== current.id &&
      !pinnedIds.has(e.id) &&
      (!patternOnly || e.pattern === current.pattern) &&
      matchesQuery(e, q),
  );
  return { pinned, rest };
}
