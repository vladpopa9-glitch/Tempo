import { useMemo, useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRepos } from '@/repositories/RepositoryProvider';
import { useLoad } from '@/lib/useLoad';
import { t } from '@/i18n/ro';
import { formatDate, todayKey } from '@/lib/time';
import { toCsv, downloadCsv } from '@/lib/csv';
import { newId } from '@/lib/id';
import type { MeasurementKind } from '@/types';

const chartStyle = {
  grid: '#242A33',
  text: '#5C636B',
  line: '#F5A623',
};

function weekKey(ts: number): string {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7; // Monday-based
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  return todayKey(monday);
}

export function ProgressPage() {
  const repos = useRepos();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [mKind, setMKind] = useState<MeasurementKind>('bodyweight');
  const [mValue, setMValue] = useState('');

  const { data, reload } = useLoad(async () => {
    const [sessions, allSets, measurements, exercises] = await Promise.all([
      repos.sessions.listSessions(),
      repos.sessions.allSets(),
      repos.measurements.list(),
      repos.exercises.list(),
    ]);
    return { sessions, allSets, measurements, exercises };
  });

  const loggedExercises = useMemo(() => {
    if (!data) return [];
    const ids = new Set(data.allSets.map((s) => s.exerciseId));
    return data.exercises.filter((e) => ids.has(e.id));
  }, [data]);

  const activeExerciseId = exerciseId ?? loggedExercises[0]?.id ?? null;

  const e1rmSeries = useMemo(() => {
    if (!data || !activeExerciseId) return [];
    const byDay = new Map<string, number>();
    for (const s of data.allSets.filter((x) => x.exerciseId === activeExerciseId)) {
      const day = todayKey(new Date(s.completedAt));
      byDay.set(day, Math.max(byDay.get(day) ?? 0, s.e1rm));
    }
    return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, v]) => ({ day: day.slice(5), e1rm: v }));
  }, [data, activeExerciseId]);

  const measurementSeries = useMemo(() => {
    if (!data) return [];
    return data.measurements
      .filter((m) => m.kind === mKind)
      .sort((a, b) => a.date - b.date)
      .map((m) => ({ day: todayKey(new Date(m.date)).slice(5), value: m.value }));
  }, [data, mKind]);

  const adherence = useMemo(() => {
    if (!data) return [];
    const byWeek = new Map<string, number>();
    for (const s of data.sessions.filter((x) => x.status === 'completed')) {
      const wk = weekKey(s.startedAt);
      byWeek.set(wk, (byWeek.get(wk) ?? 0) + 1);
    }
    return [...byWeek.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([wk, n]) => ({ week: wk.slice(5), sessions: n }));
  }, [data]);

  const restTrend = useMemo(() => {
    if (!data) return [];
    return [...data.sessions]
      .filter((s) => s.restDisciplineScore !== null)
      .sort((a, b) => a.startedAt - b.startedAt)
      .slice(-12)
      .map((s) => ({ day: todayKey(new Date(s.startedAt)).slice(5), score: s.restDisciplineScore }));
  }, [data]);

  const prs = useMemo(() => {
    if (!data) return [];
    const nameOf = new Map(data.exercises.map((e) => [e.id, e.name]));
    return data.allSets
      .filter((s) => s.isPr)
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, 20)
      .map((s) => ({ ...s, name: nameOf.get(s.exerciseId) ?? s.exerciseId }));
  }, [data]);

  if (!data) return null;

  async function addMeasurement() {
    const v = Number(mValue);
    if (!Number.isFinite(v) || v <= 0) return;
    await repos.measurements.add({ id: newId('m'), kind: mKind, value: v, date: Date.now() });
    setMValue('');
    reload();
  }

  function exportAll() {
    if (!data) return;
    const nameOf = new Map(data.exercises.map((e) => [e.id, e.name]));
    const csv = toCsv(
      ['data', 'sesiune', 'antrenament', 'bloc', 'exercitiu', 'set', 'kg', 'rep', 'tempo', 'pauza_prescrisa_s', 'pauza_reala_s', 'e1rm', 'pr'],
      data.allSets.map((s) => {
        const session = data.sessions.find((x) => x.id === s.sessionId);
        return [
          formatDate(s.completedAt),
          s.sessionId,
          session?.workoutName ?? '',
          s.block,
          nameOf.get(s.exerciseId) ?? s.exerciseId,
          s.setNo,
          s.weightKg,
          s.reps,
          s.tempo,
          s.prescribedRestSeconds || '',
          s.actualRestSeconds ?? '',
          s.e1rm,
          s.isPr ? 'DA' : '',
        ];
      }),
    );
    downloadCsv(`tempo-log-${todayKey()}.csv`, csv);
  }

  const noData = data.allSets.length === 0;

  return (
    <div className="px-4 pt-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display font-bold text-4xl uppercase tracking-wide">{t.nav.progress}</h1>
        <button className="btn-secondary text-sm" onClick={exportAll} disabled={noData}>
          {t.progress.exportCsv}
        </button>
      </div>

      {noData ? <p className="text-ink-faint text-sm mb-6">{t.progress.noData}</p> : null}

      <div className="card p-4 mb-4">
        <p className="text-ink-muted text-xs uppercase tracking-widest mb-2">{t.progress.e1rmTitle}</p>
        {loggedExercises.length > 0 ? (
          <>
            <select className="field mb-3" value={activeExerciseId ?? ''} onChange={(e) => setExerciseId(e.target.value)}>
              {loggedExercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={e1rmSeries} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <XAxis dataKey="day" stroke={chartStyle.text} fontSize={10} tickLine={false} />
                <YAxis stroke={chartStyle.text} fontSize={10} tickLine={false} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ background: '#13161B', border: '1px solid #242A33', borderRadius: 8 }} />
                <Line type="monotone" dataKey="e1rm" stroke={chartStyle.line} strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </>
        ) : (
          <p className="text-ink-faint text-sm">{t.progress.noData}</p>
        )}
      </div>

      <div className="card p-4 mb-4">
        <div className="flex gap-2 mb-3">
          <button className="chip" data-on={mKind === 'bodyweight'} onClick={() => setMKind('bodyweight')}>
            {t.progress.bodyweight}
          </button>
          <button className="chip" data-on={mKind === 'waist'} onClick={() => setMKind('waist')}>
            {t.progress.waist}
          </button>
        </div>
        {measurementSeries.length > 1 ? (
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={measurementSeries} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <XAxis dataKey="day" stroke={chartStyle.text} fontSize={10} tickLine={false} />
              <YAxis stroke={chartStyle.text} fontSize={10} tickLine={false} domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ background: '#13161B', border: '1px solid #242A33', borderRadius: 8 }} />
              <Line type="monotone" dataKey="value" stroke={chartStyle.line} strokeWidth={2} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : null}
        <div className="flex gap-2 mt-3">
          <input
            type="number"
            className="field flex-1"
            placeholder={mKind === 'bodyweight' ? 'kg' : 'cm'}
            value={mValue}
            onChange={(e) => setMValue(e.target.value)}
          />
          <button className="btn-secondary" onClick={() => void addMeasurement()}>
            {t.common.add}
          </button>
        </div>
      </div>

      {adherence.length > 0 ? (
        <div className="card p-4 mb-4">
          <p className="text-ink-muted text-xs uppercase tracking-widest mb-1">{t.progress.adherence}</p>
          <p className="text-ink-faint text-xs mb-2">{t.progress.adherenceHint}</p>
          <div className="flex items-end gap-2 h-20">
            {adherence.map((w) => (
              <div key={w.week} className="flex-1 flex flex-col items-center gap-1">
                <span className="display-num text-sm">{w.sessions}</span>
                <div className="w-full bg-signal rounded-t" style={{ height: `${Math.min(100, w.sessions * 20)}%` }} />
                <span className="text-ink-faint text-[9px]">{w.week}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {restTrend.length > 1 ? (
        <div className="card p-4 mb-4">
          <p className="text-ink-muted text-xs uppercase tracking-widest mb-2">{t.progress.restTrend}</p>
          <ResponsiveContainer width="100%" height={120}>
            <LineChart data={restTrend} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <XAxis dataKey="day" stroke={chartStyle.text} fontSize={10} tickLine={false} />
              <YAxis stroke={chartStyle.text} fontSize={10} tickLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#13161B', border: '1px solid #242A33', borderRadius: 8 }} />
              <Line type="monotone" dataKey="score" stroke={chartStyle.line} strokeWidth={2} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      <div className="card p-4 mb-4">
        <p className="text-ink-muted text-xs uppercase tracking-widest mb-2">{t.progress.prWall}</p>
        {prs.length === 0 ? (
          <p className="text-ink-faint text-sm">{t.progress.noData}</p>
        ) : (
          <ul className="space-y-1">
            {prs.map((p) => (
              <li key={p.id} className="flex justify-between text-sm">
                <span>
                  {p.name}
                  <span className="text-ink-faint text-xs ml-2">{formatDate(p.completedAt)}</span>
                </span>
                <span className="display-num text-signal">
                  {p.weightKg}kg × {p.reps}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="h-8" />
    </div>
  );
}
