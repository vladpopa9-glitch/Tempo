# TEMPO

Antreneaza-te cu precizia unui antrenor de forta.

Local-first PWA training app: prescribed tempo, timed rest intervals, antagonist pairings, accumulation/intensification periodization, the 6-exposures rule. Vite + React 18 + TypeScript strict + Tailwind + Dexie (IndexedDB), fully offline, no accounts.

## Commands

```bash
npm install
npm run icons     # generate PWA icons (once, or after changing the mark)
npm run dev       # dev server
npm run test      # vitest suites (flow engine, progression, timers, seeds)
npm run build     # type-check + production build
npm run preview   # serve the production build
```

## Architecture in one minute

- `src/engine/compile.ts` — a Workout compiles to a flat list of steps (set / rest / transition / microRest). All pairing complexity (antagonist, tri/giant set, wave, cluster, contrast) lives in the compiler.
- `src/engine/machine.ts` — one pure reducer walks the step list. Rest deadlines are epoch timestamps (`endsAt`), so timers survive screen lock and app kill; the whole session state persists to IndexedDB on every event.
- `src/engine/progression.ts` — per-method progression rules (double progression, GVT 10x10, waves, clusters, GBC rest ladder).
- `src/repositories/` — all data access behind interfaces; Dexie is the v1 implementation, a sync backend can be swapped in for v2 without touching features.
- `src/data/protocols/*.json` — one file per protocol template; the loader globs the folder, so adding a protocol requires zero code changes (shape enforced by `src/lib/validate.ts`).
- `src/data/exercises/*.json` — 120-exercise encyclopedia split by movement pattern; substitution ids are integrity-checked in tests.
- `src/i18n/ro.ts` — every UI string (Romanian, no diacritics).

## Notes

- The repo lives under OneDrive; consider excluding `tempo/node_modules` from OneDrive sync (right-click → "Always keep on this device" off, or use `attrib +U`) to avoid sync churn.
- Signal color: amber `#F5A623`. Red `#E5484D` is reserved for overrun/alarm states.
