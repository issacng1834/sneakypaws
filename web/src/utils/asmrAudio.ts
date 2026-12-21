// Pure Web Audio API 3-track ASMR Mixer (Rain, Fireplace, Cat Purr)

class AsmrMixerEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;

  private rainGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private purrGain: GainNode | null = null;

  private stopNodes: Array<() => void> = [];
  private crackleTimer: number | null = null;

  private volumes = {
    rain: 0.45,
    fire: 0.35,
    purr: 0.55,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish noise
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  start() {
    if (this.isPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlaying = true;
    const noiseBuf = this.createNoiseBuffer(ctx, 4);

    // 1. Soft Rain Track
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 950;
    rainFilter.Q.value = 0.7;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = this.volumes.rain * 0.45;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(ctx.destination);
    rainSrc.start();

    // 2. Warm Fireplace Track
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = noiseBuf;
    fireSrc.loop = true;
    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = 'lowpass';
    fireFilter.frequency.value = 260;
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = this.volumes.fire * 0.6;
    fireSrc.connect(fireFilter);
    fireFilter.connect(this.fireGain);
    this.fireGain.connect(ctx.destination);
    fireSrc.start();

    // Subtle random fire crackle
    this.crackleTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || !this.fireGain || this.volumes.fire <= 0.02) return;
      if (Math.random() > 0.45) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1400 + Math.random() * 1800, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
      g.gain.setValueAtTime(0.025 * this.volumes.fire, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    }, 320);

    // 3. Cat Purr Track (26Hz modulated by 0.45Hz breathing LFO)
    const purrOsc = ctx.createOscillator();
    purrOsc.type = 'sawtooth';
    purrOsc.frequency.value = 26;
    const purrFilter = ctx.createBiquadFilter();
    purrFilter.type = 'lowpass';
    purrFilter.frequency.value = 180;
    purrFilter.Q.value = 2.0;

    const purrLfo = ctx.createOscillator();
    const purrLfoGain = ctx.createGain();
    purrLfo.type = 'sine';
    purrLfo.frequency.value = 0.45;
    purrLfoGain.gain.value = 0.04;

    this.purrGain = ctx.createGain();
    this.purrGain.gain.value = this.volumes.purr * 0.14;
    purrLfo.connect(purrLfoGain);
    purrLfoGain.connect(this.purrGain.gain);

    purrOsc.connect(purrFilter);
    purrFilter.connect(this.purrGain);
    this.purrGain.connect(ctx.destination);
    purrOsc.start();
    purrLfo.start();

    this.stopNodes = [
      () => {
        try {
          rainSrc.stop();
          fireSrc.stop();
          purrOsc.stop();
          purrLfo.stop();
        } catch {
          // ignore
        }
      },
    ];
  }

  stop() {
    this.isPlaying = false;
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    for (const fn of this.stopNodes) fn();
    this.stopNodes = [];
    this.rainGain = null;
    this.fireGain = null;
    this.purrGain = null;
  }

  setVolume(track: 'rain' | 'fire' | 'purr', value: number) {
    const v = Math.max(0, Math.min(1, value));
    this.volumes[track] = v;
    if (track === 'rain' && this.rainGain) {
      this.rainGain.gain.value = v * 0.45;
    } else if (track === 'fire' && this.fireGain) {
      this.fireGain.gain.value = v * 0.6;
    } else if (track === 'purr' && this.purrGain) {
      this.purrGain.gain.value = v * 0.14;
    }
  }

  getVolumes() {
    return { ...this.volumes };
  }
}

export const asmrMixer = new AsmrMixerEngine();
