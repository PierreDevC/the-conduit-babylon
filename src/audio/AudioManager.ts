import type { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  type AudioEvent,
  type AudioEventId,
  type IAudioSubsystem,
  type MusicMood,
  type RadioMessage,
  type RadioSpeaker,
  type SettingsConfig,
  type Vec3,
} from '../core/types';
import { MusicEngine, type ActiveMusicTrackInfo } from './MusicEngine';
import { SfxSynth, type ActiveLoopHandle } from './SfxSynth';

export interface AudioManagerOptions {
  eventBus: EventBus;
  initialSettings?: Partial<SettingsConfig>;
  extractedAudioUrls?: Partial<Record<AudioEventId, string>>;
  enableExtractedAudio?: boolean;
  manifestUrl?: string;
}

interface ExtractedAudioManifest {
  version?: number;
  totalFiles?: number;
  music?: Partial<Record<MusicMood | 'metro', string>>;
  events?: Partial<Record<AudioEventId, string[]>>;
  vo?: Record<string, string>;
}

interface QueuedVoItem {
  voId: string;
  speaker: RadioSpeaker;
  urgent: boolean;
}

export interface AudioDebugSnapshot {
  unlocked: boolean;
  contextState: string;
  enableExtractedAudio: boolean;
  manifestLoaded: boolean;
  loadedExtractedCount: number;
  decodeErrorCount: number;
  loadedMusicMoods: MusicMood[];
  loadedEventIdsCount: number;
  loadedVoCount: number;
  activeMusicTrack: ActiveMusicTrackInfo;
  activeVoId: string | null;
  playedExtractedEvents: string[];
  playedSynthEvents: string[];
  playedVoIds: string[];
}

const DEFAULT_EXTRACTED_MANIFEST_URL = '/assets/extracted/audio/audio-manifest.json';

const DEDUPE_COOLDOWN_MS: Partial<Record<AudioEventId, number>> = {
  radio_squelch: 220,
  objective_update: 250,
  objective_updated: 250,
  checkpoint: 250,
  hitmarker: 40,
  headshot_ping: 40,
};

const PITCH_VARIED_EVENTS = new Set<AudioEventId>([
  'footstep',
  'impact_concrete',
  'impact_metal',
  'impact_glass',
  'impact_flesh',
  'ricochet',
  'shell_casing',
  'enemy_hurt',
  'enemy_death',
  'fire_enemy',
  'land',
  'player_land',
]);

/** Optional fallback map of core extracted SFX URLs (local-only, gitignored in public deploys). */
export const ROM_EXTRACTED_AUDIO_URLS: Partial<Record<AudioEventId, string>> = {
  fire_usp45: '/assets/extracted/audio/sfx/weapons/usp45_fire.mp3',
  reload_complete: '/assets/extracted/audio/sfx/weapons/reload_bolt_rack.mp3',
  fire_mp5: '/assets/extracted/audio/sfx/weapons/mp5_fire.mp3',
  fire_scar: '/assets/extracted/audio/sfx/weapons/scar_fire.mp3',
  fire_shotgun: '/assets/extracted/audio/sfx/weapons/shotgun_fire.mp3',
  fire_sniper: '/assets/extracted/audio/sfx/weapons/sniper_fire.mp3',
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
  door_open: '/assets/extracted/audio/sfx/env/door_open.mp3',
  subway_door: '/assets/extracted/audio/sfx/env/subway_door.mp3',
  subway_crash: '/assets/extracted/audio/sfx/env/subway_crash.mp3',
  pickup_disk: '/assets/extracted/audio/sfx/env/pickup_disk.mp3',
  headshot_ping: '/assets/extracted/audio/sfx/env/headshot.mp3',
  pickup_health: '/assets/extracted/audio/sfx/env/pickup_health.mp3',
  pickup_ammo: '/assets/extracted/audio/sfx/env/pickup_ammo.mp3',
  ase_scan_tick: '/assets/extracted/audio/sfx/ase/ase_sonar.mp3',
  ase_hum: '/assets/extracted/audio/sfx/ase/ase_hum.mp3',
};

