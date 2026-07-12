import { Link, useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';

export function ProgramsPage() {
  const repos = useRepos();
  const navigate = useNavigate();
  const { data: programs } = useLoad(() => repos.programs.list());

  return (
    <div className="px-4 pt-8">
      <h1 className="font-display font-bold text-4xl uppercase tracking-wide mb-6">{t.nav.programs}</h1>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <Link to="/programs/quiz" className="card p-4 active:bg-raised">
          <p className="font-display text-xl font-semibold leading-tight">{t.picker.title}</p>
          <p className="text-ink-faint text-xs mt-1">{t.picker.subtitle}</p>
        </Link>
        <Link to="/programs/library" className="card p-4 active:bg-raised">
          <p className="font-display text-xl font-semibold leading-tight">{t.picker.library}</p>
          <p className="text-ink-faint text-xs mt-1">{t.picker.skipQuiz}</p>
        </Link>
      </div>

      <h2 className="text-ink-muted text-xs uppercase tracking-widest mb-3">{t.builder.myPrograms}</h2>
      {!programs || programs.length === 0 ? (
        <p className="text-ink-faint text-sm">{t.common.empty}</p>
      ) : (
        <ul className="space-y-2">
          {programs.map((p) => (
            <li key={p.id}>
              <button
                className="card p-4 w-full text-left active:bg-raised"
                onClick={() => navigate(`/programs/${p.id}`)}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-xl font-semibold">{p.name}</span>
                  <span className="text-ink-faint text-xs">{p.daysPerWeek} zile/sapt</span>
                </div>
                <p className="text-ink-muted text-sm mt-0.5">
                  {t.goals[p.goal]} · {p.workouts.length} antrenamente
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
