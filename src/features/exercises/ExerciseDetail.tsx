import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { MuscleMap } from './MuscleMap';
import { formatDate } from '@/lib/time';
import type { Exercise } from '@/types';

/** Minimal inline sparkline for the e1RM trend. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / span) * 26 - 2}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" className="w-full h-10" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="#F5A623" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ExerciseDetail() {
  const { id } = useParams<{ id: string }>();
  const repos = useRepos();
  const navigate = useNavigate();
  const { data } = useLoad(async () => {
    const exercise = await repos.exercises.get(id ?? '');
    if (!exercise) return undefined;
    const subs = await repos.exercises.getMany(exercise.substitutions);
    const history = await repos.sessions.setsForExercise(exercise.id, 30);
    return { exercise, subs, history };
  }, [id]);

  if (!data?.exercise) return null;
  const { exercise, subs, history } = data;
  const e1rmSeries = [...history].reverse().map((h) => h.e1rm);

  return (
    <div className="px-4 pt-8">
      <button className="btn-ghost -ml-4 mb-2" onClick={() => navigate(-1)}>
        ← {t.common.back}
      </button>
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide leading-tight">{exercise.name}</h1>
      <p className="text-ink-faint text-xs mt-1">
        {t.patterns[exercise.pattern]}
        {exercise.unilateral ? ` · ${t.exercises.unilateral}` : ''}
        {exercise.aliases.length > 0 ? ` · ${exercise.aliases.join(', ')}` : ''}
      </p>

      <div className="card p-4 mt-4">
        <p className="text-ink-muted text-xs uppercase tracking-widest mb-3">{t.exercises.muscles}</p>
        <MuscleMap primaryMuscles={exercise.primaryMuscles} secondaryMuscles={exercise.secondaryMuscles} />
        <p className="text-ink-faint text-xs mt-2">
          <span className="text-signal">●</span> {exercise.primaryMuscles.join(', ')}
          {exercise.secondaryMuscles.length > 0 ? (
            <>
              {'   '}
              <span className="text-signal-dim">●</span> {exercise.secondaryMuscles.join(', ')}
            </>
          ) : null}
        </p>
      </div>

      <Section title={t.exercises.cues}>
        <ul className="list-disc list-inside space-y-1 text-sm text-ink-muted">
          {exercise.cues.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </Section>

      <Section title={t.exercises.faults}>
        <ul className="list-disc list-inside space-y-1 text-sm text-ink-muted">
          {exercise.commonFaults.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </Section>

      {exercise.tempoGuidance ? (
        <Section title={t.exercises.tempoGuidance}>
          <p className="text-sm text-ink-muted">{exercise.tempoGuidance}</p>
        </Section>
      ) : null}

      {exercise.substitutions.length > 0 ? (
        <Section title={t.exercises.substitutions}>
          <div className="flex flex-wrap gap-2">
            {exercise.substitutions.map((sid) => {
              const sub: Exercise | undefined = subs.get(sid);
              return sub ? (
                <Link key={sid} to={`/exercises/${sid}`} className="chip">
                  {sub.name}
                </Link>
              ) : null;
            })}
          </div>
        </Section>
      ) : null}

      <Section title={t.exercises.history}>
        {history.length === 0 ? (
          <p className="text-ink-faint text-sm">{t.exercises.noHistory}</p>
        ) : (
          <>
            <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.exercises.e1rmTrend}</p>
            <Sparkline values={e1rmSeries} />
            <ul className="mt-3 space-y-1">
              {history.slice(0, 10).map((h) => (
                <li key={h.id} className="flex justify-between text-sm">
                  <span className="text-ink-muted">{formatDate(h.completedAt)}</span>
                  <span className="display-num">
                    {h.weightKg}kg × {h.reps}
                    {h.isPr ? <span className="text-signal ml-1">PR</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>
      <div className="h-8" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-4 mt-4">
      <p className="text-ink-muted text-xs uppercase tracking-widest mb-2">{title}</p>
      {children}
    </div>
  );
}
