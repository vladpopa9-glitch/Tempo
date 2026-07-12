import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { ALL_PATTERNS, type Pattern } from '@/types';

export function ExercisesPage() {
  const repos = useRepos();
  const [query, setQuery] = useState('');
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [unilateralOnly, setUnilateralOnly] = useState(false);

  const { data: exercises } = useLoad(
    () =>
      repos.exercises.list({
        query: query || undefined,
        pattern: pattern ?? undefined,
        unilateral: unilateralOnly ? true : undefined,
      }),
    [query, pattern, unilateralOnly],
  );

  return (
    <div className="px-4 pt-8">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display font-bold text-4xl uppercase tracking-wide">{t.nav.exercises}</h1>
        <Link to="/exercises/new" className="btn-secondary text-sm flex items-center">
          + {t.exercises.addCustom}
        </Link>
      </div>

      <input
        className="field mb-3"
        placeholder={t.exercises.searchPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 mb-2">
        <button className="chip shrink-0" data-on={pattern === null} onClick={() => setPattern(null)}>
          {t.common.all}
        </button>
        {ALL_PATTERNS.map((p) => (
          <button key={p} className="chip shrink-0" data-on={pattern === p} onClick={() => setPattern(p === pattern ? null : p)}>
            {t.patterns[p]}
          </button>
        ))}
      </div>
      <button className="chip mb-4" data-on={unilateralOnly} onClick={() => setUnilateralOnly(!unilateralOnly)}>
        {t.exercises.unilateral}
      </button>

      <ul>
        {exercises?.map((e) => (
          <li key={e.id}>
            <Link to={`/exercises/${e.id}`} className="flex items-center justify-between py-3 border-b border-edge/50 min-h-touch active:bg-raised">
              <div>
                <p className="font-medium">{e.name}</p>
                <p className="text-ink-faint text-xs">
                  {t.patterns[e.pattern]}
                  {e.isCustom ? ' · custom' : ''}
                </p>
              </div>
              <span className="text-ink-faint">›</span>
            </Link>
          </li>
        ))}
      </ul>
      {exercises && exercises.length === 0 ? <p className="text-ink-faint text-sm mt-6">{t.common.empty}</p> : null}
      <div className="h-8" />
    </div>
  );
}
