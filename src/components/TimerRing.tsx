import { motion } from 'framer-motion';
import { formatClock } from '@/lib/time';

const R = 88;
const CIRC = 2 * Math.PI * R;

/**
 * Full-screen rest ring. Depletes smoothly with remaining time; pulses in
 * the last five seconds; turns red on overrun.
 */
export function TimerRing({
  remainingMs,
  totalMs,
  label,
}: {
  remainingMs: number;
  totalMs: number;
  label?: string;
}) {
  const overrun = remainingMs < 0;
  const clamped = Math.max(0, remainingMs);
  const frac = totalMs > 0 ? clamped / totalMs : 0;
  const lastFive = !overrun && clamped <= 5000 && clamped > 0;
  const color = overrun ? '#E5484D' : '#F5A623';

  return (
    <motion.div
      className="relative flex items-center justify-center"
      animate={lastFive ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={lastFive ? { duration: 1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
    >
      <svg width="220" height="220" viewBox="0 0 220 220" className="-rotate-90">
        <circle cx="110" cy="110" r={R} fill="none" stroke="#242A33" strokeWidth="10" />
        <circle
          cx="110"
          cy="110"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={overrun ? 0 : CIRC * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.3s' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`display-num text-7xl ${overrun ? 'text-danger' : 'text-ink'}`}>
          {overrun ? `+${formatClock(-remainingMs / 1000)}` : formatClock(clamped / 1000)}
        </span>
        {label ? <span className="text-ink-muted text-sm uppercase tracking-widest mt-1">{label}</span> : null}
      </div>
    </motion.div>
  );
}