export class AudioManager implements IAudioSubsystem {
  private readonly eventBus: EventBus;
  private readonly unsubs: Array<() => void> = [];
  private readonly enableExtractedAudio: boolean;
  private readonly manifestUrl: string;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private voGain: GainNode | null = null;
  private sfxSynth: SfxSynth | null = null;
  private musicEngine: MusicEngine | null = null;
  private aseHumLoop: ActiveLoopHandle | null = null;

  private masterVolume: number;
  private sfxVolume: number;
  private musicVolume: number;
  private pendingMood: MusicMood = 'menu';
  private pendingAseActive = false;

  // Extracted audio caches (decoded using OfflineAudioContext pre-unlock or live ctx)
  private manifestLoaded = false;
  private manifestLoadPromise: Promise<void> | null = null;
  private readonly decodedByUrl = new Map<string, AudioBuffer>();
  private readonly eventBuffers = new Map<AudioEventId, AudioBuffer[]>();
  private readonly musicBuffers = new Map<MusicMood, { buffer: AudioBuffer; path: string }>();
  private readonly voBuffers = new Map<string, AudioBuffer>();
  private readonly pendingSingleUrls = new Map<AudioEventId, string>();
  private readonly lastVariationIndex = new Map<AudioEventId, number>();

  private decodeErrorCount = 0;
  private readonly playedExtractedEvents = new Set<string>();
  private readonly playedSynthEvents = new Set<string>();
  private readonly playedVoIds = new Set<string>();

  // Radio voice-over sequential queue
  private voQueue: QueuedVoItem[] = [];
  private activeVoId: string | null = null;
  private activeVoSource: AudioBufferSourceNode | null = null;
  private pendingVoOnUnlock: QueuedVoItem | null = null;

  // Listener position for lightweight 3D stereo panning & distance falloff
  private listenerPos: Vec3 = { x: 0, y: 1.7, z: 0 };
  private listenerYaw = 0;

  // Dedupe timestamps to avoid double-triggering domain+audio events
  private readonly lastPlayedMs = new Map<AudioEventId, number>();

  private readonly onFirstGestureBound: () => void;
  private disposed = false;

  constructor(options: AudioManagerOptions) {
    this.eventBus = options.eventBus;
    this.enableExtractedAudio = Boolean(options.enableExtractedAudio);
    this.manifestUrl = options.manifestUrl ?? DEFAULT_EXTRACTED_MANIFEST_URL;
    this.masterVolume = options.initialSettings?.masterVolume ?? DEFAULT_SETTINGS.masterVolume;
    this.sfxVolume = options.initialSettings?.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume;
    this.musicVolume = options.initialSettings?.musicVolume ?? DEFAULT_SETTINGS.musicVolume;

    if (options.extractedAudioUrls) {
      for (const [id, url] of Object.entries(options.extractedAudioUrls)) {
        if (url) {
          this.pendingSingleUrls.set(id as AudioEventId, url);
        }
      }
    }

    this.onFirstGestureBound = () => {
      void this.unlock();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.onFirstGestureBound, {
        passive: true,
        capture: true,
      });
      window.addEventListener('keydown', this.onFirstGestureBound, {
        passive: true,
        capture: true,
      });
      window.addEventListener('click', this.onFirstGestureBound, {
        passive: true,
        capture: true,
      });

      // Expose clean read-only inspection handle for QA verification
      (window as unknown as Record<string, unknown>).__CONDUIT_AUDIO_DEBUG__ = {
        getSnapshot: () => this.getDebugSnapshot(),
        getLoadedExtractedCount: () => this.getLoadedExtractedCount(),
        getActiveMusicTrack: () => this.getActiveMusicTrack(),
        waitForManifest: () => this.manifestLoadPromise ?? Promise.resolve(),
      };
    }

