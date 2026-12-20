// Pure Web Audio API 8-bit retro sound synthesizer (no external audio files)

const MUTE_KEY = 'sneakypaws_muted';
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(MUTE_KEY) === '1';
}

export function setMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = 'square',
  gainPeak = 0.08,
  delaySec = 0
) {
  if (isMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playButtonBeep() {
  playTone(760, 920, 0.06, 'square', 0.05);
}

export function playMeow() {
  playTone(540, 860, 0.12, 'triangle', 0.09, 0);
  playTone(860, 480, 0.18, 'triangle', 0.09, 0.11);
}

export function playPurr() {
  for (let i = 0; i < 4; i++) {
    playTone(115, 95, 0.07, 'sawtooth', 0.03, i * 0.085);
  }
}

export function playSuccess() {
  playTone(523, 523, 0.08, 'square', 0.06, 0);
  playTone(659, 659, 0.08, 'square', 0.06, 0.09);
  playTone(784, 1046, 0.15, 'square', 0.07, 0.18);
}

export function playAlert() {
  playTone(880, 620, 0.1, 'square', 0.08, 0);
  playTone(880, 620, 0.12, 'square', 0.08, 0.14);
}

export function playFail() {
  playTone(360, 180, 0.22, 'sawtooth', 0.06, 0);
}
