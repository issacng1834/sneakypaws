import { isMuted } from '@/lib/sound';

let purrCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!purrCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      purrCtx = new AudioContextClass();
    }
  }
  if (purrCtx && purrCtx.state === 'suspended') {
    void purrCtx.resume().catch(() => {});
  }
  return purrCtx;
}

/**
 * Synthesize a realistic 2.5s cat purr ("mrrp!" + 28Hz throat rumble modulated by 0.5Hz breathing LFO).
 */
export function playCatPurr(): void {
  if (isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Soft 0.12s "mrrp!" affectionate trill
  const chirpOsc = ctx.createOscillator();
  const chirpGain = ctx.createGain();
  chirpOsc.type = 'triangle';
  chirpOsc.frequency.setValueAtTime(420, now);
  chirpOsc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
  chirpGain.gain.setValueAtTime(0.001, now);
  chirpGain.gain.linearRampToValueAtTime(0.06, now + 0.03);
  chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  chirpOsc.connect(chirpGain);
  chirpGain.connect(ctx.destination);
  chirpOsc.start(now);
  chirpOsc.stop(now + 0.14);

  // 2. 28Hz Sawtooth -> 220Hz Lowpass Filter -> GainNode modulated by 0.5Hz LFO (2.5s)
  const purrOsc = ctx.createOscillator();
  purrOsc.type = 'sawtooth';
  purrOsc.frequency.setValueAtTime(28, now + 0.08);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(220, now + 0.08);
  filter.Q.setValueAtTime(2.5, now + 0.08);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, now + 0.08);
  masterGain.gain.linearRampToValueAtTime(0.09, now + 0.28);
  masterGain.gain.setValueAtTime(0.09, now + 2.1);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + 2.58);

  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.5, now + 0.08);
  lfoDepth.gain.setValueAtTime(0.045, now + 0.08);

  lfo.connect(lfoDepth);
  lfoDepth.connect(masterGain.gain);

  purrOsc.connect(filter);
  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  purrOsc.start(now + 0.08);
  lfo.start(now + 0.08);
  purrOsc.stop(now + 2.62);
  lfo.stop(now + 2.62);
}
