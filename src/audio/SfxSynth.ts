import type { AudioEventId } from '../core/types';

export interface ActiveLoopHandle {
  stop: () => void;
}

export class SfxSynth {
  private readonly ctx: AudioContext;
  private readonly whiteNoise: AudioBuffer;
  private readonly pinkNoise: AudioBuffer;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.whiteNoise = this.createWhiteNoiseBuffer(2.0);
    this.pinkNoise = this.createPinkNoiseBuffer(2.5);
  }

  private createWhiteNoiseBuffer(seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createPinkNoiseBuffer(seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private makeNoise(
    buffer: AudioBuffer,
    startTime: number,
    duration: number
  ): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const offset = Math.random() * Math.max(0.01, buffer.duration - Math.min(duration, buffer.duration - 0.05));
    src.start(startTime, offset, duration);
    return src;
  }

  private scheduleShellCasing(
    dest: AudioNode,
    delaySec: number,
    baseFreq: number,
    gainLevel: number
  ): void {
    const t0 = this.ctx.currentTime + delaySec;
    const bounces = [0, 0.095, 0.165];
    bounces.forEach((off, idx) => {
      const t = t0 + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const jitter = 0.94 + Math.random() * 0.12;
      osc.frequency.setValueAtTime(baseFreq * jitter * (1 + idx * 0.04), t);
      const amp = gainLevel * Math.pow(0.55, idx);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  public startAseHumLoop(dest: AudioNode): ActiveLoopHandle {
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(0.14, t + 0.25);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, t);
    filter.Q.setValueAtTime(2.4, t);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(148, t);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(222.8, t);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(3.2, t);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(75, t);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(master);
    master.connect(dest);

    osc1.start(t);
    osc2.start(t);
    lfo.start(t);

    let stopped = false;
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        const now = this.ctx.currentTime;
        try {
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
          master.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
          osc1.stop(now + 0.2);
          osc2.stop(now + 0.2);
          lfo.stop(now + 0.2);
        } catch {
          // Ignore already-stopped nodes
        }
      },
    };
  }

  public play(
    id: AudioEventId,
    dest: AudioNode,
    volume = 1.0,
    pitch = 1.0
  ): void {
    const t = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(Math.max(0.001, volume), t);
    out.connect(dest);

    const p = Math.max(0.4, Math.min(2.4, pitch));
    const microVar = 0.96 + Math.random() * 0.08;

    switch (id) {
      case 'fire_usp45':
        this.synthGunshot(out, t, {
          bodyStartHz: 195 * p * microVar,
          bodyEndHz: 42,
          bodyDur: 0.13,
          bodyGain: 0.88,
          crackFreq: 2100 * p,
          crackQ: 0.85,
          crackDur: 0.145,
          crackGain: 0.8,
          tailDur: 0.26,
          tailGain: 0.24,
        });
        this.synthMetallicClick(out, t + 0.012, 2600 * microVar, 0.24);
        break;

      case 'fire_mp5':
        this.synthGunshot(out, t, {
          bodyStartHz: 240 * p * microVar,
          bodyEndHz: 62,
          bodyDur: 0.082,
          bodyGain: 0.74,
          crackFreq: 2750 * p,
          crackQ: 1.1,
          crackDur: 0.09,
          crackGain: 0.72,
          tailDur: 0.16,
          tailGain: 0.18,
        });
        this.synthMetallicClick(out, t + 0.008, 3100 * microVar, 0.18);
        break;

      case 'fire_scar':
        this.synthGunshot(out, t, {
          bodyStartHz: 152 * p * microVar,
          bodyEndHz: 32,
          bodyDur: 0.18,
          bodyGain: 1.0,
          crackFreq: 1550 * p,
          crackQ: 0.65,
          crackDur: 0.19,
          crackGain: 0.92,
          tailDur: 0.36,
          tailGain: 0.3,
        });
        this.synthMetallicClick(out, t + 0.014, 1950 * microVar, 0.26);
        break;

      case 'fire_shotgun':
        this.synthGunshot(out, t, {
          bodyStartHz: 120 * p * microVar,
          bodyEndHz: 28,
          bodyDur: 0.22,
          bodyGain: 1.0,
          crackFreq: 950 * p,
          crackQ: 0.55,
          crackDur: 0.28,
          crackGain: 0.95,
          tailDur: 0.42,
          tailGain: 0.34,
        });
        // Pump rack clack
        this.synthMetallicClick(out, t + 0.24, 1100, 0.16);
        this.synthMetallicClick(out, t + 0.33, 1450, 0.18);
        break;

      case 'fire_sniper':
        this.synthGunshot(out, t, {
          bodyStartHz: 155 * p * microVar,
          bodyEndHz: 30,
          bodyDur: 0.24,
          bodyGain: 1.0,
          crackFreq: 3100 * p,
          crackQ: 0.75,
          crackDur: 0.22,
          crackGain: 0.92,
          tailDur: 0.58,
          tailGain: 0.36,
        });
        this.scheduleShellCasing(out, 0.48, 2900, 0.07);
        break;

      case 'fire_enemy':
        this.synthGunshot(out, t, {
          bodyStartHz: 165 * p * microVar,
          bodyEndHz: 54,
          bodyDur: 0.09,
          bodyGain: 0.58,
          crackFreq: 1700 * p,
          crackQ: 1.0,
          crackDur: 0.11,
          crackGain: 0.55,
          tailDur: 0.19,
          tailGain: 0.16,
        });
        break;

      case 'dry_fire':
        this.synthMetallicClick(out, t, 2200 * p, 0.32);
        break;

      case 'reload_start':
        this.synthMetallicClick(out, t, 1450 * p, 0.32);
        this.synthNoiseBurst(out, t + 0.05, 0.14, 1800, 'bandpass', 0.18);
        this.synthMetallicClick(out, t + 0.16, 980 * p, 0.25);
        break;

      case 'reload_mag_out':
        // Tactile magazine catch release + polymer/metal mag slide-out
        this.synthMetallicClick(out, t, 1780 * p, 0.34);
        this.synthNoiseBurst(out, t + 0.035, 0.13, 1350, 'bandpass', 0.24);
        this.synthToneDrop(out, t + 0.09, 640 * p, 340 * p, 0.08, 'triangle', 0.2);
        break;

      case 'reload_mag_in':
        // Solid CoD magazine slap + positive latch click
        this.synthToneDrop(out, t, 280 * p, 95, 0.075, 'triangle', 0.42);
        this.synthNoiseBurst(out, t, 0.06, 980, 'lowpass', 0.32);
        this.synthMetallicClick(out, t + 0.065, 1620 * p, 0.38);
        break;

      case 'reload_bolt_rack':
        // Dual-stage crisp slide/bolt pull-back and forward spring slam
        this.synthMetallicClick(out, t, 1920 * p, 0.34);
        this.synthNoiseBurst(out, t + 0.02, 0.09, 2600, 'bandpass', 0.22);
        this.synthMetallicClick(out, t + 0.11, 2480 * p, 0.42);
        this.synthToneDrop(out, t + 0.115, 520 * p, 190, 0.05, 'triangle', 0.26);
        break;

      case 'reload_complete':
        this.synthMetallicClick(out, t, 880 * p, 0.34);
        this.synthMetallicClick(out, t + 0.1, 1720 * p, 0.36);
        this.synthMetallicClick(out, t + 0.19, 2350 * p, 0.3);
        break;

      case 'shell_casing':
        this.scheduleShellCasing(out, 0.18 + Math.random() * 0.07, 4200 * p, 0.11);
        break;

      case 'ads_in':
        this.synthNoiseBurst(out, t, 0.075, 900, 'bandpass', 0.16);
        this.synthMetallicClick(out, t + 0.035, 2400 * p, 0.14);
        break;

      case 'ads_out':
        this.synthNoiseBurst(out, t, 0.065, 720, 'bandpass', 0.13);
        break;

      case 'weapon_switch':
        this.synthNoiseBurst(out, t, 0.09, 950, 'bandpass', 0.15);
        this.synthMetallicClick(out, t + 0.05, 1650 * p, 0.22);
        break;

      case 'melee_swing': {
        const src = this.makeNoise(this.pinkNoise, t, 0.18);
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(360, t);
        f.frequency.exponentialRampToValueAtTime(1150, t + 0.08);
        f.frequency.exponentialRampToValueAtTime(280, t + 0.17);
        f.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        src.connect(f);
        f.connect(g);
        g.connect(out);
        break;
      }

      case 'melee_hit':
        this.synthToneDrop(out, t, 150, 42, 0.14, 'triangle', 0.72);
        this.synthNoiseBurst(out, t, 0.09, 820, 'lowpass', 0.55);
        break;

      case 'grenade_throw':
        this.synthMetallicClick(out, t, 3400, 0.22);
        this.synthNoiseBurst(out, t + 0.04, 0.14, 720, 'bandpass', 0.24);
        break;

      case 'grenade_bounce':
        this.synthMetallicClick(out, t, 1150 * p * microVar, 0.28);
        this.synthToneDrop(out, t, 540 * microVar, 380, 0.065, 'triangle', 0.18);
        break;

      case 'explosion_grenade':
        this.synthExplosion(out, t, 1.0, false);
        break;

      case 'explosion_canister':
        this.synthMetallicClick(out, t, 1850, 0.4);
        this.synthExplosion(out, t, 1.25, true);
        break;

      case 'impact_concrete':
        this.synthNoiseBurst(out, t, 0.065, 1300 * microVar, 'bandpass', 0.28);
        this.synthToneDrop(out, t, 240, 80, 0.05, 'sine', 0.18);
        break;

      case 'impact_metal':
        this.synthMetallicClick(out, t, 2900 * microVar, 0.34);
        this.synthToneDrop(out, t, 1950 * microVar, 1320, 0.12, 'sine', 0.16);
        break;

      case 'impact_glass':
        this.synthNoiseBurst(out, t, 0.14, 5200, 'highpass', 0.3);
        this.synthToneDrop(out, t, 4400 * microVar, 3100, 0.09, 'sine', 0.18);
        this.synthToneDrop(out, t + 0.04, 5300 * microVar, 3800, 0.08, 'sine', 0.14);
        break;

      case 'impact_flesh':
        this.synthNoiseBurst(out, t, 0.055, 650, 'lowpass', 0.32);
        this.synthToneDrop(out, t, 140, 62, 0.06, 'sine', 0.26);
        break;

      case 'ricochet':
        this.synthToneDrop(out, t, 3600 * microVar, 1150 * microVar, 0.22, 'sine', 0.24);
        this.synthMetallicClick(out, t, 2800 * microVar, 0.22);
        break;

      case 'hitmarker':
        this.synthToneDrop(out, t, 2250, 1750, 0.038, 'triangle', 0.26);
        this.synthToneDrop(out, t + 0.022, 2700, 2100, 0.035, 'triangle', 0.22);
        break;

      case 'headshot_ping':
        this.synthToneDrop(out, t, 3350, 3100, 0.11, 'sine', 0.34);
        this.synthToneDrop(out, t, 5020, 4700, 0.09, 'triangle', 0.24);
        this.synthNoiseBurst(out, t, 0.05, 2200, 'bandpass', 0.22);
        break;

      case 'enemy_hurt':
        this.synthToneDrop(out, t, 210 * microVar, 120, 0.14, 'sawtooth', 0.22);
        this.synthNoiseBurst(out, t, 0.07, 900, 'bandpass', 0.2);
        break;

      case 'enemy_death':
        this.synthToneDrop(out, t, 190 * microVar, 68, 0.32, 'sawtooth', 0.26);
        this.synthNoiseBurst(out, t + 0.05, 0.14, 480, 'lowpass', 0.22);
        break;

      case 'enemy_alert':
        this.synthBeep(out, t, 820 * microVar, 0.06, 'triangle', 0.16);
        this.synthBeep(out, t + 0.065, 1120 * microVar, 0.07, 'triangle', 0.18);
        break;

      case 'player_hurt':
        this.synthToneDrop(out, t, 128, 44, 0.18, 'sawtooth', 0.45);
        this.synthNoiseBurst(out, t, 0.1, 1400, 'bandpass', 0.28);
        break;

      case 'player_death':
        this.synthToneDrop(out, t, 260, 42, 0.75, 'sawtooth', 0.42);
        this.synthToneDrop(out, t + 0.22, 620, 580, 0.85, 'sine', 0.2);
        break;

      case 'footstep':
        this.synthNoiseBurst(out, t, 0.055, 420 * microVar, 'lowpass', 0.22);
        this.synthToneDrop(out, t, 105 * microVar, 48, 0.055, 'sine', 0.16);
        break;

      case 'jump':
        this.synthNoiseBurst(out, t, 0.08, 520, 'bandpass', 0.18);
        this.synthToneDrop(out, t, 110, 170, 0.08, 'sine', 0.14);
        break;

      case 'land':
      case 'player_land':
        this.synthToneDrop(out, t, 96, 36, 0.12, 'sine', 0.38);
        this.synthNoiseBurst(out, t, 0.08, 380, 'lowpass', 0.28);
        break;

      case 'pickup_health':
        this.synthChime(out, t, [523.25, 659.25, 783.99], 0.065, 0.18, 'sine', 0.26);
        break;

      case 'pickup_ammo':
        this.synthMetallicClick(out, t, 1300, 0.28);
        this.synthMetallicClick(out, t + 0.065, 1950, 0.3);
        break;

      case 'pickup_weapon':
        this.synthMetallicClick(out, t, 1100, 0.3);
        this.synthChime(out, t + 0.04, [440, 659.25], 0.07, 0.18, 'triangle', 0.22);
        break;

      case 'pickup_disk':
        this.synthChime(out, t, [587.33, 739.99, 880, 1174.66], 0.07, 0.34, 'sine', 0.28);
        break;

      case 'ase_toggle':
        this.synthToneDrop(out, t, 320 * p, 920 * p, 0.22, 'sine', 0.24);
        this.synthToneDrop(out, t, 480 * p, 1380 * p, 0.22, 'triangle', 0.14);
        break;

      case 'ase_hum':
        this.synthToneDrop(out, t, 220, 240, 0.24, 'sine', 0.14);
        break;

      case 'ase_charge':
        this.synthToneDrop(out, t, 420 * p, 1280 * p, 0.28, 'sine', 0.24);
        this.synthToneDrop(out, t, 640 * p, 1920 * p, 0.28, 'triangle', 0.14);
        break;

      case 'ase_unlock':
        this.synthChime(out, t, [523.25, 783.99, 1046.5], 0.06, 0.28, 'sine', 0.28);
        break;

      case 'ase_scan_tick':
        this.synthToneDrop(out, t, 960 * p, 1080 * p, 0.055, 'sine', 0.2);
        break;

      case 'ase_scan_complete':
        this.synthChime(out, t, [659.25, 987.77, 1318.5], 0.065, 0.36, 'sine', 0.3);
        break;

      case 'alarm_metal_detector':
        for (let i = 0; i < 4; i++) {
          const bt = t + i * 0.15;
          this.synthBeep(out, bt, i % 2 === 0 ? 2860 : 2420, 0.095, 'square', 0.18);
        }
        break;

      case 'rappel_rope':
        this.synthNoiseBurst(out, t, 0.36, 1500, 'bandpass', 0.22);
        this.synthToneDrop(out, t, 580, 290, 0.32, 'triangle', 0.12);
        break;

      case 'door_open':
      case 'subway_door':
        this.synthNoiseBurst(out, t, 0.38, 1200, 'bandpass', 0.22);
        this.synthToneDrop(out, t, 180, 95, 0.32, 'sawtooth', 0.14);
        break;

      case 'door_locked':
        this.synthBeep(out, t, 210, 0.09, 'sawtooth', 0.22);
        this.synthBeep(out, t + 0.12, 165, 0.12, 'sawtooth', 0.22);
        break;

      case 'subway_crash':
        this.synthExplosion(out, t, 1.4, true);
        this.synthMetallicClick(out, t + 0.12, 1600, 0.45);
        this.synthMetallicClick(out, t + 0.32, 1180, 0.38);
        break;

      case 'radio_squelch':
        this.synthNoiseBurst(out, t, 0.075, 2900, 'bandpass', 0.24);
        this.synthBeep(out, t + 0.055, 1680, 0.045, 'sine', 0.18);
        this.synthBeep(out, t + 0.105, 2120, 0.05, 'sine', 0.16);
        break;

      case 'objective_update':
      case 'objective_updated':
        this.synthChime(out, t, [587.33, 880], 0.08, 0.24, 'triangle', 0.22);
        break;

      case 'checkpoint':
        this.synthChime(out, t, [523.25, 659.25, 1046.5], 0.07, 0.26, 'sine', 0.22);
        break;

      case 'metro_horn':
        this.synthBeep(out, t, 311.13, 0.72, 'sawtooth', 0.2);
        this.synthBeep(out, t, 392.0, 0.72, 'sawtooth', 0.18);
        this.synthBeep(out, t, 155.56, 0.72, 'triangle', 0.22);
        break;

      case 'ui_click':
        this.synthMetallicClick(out, t, 1980, 0.22);
        this.synthBeep(out, t + 0.012, 1180, 0.045, 'triangle', 0.2);
        this.synthBeep(out, t + 0.038, 1760, 0.038, 'sine', 0.16);
        break;

      case 'ui_hover':
        this.synthBeep(out, t, 1420, 0.024, 'triangle', 0.12);
        this.synthMetallicClick(out, t, 2600, 0.08);
        break;

      case 'ui_back':
        this.synthMetallicClick(out, t, 1400, 0.18);
        this.synthBeep(out, t + 0.01, 980, 0.045, 'triangle', 0.18);
        this.synthBeep(out, t + 0.038, 680, 0.05, 'sine', 0.14);
        break;
    }
  }

  private synthGunshot(
    dest: AudioNode,
    t: number,
    cfg: {
      bodyStartHz: number;
      bodyEndHz: number;
      bodyDur: number;
      bodyGain: number;
      crackFreq: number;
      crackQ: number;
      crackDur: number;
      crackGain: number;
      tailDur: number;
      tailGain: number;
    }
  ): void {
    // 1. Sub/punch transient oscillator
    this.synthToneDrop(dest, t, cfg.bodyStartHz, cfg.bodyEndHz, cfg.bodyDur, 'triangle', cfg.bodyGain);

    // 2. High-energy ballistic crack
    const crackSrc = this.makeNoise(this.whiteNoise, t, cfg.crackDur);
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(cfg.crackFreq, t);
    crackFilter.frequency.exponentialRampToValueAtTime(cfg.crackFreq * 0.35, t + cfg.crackDur);
    crackFilter.Q.setValueAtTime(cfg.crackQ, t);
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(cfg.crackGain, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + cfg.crackDur);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(dest);

    // 3. Airport terminal hall reverberant tail
    const tailSrc = this.makeNoise(this.pinkNoise, t + 0.015, cfg.tailDur);
    const tailFilter = this.ctx.createBiquadFilter();
    tailFilter.type = 'lowpass';
    tailFilter.frequency.setValueAtTime(1600, t + 0.015);
    tailFilter.frequency.exponentialRampToValueAtTime(280, t + cfg.tailDur);
    const tailGain = this.ctx.createGain();
    tailGain.gain.setValueAtTime(cfg.tailGain, t + 0.015);
    tailGain.gain.exponentialRampToValueAtTime(0.0008, t + cfg.tailDur);
    tailSrc.connect(tailFilter);
    tailFilter.connect(tailGain);
    tailGain.connect(dest);
  }

  private synthExplosion(
    dest: AudioNode,
    t: number,
    scale: number,
    fiery: boolean
  ): void {
    // Sub-bass pressure wave
    this.synthToneDrop(dest, t, 88, 19, 0.85 * scale, 'sine', 0.95);
    this.synthToneDrop(dest, t, 145, 30, 0.55 * scale, 'triangle', 0.72);

    // Massive low-pass rumble roar
    const roarDur = (fiery ? 1.45 : 1.05) * scale;
    const roar = this.makeNoise(this.pinkNoise, t, roarDur);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(fiery ? 2600 : 1900, t);
    lp.frequency.exponentialRampToValueAtTime(110, t + roarDur);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.95, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + roarDur);
    roar.connect(lp);
    lp.connect(rg);
    rg.connect(dest);

    // Initial high-frequency blast crack / shrapnel
    this.synthNoiseBurst(dest, t, 0.22, 3200, 'highpass', 0.55);
  }

  private synthToneDrop(
    dest: AudioNode,
    t: number,
    startHz: number,
    endHz: number,
    dur: number,
    type: OscillatorType,
    gainLevel: number
  ): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startHz), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, endHz), t + dur);
    g.gain.setValueAtTime(gainLevel, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private synthNoiseBurst(
    dest: AudioNode,
    t: number,
    dur: number,
    freq: number,
    filterType: BiquadFilterType,
    gainLevel: number
  ): void {
    const src = this.makeNoise(this.whiteNoise, t, dur);
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
  }

  private synthMetallicClick(
    dest: AudioNode,
    t: number,
    freq: number,
    gainLevel: number
  ): void {
    this.synthToneDrop(dest, t, freq, freq * 0.72, 0.04, 'square', gainLevel * 0.45);
    this.synthNoiseBurst(dest, t, 0.03, freq * 1.4, 'bandpass', gainLevel * 0.65);
  }

  private synthBeep(
    dest: AudioNode,
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gainLevel: number
  ): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainLevel, t + Math.min(0.008, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private synthChime(
    dest: AudioNode,
    t: number,
    notes: number[],
    stepSec: number,
    noteDur: number,
    type: OscillatorType,
    gainLevel: number
  ): void {
    notes.forEach((hz, idx) => {
      this.synthBeep(dest, t + idx * stepSec, hz, noteDur, type, gainLevel);
    });
  }
}
