import { useNavigate, useParams } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { loadExerciseSeeds, loadProgramPresets, presetToProgram } from '@/data/seed';
import { programFromTemplate } from './programUtils';
import { TempoDigits } from '@/components/TempoDigits';
import type { ExerciseSlot } from '@/types';

function slotReps(s: ExerciseSlot): string {
  if (s.waveScheme) return s.waveScheme.map((wv) => wv.join('/')).join(' + ');
  if (s.clusterScheme) return `${s.sets}×(${s.clusterScheme.repsPerCluster}×1)`;
  if (s.repRangeMin === undefined && s.repRangeMax === undefined) return `${s.sets}×`;
  const reps = s.repRangeMin === s.repRangeMax ? `${s.repRangeMin}` : `${s.repRangeMin ?? '?'}-${s.repRangeMax ?? '?'}`;
  return `${s.sets}×${reps}`;
}

/**
 * Template detail. For recomp-12s the sample workouts are empty by design —
 * the user picks the 4-day or 3-day full preset, hydrated from seed data.
 */
export function TemplateDetail() {
  const { slug } = useParams<{ slug: string }>();
  const repos = useRepos();
  const navigate = useNavigate();
  const { data: tpl } = useLoad(() => repos.protocols.getBySlug(slug ?? ''), [slug]);
  const { data: exMap } = useLoad(async () => {
    const ids = tpl?.sampleWorkouts.flatMap((w) => w.slots.map((s) => s.exerciseId)) ?? [];
    return repos.exercises.getMany(ids);
  }, [tpl?.id]);

  if (!tpl) return null;
  const isRecomp = tpl.slug === 'recomp-12s';

  async function start(daysVariant?: number) {
    if (!tpl) return;
    if (isRecomp) {
      const preset = loadProgramPresets().find((p) => p.daysPerWeek === daysVariant);
      if (!preset) return;
      const exercises = await repos.exercises.list();
      const pool = exercises.length > 0 ? exercises : loadExerciseSeeds();
      const program = presetToProgram(preset, pool);
      await repos.programs.create(program);
      navigate(`/programs/${program.id}`);
      return;
    }
    const program = programFromTemplate(tpl);
    await repos.programs.create(program);
    navigate(`/programs/${program.id}`);
  }

  return (
    <div className="px-4 pt-8">
      <button className="btn-ghost -ml-4 mb-2" onClick={() => navigate(-1)}>
        ← {t.common.back}
      </button>
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide leading-tight">{tpl.name}</h1>
      <p className="text-ink-faint text-xs mt-1">
        {t.goals[tpl.goal]} · {t.levels[tpl.level]} · {tpl.daysPerWeek.join('/')} zile/sapt ·{' '}
        {t.picker.phase(tpl.phaseWeeks)}
      </p>
      <p className="text-ink-muted text-sm mt-4">{tpl.methodSummary}</p>

      <div className="card p-4 mt-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.common.tempo}</p>
            <TempoDigits tempo={tpl.parameters.tempoDefault} />
          </div>
          <div className="text-right">
            <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.common.rest}</p>
            <p className="display-num text-4xl">
              {tpl.parameters.restSeconds}
              <span className="text-lg text-ink-muted">s</span>
            </p>
          </div>
        </div>
        <p className="text-ink-muted text-sm mt-3 border-t border-edge pt-3">{tpl.parameters.progressionRule}</p>
      </div>

      {isRecomp ? (
        <div className="mt-6 space-y-3">
          <p className="text-ink-muted text-sm">{t.picker.chooseVariant}</p>
          <button className="btn-primary w-full" onClick={() => void start(4)}>
            {t.picker.variant4}
          </button>
          <button className="btn-secondary w-full" onClick={() => void start(3)}>
            {t.picker.variant3}
          </button>
        </div>
      ) : (
        <>
          {tpl.sampleWorkouts.map((w) => (
            <div key={w.id} className="card p-4 mt-4">
              <div className="flex items-baseline justify-between mb-3">
                <span className="font-display text-xl font-semibold">{w.name}</span>
                <span className="text-ink-faint text-xs">{t.workoutTypes[w.type]}</span>
              </div>
              <table className="w-full text-sm">
                <tbody>
                  {w.slots.map((s) => (
                    <tr key={s.id} className="border-t border-edge/60">
                      <td className="py-2 pr-2 text-signal font-display font-semibold w-10">{s.block}</td>
                      <td className="py-2 pr-2">{exMap?.get(s.exerciseId)?.name ?? s.exerciseId}</td>
                      <td className="py-2 pr-2 text-right text-ink-muted whitespace-nowrap">{slotReps(s)}</td>
                      <td className="py-2 text-right text-ink-faint whitespace-nowrap w-20">
                        {s.tempo} · {s.restSeconds}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <button className="btn-primary w-full mt-6" onClick={() => void start()}>
            {t.picker.startAsIs}
          </button>
        </>
      )}
      <div className="h-8" />
    </div>
  );
}
