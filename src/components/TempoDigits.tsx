import { t } from '@/i18n/ro';

/**
 * The brand signature: tempo rendered as four designed digits with labels
 * (eccentric / pause / concentric / pause), never plain text.
 */
export function TempoDigits({ tempo, size = 'md' }: { tempo: string; size?: 'md' | 'lg' }) {
  const first = tempo.split('/')[0]!.trim();
  const labels = [t.tempo.down, t.tempo.pauseDown, t.tempo.up, t.tempo.pauseUp];

  if (first === 'X') {
    return (
      <div className="flex items-baseline gap-2">
        <span className={`display-num text-signal ${size === 'lg' ? 'text-7xl' : 'text-4xl'}`}>X</span>
        <span className="text-ink-muted text-xs uppercase tracking-widest">{t.tempo.explosive}</span>
      </div>
    );
  }

  const digits = first.split('');
  return (
    <div className="flex gap-3" aria-label={`tempo ${first}`}>
      {digits.map((d, i) => (
        <div key={i} className="flex flex-col items-center">
          <span
            className={`display-num leading-none ${size === 'lg' ? 'text-7xl' : 'text-4xl'} ${
              i === 0 ? 'text-signal' : 'text-ink'
            }`}
          >
            {d}
          </span>
          <span className="text-ink-faint text-[10px] uppercase tracking-widest mt-1">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
