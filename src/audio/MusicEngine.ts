import type { MusicMood } from '../core/types';

// D Phrygian / dark sci-fi thriller bass notes (Hz)
const BASS_PATTERNS: Record<MusicMood, number[]> = {
  menu: [73.42, 0, 0, 0, 77.78, 0, 0, 0, 65.41, 0, 0, 0, 73.42, 0, 0, 0],
  ambient: [73.42, 0, 73.42, 0, 0, 0, 77.78, 0, 73.42, 0, 0, 0, 65.41, 0, 0, 0],
  stealth: [73.42, 0, 0, 73.42, 0, 0, 77.78, 0, 73.42, 0, 65.41, 0, 73.42, 0, 0, 0],
  combat: [
    73.42, 73.42, 0, 73.42, 87.31, 0, 77.78, 73.42,
    73.42, 73.42, 0, 82.41, 98.0, 0, 87.31, 77.78,
  ],
  intense: [
    73.42, 146.83, 73.42, 77.78, 73.42, 146.83, 87.31, 77.78,
    73.42, 146.83, 73.42, 98.0, 87.31, 77.78, 73.42, 65.41,
  ],
  victory: [146.83, 0, 0, 0, 185.0, 0, 0, 0, 220.0, 0, 0, 0, 293.66, 0, 0, 0],
  gameover: [73.42, 0, 0, 0, 65.41, 0, 0, 0, 58.27, 0, 0, 0, 55.0, 0, 0, 0],
};

const MOOD_BPM: Record<MusicMood, number> = {
  menu: 82,
  ambient: 104,
  stealth: 108,
  combat: 124,
  intense: 132,
  victory: 96,
  gameover: 74,
};

export class MusicEngine {
  private readonly ctx: AudioContext;
  private readonly dest: AudioNode;
  private readonly hatNoise: AudioBuffer;

  private mood: MusicMood = 'menu';
  private stepIndex = 0;
  private nextStepTime = 0;
  private started = false;
  private disposed = false;

  // Continuous atmospheric dark-sci-fi pad drone
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;

  constructor(ctx: AudioContext, dest: AudioNode) {
    this.ctx = ctx;
    this.dest = dest;
    this.hatNoise = this.buildHatNoise();
  }

  private buildHatNoise(): AudioBuffer {
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    const now = this.ctx.currentTime;
    this.nextStepTime = now + 0.08;

    this.padGain = this.ctx.createGain();
    this.padGain.gain.setValueAtTime(0.0001, now);

    this.padFilter = this.ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.setValueAtTime(320, now);
    this.padFilter.Q.setValueAtTime(1.4, now);

    this.padOscA = this.ctx.createOscillator();
    this.padOscA.type = 'sawtooth';
    this.padOscA.frequency.setValueAtTime(73.42, now); // D2

    this.padOscB = this.ctx.createOscillator();
    this.padOscB.type = 'triangle';
    this.padOscB.frequency.setValueAtTime(110.2, now); // slightly detuned A2

    this.padOscA.connect(this.padFilter);
    this.padOscB.connect(this.padFilter);
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.dest);

    this.padOscA.start(now);
    this.padOscB.start(now);

