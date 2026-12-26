import {
  Color3,
  Color4,
  ColorCurves,
  DefaultRenderingPipeline,
  Engine,
  HemisphericLight,
  ImageProcessingConfiguration,
  MeshBuilder,
  PointLight,
  Scene,
  SSAO2RenderingPipeline,
  TransformNode,
  UniversalCamera,
  Vector3,
} from '@babylonjs/core';
import { AudioManager } from '../audio';
import { EnemyManager } from '../enemies';
import { buildAirportLevel } from '../level';
import { MissionDirector } from '../mission';
import { PlayerController } from '../player';
import { UIManager } from '../ui';
import { VfxManager } from '../vfx';
import { WeaponManager } from '../weapons';
import { AssetRegistry } from './AssetRegistry';
import { EventBus } from './EventBus';
import {
  createInitialGameState,
  createInitialStats,
  DEFAULT_SETTINGS,
  EngineModules,
  fromVector3,
  GamePhase,
  GameState,
  HudSnapshot,
  IUISubsystem,
  RadarBlip,
  SettingsConfig,
  vec3,
} from './types';

export interface GameEngineOptions {
  canvas: HTMLCanvasElement;
  uiRoot: HTMLElement;
  enableStubPreview?: boolean;
}

export class GameEngine {
  public readonly canvas: HTMLCanvasElement;
  public readonly uiRoot: HTMLElement;
  public readonly engine: Engine;
  public readonly scene: Scene;
  public readonly camera: UniversalCamera;
  public readonly pipeline: DefaultRenderingPipeline;
  public readonly eventBus: EventBus;
  public readonly assets: AssetRegistry;
  public readonly state: GameState;

  private ssaoPipeline: SSAO2RenderingPipeline | null = null;
  private modules: EngineModules = {};
  private stubRoot: TransformNode | null = null;
  private menuCameraTime = 0;
  private running = false;
  private hudEmitAccum = 0;
  private lastTimestamp = 0;

  private readonly onResizeBound: () => void;
  private readonly onPointerLockChangeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onCanvasClickBound: () => void;
  private readonly onFirstGestureBound: () => void;
  private audioUnlocked = false;

  constructor(options: GameEngineOptions) {
    this.canvas = options.canvas;
    this.uiRoot = options.uiRoot;
    this.eventBus = new EventBus();
    this.state = createInitialGameState();

    this.engine = new Engine(this.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Avoid KHR_parallel_shader_compile race when transient VFX/enemy materials dispose mid-compile
    this.engine.getCaps().parallelShaderCompile = undefined;
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.025, 0.045, 0.08, 1);
    this.scene.ambientColor = new Color3(0.08, 0.12, 0.18);
    this.scene.collisionsEnabled = true;
    this.scene.gravity = new Vector3(0, -18, 0);

    // Subtle atmospheric depth fog
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.0062;
    this.scene.fogColor = new Color3(0.05, 0.075, 0.11);

    // Clear depth (not stencil) for renderingGroupId 1 (FPS viewmodels) and 2 (ASE X-ray beacons)
    this.scene.setRenderingAutoClearDepthStencil(1, true, true, false);
    this.scene.setRenderingAutoClearDepthStencil(2, true, true, false);

    this.assets = new AssetRegistry(this.scene);

    // Immediate procedural sunset/steel-blue IBL fallback (upgraded automatically if manifest loads .env/.hdr)
    this.scene.environmentTexture = this.assets.createFallbackEnvironmentTexture();
    this.scene.environmentIntensity = 0.85;

    // Player FPS Camera
    this.camera = new UniversalCamera('playerCamera', new Vector3(0, 1.72, -4.5), this.scene);
    this.camera.minZ = 0.08;
    this.camera.maxZ = 420;
    this.camera.fov = (this.state.settings.fov * Math.PI) / 180;
    this.camera.inputs.clear(); // Controlled by PlayerController / AimSystem
    this.scene.activeCamera = this.camera;

    // AAA Console Post-Processing Pipeline (ACES Filmic, Color Grading, Restrained Bloom, Sharpen, FXAA, Vignette)
    this.pipeline = new DefaultRenderingPipeline(
      'quantum3Pipeline',
      true,
      this.scene,
      [this.camera]
    );
    this.configurePipeline(this.state.settings);
    this.configureSSAO(this.state.settings);

    // Bind core events & DOM listeners
    this.onResizeBound = () => this.engine.resize();
    this.onPointerLockChangeBound = () => this.handlePointerLockChange();
    this.onKeyDownBound = (e: KeyboardEvent) => this.handleGlobalKeyDown(e);
    this.onCanvasClickBound = () => this.handleCanvasClick();
    this.onFirstGestureBound = () => this.handleAudioUnlockGesture();

    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('pointerdown', this.onFirstGestureBound, true);
    window.addEventListener('keydown', this.onFirstGestureBound, true);
    this.canvas.addEventListener('click', this.onCanvasClickBound);

    this.bindCoreEventHandlers();

    if (options.enableStubPreview) {
      this.buildStubPreview();
    }
  }

