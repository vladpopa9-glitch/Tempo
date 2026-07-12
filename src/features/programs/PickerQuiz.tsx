import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import type { Goal, Level, ProtocolTemplate } from '@/types';
import { recommendTemplates } from './recommend';
import { programFromTemplate } from './programUtils';

const GOALS: Goal[] = ['fat_loss', 'hypertrophy', 'strength', 'athleticism', 'recomp'];
const DAYS = [2, 3, 4, 5];
const LEVELS: Level[] = ['intermediate', 'advanced'];

export function PickerQuiz() {
  const repos = useRepos();
  const navigate = useNavigate();
  const { data: templates } = useLoad(() => repos.protocols.list());

  const [goal, setGoal] = useState<Goal | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [level, setLevel] = useState<Level | null>(null);

  const done = goal !== null && days !== null && level !== null;
  const recommendations: ProtocolTemplate[] =
    done && templates ? recommendTemplates(templates, goal, days, level) : [];

  async function startProgram(tpl: ProtocolTemplate) {
    if (tpl.slug === 'recomp-12s') {
      navigate(`/programs/template/${tpl.slug}`);
      return;
    }
    const program = programFromTemplate(tpl, days ?? undefined);
    await repos.programs.create(program);
    navigate(`/programs/${program.id}`);
  }

  function Question<T extends string | number>({
    label,
    options,
    value,
    display,
    onPick,
  }: {
    label: string;
    options: T[];
    value: T | null;
    display: (v: T) => string;
    onPick: (v: T) => void;
  }) {
    return (
      <section className="mb-6">
        <h2 className="text-ink-muted text-sm mb-3">{label}</h2>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <button key={String(o)} className="chip" data-on={value === o} onClick={() => onPick(o)}>
              {display(o)}
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="px-4 pt-8">
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide mb-1">{t.picker.title}</h1>
      <p className="text-ink-faint text-sm mb-6">{t.picker.subtitle}</p>

      <Question label={t.picker.q1} options={GOALS} value={goal} display={(g) => t.goals[g]} onPick={setGoal} />
      <Question label={t.picker.q2} options={DAYS} value={days} display={(d) => t.picker.daysPerWeek(d)} onPick={setDays} />
      <Question label={t.picker.q3} options={LEVELS} value={level} display={(l) => t.levels[l]} onPick={setLevel} />

      {done ? (
        recommendations.length === 0 ? (
          <div className="card p-4 mt-4">
            <p className="text-ink-muted text-sm">{t.picker.noMatch}</p>
            <Link to="/programs/library" className="btn-secondary inline-flex items-center mt-3">
              {t.picker.browseAll}
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {recommendations.map((tpl, i) => (
              <div key={tpl.id} className={`card p-4 ${i === 0 ? 'border-signal' : ''}`}>
                {i === 0 ? (
                  <p className="text-signal text-xs uppercase tracking-widest font-medium mb-1">
                    {t.picker.recommended}
                  </p>
                ) : null}
                <p className="font-display text-2xl font-semibold leading-tight">{tpl.name}</p>
                <p className="text-ink-faint text-xs mt-0.5">
                  {t.goals[tpl.goal]} · {t.levels[tpl.level]} · {tpl.daysPerWeek.join('/')} zile ·{' '}
                  {t.picker.phase(tpl.phaseWeeks)}
                </p>
                <p className="text-ink-muted text-sm mt-3">
                  <span className="text-ink font-medium">{t.picker.whyThis}: </span>
                  {tpl.methodSummary}
                </p>
                <div className="flex gap-2 mt-4">
                  <button className="btn-primary flex-1" onClick={() => void startProgram(tpl)}>
                    {t.picker.startAsIs}
                  </button>
                  <Link to={`/programs/template/${tpl.slug}`} className="btn-secondary flex items-center">
                    {t.picker.openInBuilder}
                  </Link>
                </div>
              </div>
            ))}
            <Link to="/programs/library" className="block text-center text-ink-faint text-sm py-3">
              {t.picker.browseAll}
            </Link>
          </div>
        )
      ) : null}
    </div>
  );
}
