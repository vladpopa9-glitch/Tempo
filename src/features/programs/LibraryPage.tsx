import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import type { Goal } from '@/types';

const GOALS: Goal[] = ['fat_loss', 'hypertrophy', 'strength', 'athleticism', 'recomp'];

export function LibraryPage() {
  const repos = useRepos();
  const { data: templates } = useLoad(() => repos.protocols.list());
  const [goal, setGoal] = useState<Goal | null>(null);

  const filtered = templates?.filter((tpl) => goal === null || tpl.goal === goal) ?? [];

  return (
    <div className="px-4 pt-8">
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide mb-4">{t.picker.library}</h1>
      <div className="flex flex-wrap gap-2 mb-6">
        <button className="chip" data-on={goal === null} onClick={() => setGoal(null)}>
          {t.common.all}
        </button>
        {GOALS.map((g) => (
          <button key={g} className="chip" data-on={goal === g} onClick={() => setGoal(g === goal ? null : g)}>
            {t.goals[g]}
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {filtered.map((tpl) => (
          <li key={tpl.id}>
            <Link to={`/programs/template/${tpl.slug}`} className="card p-4 block active:bg-raised">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-semibold leading-tight">{tpl.name}</span>
                <span className="text-ink-faint text-xs shrink-0 ml-2">{t.levels[tpl.level]}</span>
              </div>
              <p className="text-ink-faint text-xs mt-0.5">
                {t.goals[tpl.goal]} · {tpl.daysPerWeek.join('/')} zile/sapt · {t.picker.phase(tpl.phaseWeeks)}
              </p>
              <p className="text-ink-muted text-sm mt-2 line-clamp-2">{tpl.methodSummary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