  // --------------------------------------------------------------------------
  // Full Mission Bootstrap (Async GLB/PBR/IBL Preload + All Subsystems)
  // --------------------------------------------------------------------------

  public async loadFullMission(): Promise<void> {
    // 1. Mount UI immediately so the Conduit Loading Screen shows real preload progress
    const ui: IUISubsystem = new UIManager({
      uiRoot: this.uiRoot,
      eventBus: this.eventBus,
      initialSettings: this.state.settings,
      onUpdateSettings: (partial) => this.updateSettings(partial),
      onReturnToMenu: () => this.setPhase('menu'),
    });

    this.modules.ui = ui;
    this.state.phase = 'loading';
    ui.setGameState?.(this.state);
    ui.setLoadingProgress?.(0.02, 'Connecting to Trust Tactical Network');

    // 2. Preload external GLB models, photographic PBR texture sets, and IBL environment map
    await this.assets.preloadFromManifest('/models/manifest.json', (progress, label) => {
      ui.setLoadingProgress?.(progress, label);
    });

    // Upgrade scene IBL environment texture if manifest provided a real .env / .hdr
    const loadedEnv = this.assets.getEnvironmentTexture();
    if (loadedEnv) {
      const previousEnv = this.scene.environmentTexture;
      this.scene.environmentTexture = loadedEnv;
      this.scene.environmentIntensity = this.assets.getEnvironmentIntensity();
      if (previousEnv && previousEnv !== loadedEnv) {
        previousEnv.dispose();
      }
    }

    ui.setLoadingProgress?.(0.96, 'Constructing Reagan National Terminal');

    // 3. Level architecture, photographic PBR materials, lighting, triggers, doors, canisters, Metro train
    const level = buildAirportLevel(this.scene, this.assets, this.eventBus);

    // 4. Combat VFX & ASE X-ray overlay
    const vfx = new VfxManager(this.scene, this.eventBus);

    // 5. Web Audio engine (auto-loads local Wii ROM audio on localhost; procedural fallback on public hosts)
    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '[::1]');

    const audio = new AudioManager({
      eventBus: this.eventBus,
      initialSettings: this.state.settings,
      enableExtractedAudio: isLocalhost,
    });
    if (this.audioUnlocked) {
      void audio.unlock?.();
    }

    // 6. FPS Player controller (CoD movement, PC Mouse + Gamepad aiming, health)
    const player = new PlayerController({
      scene: this.scene,
      camera: this.camera,
      canvas: this.canvas,
      eventBus: this.eventBus,
      settings: this.state.settings,
      levelData: level,
    });
    player.setEnabled(false);

    // 7. Weapons, Ballistics, Frag Grenades, and All-Seeing Eye scanner
    const weapons = new WeaponManager({
      scene: this.scene,
      camera: this.camera,
      eventBus: this.eventBus,
      player,
      assets: this.assets,
      levelData: level,
      startingWeapons: ['usp45', 'mp5'],
    });
    weapons.setEnabled(false);

    // 8. Tactical Enemy AI (Rigged GLB Trust Agents, Balcony Snipers, Rappel Squad)
    const enemies = new EnemyManager({
      scene: this.scene,
      eventBus: this.eventBus,
      assets: this.assets,
      level,
      getPlayerPosition: () => player.getPosition(),
      getPlayerYaw: () => player.getYaw(),
      getPlayerHealth: () => player.getHealth(),
      getPlayerMaxHealth: () => player.getMaxHealth(),
    });

