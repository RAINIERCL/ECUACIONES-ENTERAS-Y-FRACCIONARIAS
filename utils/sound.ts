let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playSoftTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, startTime);

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
  }

  // Smooth attack and decay to eliminate harsh clicks
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/**
 * Gentle airy chime when a new equation loads.
 */
export const playLoadEquationSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playSoftTone(ctx, 523.25, now, 0.24, 0.045, 'sine'); // C5
  playSoftTone(ctx, 659.25, now + 0.075, 0.3, 0.04, 'sine'); // E5
};

/**
 * Warm ascending major chord arpeggio when an equation is solved correctly.
 */
export const playSuccessSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.085;
    playSoftTone(ctx, freq, start, 0.48, 0.055 - idx * 0.004, 'sine');
    // Subtle soft harmonic shimmer
    playSoftTone(ctx, freq * 2, start, 0.28, 0.012, 'triangle');
  });
};

/**
 * Soft bell pop for zero-pair cancellation (replaces harsh sawtooth sound).
 */
export const playExplosionSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playSoftTone(ctx, 587.33, now, 0.16, 0.045, 'sine', 880); // gentle rising pop D5 -> A5
  playSoftTone(ctx, 1174.66, now + 0.05, 0.24, 0.022, 'sine'); // soft crystalline tail
};

/**
 * Muted gentle double-tap cue for an incorrect answer or invalid removal.
 */
export const playErrorSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playSoftTone(ctx, 311.13, now, 0.16, 0.045, 'triangle'); // Eb4
  playSoftTone(ctx, 261.63, now + 0.11, 0.22, 0.04, 'triangle'); // C4
};

/**
 * Delicate tactile click when adding or removing pieces on the balance.
 */
export const playPieceSound = (action: 'add' | 'remove') => {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (action === 'add') {
    playSoftTone(ctx, 440, now, 0.09, 0.03, 'sine', 520);
  } else {
    playSoftTone(ctx, 392, now, 0.09, 0.026, 'sine', 330);
  }
};