    this.applyPadMood(this.mood);
  }

  public setMood(nextMood: MusicMood): void {
    if (this.mood === nextMood) return;
    this.mood = nextMood;
    if (this.started && !this.disposed) {
      this.applyPadMood(nextMood);
    }
  }

  private applyPadMood(mood: MusicMood): void {
    if (!this.padGain || !this.padFilter || !this.padOscA || !this.padOscB) return;
    const now = this.ctx.currentTime;

    const gainByMood: Record<MusicMood, number> = {
      menu: 0.14,
      ambient: 0.12,
      stealth: 0.11,
      combat: 0.16,
      intense: 0.19,
      victory: 0.16,
      gameover: 0.13,
    };

    const cutoffByMood: Record<MusicMood, number> = {
      menu: 300,
      ambient: 260,
      stealth: 230,
      combat: 540,
      intense: 760,
      victory: 620,
      gameover: 190,
    };

    const freqB = mood === 'victory' ? 185.0 : mood === 'gameover' ? 87.31 : 110.2;
    this.padGain.gain.setTargetAtTime(gainByMood[mood], now, 0.35);
    this.padFilter.frequency.setTargetAtTime(cutoffByMood[mood], now, 0.35);
    this.padOscB.frequency.setTargetAtTime(freqB, now, 0.3);
  }

  public update(): void {
    if (!this.started || this.disposed || this.ctx.state !== 'running') return;

    const lookaheadSec = 0.14;
    const now = this.ctx.currentTime;

    // Resync scheduler if tab was suspended
    if (this.nextStepTime < now - 0.35) {
      this.nextStepTime = now + 0.05;
    }

    const bpm = MOOD_BPM[this.mood];
    const sixteenthSec = 60 / bpm / 4;

    while (this.nextStepTime < now + lookaheadSec) {
      this.scheduleStep(this.stepIndex, this.nextStepTime, sixteenthSec);
      this.nextStepTime += sixteenthSec;
      this.stepIndex = (this.stepIndex + 1) % 16;
    }
  }

  private scheduleStep(step: number, t: number, stepDur: number): void {
    const pattern = BASS_PATTERNS[this.mood];
    const bassHz = pattern[step % pattern.length];

    // 1. Pulsing analog synth bass
    if (bassHz > 0) {
      const intense = this.mood === 'combat' || this.mood === 'intense';
      this.triggerBassNote(
        t,
        bassHz,
        intense ? stepDur * 0.85 : stepDur * 1.9,
        intense ? 0.24 : 0.15,
        intense ? 680 : 320
      );
    }

    // 2. Percussion & high-tension layers for combat / intense
    if (this.mood === 'combat' || this.mood === 'intense') {
      if (step % 4 === 0 || (this.mood === 'intense' && step === 14)) {
        this.triggerKick(t, this.mood === 'intense' ? 0.38 : 0.3);
      }
      if (step === 4 || step === 12) {
        this.triggerSnare(t, 0.17);
      }
      if (step % 2 === 1 || (this.mood === 'intense' && step % 2 === 0)) {
        this.triggerHat(t, step % 2 === 1 ? 0.09 : 0.045);
      }
      // Urgent Conduit synth tension ping
      if ((step === 0 || step === 6 || step === 10) && this.mood === 'intense') {
        const leadHz = step === 6 ? 622.25 : step === 10 ? 587.33 : 523.25;
        this.triggerLeadPing(t, leadHz, stepDur * 1.2, 0.08);
      }
    } else if (this.mood === 'ambient' || this.mood === 'stealth' || this.mood === 'menu') {
      // Sparse eerie Conduit sonar/pulse accents
      if (step === 0 || step === 8) {
        this.triggerKick(t, 0.12);
      }
      if (step === 12) {
        const pingHz = this.mood === 'menu' ? 587.33 : 622.25;
        this.triggerLeadPing(t, pingHz, stepDur * 2.5, 0.055);
      }
    } else if (this.mood === 'victory' && step % 4 === 0) {
      const notes = [293.66, 369.99, 440.0, 587.33];
      this.triggerLeadPing(t, notes[(step / 4) % notes.length], stepDur * 3.2, 0.11);
    }
  }

  private triggerBassNote(
    t: number,
    hz: number,
    dur: number,
    gainLevel: number,
    cutoff: number
  ): void {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(110, t + dur);
    filter.Q.setValueAtTime(2.6, t);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainLevel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private triggerKick(t: number, gainLevel: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.13);
    g.gain.setValueAtTime(gainLevel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.dest);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  private triggerSnare(t: number, gainLevel: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.hatNoise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1650, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(f);
    f.connect(g);
    g.connect(this.dest);
    src.start(t);
  }

  private triggerHat(t: number, gainLevel: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.hatNoise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(6800, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
    src.connect(f);
    f.connect(g);
    g.connect(this.dest);
    src.start(t);
  }

  private triggerLeadPing(t: number, hz: number, dur: number, gainLevel: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainLevel, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(this.dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.padOscA?.stop();
      this.padOscB?.stop();
      this.padOscA?.disconnect();
      this.padOscB?.disconnect();
      this.padFilter?.disconnect();
      this.padGain?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    this.padOscA = null;
    this.padOscB = null;
    this.padFilter = null;
    this.padGain = null;
  }
}
