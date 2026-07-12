import { useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import type { Exercise } from '@/types';
import { filterSwapCandidates } from './swapFilter';

/**
 * Swap picker: encyclopedia pre-filtered to the slot's movement pattern,
 * with the slot's substitution list pinned on top. Sets/tempo/rest stay.
 */
export function SwapSheet({
  open,
  onClose,
  currentExerciseId,
  onSwap,
}: {
  open: boolean;
  onClose: () => void;
  currentExerciseId: string;
  onSwap: (exercise: Exercise) => void;
}) {
  const repos = useRepos();
  const [query, setQuery] = useState('');
  const [patternOnly, setPatternOnly] = useState(true);

  const { data } = useLoad(async () => {
    if (!currentExerciseId) return undefined;
    const current = await repos.exercises.get(currentExerciseId);
    const all = await repos.exercises.list();
    return { current, all };
  }, [currentExerciseId, open]);

  const current = data?.current;
  const { pinned, rest } = current
    ? filterSwapCandidates(current, data?.all ?? [], query, patternOnly)
    : { pinned: [], rest: [] };

  return (
    <Sheet open={open} onClose={onClose} title={t.builder.swapTitle}>
      <p className="text-ink-faint text-xs mb-3">{t.builder.swapKeeps}</p>
      <input
        className="field mb-3"
        placeholder={t.exercises.searchPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="flex gap-2 mb-4">
        <button className="chip" data-on={patternOnly} onClick={() => setPatternOnly(true)}>
          {t.builder.samePattern} {current ? `(${t.patterns[current.pattern]})` : ''}
        </button>
        <button className="chip" data-on={!patternOnly} onClick={() => setPatternOnly(false)}>
          {t.common.all}
        </button>
      </div>

      {pinned.length > 0 ? (
        <>
          <p className="text-signal text-xs uppercase tracking-widest mb-2">{t.builder.pinnedSubs}</p>
          <ul className="mb-4">
            {pinned.map((e) => (
              <ExerciseRow key={e.id} exercise={e} onPick={() => onSwap(e)} pinned />
            ))}
          </ul>
        </>
      ) : null}
      <ul>
        {rest.map((e) => (
          <ExerciseRow key={e.id} exercise={e} onPick={() => onSwap(e)} />
        ))}
      </ul>
    </Sheet>
  );
}

function ExerciseRow({ exercise, onPick, pinned }: { exercise: Exercise; onPick: () => void; pinned?: boolean }) {
  return (
    <li>
      <button
        className={`w-full text-left py-3 px-3 rounded-lg flex items-center justify-between active:bg-card min-h-touch ${
          pinned ? 'border border-signal-dim/50 mb-1' : 'border-b border-edge/50'
        }`}
        onClick={onPick}
      >
        <div>
          <p className="font-medium">{exercise.name}</p>
          <p className="text-ink-faint text-xs">{t.patterns[exercise.pattern]}</p>
        </div>
        <span className="text-signal font-display uppercase text-sm">{t.builder.swap}</span>
      </button>
    </li>
  );
}