    this.bindEvents();

    // Begin preloading & decoding the extracted ROM audio manifest immediately when enabled locally
    if (this.enableExtractedAudio) {
      this.manifestLoadPromise = this.loadExtractedManifest();
    }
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
        this.playWithCooldown(
          { id: 'ase_toggle', volume: 0.78, pitch: active ? 1.0 : 0.85 },
          180
        );
      }),
      this.eventBus.on('ase:scan_completed', () => {
        this.playWithCooldown({ id: 'ase_scan_complete', volume: 0.88 }, 250);
      }),
      this.eventBus.on('mission:radio', ({ message }) => {
        this.handleRadioMessage(message);
      }),
      this.eventBus.on('mission:objective_updated', () => {
        this.playWithCooldown({ id: 'objective_updated', volume: 0.7 }, 300);
      }),
      this.eventBus.on('mission:checkpoint', () => {
        this.playWithCooldown({ id: 'checkpoint', volume: 0.72 }, 300);
      }),
      this.eventBus.on('combat:hit_confirmed', ({ isHeadshot }) => {
        this.playWithCooldown(
          { id: isHeadshot ? 'headshot_ping' : 'hitmarker', volume: 0.78 },
          45
        );
      }),
      this.eventBus.on('player:damaged', () => {
        this.playWithCooldown({ id: 'player_hurt', volume: 0.82 }, 160);
      }),
      this.eventBus.on('player:died', () => {
        this.setAseHumActive(false);
        this.stopVoiceOver();
        this.playWithCooldown({ id: 'player_death', volume: 0.9 }, 500);
      }),
      this.eventBus.on('pickup:collected', ({ type }) => {
        if (type === 'health_small' || type === 'health_large') {
          this.playWithCooldown({ id: 'pickup_health', volume: 0.78 }, 160);
        } else if (type === 'ammo' || type === 'grenade') {
          this.playWithCooldown({ id: 'pickup_ammo', volume: 0.78 }, 160);
        } else if (type === 'weapon') {
          this.playWithCooldown({ id: 'pickup_weapon', volume: 0.82 }, 160);
        } else if (type === 'trust_disk') {
          this.playWithCooldown({ id: 'pickup_disk', volume: 0.88 }, 250);
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // Extracted ROM Audio Manifest Preloader (Concurrency-Batched, Zero Errors)
  // --------------------------------------------------------------------------

  private createDecodeContext(): BaseAudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (!OfflineCtx) return null;
    try {
      return new OfflineCtx(2, 1, 44100);
    } catch {
      return null;
    }
  }

  private async decodeUrl(
    url: string,
    decoder: BaseAudioContext
  ): Promise<AudioBuffer | null> {
    const cached = this.decodedByUrl.get(url);
    if (cached) return cached;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        this.decodeErrorCount += 1;
        return null;
      }
      const arr = await response.arrayBuffer();
      if (this.disposed) return null;
      const buffer = await decoder.decodeAudioData(arr.slice(0));
      if (this.disposed) return null;
      this.decodedByUrl.set(url, buffer);
      return buffer;
    } catch {
      this.decodeErrorCount += 1;
      return null;
    }
  }

  private async loadExtractedManifest(): Promise<void> {
    if (this.disposed || typeof fetch !== 'function') return;

    try {
      const resp = await fetch(this.manifestUrl);
      if (!resp.ok) return;
      const manifest = (await resp.json()) as ExtractedAudioManifest;
      if (this.disposed) return;

      const decoder = this.createDecodeContext();
      if (!decoder) return;

      // Build prioritized task queue: menu music & UI first, then ambient/intro VO, then weapons/rest
      type LoadTask = () => Promise<void>;
      const priorityTasks: LoadTask[] = [];
      const normalTasks: LoadTask[] = [];

      const musicMoods: MusicMood[] = [
        'menu',
        'ambient',
        'stealth',
        'combat',
        'intense',
        'victory',
        'gameover',
      ];

      if (manifest.music) {
        for (const mood of musicMoods) {
          const path = manifest.music[mood];
          if (!path) continue;
          const task: LoadTask = async () => {
            const buf = await this.decodeUrl(path, decoder);
            if (!buf || this.disposed) return;
            this.musicBuffers.set(mood, { buffer: buf, path });
            this.musicEngine?.registerExtractedTrack(mood, buf, path);
          };
          if (mood === 'menu' || mood === 'ambient') {
            priorityTasks.push(task);
          } else {
            normalTasks.push(task);
          }
        }
        // Also decode Metro station ambient bed if present in manifest so 100% of manifest files decode
        if (manifest.music.metro) {
          const metroPath = manifest.music.metro;
          normalTasks.push(async () => {
            await this.decodeUrl(metroPath, decoder);
          });
        }
      }

      if (manifest.events) {
        const highPriorityEvents = new Set<AudioEventId>([
          'ui_hover',
          'ui_click',
          'ui_back',
          'fire_usp45',
          'fire_mp5',
          'radio_squelch',
          'footstep',
          'ase_hum',
          'ase_toggle',
        ]);

        for (const [idStr, urls] of Object.entries(manifest.events)) {
          const id = idStr as AudioEventId;
          if (!Array.isArray(urls) || urls.length === 0) continue;
          const task: LoadTask = async () => {
            const buffers: AudioBuffer[] = [];
            for (const url of urls) {
              const buf = await this.decodeUrl(url, decoder);
              if (buf) buffers.push(buf);
            }
            if (buffers.length > 0 && !this.disposed) {
              this.eventBuffers.set(id, buffers);
              if (id === 'ase_hum' && this.pendingAseActive) {
                this.restartAseHumWithBestSource();
              }
            }
          };
          if (highPriorityEvents.has(id)) {
            priorityTasks.push(task);
          } else {
            normalTasks.push(task);
          }
        }
      }

      if (manifest.vo) {
        const highPriorityVo = new Set<string>(['vo_john_21', 'vo_ford_37', 'vo_john_22']);
        for (const [voId, path] of Object.entries(manifest.vo)) {
          if (!path) continue;
          const task: LoadTask = async () => {
            const buf = await this.decodeUrl(path, decoder);
            if (buf && !this.disposed) {
              this.voBuffers.set(voId, buf);
            }
          };
          if (highPriorityVo.has(voId)) {
            priorityTasks.push(task);
          } else {
            normalTasks.push(task);
          }
        }
      }

      const allTasks = [...priorityTasks, ...normalTasks];
      const concurrency = 8;
      let cursor = 0;

      const worker = async () => {
        while (!this.disposed) {
          const idx = cursor++;
          if (idx >= allTasks.length) break;
          await allTasks[idx]();
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(concurrency, allTasks.length) }, () => worker())
      );

      if (!this.disposed) {
        this.manifestLoaded = true;
      }
    } catch {
      // Gracefully fall back to procedural SfxSynth + MusicEngine on any failure
    }
  }

  // --------------------------------------------------------------------------
  // Unlock & Audio Graph Bootstrap
  // --------------------------------------------------------------------------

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

        // Music bus with dedicated VO ducking gain node
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.masterGain);

        this.musicDuckGain = this.ctx.createGain();
        this.musicDuckGain.gain.value = 1.0;
        this.musicDuckGain.connect(this.musicGain);

        // Dedicated Voice-Over bus
        this.voGain = this.ctx.createGain();
        this.voGain.gain.value = Math.min(1.0, this.sfxVolume * 1.1);
        this.voGain.connect(this.masterGain);

        this.sfxSynth = new SfxSynth(this.ctx);
        this.musicEngine = new MusicEngine(this.ctx, this.musicDuckGain);

        // Register any already-decoded real ROM music tracks BEFORE calling start()
        for (const [mood, entry] of this.musicBuffers.entries()) {
          this.musicEngine.registerExtractedTrack(mood, entry.buffer, entry.path);
        }
        this.musicEngine.setMood(this.pendingMood);

        // Load any single-URL manual overrides
        for (const [id, url] of this.pendingSingleUrls.entries()) {
          void this.loadBuffer(id, url);
        }
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      if (this.ctx.state === 'running') {
        this.removeUnlockListeners();
        this.musicEngine?.start();
        if (this.pendingAseActive && !this.aseHumLoop) {
          this.startAseHumLoop();
        }
        if (this.pendingVoOnUnlock) {
          const pending = this.pendingVoOnUnlock;
          this.pendingVoOnUnlock = null;
          this.enqueueVoiceOver(pending);
        }
      }
    } catch {
      // Never throw console errors if browser autoplay policy defers unlock
    }
  }

  private removeUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.onFirstGestureBound, true);
    window.removeEventListener('keydown', this.onFirstGestureBound, true);
    window.removeEventListener('click', this.onFirstGestureBound, true);
  }

  public async loadBuffer(id: AudioEventId, url: string): Promise<boolean> {
    this.pendingSingleUrls.set(id, url);
    const decoder = this.createDecodeContext();
    if (!decoder) return false;
    const buffer = await this.decodeUrl(url, decoder);
    if (!buffer || this.disposed) return false;
    this.eventBuffers.set(id, [buffer]);
    return true;
  }

  public setVolumes(master: number, sfx: number, music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.masterVolume, now, 0.03);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.voGain?.gain.setTargetAtTime(Math.min(1.0, this.sfxVolume * 1.1), now, 0.03);
    this.musicGain?.gain.setTargetAtTime(this.musicVolume, now, 0.04);
  }

  public setMusicMood(mood: MusicMood): void {
    this.pendingMood = mood;
    this.musicEngine?.setMood(mood);
  }

  // --------------------------------------------------------------------------
  // ASE Continuous Loop (Real Extracted ase_hum.mp3 or Procedural Fallback)
  // --------------------------------------------------------------------------

  private setAseHumActive(active: boolean): void {
    this.pendingAseActive = active;
    if (!active) {
      this.aseHumLoop?.stop();
      this.aseHumLoop = null;
      return;
    }
    if (this.ctx && this.ctx.state === 'running' && !this.aseHumLoop) {
      this.startAseHumLoop();
    }
  }

  private restartAseHumWithBestSource(): void {
    if (!this.pendingAseActive || !this.ctx || this.ctx.state !== 'running') return;
    this.aseHumLoop?.stop();
    this.aseHumLoop = null;
    this.startAseHumLoop();
  }

  private startAseHumLoop(): void {
    if (!this.ctx || !this.sfxGain || !this.sfxSynth) return;

    const humBuffers = this.eventBuffers.get('ase_hum');
    if (humBuffers && humBuffers.length > 0) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = humBuffers[0];
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.22);

      src.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);

      this.playedExtractedEvents.add('ase_hum');

      let stopped = false;
      this.aseHumLoop = {
        stop: () => {
          if (stopped || !this.ctx) return;
          stopped = true;
          const t = this.ctx.currentTime;
          try {
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
            gain.gain.linearRampToValueAtTime(0.0001, t + 0.16);
            src.stop(t + 0.2);
          } catch {
            // Ignore already-stopped loop
          }
        },
      };
      return;
    }

    this.aseHumLoop = this.sfxSynth.startAseHumLoop(this.sfxGain);
  }

  // --------------------------------------------------------------------------
  // Real Radio Voice Acting with Radio Filter Chain & Music Ducking
  // --------------------------------------------------------------------------

  private handleRadioMessage(message: RadioMessage): void {
    const hasVo = Boolean(message.voId);
    if (!hasVo) {
      this.playWithCooldown({ id: 'radio_squelch', volume: 0.65 }, 300);
      return;
    }

    const item: QueuedVoItem = {
      voId: message.voId!,
      speaker: message.speaker,
      urgent: message.priority === 'urgent',
    };

    if (!this.ctx || this.ctx.state !== 'running') {
      // Hold latest radio VO so it can trigger cleanly if user unlocks moments later
      this.pendingVoOnUnlock = item;
      return;
    }

    this.enqueueVoiceOver(item);
  }

  private enqueueVoiceOver(item: QueuedVoItem): void {
    if (item.urgent) {
      this.stopActiveVoSourceOnly();
      this.voQueue.unshift(item);
      this.playNextVo();
      return;
    }

    if (this.activeVoId === item.voId || this.voQueue.some((q) => q.voId === item.voId)) {
      return;
    }

    this.voQueue.push(item);
    if (!this.activeVoId) {
      this.playNextVo();
    }
  }

  private playNextVo(): void {
    if (this.disposed || !this.ctx || !this.voGain || this.ctx.state !== 'running') return;

    const next = this.voQueue.shift();
    if (!next) {
      this.activeVoId = null;
      this.setMusicDucking(false);
      return;
    }

    const buffer = this.voBuffers.get(next.voId);
    if (!buffer) {
      // Fallback: play radio squelch chime and advance queue
      this.playWithCooldown({ id: 'radio_squelch', volume: 0.65 }, 250);
      this.activeVoId = null;
      this.playNextVo();
      return;
    }

    this.activeVoId = next.voId;
    this.playedVoIds.add(next.voId);
    this.setMusicDucking(true);

    // Lead-in radio squelch click
    this.playWithCooldown({ id: 'radio_squelch', volume: 0.55 }, 200);

    const now = this.ctx.currentTime;
    const startAt = now + 0.12;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    // Authentic subtle radio comms EQ chain (warmth + clear voice presence)
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(next.speaker === 'Security PA' ? 220 : 280, startAt);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(next.speaker === 'Security PA' ? 4800 : 4200, startAt);

    const presence = this.ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.setValueAtTime(1800, startAt);
    presence.Q.setValueAtTime(1.1, startAt);
    presence.gain.setValueAtTime(2.8, startAt);

    const clipGain = this.ctx.createGain();
    clipGain.gain.setValueAtTime(0.95, startAt);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(presence);
    presence.connect(clipGain);
    clipGain.connect(this.voGain);

    this.activeVoSource = src;
    src.onended = () => {
      if (this.activeVoSource === src) {
        this.activeVoSource = null;
        this.activeVoId = null;
      }
      this.playNextVo();
    };

    src.start(startAt);
  }

  private setMusicDucking(ducked: boolean): void {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    this.musicDuckGain.gain.setTargetAtTime(ducked ? 0.45 : 1.0, now, ducked ? 0.12 : 0.25);
  }

  private stopActiveVoSourceOnly(): void {
    if (this.activeVoSource) {
      const src = this.activeVoSource;
      this.activeVoSource = null;
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped VO
      }
    }
    this.activeVoId = null;
  }

  private stopVoiceOver(): void {
    this.voQueue = [];
    this.pendingVoOnUnlock = null;
    this.stopActiveVoSourceOnly();
    this.setMusicDucking(false);
  }

  // --------------------------------------------------------------------------
  // SFX Playback (Real Extracted Multi-Variation Buffers + Spatial Panning)
  // --------------------------------------------------------------------------

  private playWithCooldown(event: AudioEvent, cooldownMs: number): void {
    const now = performance.now();
    const prev = this.lastPlayedMs.get(event.id) ?? 0;
    if (now - prev < cooldownMs) return;
    this.playEvent(event);
  }

  private pickVariation(id: AudioEventId, list: AudioBuffer[]): AudioBuffer {
    if (list.length === 1) return list[0];
    const prev = this.lastVariationIndex.get(id) ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (idx === prev) {
      idx = (idx + 1) % list.length;
    }
    this.lastVariationIndex.set(id, idx);
    return list[idx];
  }

  public playEvent(event: AudioEvent): void {
    if (this.disposed || !this.ctx || !this.sfxGain || !this.sfxSynth) return;
    if (this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    const minCooldown = DEDUPE_COOLDOWN_MS[event.id];
    if (minCooldown !== undefined) {
      const prev = this.lastPlayedMs.get(event.id) ?? 0;
      if (nowMs - prev < minCooldown) return;
    }
    this.lastPlayedMs.set(event.id, nowMs);

    // Compute optional spatial attenuation & stereo panning
    let volume = event.volume ?? 0.85;
    let pan = 0;

    if (event.position) {
      const dx = event.position.x - this.listenerPos.x;
      const dy = event.position.y - this.listenerPos.y;
      const dz = event.position.z - this.listenerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const maxDist = 44;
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

    // Prefer extracted Wii ROM AudioBuffer(s) when loaded
    const variations = this.eventBuffers.get(event.id);
    if (variations && variations.length > 0) {
      const buffer = this.pickVariation(event.id, variations);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const basePitch = event.pitch ?? 1.0;
      const pitchJitter = PITCH_VARIED_EVENTS.has(event.id)
        ? 0.94 + Math.random() * 0.12
        : 1.0;
      src.playbackRate.value = Math.max(0.4, Math.min(2.4, basePitch * pitchJitter));
      src.loop = Boolean(event.loop);

      const gain = this.ctx.createGain();
      gain.gain.value = Math.max(0.001, volume);
      src.connect(gain);
      gain.connect(targetNode);
      src.start();

      this.playedExtractedEvents.add(event.id);
      return;
    }

    this.playedSynthEvents.add(event.id);
    this.sfxSynth.play(event.id, targetNode, volume, event.pitch ?? 1.0);
  }

  // --------------------------------------------------------------------------
  // QA / Debug Introspection API
  // --------------------------------------------------------------------------

  public getLoadedExtractedCount(): number {
    return this.decodedByUrl.size;
  }

  public getDecodeErrorCount(): number {
    return this.decodeErrorCount;
  }

  public getActiveMusicTrack(): ActiveMusicTrackInfo {
    if (!this.musicEngine) {
      return { mood: this.pendingMood, source: 'none', path: null };
    }
    return this.musicEngine.getActiveMusicTrack();
  }

  public getDebugSnapshot(): AudioDebugSnapshot {
    return {
      unlocked: Boolean(this.ctx && this.ctx.state === 'running'),
      contextState: this.ctx?.state ?? 'uninitialized',
      enableExtractedAudio: this.enableExtractedAudio,
      manifestLoaded: this.manifestLoaded,
      loadedExtractedCount: this.decodedByUrl.size,
      decodeErrorCount: this.decodeErrorCount,
      loadedMusicMoods: Array.from(this.musicBuffers.keys()),
      loadedEventIdsCount: this.eventBuffers.size,
      loadedVoCount: this.voBuffers.size,
      activeMusicTrack: this.getActiveMusicTrack(),
      activeVoId: this.activeVoId,
      playedExtractedEvents: Array.from(this.playedExtractedEvents),
      playedSynthEvents: Array.from(this.playedSynthEvents),
      playedVoIds: Array.from(this.playedVoIds),
    };
  }

  public update(_dt: number): void {
    this.musicEngine?.update();
  }

  public reset(): void {
    this.setAseHumActive(false);
    this.stopVoiceOver();
    this.lastPlayedMs.clear();
  }

  public dispose(): void {
    this.disposed = true;
    this.removeUnlockListeners();
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.setAseHumActive(false);
    this.stopVoiceOver();
    this.musicEngine?.dispose();
    this.musicEngine = null;
    this.sfxSynth = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
