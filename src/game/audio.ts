class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.7;
  private musicVolume = 0.35;
  private musicTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolumes(sfx: number, music: number) {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (this.musicVolume <= 0.01) {
      this.stopMusic();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVolume <= 0.01) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const vol = gainVal * this.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private playNoise(duration: number, filterFreq: number, gainVal: number) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVolume <= 0.01) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainVal * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public uiHover() {
    this.playTone(540, 620, 0.045, 'square', 0.08);
  }

  public uiConfirm() {
    this.playTone(440, 880, 0.09, 'square', 0.14);
    setTimeout(() => this.playTone(660, 1120, 0.1, 'triangle', 0.12), 50);
  }

  public whiff() {
    this.playNoise(0.08, 1200, 0.12);
    this.playTone(260, 110, 0.07, 'sine', 0.06);
  }

  public hitLight() {
    this.playNoise(0.09, 2400, 0.28);
    this.playTone(190, 65, 0.09, 'triangle', 0.25);
  }

  public hitHeavy() {
    this.playNoise(0.16, 1800, 0.42);
    this.playTone(150, 40, 0.16, 'sawtooth', 0.32);
  }

  public block() {
    this.playTone(760, 320, 0.09, 'square', 0.2);
    this.playNoise(0.06, 3200, 0.16);
  }

  public dodge() {
    this.playNoise(0.11, 2200, 0.16);
    this.playTone(320, 640, 0.1, 'sine', 0.1);
  }

  public special() {
    this.playTone(240, 920, 0.18, 'sawtooth', 0.22);
    this.playNoise(0.18, 2800, 0.22);
  }

  public superFlash() {
    this.playTone(180, 1320, 0.26, 'square', 0.26);
    setTimeout(() => this.playTone(520, 1480, 0.22, 'sawtooth', 0.24), 90);
  }

  public roundBell() {
    this.playTone(880, 875, 0.35, 'triangle', 0.26);
    setTimeout(() => this.playTone(1320, 1310, 0.28, 'sine', 0.18), 40);
  }

  public ko() {
    this.playNoise(0.42, 900, 0.48);
    this.playTone(160, 32, 0.45, 'sawtooth', 0.36);
  }

  public pickup() {
    this.playTone(523, 784, 0.09, 'triangle', 0.18);
    setTimeout(() => this.playTone(784, 1046, 0.11, 'triangle', 0.18), 65);
  }

  public victoryFanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 0.18, 'square', 0.16), idx * 110);
    });
  }

  public startBattleMusic() {
    if (this.musicTimer !== null || this.musicVolume <= 0.01) return;
    this.ensureContext();
    const bassLine = [110, 110, 130.8, 146.8, 110, 110, 164.8, 146.8];
    const leadLine = [440, 0, 523.25, 493.88, 440, 0, 659.25, 587.33];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.musicVolume <= 0.01 || this.ctx.state !== 'running') return;
      const idx = this.step % bassLine.length;
      const now = this.ctx.currentTime;

      // Bass pulse
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassLine[idx], now);
      bGain.gain.setValueAtTime(0.09 * this.musicVolume, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      bOsc.connect(bGain);
      bGain.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.15);

      // Lead synth
      const lead = leadLine[idx];
      if (lead > 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'square';
        lOsc.frequency.setValueAtTime(lead, now);
        lGain.gain.setValueAtTime(0.045 * this.musicVolume, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        lOsc.connect(lGain);
        lGain.connect(this.ctx.destination);
        lOsc.start(now);
        lOsc.stop(now + 0.14);
      }

      this.step++;
    }, 175);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
