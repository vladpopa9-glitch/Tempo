import { Link, useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { formatDate, formatDuration } from '@/lib/time';
import type { UserProgram, Workout } from '@/types';

/** Rotation: the workout with the fewest completed exposures, earliest in program order. */
export function pickNextWorkout(program: UserProgram, exposures: Map<string, number>): Workout | undefined {
  let best: Workout | undefined;
  let bestCount = Infinity;
  for (const w of program.workouts) {
    const c = exposures.get(w.id) ?? 0;
    if (c < bestCount) {
      best = w;
      bestCount = c;
    }
  }
  return best;
}

export function TodayPage() {
  const repos = useRepos();
  const navigate = useNavigate();

  const { data } = useLoad(async () => {
    const [active, programs, sessions] = await Promise.all([
      repos.sessions.getActive(),
      repos.programs.list(),
      repos.sessions.listSessions(30),
    ]);
    const program = programs[0];
    let next: Workout | undefined;
    let exposureCount = 0;
    if (program) {
      const progSessions = await repos.sessions.listSessionsForProgram(program.id);
      const exposures = new Map<string, number>();
      progSessions
        .filter((s) => s.status === 'completed')
        .forEach((s) => exposures.set(s.workoutId, (exposures.get(s.workoutId) ?? 0) + 1));
      next = pickNextWorkout(program, exposures);
      exposureCount = next ? (exposures.get(next.id) ?? 0) : 0;
    }
    return { active, program, next, exposureCount, lastSession: sessions[0] };
  });

  if (!data) return null;
  const { active, program, next, exposureCount, lastSession } = data;

  return (
    <div className="px-4 pt-8">
      <header className="flex items-start justify-between mb-8">
        <div>
          <h1 className="font-display font-bold text-4xl uppercase tracking-wide">{t.nav.today}</h1>
          <p className="text-ink-faint text-sm mt-1">{t.app.tagline}</p>
        </div>
        <Link to="/settings" className="btn-ghost" aria-label={t.settings.title}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
        </Link>
      </header>

      {active ? (
        <div className="card p-4 mb-6 border-signal">
          <p className="text-signal text-xs uppercase tracking-widest font-medium mb-1">{t.today.resumeSession}</p>
          <p className="font-display text-2xl font-semibold">{active.workoutName}</p>
          <button className="btn-primary w-full mt-4" onClick={() => navigate('/workout/active')}>
            {t.today.resumeCta}
          </button>
        </div>
      ) : null}

      {program && next ? (
        <div className="card p-4 mb-6">
          <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.today.nextWorkout}</p>
          <p className="font-display text-3xl font-semibold leading-tight">{next.name}</p>
          <p className="text-ink-muted text-sm mt-1">
            {program.name} · {exposureCount}/6 {t.today.exposuresDone}
          </p>
          {exposureCount >= 6 ? (
            <p className="text-signal text-sm mt-2">{t.today.sixExposuresHint}</p>
          ) : null}
          {!active ? (
            <button
              className="btn-primary w-full mt-4"
              onClick={() => navigate('/workout/active', { state: { programId: program.id, workoutId: next.id } })}
            >
              {t.workout.startSession}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="card p-6 mb-6 text-center">
          <p className="text-ink-muted mb-4">{t.today.noProgram}</p>
          <Link to="/programs/quiz" className="btn-primary inline-flex items-center">
            {t.today.pickProgram}
          </Link>
        </div>
      )}

      {lastSession ? (
        <div className="card p-4">
          <p className="text-ink-faint text-xs uppercase tracking-widest mb-2">{t.today.lastSession}</p>
          <div className="flex items-baseline justify-between">
            <span className="font-medium">{lastSession.workoutName}</span>
            <span className="text-ink-faint text-sm">{formatDate(lastSession.startedAt)}</span>
          </div>
          <div className="flex gap-6 mt-3">
            <div>
              <span className="display-num text-2xl">{lastSession.tonnageKg}</span>
              <span className="text-ink-faint text-xs ml-1">kg</span>
            </div>
            <div>
              <span className="display-num text-2xl">{formatDuration(lastSession.endedAt - lastSession.startedAt)}</span>
            </div>
            {lastSession.restDisciplineScore !== null ? (
              <div>
                <span className="display-num text-2xl">{lastSession.restDisciplineScore}%</span>
                <span className="text-ink-faint text-xs ml-1">{t.common.rest}</span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
