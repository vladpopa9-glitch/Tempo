import { useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { NutritionChecklist } from '@/features/nutrition/NutritionChecklist';
import type { Settings } from '@/types';

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="flex items-center justify-between w-full min-h-touch py-2" onClick={() => onChange(!on)}>
      <span className="text-sm">{label}</span>
      <span
        className={`w-12 h-7 rounded-full p-1 transition-colors ${on ? 'bg-signal' : 'bg-edge'}`}
        aria-checked={on}
        role="switch"
      >
        <span className={`block w-5 h-5 rounded-full bg-surface transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export function SettingsPage() {
  const repos = useRepos();
  const navigate = useNavigate();
  const { data: settings, reload } = useLoad(() => repos.settings.get());

  if (!settings) return null;

  async function patch(p: Partial<Settings>) {
    await repos.settings.update(p);
    reload();
  }

  return (
    <div className="px-4 pt-8">
      <button className="btn-ghost -ml-4 mb-2" onClick={() => navigate(-1)}>
        ← {t.common.back}
      </button>
      <h1 className="font-display font-bold text-3xl uppercase tracking-wide mb-6">{t.settings.title}</h1>

      <div className="card p-4 divide-y divide-edge/50">
        <Toggle label={t.settings.sound} on={settings.soundOn} onChange={(v) => void patch({ soundOn: v })} />
        <Toggle label={t.settings.vibration} on={settings.vibrationOn} onChange={(v) => void patch({ vibrationOn: v })} />
        <Toggle
          label={t.settings.restAutoStart}
          on={settings.restAutoStart}
          onChange={(v) => void patch({ restAutoStart: v })}
        />
        <Toggle
          label={t.settings.nutritionModule}
          on={settings.nutritionEnabled}
          onChange={(v) => void patch({ nutritionEnabled: v })}
        />
        <div className="flex items-center justify-between min-h-touch py-2">
          <span className="text-sm">{t.settings.barWeight}</span>
          <select
            className="field w-24"
            value={settings.barWeightKg}
            onChange={(e) => void patch({ barWeightKg: Number(e.target.value) })}
          >
            {[15, 20].map((w) => (
              <option key={w} value={w}>
                {w} kg
              </option>
            ))}
          </select>
        </div>
      </div>

      {settings.nutritionEnabled ? (
        <div className="mt-6">
          <NutritionChecklist />
        </div>
      ) : null}
      <div className="h-8" />
    </div>
  );
}
