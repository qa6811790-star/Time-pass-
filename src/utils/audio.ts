// Procedural Web Audio engine for DREAM GIRLS 3D
// Zero external MP3 dependencies — warm romantic piano/pad ambience + subtle SFX

class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private chordIndex = 0;
  private soundVolume = 0.7;
  private musicVolume = 0.45;
  private started = false;
  private lastStepTime = 0;

  // Warm romantic maj9 / add9 chord progression in F major / D minor
  private readonly chords: number[][] = [
    [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
    [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
    [196.0, 233.08, 293.66, 349.23, 440.0], // Gm9
    [130.81, 196.0, 233.08, 293.66, 329.63], // C9
  ];

  public ensureInit(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.16;
      this.sfxGain.gain.value = this.soundVolume * 0.25;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.started) {
      this.started = true;
      this.startAmbientLoop();
    }
  }

  public setVolumes(sound: number, music: number): void {
    this.soundVolume = Math.max(0, Math.min(1, sound));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.16, this.ctx.currentTime, 0.15);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.soundVolume * 0.25, this.ctx.currentTime, 0.08);
    }
  }

  private startAmbientLoop(): void {
    const playChord = () => {
      if (!this.ctx || !this.musicGain || this.musicVolume <= 0.005) {
        return;
      }
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freqs = this.chords[this.chordIndex % this.chords.length];
      this.chordIndex += 1;

      freqs.forEach((f, idx) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        filter.type = 'lowpass';
        filter.frequency.value = 680 + idx * 140;

        const start = now + idx * 0.22;
        noteGain.gain.setValueAtTime(0.0001, start);
        noteGain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.28 : 0.12, start + 1.1);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, start + 5.8);

        osc.connect(filter);
        filter.connect(noteGain);
        noteGain.connect(this.musicGain);

        osc.start(start);
        osc.stop(start + 6.0);
      });
    };

    playChord();
    this.musicTimer = window.setInterval(playChord, 5200);
  }

  public playClick(): void {
    if (this.soundVolume <= 0.005) return;
    this.ensureInit();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playChime(): void {
    if (this.soundVolume <= 0.005) return;
    this.ensureInit();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  public playDoorTransition(): void {
    if (this.soundVolume <= 0.005) return;
    this.ensureInit();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.35);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playFootstep(): void {
    if (this.soundVolume <= 0.005) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastStepTime < 380) return;
    this.lastStepTime = nowMs;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.06);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  private speechTimer: number | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(next ? 0 : this.musicVolume * 0.16, this.ctx.currentTime, 0.12);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(next ? 0 : this.soundVolume * 0.25, this.ctx.currentTime, 0.08);
    }
    if (next) {
      this.stopSpeech();
    }
  }

  public stopSpeech(): void {
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancellation errors
      }
    }
  }

  public speakLine(text: string, fallbackDurationMs: number, onEnd?: () => void): void {
    this.stopSpeech();
    if (this.muted || this.soundVolume <= 0.005 || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.speechTimer = window.setTimeout(() => {
        this.speechTimer = null;
        onEnd?.();
      }, fallbackDurationMs);
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.94;
      utterance.pitch = 1.08;
      utterance.volume = Math.min(1, Math.max(0.2, this.soundVolume));

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /Samantha|Ava|Allison|Victoria|Moira|Karen|Aria|Jenny|Google UK English Female|Microsoft Zira/i.test(v.name) && v.lang.startsWith('en')) ??
        voices.find((v) => /female/i.test(v.name) && v.lang.startsWith('en')) ??
        voices.find((v) => v.lang.startsWith('en-US')) ??
        voices[0];
      if (preferred) utterance.voice = preferred;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (this.speechTimer !== null) {
          window.clearTimeout(this.speechTimer);
          this.speechTimer = null;
        }
        onEnd?.();
      };

      utterance.onend = done;
      utterance.onerror = done;

      // Safety fallback in case a mobile browser stalls onend
      this.speechTimer = window.setTimeout(done, Math.max(fallbackDurationMs + 1200, 4800));
      window.speechSynthesis.speak(utterance);
    } catch {
      this.speechTimer = window.setTimeout(() => {
        this.speechTimer = null;
        onEnd?.();
      }, fallbackDurationMs);
    }
  }

  public dispose(): void {
    this.stopSpeech();
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngine();
