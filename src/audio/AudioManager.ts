import type { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  type AudioEvent,
  type AudioEventId,
  type IAudioSubsystem,
  type MusicMood,
  type SettingsConfig,
  type Vec3,
} from '../core/types';
import { MusicEngine } from './MusicEngine';
import { SfxSynth, type ActiveLoopHandle } from './SfxSynth';

export interface AudioManagerOptions {
  eventBus: EventBus;
  initialSettings?: Partial<SettingsConfig>;
  extractedAudioUrls?: Partial<Record<AudioEventId, string>>;
  enableExtractedAudio?: boolean;
}

/** Optional mapping to locally extracted Wii ROM audio (gitignored in public deploys). */
export const ROM_EXTRACTED_AUDIO_URLS: Partial<Record<AudioEventId, string>> = {
  fire_usp45: '/assets/extracted/audio/sfx/weapons/usp45_fire.mp3',
  reload_complete: '/assets/extracted/audio/sfx/weapons/usp45_reload.mp3',
  fire_mp5: '/assets/extracted/audio/sfx/weapons/mp5_fire.mp3',
  fire_scar: '/assets/extracted/audio/sfx/weapons/scar_fire.mp3',
  dry_fire: '/assets/extracted/audio/sfx/weapons/empty_click.mp3',
  melee_swing: '/assets/extracted/audio/sfx/weapons/melee_swing.mp3',
  alarm_metal_detector: '/assets/extracted/audio/sfx/env/metal_detector.mp3',
  grenade_bounce: '/assets/extracted/audio/sfx/env/grenade_bounce.mp3',
  explosion_grenade: '/assets/extracted/audio/sfx/env/grenade_explode.mp3',
  explosion_canister: '/assets/extracted/audio/sfx/env/tank_explode.mp3',
  impact_glass: '/assets/extracted/audio/sfx/env/glass_break.mp3',
  impact_metal: '/assets/extracted/audio/sfx/env/impact_metal.mp3',
  impact_flesh: '/assets/extracted/audio/sfx/env/impact_flesh.mp3',
  radio_squelch: '/assets/extracted/audio/sfx/env/radio_click.mp3',
  door_open: '/assets/extracted/audio/sfx/env/subway_door.mp3',
  pickup_disk: '/assets/extracted/audio/sfx/env/pickup_disk.mp3',
  headshot_ping: '/assets/extracted/audio/sfx/env/headshot.mp3',
  pickup_health: '/assets/extracted/audio/sfx/env/pickup_health.mp3',
  pickup_ammo: '/assets/extracted/audio/sfx/env/pickup_ammo.mp3',
  ase_scan_tick: '/assets/extracted/audio/sfx/ase/ase_sonar.mp3',
};

export class AudioManager implements IAudioSubsystem {
  private readonly eventBus: EventBus;
  private readonly unsubs: Array<() => void> = [];

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxSynth: SfxSynth | null = null;
  private musicEngine: MusicEngine | null = null;
  private aseHumLoop: ActiveLoopHandle | null = null;

  private masterVolume: number;
  private sfxVolume: number;
  private musicVolume: number;
  private pendingMood: MusicMood = 'menu';
  private pendingAseActive = false;

  // Optional extracted audio buffers (if supplied from ROM extraction)
  private readonly pendingBufferUrls = new Map<AudioEventId, string>();
  private readonly decodedBuffers = new Map<AudioEventId, AudioBuffer>();

  // Listener position for lightweight 3D stereo panning & distance falloff
  private listenerPos: Vec3 = { x: 0, y: 1.7, z: 0 };
  private listenerYaw = 0;

  // Dedupe timestamps to avoid double-triggering domain+audio events
  private readonly lastPlayedMs = new Map<AudioEventId, number>();

  private readonly onFirstGestureBound: () => void;
  private disposed = false;