    // 9. Mission Director (7-beat Contagion progression, objectives, radio, pickups)
    const mission = new MissionDirector({
      scene: this.scene,
      eventBus: this.eventBus,
      assets: this.assets,
      level,
      enemyManager: enemies,
      getPlayerPosition: () => player.getPosition(),
      getPlayerHealth: () => player.getHealth(),
      getPlayerMaxHealth: () => player.getMaxHealth(),
      getStats: () => this.state.stats,
    });

    this.registerModules({
      level,
      vfx,
      audio,
      player,
      weapons,
      enemies,
      mission,
      ui,
    });

    // Place player cleanly at spawn (menu camera overrides framing until gameplay starts)
    player.teleport(level.playerSpawn.position, level.playerSpawn.rotationY);

    // Enforce depth-clear flags for viewmodels (group 1) and ASE beacons (group 2)
    this.scene.setRenderingAutoClearDepthStencil(1, true, true, false);
    this.scene.setRenderingAutoClearDepthStencil(2, true, true, false);

    ui.setLoadingProgress?.(1, 'Mission Ready');
    this.updateMenuCamera(0);
    this.setPhase('menu');
    this.eventBus.emit('audio:music_state', { mood: 'menu' });
  }

  // --------------------------------------------------------------------------
  // AAA Rendering Pipeline, SSAO2 & Settings
  // --------------------------------------------------------------------------

  private configurePipeline(settings: SettingsConfig): void {
    const samplesMap = { low: 1, medium: 2, high: 4 } as const;
    this.pipeline.samples = samplesMap[settings.graphicsQuality];
    this.pipeline.fxaaEnabled = true;

    // Restrained realistic bloom so lights/visors glow without washing out the terminal
    this.pipeline.bloomEnabled = settings.bloomEnabled;
    this.pipeline.bloomThreshold = 0.82;
    this.pipeline.bloomWeight = settings.graphicsQuality === 'low' ? 0.16 : 0.28;
    this.pipeline.bloomKernel = settings.graphicsQuality === 'low' ? 32 : 64;
    this.pipeline.bloomScale = 0.5;

    // ACES Filmic tone mapping + subtle warm-sunset / cool-shadow color grading
    this.pipeline.imageProcessingEnabled = true;
    this.pipeline.imageProcessing.toneMappingEnabled = true;
    this.pipeline.imageProcessing.toneMappingType =
      ImageProcessingConfiguration.TONEMAPPING_ACES;
    this.pipeline.imageProcessing.exposure = 1.05;
    this.pipeline.imageProcessing.contrast = 1.12;

    const curves = this.pipeline.imageProcessing.colorCurves ?? new ColorCurves();
    curves.highlightsHue = 32;
    curves.highlightsSaturation = 14;
    curves.highlightsDensity = 18;
    curves.shadowsHue = 212;
    curves.shadowsSaturation = 16;
    curves.shadowsDensity = 24;
    this.pipeline.imageProcessing.colorCurves = curves;
    this.pipeline.imageProcessing.colorCurvesEnabled = true;

    // Subtle cinematic vignette
    this.pipeline.imageProcessing.vignetteEnabled = true;
    this.pipeline.imageProcessing.vignetteWeight = 1.35;
    this.pipeline.imageProcessing.vignetteStretch = 0.45;
    this.pipeline.imageProcessing.vignetteColor = new Color4(0.01, 0.03, 0.07, 1);

    // Crisp texture/architecture sharpen pass
    this.pipeline.sharpenEnabled = settings.graphicsQuality !== 'low';
    this.pipeline.sharpen.edgeAmount = 0.22;
    this.pipeline.sharpen.colorAmount = 1.0;

    // Very subtle optical chromatic aberration on high quality only
    this.pipeline.chromaticAberrationEnabled = settings.graphicsQuality === 'high';
    this.pipeline.chromaticAberration.aberrationAmount = 3.5;
    this.pipeline.chromaticAberration.radialIntensity = 0.55;

    this.camera.fov = (settings.fov * Math.PI) / 180;
  }

  private configureSSAO(settings: SettingsConfig): void {
    const shouldEnable =
      settings.ssaoEnabled &&
      settings.graphicsQuality !== 'low' &&
      this.engine.webGLVersion >= 2 &&
      SSAO2RenderingPipeline.IsSupported;

    if (!shouldEnable) {
      if (this.ssaoPipeline) {
        try {
          this.scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(
            'conduitSSAO2',
            this.camera
          );
          this.ssaoPipeline.dispose(false);
        } catch {
          // Ignore teardown errors if context is already closing
        }
        this.ssaoPipeline = null;
      }
      return;
    }

    try {
      if (!this.ssaoPipeline) {
        this.ssaoPipeline = new SSAO2RenderingPipeline(
          'conduitSSAO2',
          this.scene,
          { ssaoRatio: 0.5, blurRatio: 1.0 },
          [this.camera]
        );
      }

      const isHigh = settings.graphicsQuality === 'high';
      this.ssaoPipeline.totalStrength = 1.1;
      this.ssaoPipeline.radius = 1.6;
      this.ssaoPipeline.maxZ = 140;
      this.ssaoPipeline.epsilon = 0.02;
      this.ssaoPipeline.samples = isHigh ? 16 : 8;
      this.ssaoPipeline.expensiveBlur = isHigh;
      this.ssaoPipeline.bilateralSamples = 8;
      this.ssaoPipeline.bilateralSoften = 0.8;
      this.ssaoPipeline.bilateralTolerance = 0.8;
    } catch {
      // Gracefully fall back if WebGL2 MRT / PrePass is unavailable on the host GPU
      if (this.ssaoPipeline) {
        this.ssaoPipeline.dispose();
        this.ssaoPipeline = null;
      }
    }
  }

  public updateSettings(partial: Partial<SettingsConfig>): void {
    const changedKeys = Object.keys(partial) as Array<keyof SettingsConfig>;
    Object.assign(this.state.settings, partial);
    this.configurePipeline(this.state.settings);
    if (
      changedKeys.includes('ssaoEnabled') ||
      changedKeys.includes('graphicsQuality')
    ) {
      this.configureSSAO(this.state.settings);
    }
    this.eventBus.emit('settings:changed', {
      settings: { ...this.state.settings },
      changedKeys,
    });
  }

  // --------------------------------------------------------------------------
  // Subsystem Wiring
  // --------------------------------------------------------------------------

  public registerModules(modules: EngineModules): void {
    if (modules.level && this.stubRoot) {
      this.stubRoot.dispose(false, true);
      this.stubRoot = null;
    }
    this.modules = { ...this.modules, ...modules };

    if (modules.level) {
      this.state.missionId = modules.level.id;
      this.state.missionName = modules.level.name;
      this.state.stats.trustDisksTotal = modules.level.aseTargets.filter(
        (t) => t.kind === 'trust_disk'
      ).length;
    }

    this.modules.ui?.setGameState?.(this.state);
  }

  public getModules(): Readonly<EngineModules> {
    return this.modules;
  }

  // --------------------------------------------------------------------------
  // Phase & Pointer Lock Lifecycle
  // --------------------------------------------------------------------------

  public setPhase(next: GamePhase): void {
    if (this.state.phase === next) return;
    const previous = this.state.phase;
    this.state.phase = next;

    const activeGameplay = next === 'playing';
    this.modules.player?.setEnabled(activeGameplay);
    this.modules.weapons?.setEnabled(activeGameplay);

    if (activeGameplay) {
      this.requestPointerLock();
    } else if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }

    this.modules.ui?.setGameState?.(this.state);
    this.eventBus.emit('game:phase_changed', { phase: next, previous });

    if (next === 'menu') {
      this.eventBus.emit('audio:music_state', { mood: 'menu' });
    } else if (next === 'playing' && (previous === 'menu' || previous === 'loading')) {
      this.eventBus.emit('audio:music_state', { mood: 'ambient' });
    } else if (next === 'victory') {
      this.eventBus.emit('audio:music_state', { mood: 'victory' });
    } else if (next === 'gameover') {
      this.eventBus.emit('audio:music_state', { mood: 'gameover' });
    }
  }

  public requestPointerLock(): void {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const promise = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Pointer lock may fail when not triggered by direct user gesture (e.g. automated tests).
        });
      }
    } catch {
      // Ignore pointer lock rejection cleanly
    }
  }

  private handlePointerLockChange(): void {
    const locked = document.pointerLockElement === this.canvas;
    this.state.pointerLocked = locked;
    this.eventBus.emit('game:pointer_lock_changed', { locked });

    if (!locked && this.state.phase === 'playing') {
      this.setPhase('paused');
    }
  }

  private handleAudioUnlockGesture(): void {
    this.audioUnlocked = true;
    if (this.modules.audio) {
      void this.modules.audio.unlock?.();
      window.removeEventListener('pointerdown', this.onFirstGestureBound, true);
      window.removeEventListener('keydown', this.onFirstGestureBound, true);
    }
  }

  private handleCanvasClick(): void {
    this.handleAudioUnlockGesture();
    if (this.state.phase === 'playing' && !this.state.pointerLocked) {
      this.requestPointerLock();
    }
  }

  private handleGlobalKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Escape') {
      if (this.state.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.state.phase === 'paused') {
        this.setPhase('playing');
      }
    }
  }

  // --------------------------------------------------------------------------
  // Core Event Bus Wiring
  // --------------------------------------------------------------------------

  private bindCoreEventHandlers(): void {
    this.eventBus.on('game:start_requested', () => {
      this.modules.audio?.unlock?.();
      this.resetMissionState(false);
      if (this.state.phase === 'playing') {
        this.state.phase = 'loading';
      }
      this.setPhase('playing');
    });

    this.eventBus.on('game:restart_requested', () => {
      this.modules.audio?.unlock?.();
      this.resetMissionState(false);
      if (this.state.phase === 'playing') {
        this.state.phase = 'loading';
      }
      this.setPhase('playing');
    });

    this.eventBus.on('game:checkpoint_restart', () => {
      this.modules.audio?.unlock?.();
      this.resetMissionState(true);
      if (this.state.phase === 'playing') {
        this.state.phase = 'loading';
      }
      this.setPhase('playing');
    });

    this.eventBus.on('game:resume_requested', () => {
      this.modules.audio?.unlock?.();
      this.setPhase('playing');
    });

    this.eventBus.on('game:pause_requested', () => {
      if (this.state.phase === 'playing') {
        this.setPhase('paused');
      }
    });

    this.eventBus.on('weapon:fired', () => {
      this.state.stats.shotsFired += 1;
    });

    this.eventBus.on('combat:hit_confirmed', ({ isHeadshot }) => {
      this.state.stats.shotsHit += 1;
      if (isHeadshot) {
        this.state.stats.headshots += 1;
      }
    });

    this.eventBus.on('combat:enemy_killed', () => {
      this.state.stats.enemiesKilled += 1;
    });

    this.eventBus.on('player:damaged', ({ amount }) => {
      this.state.stats.damageTaken += amount;
    });

    this.eventBus.on('player:died', () => {
      this.state.stats.deaths += 1;
      this.setPhase('gameover');
    });

    this.eventBus.on('player:zone_changed', ({ zoneId }) => {
      this.state.currentZoneId = zoneId;
    });

    this.eventBus.on('ase:toggled', ({ active }) => {
      this.state.aseActive = active;
      this.modules.vfx?.setAseOverlayActive?.(active);
    });

    this.eventBus.on('ase:scan_completed', ({ kind }) => {
      if (kind === 'trust_disk') {
        this.state.stats.trustDisksFound += 1;
      }
    });

    this.eventBus.on('mission:checkpoint', ({ checkpointId }) => {
      this.state.checkpointId = checkpointId;
    });

    this.eventBus.on('mission:completed', () => {
      this.setPhase('victory');
    });

    this.eventBus.on('camera:shake', ({ intensity, durationSec }) => {
      this.modules.player?.applyScreenShake?.(intensity, durationSec);
    });
  }

  private resetMissionState(fromCheckpoint: boolean): void {
    const disksTotal = this.modules.level
      ? this.modules.level.aseTargets.filter((t) => t.kind === 'trust_disk').length
      : 3;

    if (!fromCheckpoint) {
      this.state.stats = createInitialStats(disksTotal);
      this.state.checkpointId = 'start';
      this.state.currentZoneId = this.modules.level?.playerSpawn.zoneId ?? 'briefing_room';
    }
    this.state.aseActive = false;

    this.modules.player?.reset?.();
    this.modules.weapons?.reset?.();
    if (!fromCheckpoint) {
      this.modules.enemies?.reset?.();
      this.modules.mission?.reset?.();
      this.modules.vfx?.reset?.();
      this.modules.ui?.reset?.();
    }

    const level = this.modules.level;
    if (level && this.modules.player) {
      const targetSpawn = fromCheckpoint
        ? level.checkpoints.find((cp) => cp.id === this.state.checkpointId) ?? level.playerSpawn
        : level.playerSpawn;
      this.modules.player.teleport(targetSpawn.position, targetSpawn.rotationY);
    }
  }

  // --------------------------------------------------------------------------
  // Main Loop (Clamped Delta Time)
  // --------------------------------------------------------------------------

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();

    this.engine.runRenderLoop(() => {
      if (!this.running || this.scene.isDisposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      // Clamp dt to 50ms to prevent tunneling or physics spikes on tab blur
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

      this.update(dt);
      this.scene.render();
    });
  }

  private updateMenuCamera(dt: number): void {
    this.menuCameraTime += dt;
    if (this.stubRoot) {
      const orb = this.scene.getMeshByName('stubAseOrb');
      if (orb) {
        orb.rotation.y = this.menuCameraTime * 1.1;
        orb.position.y = 1.65 + Math.sin(this.menuCameraTime * 2.2) * 0.14;
      }
      this.camera.position.set(Math.sin(this.menuCameraTime * 0.25) * 1.4, 1.72, -6);
      this.camera.setTarget(new Vector3(0, 1.5, 2));
      return;
    }

    // Scenic Reagan National Airport Main Concourse ("National Hall") vista behind Title Screen
    const t = this.menuCameraTime * 0.12;
    this.camera.position.set(
      Math.sin(t) * 5.2,
      4.3 + Math.sin(t * 0.7) * 0.3,
      74.5 + Math.cos(t) * 2.2
    );
    this.camera.setTarget(new Vector3(-1.0, 2.8, 102.0));
  }

  private update(dt: number): void {
    if (this.state.phase === 'menu' || this.state.phase === 'briefing') {
      this.updateMenuCamera(dt);
    }

    if (this.state.phase === 'playing') {
      this.state.stats.elapsedSeconds += dt;
      this.modules.player?.update(dt);
      this.modules.weapons?.update(dt);
      this.modules.enemies?.update(dt);
      this.modules.mission?.update(dt);
      this.modules.vfx?.update(dt);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 1 / 60) {
        this.hudEmitAccum = 0;
        const snapshot = this.buildHudSnapshot();
        this.modules.ui?.updateHud?.(snapshot);
        this.eventBus.emit('hud:snapshot', { snapshot });
      }
    } else {
      this.modules.vfx?.update(dt * 0.25);
    }

    this.modules.audio?.update(dt);
    this.modules.ui?.update(dt);
  }

  private buildHudSnapshot(): HudSnapshot {
    const weapon = this.modules.weapons?.getWeaponSnapshot() ?? {
      weaponId: 'usp45',
      weaponName: 'USP45',
      ammoInMag: 18,
      ammoReserve: 90,
      magSize: 18,
      isReloading: false,
      reloadProgress: 0,
      isAds: false,
      adsProgress: 0,
      sprintProgress: 0,
      crosshairSpread: 0.08,
      secondaryWeaponId: 'mp5',
      secondaryWeaponName: 'MP5KA4',
      secondaryAmmoInMag: 32,
      secondaryAmmoReserve: 128,
    };

    const ase = this.modules.weapons?.getAseHudState() ?? {
      active: this.state.aseActive,
      scanning: false,
      targetId: null,
      targetLabel: null,
      progress: 0,
      nearbyHiddenCount: 0,
    };

    const radarBlips: RadarBlip[] = [
      ...(this.modules.enemies?.getRadarBlips() ?? []),
      ...(this.modules.mission?.getRadarBlips?.() ?? []),
    ];

    const diskProgress = this.modules.mission?.getTrustDisksProgress() ?? {
      found: this.state.stats.trustDisksFound,
      total: this.state.stats.trustDisksTotal,
    };

    return {
      health: this.modules.player?.getHealth() ?? 100,
      maxHealth: this.modules.player?.getMaxHealth() ?? 100,
      weaponId: weapon.weaponId,
      weaponName: weapon.weaponName,
      ammoInMag: weapon.ammoInMag,
      ammoReserve: weapon.ammoReserve,
      magSize: weapon.magSize,
      isReloading: weapon.isReloading,
      reloadProgress: weapon.reloadProgress,
      isAds: weapon.isAds,
      adsProgress: weapon.adsProgress ?? (weapon.isAds ? 1 : 0),
      sprintProgress:
        this.modules.player?.getSprintProgress?.() ?? weapon.sprintProgress ?? 0,
      secondaryWeaponId: weapon.secondaryWeaponId ?? null,
      secondaryWeaponName: weapon.secondaryWeaponName ?? null,
      secondaryAmmoInMag: weapon.secondaryAmmoInMag,
      secondaryAmmoReserve: weapon.secondaryAmmoReserve,
      grenades: this.modules.weapons?.getGrenadeCount() ?? 3,
      maxGrenades: this.modules.weapons?.getMaxGrenades() ?? 5,
      crosshairSpread: weapon.crosshairSpread,
      gamepadConnected: this.modules.player?.isGamepadConnected?.() ?? false,
      playerPosition:
        this.modules.player?.getPosition() ?? fromVector3(this.camera.position),
      playerYaw: this.modules.player?.getYaw() ?? this.camera.rotation.y,
      radarBlips,
      objective: this.modules.mission?.getCurrentObjective() ?? null,
      ase,
      interactPrompt: this.modules.mission?.getInteractPrompt() ?? null,
      zoneName: this.modules.mission?.getZoneName() ?? 'Reagan National Airport',
      enemiesRemaining: this.modules.enemies?.getActiveEnemyCount() ?? 0,
      trustDisksFound: diskProgress.found,
      trustDisksTotal: diskProgress.total,
    };
  }

  // --------------------------------------------------------------------------
  // Minimal Fallback Preview (Only used if enableStubPreview = true)
  // --------------------------------------------------------------------------

  private buildStubPreview(): void {
    const root = new TransformNode('stubPreviewRoot', this.scene);
    this.stubRoot = root;

    const hemi = new HemisphericLight('stubHemi', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.45;
    hemi.diffuse = new Color3(0.55, 0.72, 0.95);
    hemi.groundColor = new Color3(0.08, 0.1, 0.14);
    hemi.parent = root;

    const orbLight = new PointLight('stubOrbLight', new Vector3(0, 2.2, 2), this.scene);
    orbLight.diffuse = new Color3(0.2, 0.85, 1.0);
    orbLight.intensity = 12;
    orbLight.range = 18;
    orbLight.parent = root;

    const floorMat = this.assets.getOrCreatePBR('stubFloorMat', (mat) => {
      mat.albedoColor = new Color3(0.14, 0.17, 0.22);
      mat.metallic = 0.25;
      mat.roughness = 0.28;
    });

    const floor = MeshBuilder.CreateGround('stubFloor', { width: 18, height: 24 }, this.scene);
    floor.material = floorMat;
    floor.checkCollisions = true;
    floor.parent = root;

    const orbMat = this.assets.getOrCreatePBR('stubAseOrbMat', (mat) => {
      mat.albedoColor = new Color3(0.1, 0.6, 0.9);
      mat.emissiveColor = new Color3(0.18, 0.82, 1.0);
      mat.metallic = 0.8;
      mat.roughness = 0.15;
    });

    const orb = MeshBuilder.CreateSphere('stubAseOrb', { diameter: 0.7, segments: 24 }, this.scene);
    orb.position = new Vector3(0, 1.65, 2);
    orb.material = orbMat;
    orb.parent = root;
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  public dispose(): void {
    this.running = false;
    this.engine.stopRenderLoop();

    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('pointerdown', this.onFirstGestureBound, true);
    window.removeEventListener('keydown', this.onFirstGestureBound, true);
    this.canvas.removeEventListener('click', this.onCanvasClickBound);

    if (this.ssaoPipeline) {
      try {
        this.scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(
          'conduitSSAO2',
          this.camera
        );
        this.ssaoPipeline.dispose(true);
      } catch {
        // Ignore teardown errors
      }
      this.ssaoPipeline = null;
    }

    this.pipeline.dispose();

    this.modules.ui?.dispose();
    this.modules.audio?.dispose();
    this.modules.vfx?.dispose();
    this.modules.mission?.dispose();
    this.modules.enemies?.dispose();
    this.modules.weapons?.dispose();
    this.modules.player?.dispose();
    this.modules.level?.dispose();

    this.eventBus.clear();
    this.assets.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }
}

export { DEFAULT_SETTINGS, vec3 };
