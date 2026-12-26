import type { MusicMood } from '../core/types';

export interface ActiveMusicTrackInfo {
  mood: MusicMood;
  source: 'extracted' | 'synth' | 'none';
  path: string | null;
}

interface ActiveBufferTrack {
  mood: MusicMood;
  path: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

// D Phrygian / dark sci-fi thriller bass notes (Hz) for procedural fallback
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

const CROSSFADE_SEC = 1.2;

export class MusicEngine {
  private readonly ctx: AudioContext;
  private readonly dest: AudioNode;
  private readonly hatNoise: AudioBuffer;

  private mood: MusicMood = 'menu';
  private stepIndex = 0;
  private nextStepTime = 0;
  private started = false;
  private disposed = false;

  // Extracted Wii ROM music buffers
  private readonly extractedBuffers = new Map<MusicMood, { buffer: AudioBuffer; path: string }>();
  private activeBufferTrack: ActiveBufferTrack | null = null;
  private fadingTracks: ActiveBufferTrack[] = [];

  // Continuous atmospheric synth fallback pad drone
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

  public registerExtractedTrack(mood: MusicMood, buffer: AudioBuffer, path: string): void {
    this.extractedBuffers.set(mood, { buffer, path });
    // If we are already running on this mood via synth fallback, seamlessly crossfade into the real track
    if (
      this.started &&
      !this.disposed &&
      this.mood === mood &&
      (!this.activeBufferTrack || this.activeBufferTrack.mood !== mood)
    ) {
      this.startExtractedTrack(mood, 0.35);
    }
  }

  public hasExtractedTrack(mood: MusicMood): boolean {
    return this.extractedBuffers.has(mood);
  }

  public getActiveMusicTrack(): ActiveMusicTrackInfo {
    if (!this.started || this.disposed) {
      return { mood: this.mood, source: 'none', path: null };
    }
    if (this.activeBufferTrack && this.activeBufferTrack.mood === this.mood) {
      return {
        mood: this.mood,
        source: 'extracted',
        path: this.activeBufferTrack.path,
      };
    }
    return { mood: this.mood, source: 'synth', path: null };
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
    this.padOscA.frequency.setValueAtTime(73.42, now);

    this.padOscB = this.ctx.createOscillator();
    this.padOscB.type = 'triangle';
    this.padOscB.frequency.setValueAtTime(110.2, now);

    this.padOscA.connect(this.padFilter);
    this.padOscB.connect(this.padFilter);
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.dest);

    this.padOscA.start(now);
    this.padOscB.start(now);

    if (this.extractedBuffers.has(this.mood)) {
      this.startExtractedTrack(this.mood, 0.25);
    } else {
      this.applyPadMood(this.mood);
    }
  }

  public setMood(nextMood: MusicMood): void {
    const changed = this.mood !== nextMood;
    this.mood = nextMood;

    if (!this.started || this.disposed) return;

    if (this.extractedBuffers.has(nextMood)) {
      // Allow re-triggering victory/gameover stingers even if same mood
      const isStinger = nextMood === 'victory' || nextMood === 'gameover';
      if (
        changed ||
        isStinger ||
        !this.activeBufferTrack ||
        this.activeBufferTrack.mood !== nextMood
      ) {
        this.startExtractedTrack(nextMood, isStinger ? 0.15 : CROSSFADE_SEC);
      }
    } else if (changed) {
      this.fadeOutActiveBufferTrack(CROSSFADE_SEC);
      this.applyPadMood(nextMood);
    }
  }

  private startExtractedTrack(mood: MusicMood, fadeSec: number): void {
    const entry = this.extractedBuffers.get(mood);
    if (!entry || this.disposed) return;

    const now = this.ctx.currentTime;

    // Silence procedural synth pad cleanly whenever a real ROM track is playing
    if (this.padGain) {
      this.padGain.gain.cancelScheduledValues(now);
      this.padGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }

    // Crossfade out previous extracted track
    this.fadeOutActiveBufferTrack(fadeSec);

    const src = this.ctx.createBufferSource();
    src.buffer = entry.buffer;
    const isStinger = mood === 'victory' || mood === 'gameover';
    src.loop = !isStinger;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.82, now + Math.max(0.08, fadeSec));

    src.connect(gain);
    gain.connect(this.dest);
    src.start(now);

    const track: ActiveBufferTrack = {
      mood,
      path: entry.path,
      source: src,
      gain,
    };

    src.onended = () => {
      if (this.activeBufferTrack === track && isStinger) {
        // Keep metadata pointing at stinger until next mood change
      }
      const idx = this.fadingTracks.indexOf(track);
      if (idx >= 0) this.fadingTracks.splice(idx, 1);
    };

    this.activeBufferTrack = track;
  }

  private fadeOutActiveBufferTrack(fadeSec: number): void {
    const prev = this.activeBufferTrack;
    if (!prev) return;
    this.activeBufferTrack = null;
    this.fadingTracks.push(prev);

    const now = this.ctx.currentTime;
    const dur = Math.max(0.1, fadeSec);
    try {
      prev.gain.gain.cancelScheduledValues(now);
      prev.gain.gain.setValueAtTime(Math.max(0.0001, prev.gain.gain.value), now);
      prev.gain.gain.linearRampToValueAtTime(0.0001, now + dur);
      prev.source.stop(now + dur + 0.06);
    } catch {
      // Ignore already-stopped source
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

    // When a real ROM music track is playing for the active mood, do not run procedural synth music!
    if (this.activeBufferTrack && this.activeBufferTrack.mood === this.mood) {
      return;
    }

    const lookaheadSec = 0.14;
    const now = this.ctx.currentTime;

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
      if ((step === 0 || step === 6 || step === 10) && this.mood === 'intense') {
        const leadHz = step === 6 ? 622.25 : step === 10 ? 587.33 : 523.25;
        this.triggerLeadPing(t, leadHz, stepDur * 1.2, 0.08);
      }
    } else if (this.mood === 'ambient' || this.mood === 'stealth' || this.mood === 'menu') {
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
    const tracks = [
      ...(this.activeBufferTrack ? [this.activeBufferTrack] : []),
      ...this.fadingTracks,
    ];
    for (const tr of tracks) {
      try {
        tr.source.stop();
        tr.source.disconnect();
        tr.gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.activeBufferTrack = null;
    this.fadingTracks = [];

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