  constructor(options: AudioManagerOptions) {
    this.eventBus = options.eventBus;
    this.masterVolume = options.initialSettings?.masterVolume ?? DEFAULT_SETTINGS.masterVolume;
    this.sfxVolume = options.initialSettings?.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume;
    this.musicVolume = options.initialSettings?.musicVolume ?? DEFAULT_SETTINGS.musicVolume;

    const urlMap =
      options.extractedAudioUrls ??
      (options.enableExtractedAudio ? ROM_EXTRACTED_AUDIO_URLS : undefined);
    if (urlMap) {
      for (const [id, url] of Object.entries(urlMap)) {
        if (url) {
          this.pendingBufferUrls.set(id as AudioEventId, url);
        }
      }
    }

    this.onFirstGestureBound = () => {
      void this.unlock();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.onFirstGestureBound, { passive: true });
      window.addEventListener('keydown', this.onFirstGestureBound, { passive: true });
      window.addEventListener('click', this.onFirstGestureBound, { passive: true });
    }

    this.bindEvents();
  }

  private bindEvents(): void {
    this.unsubs.push(
      this.eventBus.on('audio:play', (ev) => {
        this.playEvent(ev);
      }),
      this.eventBus.on('audio:music_state', ({ mood }) => {
        this.setMusicMood(mood);
      }),
      this.eventBus.on('settings:changed', ({ settings }) => {
        this.setVolumes(settings.masterVolume, settings.sfxVolume, settings.musicVolume);
      }),
      this.eventBus.on('hud:snapshot', ({ snapshot }) => {
        this.listenerPos = snapshot.playerPosition;
        this.listenerYaw = snapshot.playerYaw;
      }),
      this.eventBus.on('ase:toggled', ({ active }) => {
        this.setAseHumActive(active);
        this.playWithCooldown({ id: 'ase_toggle', volume: 0.75, pitch: active ? 1.0 : 0.72 }, 180);
      }),
      this.eventBus.on('ase:scan_completed', () => {
        this.playWithCooldown({ id: 'ase_scan_complete', volume: 0.85 }, 250);
      }),
      this.eventBus.on('mission:radio', () => {
        this.playWithCooldown({ id: 'radio_squelch', volume: 0.65 }, 300);
      }),
      this.eventBus.on('mission:objective_updated', () => {
        this.playWithCooldown({ id: 'objective_update', volume: 0.65 }, 300);
      }),
      this.eventBus.on('combat:hit_confirmed', ({ isHeadshot }) => {
        this.playWithCooldown(
          { id: isHeadshot ? 'headshot_ping' : 'hitmarker', volume: 0.75 },
          45
        );
      }),
      this.eventBus.on('player:damaged', () => {
        this.playWithCooldown({ id: 'player_hurt', volume: 0.8 }, 140);
      }),
      this.eventBus.on('player:died', () => {
        this.setAseHumActive(false);
        this.playWithCooldown({ id: 'player_death', volume: 0.9 }, 500);
      }),
      this.eventBus.on('pickup:collected', ({ type }) => {
        if (type === 'health_small' || type === 'health_large') {
          this.playWithCooldown({ id: 'pickup_health', volume: 0.75 }, 160);
        } else if (type === 'ammo' || type === 'grenade') {
          this.playWithCooldown({ id: 'pickup_ammo', volume: 0.75 }, 160);
        } else if (type === 'weapon') {
          this.playWithCooldown({ id: 'pickup_weapon', volume: 0.8 }, 160);
        } else if (type === 'trust_disk') {
          this.playWithCooldown({ id: 'pickup_disk', volume: 0.85 }, 250);
        }
      })
    );
  }

  public async unlock(): Promise<void> {
    if (this.disposed || typeof window === 'undefined') return;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx();

        // Master output bus
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.masterVolume;
        this.masterGain.connect(this.ctx.destination);

        // Dynamics limiter on SFX bus so explosions & rapid fire stay punchy without clipping
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 12;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(limiter);
        limiter.connect(this.masterGain);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.masterGain);

        this.sfxSynth = new SfxSynth(this.ctx);
        this.musicEngine = new MusicEngine(this.ctx, this.musicGain);
        this.musicEngine.setMood(this.pendingMood);

        // Kick off loading any registered extracted audio buffers
        for (const [id, url] of this.pendingBufferUrls.entries()) {
          void this.loadBuffer(id, url);
        }
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      if (this.ctx.state === 'running') {
        this.removeUnlockListeners();
        this.musicEngine?.start();
        if (this.pendingAseActive && !this.aseHumLoop && this.sfxSynth && this.sfxGain) {
          this.aseHumLoop = this.sfxSynth.startAseHumLoop(this.sfxGain);
        }
      }
    } catch {
      // Never throw console errors if browser autoplay policy defers unlock
    }
  }

  private removeUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.onFirstGestureBound);
    window.removeEventListener('keydown', this.onFirstGestureBound);
    window.removeEventListener('click', this.onFirstGestureBound);
  }

  public async loadBuffer(id: AudioEventId, url: string): Promise<boolean> {
    this.pendingBufferUrls.set(id, url);
    if (!this.ctx) return false;
    try {
      const response = await fetch(url);
      if (!response.ok) return false;
      const arr = await response.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(arr);
      this.decodedBuffers.set(id, buffer);
      return true;
    } catch {
      return false;
    }
  }

  public setVolumes(master: number, sfx: number, music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.masterVolume, now, 0.03);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.musicGain?.gain.setTargetAtTime(this.musicVolume, now, 0.04);
  }

  public setMusicMood(mood: MusicMood): void {
    this.pendingMood = mood;
    this.musicEngine?.setMood(mood);
  }

  private setAseHumActive(active: boolean): void {
    this.pendingAseActive = active;
    if (!active) {
      this.aseHumLoop?.stop();
      this.aseHumLoop = null;
      return;
    }
    if (this.ctx && this.ctx.state === 'running' && this.sfxSynth && this.sfxGain) {
      if (!this.aseHumLoop) {
        this.aseHumLoop = this.sfxSynth.startAseHumLoop(this.sfxGain);
      }
    }
  }

  private playWithCooldown(event: AudioEvent, cooldownMs: number): void {
    const now = performance.now();
    const prev = this.lastPlayedMs.get(event.id) ?? 0;
    if (now - prev < cooldownMs) return;
    this.playEvent(event);
  }

  public playEvent(event: AudioEvent): void {
    if (this.disposed || !this.ctx || !this.sfxGain || !this.sfxSynth) return;
    if (this.ctx.state !== 'running') return;

    this.lastPlayedMs.set(event.id, performance.now());

    // Compute optional spatial attenuation & stereo panning
    let volume = event.volume ?? 0.85;
    let pan = 0;

    if (event.position) {
      const dx = event.position.x - this.listenerPos.x;
      const dy = event.position.y - this.listenerPos.y;
      const dz = event.position.z - this.listenerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const maxDist = 42;
      if (dist > maxDist) return;
      const atten = Math.max(0.08, 1 - dist / maxDist);
      volume *= atten * atten;

      if (dist > 0.25) {
        const sinY = Math.sin(this.listenerYaw);
        const cosY = Math.cos(this.listenerYaw);
        const localRight = dx * cosY - dz * sinY;
        pan = Math.max(-0.85, Math.min(0.85, localRight / Math.max(2, dist)));
      }
    }

    let targetNode: AudioNode = this.sfxGain;
    if (Math.abs(pan) > 0.04 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, this.ctx.currentTime);
      panner.connect(this.sfxGain);
      targetNode = panner;
    }

    // Prefer extracted AudioBuffer if loaded, otherwise synthesize procedurally
    const extractedBuffer = this.decodedBuffers.get(event.id);
    if (extractedBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = extractedBuffer;
      src.playbackRate.value = event.pitch ?? 1.0;
      src.loop = Boolean(event.loop);
      const gain = this.ctx.createGain();
      gain.gain.value = Math.max(0.001, volume);
      src.connect(gain);
      gain.connect(targetNode);
      src.start();
      return;
    }

    this.sfxSynth.play(event.id, targetNode, volume, event.pitch ?? 1.0);
  }

  public update(_dt: number): void {
    this.musicEngine?.update();
  }

  public reset(): void {
    this.setAseHumActive(false);
    this.lastPlayedMs.clear();
  }

  public dispose(): void {
    this.disposed = true;
    this.removeUnlockListeners();
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.setAseHumActive(false);
    this.musicEngine?.dispose();
    this.musicEngine = null;
    this.sfxSynth = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
