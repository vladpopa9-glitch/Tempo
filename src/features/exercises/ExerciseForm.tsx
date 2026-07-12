import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { t } from '@/i18n/ro';
import { ALL_PATTERNS, type Pattern } from '@/types';
import { newId } from '@/lib/id';

/** Custom exercise creation. Pattern is mandatory — it keeps swap logic working. */
export function ExerciseForm() {
  const repos = useRepos();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [muscles, setMuscles] = useState('');
  const [unilateral, setUnilateral] = useState(false);
  const [cues, setCues] = useState('');

  const valid = name.trim().length >= 2 && pattern !== null;

  async function save() {
    if (!valid || !pattern) return;
    const id = newId('custom');
    await repos.exercises.add({
      id,
      name: name.trim(),
      aliases: [],
      pattern,
      primaryMuscles: muscles
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean),
      secondaryMuscles: [],
      equipment: [],
      cues: cues
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean),
      commonFaults: [],
      unilateral,
      substitutions: [],
      isCustom: true,
    });
    navigate(`/exercises/${id}`);
  }

  return (
    <div className="px-4 pt-8">
      <button className="btn-ghost -ml-4 mb-2" onClick={() => navigate(-1)}>
        ← {t.common.back}
      </button>
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide mb-6">{t.exercises.addCustom}</h1>

      <label className="block text-xs text-ink-faint mb-4">
        {t.exercises.customName}
        <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      <p className="text-xs text-ink-faint mb-1">{t.exercises.customPattern}</p>
      <p className="text-ink-faint text-xs mb-2 opacity-70">{t.exercises.customPatternHint}</p>
      <div className="flex flex-wrap gap-2 mb-4">
        {ALL_PATTERNS.map((p) => (
          <button key={p} className="chip" data-on={pattern === p} onClick={() => setPattern(p)}>
            {t.patterns[p]}
          </button>
        ))}
      </div>

      <label className="block text-xs text-ink-faint mb-4">
        {t.exercises.primaryMuscles} (separati prin virgula)
        <input className="field mt-1" value={muscles} onChange={(e) => setMuscles(e.target.value)} />
      </label>

      <label className="block text-xs text-ink-faint mb-4">
        {t.exercises.cues} (unul pe rand)
        <textarea className="field mt-1 py-2 min-h-[96px]" value={cues} onChange={(e) => setCues(e.target.value)} />
      </label>

      <button className="chip mb-6" data-on={unilateral} onClick={() => setUnilateral(!unilateral)}>
        {t.exercises.unilateral}
      </button>

      <button className="btn-primary w-full" disabled={!valid} onClick={() => void save()}>
        {t.common.save}
      </button>
    </div>
  );
}
