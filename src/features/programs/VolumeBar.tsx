import { t } from '@/i18n/ro';
import type { VolumeBalance } from '@/engine/volume';

function Bar({ label, a, b, nameA, nameB }: { label: string; a: number; b: number; nameA: string; nameB: string }) {
  const total = a + b;
  const fracA = total === 0 ? 0.5 : a / total;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs text-ink-faint mb-1">
        <span>
          {nameA} {a}
        </span>
        <span className="uppercase tracking-widest">{label}</span>
        <span>
          {b} {nameB}
        </span>
      </div>
      <div className="h-2 rounded-full bg-edge overflow-hidden flex">
        <div className="bg-signal h-full" style={{ width: `${fracA * 100}%` }} />
        <div className="bg-ink-faint h-full flex-1" />
      </div>
    </div>
  );
}

export function VolumeBar({ volume }: { volume: VolumeBalance }) {
  return (
    <div className="card p-4">
      <p className="text-ink-muted text-xs uppercase tracking-widest mb-3">{t.builder.volumeBalance}</p>
      <Bar label={t.builder.pushPull} a={volume.pushSets} b={volume.pullSets} nameA="Impins" nameB="Tras" />
      <Bar label={t.builder.quadHinge} a={volume.quadSets} b={volume.hingeSets} nameA="Quad" nameB="Hinge" />
    </div>
  );
}
