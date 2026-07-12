/**
 * All sounds are synthesized with Web Audio — no audio assets, works
 * offline, and the AudioContext is created lazily on first user gesture.
 */

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from a user gesture (session start) so iOS unlocks audio. */
export function primeAudio(): void {
  audio();
}

function beep(freq: number, startAt: number, durationMs: number, gainValue = 0.35): void {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  const t0 = ac.currentTime + startAt;
  const t1 = t0 + durationMs / 1000;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
  gain.gain.setValueAtTime(gainValue, t1 - 0.02);
  gain.gain.linearRampToValueAtTime(0, t1);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t1);
}

export function playAlarm(sound: boolean, vibrate: boolean): void {
  if (sound) {
    beep(880, 0, 180);
    beep(880, 0.25, 180);
    beep(1175, 0.5, 320);
  }
  if (vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate([200, 100, 200, 100, 400]);
  }
}

export function playCountdownTick(): void {
  beep(660, 0, 60, 0.2);
}

/** One metronome tick per second during the eccentric/concentric phases. */
export function playMetronomeTick(accent: boolean): void {
  beep(accent ? 990 : 440, 0, 50, accent ? 0.3 : 0.18);
}
