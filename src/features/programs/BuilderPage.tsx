import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { t } from '@/i18n/ro';
import type { Exercise, ExerciseSlot, UserProgram, Workout, WorkoutType } from '@/types';
import { newId } from '@/lib/id';
import { checkProgram, type CoachWarning } from '@/engine/guardrails';
import { computeVolumeBalance } from '@/engine/volume';
import { VolumeBar } from './VolumeBar';
import { SwapSheet } from './SwapSheet';
import { Sheet } from '@/components/Sheet';

interface SwapTarget {
  workoutId: string;
  slotId: string;
  exerciseId: string;
}

export function BuilderPage() {
  const { id } = useParams<{ id: string }>();
  const repos = useRepos();
  const navigate = useNavigate();

  const [program, setProgram] = useState<UserProgram | null>(null);
  const [exMap, setExMap] = useState<Map<string, Exercise>>(new Map());
  const [swapTarget, setSwapTarget] = useState<SwapTarget | null>(null);
  const [addTarget, setAddTarget] = useState<string | null>(null); // workoutId for "add slot"
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [openWorkout, setOpenWorkout] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void repos.programs.get(id).then((p) => setProgram(p ?? null));
  }, [id, repos]);

  useEffect(() => {
    if (!program) return;
    const ids = program.workouts.flatMap((w) => w.slots.map((s) => s.exerciseId));
    void repos.exercises.getMany(ids).then(setExMap);
  }, [program, repos]);

  const warnings = useMemo(
    () => (program ? checkProgram(program, exMap).filter((w) => !dismissed.has(w.id)) : []),
    [program, exMap, dismissed],
  );
  const volume = useMemo(
    () => (program ? computeVolumeBalance(program.workouts, exMap) : null),
    [program, exMap],
  );

  if (!program) return null;

  async function commit(next: UserProgram) {
    setProgram(next);
    await repos.programs.update(next);
  }

  function updateWorkout(workoutId: string, fn: (w: Workout) => Workout) {
    if (!program) return;
    void commit({
      ...program,
      workouts: program.workouts.map((w) => (w.id === workoutId ? fn(w) : w)),
    });
  }

  function updateSlot(workoutId: string, slotId: string, patch: Partial<ExerciseSlot>) {
    updateWorkout(workoutId, (w) => ({
      ...w,
      slots: w.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
    }));
  }

  function moveSlot(workoutId: string, slotId: string, dir: -1 | 1) {
    updateWorkout(workoutId, (w) => {
      const idx = w.slots.findIndex((s) => s.id === slotId);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= w.slots.length) return w;
      const slots = [...w.slots];
      const [moved] = slots.splice(idx, 1);
      slots.splice(j, 0, moved!);
      return { ...w, slots: slots.map((s, i) => ({ ...s, order: i })) };
    });
  }

  function removeSlot(workoutId: string, slotId: string) {
    updateWorkout(workoutId, (w) => ({ ...w, slots: w.slots.filter((s) => s.id !== slotId) }));
  }

  function addSlot(workoutId: string, exercise: Exercise) {
    updateWorkout(workoutId, (w) => {
      const lastBlock = w.slots[w.slots.length - 1]?.block ?? 'A';
      const letter = (lastBlock.match(/^[A-Za-z]/)?.[0] ?? 'A').toUpperCase();
      const nextLetter = w.slots.length === 0 ? 'A1' : String.fromCharCode(letter.charCodeAt(0) + 1) + '1';
      return {
        ...w,
        slots: [
          ...w.slots,
          {
            id: newId('slot'),
            order: w.slots.length,
            block: nextLetter,
            exerciseId: exercise.id,
            sets: 3,
            repRangeMin: 8,
            repRangeMax: 12,
            tempo: '4010',
            restSeconds: 60,
          },
        ],
      };
    });
    setAddTarget(null);
  }

  function addWorkout() {
    if (!program) return;
    const w: Workout = { id: newId('wk'), name: `Antrenament ${program.workouts.length + 1}`, type: 'standard', slots: [] };
    void commit({ ...program, workouts: [...program.workouts, w] });
    setOpenWorkout(w.id);
  }

  return (
    <div className="px-4 pt-8">
      <button className="btn-ghost -ml-4 mb-2" onClick={() => navigate('/programs')}>
        ← {t.nav.programs}
      </button>
      <input
        className="font-display font-bold text-3xl uppercase tracking-wide bg-transparent w-full focus:outline-none focus:border-b focus:border-signal"
        value={program.name}
        onChange={(e) => void commit({ ...program, name: e.target.value })}
        aria-label={t.builder.programName}
      />
      <p className="text-ink-faint text-xs mt-1 mb-4">
        {t.goals[program.goal]} · {program.daysPerWeek} zile/sapt · {program.workouts.length} antrenamente
      </p>

      {volume ? <VolumeBar volume={volume} /> : null}

      {warnings.length > 0 ? (
        <div className="mt-4 space-y-2">
          {warnings.map((w) => (
            <WarningCard key={w.id} warning={w} onDismiss={() => setDismissed(new Set([...dismissed, w.id]))} />
          ))}
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {program.workouts.map((w) => (
          <div key={w.id} className="card">
            <button
              className="w-full p-4 flex items-center justify-between text-left min-h-touch"
              onClick={() => setOpenWorkout(openWorkout === w.id ? null : w.id)}
            >
              <div>
                <p className="font-display text-xl font-semibold leading-tight">{w.name}</p>
                <p className="text-ink-faint text-xs">
                  {t.workoutTypes[w.type]} · {w.slots.length} exercitii
                </p>
              </div>
              <span className="text-ink-faint">{openWorkout === w.id ? '▾' : '▸'}</span>
            </button>

            {openWorkout === w.id ? (
              <div className="px-4 pb-4">
                <div className="flex gap-2 mb-3">
                  <input
                    className="field flex-1"
                    value={w.name}
                    onChange={(e) => updateWorkout(w.id, (x) => ({ ...x, name: e.target.value }))}
                  />
                  <select
                    className="field w-36"
                    value={w.type}
                    onChange={(e) => updateWorkout(w.id, (x) => ({ ...x, type: e.target.value as WorkoutType }))}
                  >
                    {(Object.keys(t.workoutTypes) as WorkoutType[]).map((wt) => (
                      <option key={wt} value={wt}>
                        {t.workoutTypes[wt]}
                      </option>
                    ))}
                  </select>
                </div>

                {w.slots.map((s) => (
                  <SlotEditor
                    key={s.id}
                    slot={s}
                    exercise={exMap.get(s.exerciseId)}
                    onPatch={(patch) => updateSlot(w.id, s.id, patch)}
                    onSwap={() => setSwapTarget({ workoutId: w.id, slotId: s.id, exerciseId: s.exerciseId })}
                    onMoveUp={() => moveSlot(w.id, s.id, -1)}
                    onMoveDown={() => moveSlot(w.id, s.id, 1)}
                    onRemove={() => removeSlot(w.id, s.id)}
                  />
                ))}

                <div className="flex gap-2 mt-3">
                  <button className="btn-secondary flex-1" onClick={() => setAddTarget(w.id)}>
                    + {t.builder.addSlot}
                  </button>
                  <button
                    className="btn-ghost text-danger"
                    onClick={() => {
                      if (!program) return;
                      void commit({ ...program, workouts: program.workouts.filter((x) => x.id !== w.id) });
                    }}
                  >
                    {t.builder.deleteWorkout}
                  </button>
                </div>
                <button
                  className="btn-primary w-full mt-3"
                  onClick={() => navigate('/workout/active', { state: { programId: program.id, workoutId: w.id } })}
                >
                  {t.workout.startSession}
                </button>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <button className="btn-secondary w-full mt-4" onClick={addWorkout}>
        + {t.builder.addWorkout}
      </button>
      <button
        className="btn-ghost w-full mt-2 text-danger"
        onClick={() => {
          if (confirm(t.builder.confirmDeleteProgram)) {
            void repos.programs.remove(program.id).then(() => navigate('/programs'));
          }
        }}
      >
        {t.builder.deleteProgram}
      </button>
      <div className="h-8" />

      <SwapSheet
        open={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        currentExerciseId={swapTarget?.exerciseId ?? ''}
        onSwap={(ex) => {
          if (swapTarget) updateSlot(swapTarget.workoutId, swapTarget.slotId, { exerciseId: ex.id });
          setSwapTarget(null);
        }}
      />
      <AddExerciseSheet open={addTarget !== null} onClose={() => setAddTarget(null)} onPick={(ex) => addTarget && addSlot(addTarget, ex)} />
    </div>
  );
}

function WarningCard({ warning, onDismiss }: { warning: CoachWarning; onDismiss: () => void }) {
  return (
    <div className="card p-3 border-signal-dim bg-signal/5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-signal text-sm font-medium">{warning.title}</p>
          <p className="text-ink-muted text-sm mt-1">{warning.message}</p>
        </div>
        <button className="btn-ghost shrink-0 text-xs" onClick={onDismiss}>
          {t.builder.dismiss}
        </button>
      </div>
    </div>
  );
}

function SlotEditor({
  slot,
  exercise,
  onPatch,
  onSwap,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  slot: ExerciseSlot;
  exercise: Exercise | undefined;
  onPatch: (patch: Partial<ExerciseSlot>) => void;
  onSwap: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="border-t border-edge/60 py-2">
      <div className="flex items-center gap-2">
        <input
          className="w-12 bg-raised border border-edge rounded px-1 py-2 text-center text-signal font-display font-semibold"
          value={slot.block}
          onChange={(e) => onPatch({ block: e.target.value })}
          aria-label={t.builder.blockField}
        />
        <button className="flex-1 text-left min-h-touch" onClick={() => setExpanded(!expanded)}>
          <p className="font-medium leading-tight">{exercise?.name ?? slot.exerciseId}</p>
          <p className="text-ink-faint text-xs">
            {slot.waveScheme
              ? slot.waveScheme.map((w) => w.join('/')).join(' + ')
              : slot.clusterScheme
                ? `${slot.sets}×(${slot.clusterScheme.repsPerCluster}×1) @${slot.clusterScheme.intraRestSeconds}s`
                : `${slot.sets}×${slot.repRangeMin ?? '?'}-${slot.repRangeMax ?? '?'}`}{' '}
            · {slot.tempo} · {slot.restSeconds}s
          </p>
        </button>
        <button className="btn-ghost text-signal text-sm shrink-0" onClick={onSwap}>
          {t.builder.swap}
        </button>
      </div>
      {expanded ? (
        <div className="grid grid-cols-4 gap-2 mt-2">
          <label className="text-xs text-ink-faint">
            {t.builder.sets}
            <input
              type="number"
              className="field mt-1"
              value={slot.sets}
              min={1}
              onChange={(e) => onPatch({ sets: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <label className="text-xs text-ink-faint">
            Rep min
            <input
              type="number"
              className="field mt-1"
              value={slot.repRangeMin ?? ''}
              onChange={(e) => onPatch({ repRangeMin: e.target.value === '' ? undefined : Number(e.target.value) })}
            />
          </label>
          <label className="text-xs text-ink-faint">
            Rep max
            <input
              type="number"
              className="field mt-1"
              value={slot.repRangeMax ?? ''}
              onChange={(e) => onPatch({ repRangeMax: e.target.value === '' ? undefined : Number(e.target.value) })}
            />
          </label>
          <label className="text-xs text-ink-faint">
            {t.builder.restSeconds}
            <input
              type="number"
              className="field mt-1"
              value={slot.restSeconds}
              min={0}
              onChange={(e) => onPatch({ restSeconds: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
          <label className="text-xs text-ink-faint col-span-2">
            {t.builder.tempoField}
            <input
              className="field mt-1"
              value={slot.tempo}
              onChange={(e) => onPatch({ tempo: e.target.value })}
            />
          </label>
          <div className="col-span-2 flex items-end gap-1">
            <button className="btn-secondary flex-1" onClick={onMoveUp}>
              ↑
            </button>
            <button className="btn-secondary flex-1" onClick={onMoveDown}>
              ↓
            </button>
            <button className="btn-secondary flex-1 text-danger" onClick={onRemove}>
              ✕
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AddExerciseSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ex: Exercise) => void;
}) {
  const repos = useRepos();
  const [query, setQuery] = useState('');
  const [all, setAll] = useState<Exercise[]>([]);
  useEffect(() => {
    if (open) void repos.exercises.list().then(setAll);
  }, [open, repos]);
  const q = query.toLowerCase();
  const filtered = all.filter((e) => q === '' || `${e.name} ${e.aliases.join(' ')}`.toLowerCase().includes(q));
  return (
    <Sheet open={open} onClose={onClose} title={t.builder.addSlot}>
      <input
        className="field mb-3"
        placeholder={t.exercises.searchPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul>
        {filtered.slice(0, 60).map((e) => (
          <li key={e.id}>
            <button
              className="w-full text-left py-3 border-b border-edge/50 min-h-touch active:bg-card"
              onClick={() => onPick(e)}
            >
              <p className="font-medium">{e.name}</p>
              <p className="text-ink-faint text-xs">{t.patterns[e.pattern]}</p>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
