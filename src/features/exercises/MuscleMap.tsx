import { t } from '@/i18n/ro';

/**
 * Schematic front/back body chart, hand-built — no external assets.
 * Region keys match the controlled muscle vocabulary used in exercise data.
 */

type View = 'front' | 'back';
interface Region {
  view: View;
  shapes: { cx: number; cy: number; rx: number; ry: number; rot?: number }[];
}

// Coordinates in a 120x250 viewBox per figure.
const REGIONS: Record<string, Region[]> = {
  piept: [{ view: 'front', shapes: [{ cx: 47, cy: 72, rx: 12, ry: 9 }, { cx: 73, cy: 72, rx: 12, ry: 9 }] }],
  abdomen: [{ view: 'front', shapes: [{ cx: 60, cy: 98, rx: 10, ry: 16 }] }],
  oblici: [
    { view: 'front', shapes: [{ cx: 45, cy: 98, rx: 4.5, ry: 13 }, { cx: 75, cy: 98, rx: 4.5, ry: 13 }] },
  ],
  'deltoid anterior': [{ view: 'front', shapes: [{ cx: 31, cy: 63, rx: 7, ry: 6 }, { cx: 89, cy: 63, rx: 7, ry: 6 }] }],
  'deltoid lateral': [
    { view: 'front', shapes: [{ cx: 26, cy: 66, rx: 4, ry: 7 }, { cx: 94, cy: 66, rx: 4, ry: 7 }] },
    { view: 'back', shapes: [{ cx: 26, cy: 66, rx: 4, ry: 7 }, { cx: 94, cy: 66, rx: 4, ry: 7 }] },
  ],
  'deltoid posterior': [{ view: 'back', shapes: [{ cx: 31, cy: 63, rx: 7, ry: 6 }, { cx: 89, cy: 63, rx: 7, ry: 6 }] }],
  biceps: [{ view: 'front', shapes: [{ cx: 27, cy: 85, rx: 5.5, ry: 11 }, { cx: 93, cy: 85, rx: 5.5, ry: 11 }] }],
  triceps: [{ view: 'back', shapes: [{ cx: 27, cy: 85, rx: 5.5, ry: 11 }, { cx: 93, cy: 85, rx: 5.5, ry: 11 }] }],
  antebrate: [
    { view: 'front', shapes: [{ cx: 24, cy: 110, rx: 4.5, ry: 12 }, { cx: 96, cy: 110, rx: 4.5, ry: 12 }] },
    { view: 'back', shapes: [{ cx: 24, cy: 110, rx: 4.5, ry: 12 }, { cx: 96, cy: 110, rx: 4.5, ry: 12 }] },
  ],
  'flexori sold': [{ view: 'front', shapes: [{ cx: 50, cy: 120, rx: 5, ry: 8 }, { cx: 70, cy: 120, rx: 5, ry: 8 }] }],
  adductori: [{ view: 'front', shapes: [{ cx: 55, cy: 145, rx: 4.5, ry: 16 }, { cx: 65, cy: 145, rx: 4.5, ry: 16 }] }],
  cvadriceps: [{ view: 'front', shapes: [{ cx: 47, cy: 152, rx: 8, ry: 24 }, { cx: 73, cy: 152, rx: 8, ry: 24 }] }],
  gambe: [
    { view: 'front', shapes: [{ cx: 47, cy: 208, rx: 5.5, ry: 16 }, { cx: 73, cy: 208, rx: 5.5, ry: 16 }] },
    { view: 'back', shapes: [{ cx: 47, cy: 208, rx: 6.5, ry: 17 }, { cx: 73, cy: 208, rx: 6.5, ry: 17 }] },
  ],
  trapez: [{ view: 'back', shapes: [{ cx: 60, cy: 58, rx: 15, ry: 8 }] }],
  'trapez inferior': [{ view: 'back', shapes: [{ cx: 60, cy: 82, rx: 7, ry: 12 }] }],
  romboizi: [{ view: 'back', shapes: [{ cx: 50, cy: 72, rx: 5, ry: 7 }, { cx: 70, cy: 72, rx: 5, ry: 7 }] }],
  'rotatori externi': [{ view: 'back', shapes: [{ cx: 38, cy: 70, rx: 4.5, ry: 5 }, { cx: 82, cy: 70, rx: 4.5, ry: 5 }] }],
  dorsali: [{ view: 'back', shapes: [{ cx: 44, cy: 92, rx: 8, ry: 15, rot: 12 }, { cx: 76, cy: 92, rx: 8, ry: 15, rot: -12 }] }],
  'erectori spinali': [{ view: 'back', shapes: [{ cx: 55, cy: 110, rx: 3.5, ry: 14 }, { cx: 65, cy: 110, rx: 3.5, ry: 14 }] }],
  fesieri: [{ view: 'back', shapes: [{ cx: 49, cy: 132, rx: 9, ry: 10 }, { cx: 71, cy: 132, rx: 9, ry: 10 }] }],
  ischiogambieri: [{ view: 'back', shapes: [{ cx: 47, cy: 162, rx: 7.5, ry: 20 }, { cx: 73, cy: 162, rx: 7.5, ry: 20 }] }],
};

function Silhouette() {
  // simple, neutral body outline
  return (
    <g stroke="#242A33" strokeWidth="1.5" fill="none">
      <circle cx="60" cy="32" r="13" />
      <path d="M42 52 C 30 56, 24 62, 22 74 L 20 118 L 27 122 L 33 82 L 36 130 L 40 170 L 42 232 L 52 232 L 53 178 L 60 150 L 67 178 L 68 232 L 78 232 L 80 170 L 84 130 L 87 82 L 93 122 L 100 118 L 98 74 C 96 62, 90 56, 78 52 Z" />
    </g>
  );
}

function Figure({ view, primary, secondary }: { view: View; primary: Set<string>; secondary: Set<string> }) {
  return (
    <svg viewBox="0 0 120 250" className="w-full">
      <Silhouette />
      {Object.entries(REGIONS).flatMap(([muscle, regions]) =>
        regions
          .filter((r) => r.view === view)
          .flatMap((r, ri) =>
            r.shapes.map((s, si) => {
              const isPrimary = primary.has(muscle);
              const isSecondary = secondary.has(muscle);
              return (
                <ellipse
                  key={`${muscle}-${ri}-${si}`}
                  cx={s.cx}
                  cy={s.cy}
                  rx={s.rx}
                  ry={s.ry}
                  transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}
                  fill={isPrimary ? '#F5A623' : isSecondary ? '#8A5F16' : '#1C2128'}
                  opacity={isPrimary ? 0.95 : isSecondary ? 0.8 : 0.6}
                />
              );
            }),
          ),
      )}
    </svg>
  );
}

export function MuscleMap({ primaryMuscles, secondaryMuscles }: { primaryMuscles: string[]; secondaryMuscles: string[] }) {
  const primary = new Set(primaryMuscles);
  const secondary = new Set(secondaryMuscles);
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <Figure view="front" primary={primary} secondary={secondary} />
        <p className="text-center text-ink-faint text-xs uppercase tracking-widest mt-1">{t.exercises.front}</p>
      </div>
      <div>
        <Figure view="back" primary={primary} secondary={secondary} />
        <p className="text-center text-ink-faint text-xs uppercase tracking-widest mt-1">{t.exercises.backView}</p>
      </div>
    </div>
  );
}
