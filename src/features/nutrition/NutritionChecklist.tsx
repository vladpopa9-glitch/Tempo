import { useState } from 'react';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { todayKey } from '@/lib/time';
import type { NutritionDay } from '@/types';

/**
 * Minimal daily nutrition checklist (feature-flagged, off by default):
 * 3 protein meals, water target (35 ml/kg of latest bodyweight), weekly
 * 12-16h fast, carbs post-workout. No calorie counting, no food database.
 */

function emptyDay(id: string, waterTargetMl: number): NutritionDay {
  return { id, meals: [false, false, false], waterMl: 0, waterTargetMl, postWorkoutCarbs: false, fastLogged: false };
}

export function NutritionChecklist() {
  const repos = useRepos();
  const dayId = todayKey();
  const [saving, setSaving] = useState(false);

  const { data, reload } = useLoad(async () => {
    const weights = await repos.measurements.list('bodyweight');
    const lastKg = weights[weights.length - 1]?.value ?? 80;
    const target = Math.round((lastKg * 35) / 100) * 100;
    const day = (await repos.nutrition.getDay(dayId)) ?? emptyDay(dayId, target);
    return { day, target };
  }, [dayId]);

  if (!data) return null;
  const { day } = data;

  async function save(next: NutritionDay) {
    if (saving) return;
    setSaving(true);
    await repos.nutrition.saveDay(next);
    setSaving(false);
    reload();
  }

  function Check({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
    return (
      <button className="flex items-center gap-3 w-full min-h-touch text-left" onClick={onToggle}>
        <span
          className={`w-6 h-6 rounded border flex items-center justify-center text-sm ${
            on ? 'bg-signal border-signal text-surface' : 'border-edge'
          }`}
        >
          {on ? '✓' : ''}
        </span>
        <span className={`text-sm ${on ? 'text-ink' : 'text-ink-muted'}`}>{label}</span>
      </button>
    );
  }

  return (
    <div className="card p-4">
      <p className="text-ink-muted text-xs uppercase tracking-widest mb-3">{t.nutrition.title}</p>
      {day.meals.map((m, i) => (
        <Check
          key={i}
          label={t.nutrition.meal(i + 1)}
          on={m}
          onToggle={() => void save({ ...day, meals: day.meals.map((x, j) => (j === i ? !x : x)) })}
        />
      ))}
      <div className="flex items-center justify-between min-h-touch mt-2">
        <div>
          <p className="text-sm">{t.nutrition.water}</p>
          <p className="text-ink-faint text-xs">{t.nutrition.waterTarget(day.waterTargetMl)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary px-3" onClick={() => void save({ ...day, waterMl: Math.max(0, day.waterMl - 250) })}>
            −
          </button>
          <span className="display-num text-xl w-16 text-center">{day.waterMl}</span>
          <button className="btn-secondary px-3" onClick={() => void save({ ...day, waterMl: day.waterMl + 250 })}>
            +
          </button>
        </div>
      </div>
      <div className="mt-2">
        <Check
          label={t.nutrition.postWorkoutCarbs}
          on={day.postWorkoutCarbs}
          onToggle={() => void save({ ...day, postWorkoutCarbs: !day.postWorkoutCarbs })}
        />
        <p className="text-ink-faint text-xs ml-9 -mt-1 mb-2">{t.nutrition.postWorkoutCarbsHint}</p>
        <Check label={t.nutrition.weeklyFast} on={day.fastLogged} onToggle={() => void save({ ...day, fastLogged: !day.fastLogged })} />
      </div>
    </div>
  );
}
