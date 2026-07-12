import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRepos } from '@/repositories/RepositoryProvider';
import { t } from '@/i18n/ro';
import type { Exercise, SessionLog, SetLog, Settings } from '@/types';
import { DEFAULT_SETTINGS } from '@/types';
import { compileWorkout, type SetStep } from '@/engine/compile';
import {
  currentSetStep,
  nextSetStep,
  reduce,
  restRemainingMs,
  startSession,
  summarize,
  type ActiveSessionState,
  type SessionEvent,
} from '@/engine/machine';
import { playAlarm, playMetronomeTick, primeAudio } from '@/lib/alarm';
import { TimerRing } from '@/components/TimerRing';
import { TempoDigits } from '@/components/TempoDigits';
import { NumberStepper } from '@/components/NumberStepper';
import { PlateCalculator } from '@/components/PlateCalculator';
import { Sheet } from '@/components/Sheet';
import { prefillReps, prefillWeight } from './prefill';
import { formatDuration } from '@/lib/time';

interface StartState {
  programId?: string;
  workoutId?: string;
}

export function ActiveWorkoutPage() {
  const repos = useRepos();
  const navigate = useNavigate();
  const location = useLocation();
  const startReq = (location.state ?? {}) as StartState;

  const [state, setState] = useState<ActiveSessionState | null>(null);
  const [exMap, setExMap] = useState<Map<string, Exercise>>(new Map());
  const [lastExposure, setLastExposure] = useState<SetLog[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef<ActiveSessionState | null>(null);
  stateRef.current = state;

  const dispatch = useCallback(
    (event: SessionEvent) => {
      setState((prev) => {
        if (!prev) return prev;
        const next = reduce(prev, event);
        void repos.sessions.saveActive({ ...next, id: 'active' });
        return next;
      });
    },
    [repos],
  );

  // Boot: resume persisted session or start the requested workout.
  useEffect(() => {
    let alive = true;
    (async () => {
      const persisted = await repos.sessions.getActive();
      let s: ActiveSessionState;
      if (persisted && persisted.phase !== 'summary') {
        s = persisted;
      } else if (startReq.programId && startReq.workoutId) {
        const program = await repos.programs.get(startReq.programId);
        const workout = program?.workouts.find((w) => w.id === startReq.workoutId);
        if (!program || !workout) {
          setError(t.errors.notFound);
          return;
        }
        const steps = compileWorkout(workout);
        if (steps.length === 0) {
          setError(t.errors.notFound);
          return;
        }
        const exerciseIds = [...new Set(workout.slots.map((sl) => sl.exerciseId))];
        const best: Record<string, number> = {};
        for (const id of exerciseIds) best[id] = await repos.sessions.bestE1rm(id);
        s = startSession({
          programId: program.id,
          programName: program.name,
          workoutId: workout.id,
          workoutName: workout.name,
          workoutType: workout.type,
          steps,
          bestE1rms: best,
          now: Date.now(),
        });
        await repos.sessions.saveActive({ ...s, id: 'active' });
      } else {
        navigate('/');
        return;
      }
      if (!alive) return;
      setState(s);
      const ids = [...new Set(s.steps.filter((x): x is SetStep => x.kind === 'set').map((x) => x.exerciseId))];
      setExMap(await repos.exercises.getMany(ids));
      const exposure = await repos.sessions.lastExposure(s.workoutId, s.programId);
      if (alive) setLastExposure(exposure?.sets ?? []);
      setSettings(await repos.settings.get());
      primeAudio();
    })().catch((e) => setError(String(e)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rest ticker: re-render 4x/s while resting; fire alarm once; auto-advance
  // micro-rests and transitions.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!state || state.phase !== 'resting') return;
    const iv = setInterval(() => {
      setTick((n) => n + 1);
      const s = stateRef.current;
      if (!s || s.phase !== 'resting') return;
      const remaining = restRemainingMs(s, Date.now());
      if (remaining <= 0 && !s.alarmFired) {
        playAlarm(settings.soundOn, settings.vibrationOn);
        setFlash(true);
        setTimeout(() => setFlash(false), 1600);
        dispatch({ type: 'ALARM_FIRED' });
        const step = s.steps[s.stepIndex];
        if (step && (step.kind === 'microRest' || step.kind === 'transition')) {
          dispatch({ type: 'START_NEXT_SET', now: Date.now() });
        }
      }
    }, 250);
    return () => clearInterval(iv);
  }, [state?.phase, settings, dispatch, state]);

  if (error) {
    return (
      <div className="p-6 pt-20 text-center">
        <p className="text-danger">{error}</p>
        <button className="btn-secondary mt-4" onClick={() => navigate('/')}>
          {t.common.back}
        </button>
      </div>
    );
  }
  if (!state) return null;

  return (
    <div className="min-h-screen flex flex-col">
      {flash ? <div className="fixed inset-0 bg-signal z-[60] pointer-events-none alarm-flash" /> : null}
      {state.phase === 'summary' ? (
        <SummaryView state={state} exMap={exMap} />
      ) : state.phase === 'resting' || (state.phase === 'paused' && state.pausedRemainingMs !== null) ? (
        <RestingView state={state} dispatch={dispatch} exMap={exMap} />
      ) : (
        <WorkingView
          state={state}
          dispatch={dispatch}
          exMap={exMap}
          lastExposure={lastExposure}
          settings={settings}
        />
      )}
    </div>
  );

  function SummaryView({ state, exMap }: { state: ActiveSessionState; exMap: Map<string, Exercise> }) {
    const summary = summarize(state, Date.now());
    const prs = state.logs.filter((l) => l.isPr);
    const [saved, setSaved] = useState(false);

    async function finish() {
      if (saved) return;
      setSaved(true);
      if (state.logs.length > 0) {
        const session: SessionLog = {
          id: state.sessionId,
          programId: state.programId,
          programName: state.programName,
          workoutId: state.workoutId,
          workoutName: state.workoutName,
          workoutType: state.workoutType,
          startedAt: state.startedAt,
          endedAt: state.endedAt ?? Date.now(),
          status: state.stepIndex >= state.steps.length ? 'completed' : 'abandoned',
          tonnageKg: summary.tonnageKg,
          totalSets: summary.totalSets,
          restDisciplineScore: summary.restDisciplineScore,
          prCount: summary.prCount,
        };
        await repos.sessions.addCompleted(session, state.logs);
      }
      await repos.sessions.clearActive();
      navigate('/');
    }

    return (
      <div className="px-4 pt-10 pb-8 flex-1">
        <p className="text-ink-faint text-xs uppercase tracking-widest">{t.workout.summary}</p>
        <h1 className="font-display font-bold text-3xl uppercase tracking-wide mt-1 mb-6">{state.workoutName}</h1>
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t.workout.tonnage} value={`${summary.tonnageKg}`} unit="kg" />
          <Stat label={t.workout.duration} value={formatDuration(summary.durationMs)} />
          <Stat label={t.workout.setsDone} value={`${summary.totalSets}`} />
          <Stat
            label={t.workout.restDiscipline}
            value={summary.restDisciplineScore === null ? '—' : `${summary.restDisciplineScore}%`}
            hint={t.workout.restDisciplineHint}
          />
        </div>
        <div className="card p-4 mt-4">
          <p className="text-ink-muted text-xs uppercase tracking-widest mb-2">{t.workout.prs}</p>
          {prs.length === 0 ? (
            <p className="text-ink-faint text-sm">{t.workout.noPrs}</p>
          ) : (
            <ul className="space-y-1">
              {prs.map((l) => (
                <li key={l.id} className="flex justify-between text-sm">
                  <span>{exMap.get(l.exerciseId)?.name ?? l.exerciseId}</span>
                  <span className="display-num text-signal">
                    {l.weightKg}kg × {l.reps} → e1RM {l.e1rm}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className="btn-primary w-full mt-8" onClick={() => void finish()}>
          {t.workout.finish}
        </button>
      </div>
    );
  }
}

function Stat({ label, value, unit, hint }: { label: string; value: string; unit?: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-ink-faint text-xs uppercase tracking-widest">{label}</p>
      <p className="display-num text-4xl mt-1">
        {value}
        {unit ? <span className="text-lg text-ink-muted ml-1">{unit}</span> : null}
      </p>
      {hint ? <p className="text-ink-faint text-[10px] mt-1">{hint}</p> : null}
    </div>
  );
}

function RestingView({
  state,
  dispatch,
  exMap,
}: {
  state: ActiveSessionState;
  dispatch: (e: SessionEvent) => void;
  exMap: Map<string, Exercise>;
}) {
  const now = Date.now();
  const remaining = restRemainingMs(state, now);
  const step = state.steps[state.stepIndex];
  const totalMs = (step && step.kind !== 'set' ? step.seconds : 0) * 1000;
  const next = nextSetStep(state);
  const nextExercise = next ? exMap.get(next.exerciseId) : undefined;
  const isMicro = step?.kind === 'microRest';
  const paused = state.phase === 'paused';

  const label =
    step?.kind === 'microRest' ? t.workout.microRestLabel : step?.kind === 'transition' ? t.workout.transitionLabel : t.workout.restLabel;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-10">
      <p className="text-ink-muted text-sm uppercase tracking-widest mb-6">{label}</p>
      <TimerRing remainingMs={paused ? (state.pausedRemainingMs ?? 0) : remaining} totalMs={totalMs} />
      {next ? (
        <div className="text-center mt-8">
          <p className="text-ink-faint text-xs uppercase tracking-widest">{t.workout.nextUp}</p>
          <p className="font-display text-2xl font-semibold mt-1">
            <span className="text-signal mr-2">{next.block}</span>
            {nextExercise?.name ?? next.exerciseId}
          </p>
          <p className="text-ink-muted text-sm mt-0.5">
            {next.cluster
              ? `${t.workout.clusterRep} ${next.cluster.repNo}/${next.cluster.ofReps}`
              : `${t.workout.set} ${next.setNo} ${t.workout.of} ${next.ofSets}`}
            {next.targetRepsMax ? ` · ${t.workout.target} ${next.targetRepsMin === next.targetRepsMax ? next.targetRepsMax : `${next.targetRepsMin}-${next.targetRepsMax}`} ${t.common.reps}` : ''}
          </p>
        </div>
      ) : null}

      {!isMicro ? (
        <div className="flex gap-2 mt-8">
          <button className="btn-secondary" onClick={() => dispatch({ type: 'ADJUST_REST', deltaSeconds: -15 })}>
            {t.workout.subTime}
          </button>
          <button className="btn-secondary" onClick={() => dispatch({ type: 'ADJUST_REST', deltaSeconds: 15 })}>
            {t.workout.addTime}
          </button>
          {paused ? (
            <button className="btn-secondary" onClick={() => dispatch({ type: 'RESUME', now: Date.now() })}>
              {t.workout.resume}
            </button>
          ) : (
            <button className="btn-secondary" onClick={() => dispatch({ type: 'PAUSE', now: Date.now() })}>
              {t.workout.pause}
            </button>
          )}
        </div>
      ) : null}
      <button className="btn-primary w-full max-w-sm mt-6" onClick={() => dispatch({ type: 'START_NEXT_SET', now: Date.now() })}>
        {remaining <= 0 ? t.workout.startNextSet : t.workout.skipRest}
      </button>
    </div>
  );
}

function WorkingView({
  state,
  dispatch,
  exMap,
  lastExposure,
  settings,
}: {
  state: ActiveSessionState;
  dispatch: (e: SessionEvent) => void;
  exMap: Map<string, Exercise>;
  lastExposure: SetLog[];
  settings: Settings;
}) {
  const step = currentSetStep(state);
  const exercise = step ? exMap.get(step.exerciseId) : undefined;

  const initialWeight = useMemo(
    () => (step ? prefillWeight(step, state.logs, lastExposure) : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step?.slotId, step?.setNo],
  );
  const [weight, setWeight] = useState(initialWeight);
  const [reps, setReps] = useState(step ? prefillReps(step) : 10);
  const [plateOpen, setPlateOpen] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const touchedRef = useRef(false);

  // Re-prime inputs when the step changes.
  const stepKey = step ? `${step.slotId}:${step.setNo}:${step.cluster?.repNo ?? 0}` : '';
  const lastKeyRef = useRef(stepKey);
  useEffect(() => {
    if (lastKeyRef.current !== stepKey && step) {
      lastKeyRef.current = stepKey;
      touchedRef.current = false;
      setWeight(prefillWeight(step, state.logs, lastExposure));
      setReps(prefillReps(step));
    }
  }, [stepKey, step, state.logs, lastExposure]);

  // The last exposure loads async after mount — refresh the untouched prefill.
  useEffect(() => {
    if (step && !touchedRef.current) {
      setWeight(prefillWeight(step, state.logs, lastExposure));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastExposure]);

  // Tempo metronome: one tick per second, accent at the start of each cycle.
  useEffect(() => {
    if (!metronomeOn || !step || !settings.soundOn) return;
    const first = step.tempo.split('/')[0]!;
    const cycle = first === 'X' ? 0 : first.split('').reduce((n, c) => n + (c === 'X' ? 0 : Number(c)), 0);
    if (cycle === 0) return;
    let count = 0;
    playMetronomeTick(true);
    const iv = setInterval(() => {
      count = (count + 1) % cycle;
      playMetronomeTick(count === 0);
    }, 1000);
    return () => clearInterval(iv);
  }, [metronomeOn, step, settings.soundOn]);

  const lastTime = useMemo(() => {
    if (!step) return undefined;
    return lastExposure.find((l) => l.slotId === step.slotId && l.setNo === step.setNo)
      ?? lastExposure.find((l) => l.exerciseId === step.exerciseId && l.setNo === step.setNo);
  }, [step, lastExposure]);

  if (!step) return null;

  const progressLabel = step.cluster
    ? `${t.workout.clusterRep} ${step.cluster.repNo}/${step.cluster.ofReps} · ${t.workout.set} ${step.setNo}/${step.ofSets}`
    : step.wave
      ? `${t.workout.wave} ${step.wave.waveNo} · ${t.workout.set} ${step.wave.stepNo}/${step.wave.ofSteps}`
      : step.round
        ? `${t.workout.round} ${step.round}/${step.ofRounds}`
        : `${t.workout.set} ${step.setNo} ${t.workout.of} ${step.ofSets}`;

  const target =
    step.targetRepsMin !== undefined || step.targetRepsMax !== undefined
      ? step.targetRepsMin === step.targetRepsMax
        ? `${step.targetRepsMax}`
        : `${step.targetRepsMin ?? '?'}–${step.targetRepsMax ?? '?'}`
      : null;

  const totalSetSteps = state.steps.filter((s) => s.kind === 'set').length;
  const doneSetSteps = state.logs.length;

  return (
    <div className="flex-1 flex flex-col px-4 pt-6 pb-8">
      <div className="flex items-center justify-between mb-2">
        <button
          className="btn-ghost -ml-4 text-danger text-sm"
          onClick={() => {
            if (confirm(t.workout.confirmAbandon)) dispatch({ type: 'ABANDON', now: Date.now() });
          }}
        >
          {t.workout.abandon}
        </button>
        <span className="text-ink-faint text-xs">
          {doneSetSteps}/{totalSetSteps} {t.common.sets}
        </span>
      </div>

      <div className="h-1 bg-edge rounded-full overflow-hidden mb-6">
        <div className="h-full bg-signal transition-all" style={{ width: `${(doneSetSteps / Math.max(1, totalSetSteps)) * 100}%` }} />
      </div>

      <p className="text-signal font-display font-semibold text-lg">{step.block}</p>
      <h1 className="font-display font-bold text-4xl uppercase tracking-wide leading-none mt-1">
        {exercise?.name ?? step.exerciseId}
      </h1>
      <p className="text-ink-muted text-sm mt-2">
        {progressLabel}
        {target ? (
          <>
            {' · '}
            <span className="text-ink">{t.workout.target}: {target} {t.common.reps}</span>
          </>
        ) : null}
      </p>
      {step.intensityNote ? <p className="text-ink-faint text-xs mt-1">{step.intensityNote}</p> : null}
      {lastTime ? (
        <p className="text-ink-faint text-xs mt-1">
          {t.workout.lastTime}: {lastTime.weightKg}kg × {lastTime.reps}
        </p>
      ) : null}

      <div className="flex justify-center my-8">
        <TempoDigits tempo={step.tempo} size="lg" />
      </div>

      <div className="flex items-center justify-center gap-8 mb-2">
        <div className="text-center">
          <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.common.kg}</p>
          <NumberStepper
            value={weight}
            onChange={(v) => {
              touchedRef.current = true;
              setWeight(v);
            }}
            step={2.5}
            onTapValue={() => setPlateOpen(true)}
          />
        </div>
        <div className="text-center">
          <p className="text-ink-faint text-xs uppercase tracking-widest mb-1">{t.common.reps}</p>
          <NumberStepper value={reps} onChange={setReps} step={1} min={0} />
        </div>
      </div>

      <button className="chip mx-auto mb-6" data-on={metronomeOn} onClick={() => setMetronomeOn(!metronomeOn)}>
        ♪ {t.workout.metronome}
      </button>

      <div className="mt-auto">
        <button
          className="btn-primary w-full text-xl py-4"
          onClick={() => dispatch({ type: 'COMPLETE_SET', weightKg: weight, reps, now: Date.now() })}
        >
          {t.workout.completeSet}
        </button>
      </div>

      <Sheet open={plateOpen} onClose={() => setPlateOpen(false)} title={t.workout.plateCalc}>
        <PlateCalculator totalKg={weight} barWeightKg={settings.barWeightKg} />
      </Sheet>
    </div>
  );
}
