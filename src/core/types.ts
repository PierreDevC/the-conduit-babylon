import { AbstractMesh, Camera, Scene, TransformNode, Vector3 } from '@babylonjs/core';

// ============================================================================
// Math & Spatial Primitives
// ============================================================================

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function toVector3(v: Vec3): Vector3 {
  return new Vector3(v.x, v.y, v.z);
}

export function fromVector3(v: Vector3): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}

export type SurfaceType =
  | 'concrete'
  | 'metal'
  | 'glass'
  | 'tile'
  | 'flesh'
  | 'energy'
  | 'carpet';

export type HitboxZone = 'head' | 'torso' | 'limb' | 'canister' | 'world';

export interface MeshMetadata {
  tag?: string;
  entityId?: string;
  hitboxZone?: HitboxZone;
  damageMultiplier?: number;
  destructible?: boolean;
  canisterId?: string;
  scannableId?: string;
  interactableId?: string;
  doorId?: string;
  pickupId?: string;
  surfaceType?: SurfaceType;
}

// ============================================================================
// Game State & PC + Gamepad Settings
// ============================================================================

export type GamePhase =
  | 'loading'
  | 'menu'
  | 'briefing'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface SettingsConfig {
  mouseSensitivity: number;
  adsSensitivityMultiplier: number;
  gamepadSensitivity: number;
  gamepadDeadzone: number;
  invertY: boolean;
  fov: number;
  graphicsQuality: GraphicsQuality;
  bloomEnabled: boolean;
  ssaoEnabled: boolean;
  healthRegen: boolean;
  subtitlesEnabled: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
}

export const DEFAULT_SETTINGS: SettingsConfig = {
  mouseSensitivity: 1.0,
  adsSensitivityMultiplier: 0.55,
  gamepadSensitivity: 1.0,
  gamepadDeadzone: 0.14,
  invertY: false,
  fov: 75,
  graphicsQuality: 'high',
  bloomEnabled: true,
  ssaoEnabled: true,
  healthRegen: false,
  subtitlesEnabled: true,
  masterVolume: 0.8,
  sfxVolume: 0.85,
  musicVolume: 0.55,
};

export interface MissionStats {
  elapsedSeconds: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  enemiesKilled: number;
  trustDisksFound: number;
  trustDisksTotal: number;
  damageTaken: number;
  deaths: number;
}

export function createInitialStats(trustDisksTotal = 3): MissionStats {
  return {
    elapsedSeconds: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    enemiesKilled: 0,
    trustDisksFound: 0,
    trustDisksTotal,
    damageTaken: 0,
    deaths: 0,
  };
}

export interface GameState {
  phase: GamePhase;
  missionId: string;
  missionName: string;
  currentZoneId: string;
  checkpointId: string;
  aseActive: boolean;
  pointerLocked: boolean;
  stats: MissionStats;
  settings: SettingsConfig;
}

export function createInitialGameState(): GameState {
  return {
    phase: 'loading',
    missionId: 'mission_02_contagion',
    missionName: 'Contagion | Reagan National Airport',
    currentZoneId: 'briefing_room',
    checkpointId: 'start',
    aseActive: false,
    pointerLocked: false,
    stats: createInitialStats(3),
    settings: { ...DEFAULT_SETTINGS },
  };
}

// ============================================================================
// Weapons & Combat
// ============================================================================

export type WeaponId =
  | 'usp45'
  | 'mp5'
  | 'scar'
  | 'shotgun'
  | 'sniper'
  | 'deatomizer'
  | 'ase';

export type FireMode = 'semi' | 'auto' | 'burst' | 'scan';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  slot: number;
  fireMode: FireMode;
  damage: number;
  headshotMultiplier: number;
  rpm: number;
  magSize: number;
  maxReserve: number;
  startingReserve: number;
  reloadSeconds: number;
  hipSpread: number;
  adsSpread: number;
  spreadPerShot: number;
  maxSpread: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFov: number;
  range: number;
  pellets?: number;
  projectileSpeed?: number;
  tracerColor: string;
  audioFireId: AudioEventId;
  audioReloadId: AudioEventId;
}

export interface WeaponStateSnapshot {
  weaponId: WeaponId;
  weaponName: string;
  ammoInMag: number;
  ammoReserve: number;
  magSize: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  adsProgress: number;
  sprintProgress?: number;
  crosshairSpread: number;
  secondaryWeaponId?: WeaponId | null;
  secondaryWeaponName?: string | null;
  secondaryAmmoInMag?: number;
  secondaryAmmoReserve?: number;
}

// ============================================================================
// Enemies & AI
// ============================================================================

export type EnemyArchetype =
  | 'trust_trooper'
  | 'trust_smg'
  | 'trust_heavy'
  | 'balcony_sniper'
  | 'rappel_commando';

export type EnemyAIState =
  | 'idle'
  | 'alert'
  | 'advance'
  | 'take_cover'
  | 'peek_shoot'
  | 'flank'
  | 'stagger'
  | 'rappelling'
  | 'dead';

export type PickupType =
  | 'health_small'
  | 'health_large'
  | 'ammo'
  | 'grenade'
  | 'weapon'
  | 'trust_disk';

export interface EnemyDropEntry {
  type: PickupType;
  chance: number;
  amount: number;
  weaponId?: WeaponId;
}

export interface EnemyConfig {
  archetype: EnemyArchetype;
  displayName: string;
  maxHp: number;
  moveSpeed: number;
  weaponId: WeaponId;
  damagePerShot: number;
  fireRateRpm: number;
  burstCount: number;
  burstCooldownSec: number;
  accuracy: number;
  sightRange: number;
  preferredRange: number;
  headshotMultiplier: number;
  hasLaserSight?: boolean;
  armorColor: string;
  visorColor: string;
  dropTable: EnemyDropEntry[];
}

export interface RadarBlip {
  id: string;
  kind: 'enemy' | 'objective' | 'hazard' | 'pickup' | 'ase';
  position: Vec3;
  alerted?: boolean;
}

// ============================================================================
// Level Data & Interactive World Elements
// ============================================================================

export interface SpawnPoint {
  id: string;
  position: Vec3;
  rotationY: number;
  zoneId: string;
  kind: 'player' | 'checkpoint' | 'enemy' | 'sniper' | 'rappel';
  enemyType?: EnemyArchetype;
  waveId?: string;
  coverNodeId?: string;
  rappelStartY?: number;
}

export interface CoverNode {
  id: string;
  position: Vec3;
  normal: Vec3;
  zoneId: string;
  crouchOnly?: boolean;
  occupiedBy?: string | null;
}

export interface PatrolWaypoint {
  id: string;
  position: Vec3;
  zoneId: string;
  nextId?: string;
  waitSeconds?: number;
}

export type TriggerEventType =
  | 'mission_beat'
  | 'wave_spawn'
  | 'alarm'
  | 'checkpoint'
  | 'radio'
  | 'metro_exit'
  | 'door_unlock';

export interface TriggerZone {
  id: string;
  zoneId: string;
  center: Vec3;
  size: Vec3;
  once: boolean;
  triggered?: boolean;
  eventType: TriggerEventType;
  payload?: Record<string, unknown>;
}

export interface ExplosiveBarrelDef {
  id: string;
  position: Vec3;
  zoneId: string;
  radius: number;
  damage: number;
  hp: number;
  detonated?: boolean;
  mesh?: AbstractMesh;
}

export interface PickupSpawn {
  id: string;
  type: PickupType;
  position: Vec3;
  zoneId: string;
  amount: number;
  weaponId?: WeaponId;
  requiresAse?: boolean;
  collected?: boolean;
  mesh?: AbstractMesh;
}

export type AseTargetKind =
  | 'trust_disk'
  | 'security_node'
  | 'clue'
  | 'conduit_glyph'
  | 'door_lock';

export interface AseScanTarget {
  id: string;
  label: string;
  kind: AseTargetKind;
  position: Vec3;
  zoneId: string;
  scanDurationSec: number;
  radius: number;
  scanned?: boolean;
  unlocksId?: string;
  hiddenUntilAse?: boolean;
  mesh?: AbstractMesh;
}

export interface DoorDef {
  id: string;
  zoneId: string;
  position: Vec3;
  locked: boolean;
  isOpen: boolean;
  requiresAseId?: string;
  openOffset?: Vec3;
  mesh?: AbstractMesh;
  open?: () => void;
  close?: () => void;
}

export interface ZoneBounds {
  id: string;
  name: string;
  min: Vec3;
  max: Vec3;
  ambientColor?: string;
}

export interface MetroExitDef {
  triggerCenter: Vec3;
  triggerSize: Vec3;
  boardingPoint: Vec3;
  trainRoot?: TransformNode;
  doorMesh?: AbstractMesh;
}

export interface LevelData {
  id: string;
  name: string;
  rootNode: TransformNode;
  playerSpawn: SpawnPoint;
  checkpoints: SpawnPoint[];
  enemySpawns: SpawnPoint[];
  coverNodes: CoverNode[];
  patrolWaypoints: PatrolWaypoint[];
  triggerZones: TriggerZone[];
  explosiveBarrels: ExplosiveBarrelDef[];
  pickups: PickupSpawn[];
  aseTargets: AseScanTarget[];
  doors: DoorDef[];
  zones: ZoneBounds[];
  metroExit: MetroExitDef;
  collisionMeshes: AbstractMesh[];
  dispose: () => void;
}

// ============================================================================
// HUD, Objectives & Radio Comms
// ============================================================================

export interface ObjectiveState {
  id: string;
  title: string;
  description: string;
  targetPosition?: Vec3;
  distanceMeters?: number;
  completed: boolean;
  optional?: boolean;
}

export type RadioSpeaker =
  | 'John Adams'
  | 'Michael Ford'
  | 'Prometheus'
  | 'Security PA'
  | 'System';

export interface RadioMessage {
  id: string;
  speaker: RadioSpeaker;
  role?: string;
  text: string;
  durationSec: number;
  priority?: 'normal' | 'urgent';
  voId?: string;
}

export interface AseHudState {
  active: boolean;
  scanning: boolean;
  targetId: string | null;
  targetLabel: string | null;
  progress: number;
  nearbyHiddenCount: number;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  weaponId: WeaponId;
  weaponName: string;
  ammoInMag: number;
  ammoReserve: number;
  magSize: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  adsProgress: number;
  sprintProgress: number;
  secondaryWeaponId?: WeaponId | null;
  secondaryWeaponName?: string | null;
  secondaryAmmoInMag?: number;
  secondaryAmmoReserve?: number;
  grenades: number;
  maxGrenades: number;
  crosshairSpread: number;
  gamepadConnected: boolean;
  playerPosition: Vec3;
  playerYaw: number;
  radarBlips: RadarBlip[];
  objective: ObjectiveState | null;
  ase: AseHudState;
  interactPrompt: string | null;
  zoneName: string;
  enemiesRemaining: number;
  trustDisksFound: number;
  trustDisksTotal: number;
}

// ============================================================================
// Audio & VFX Events
// ============================================================================

export type AudioEventId =
  | 'fire_usp45'
  | 'fire_mp5'
  | 'fire_scar'
  | 'fire_shotgun'
  | 'fire_sniper'
  | 'fire_enemy'
  | 'dry_fire'
  | 'reload_start'
  | 'reload_mag_out'
  | 'reload_mag_in'
  | 'reload_bolt_rack'
  | 'reload_complete'
  | 'shell_casing'
  | 'ads_in'
  | 'ads_out'
  | 'weapon_switch'
  | 'melee_swing'
  | 'melee_hit'
  | 'grenade_throw'
  | 'grenade_bounce'
  | 'explosion_grenade'
  | 'explosion_canister'
  | 'impact_concrete'
  | 'impact_metal'
  | 'impact_glass'
  | 'impact_flesh'
  | 'ricochet'
  | 'hitmarker'
  | 'headshot_ping'
  | 'enemy_hurt'
  | 'enemy_death'
  | 'enemy_alert'
  | 'player_hurt'
  | 'player_death'
  | 'footstep'
  | 'jump'
  | 'land'
  | 'player_land'
  | 'pickup_health'
  | 'pickup_ammo'
  | 'pickup_weapon'
  | 'pickup_disk'
  | 'ase_toggle'
  | 'ase_hum'
  | 'ase_charge'
  | 'ase_unlock'
  | 'ase_scan_tick'
  | 'ase_scan_complete'
  | 'alarm_metal_detector'
  | 'rappel_rope'
  | 'door_open'
  | 'door_locked'
  | 'subway_door'
  | 'subway_crash'
  | 'radio_squelch'
  | 'objective_update'
  | 'objective_updated'
  | 'checkpoint'
  | 'metro_horn'
  | 'ui_click'
  | 'ui_hover'
  | 'ui_back';

export interface AudioEvent {
  id: AudioEventId;
  position?: Vec3;
  volume?: number;
  pitch?: number;
  loop?: boolean;
}

export type MusicMood =
  | 'menu'
  | 'ambient'
  | 'stealth'
  | 'combat'
  | 'intense'
  | 'victory'
  | 'gameover';

export type VfxEventType =
  | 'muzzle_flash'
  | 'tracer'
  | 'shell_eject'
  | 'gunsmoke'
  | 'impact'
  | 'blood'
  | 'explosion'
  | 'canister_blast'
  | 'grenade_blast'
  | 'ase_pulse'
  | 'sniper_laser'
  | 'spark_burst'
  | 'rappel_smoke'
  | 'screen_shake';

export interface VfxEvent {
  type: VfxEventType;
  position: Vec3;
  endPosition?: Vec3;
  direction?: Vec3;
  normal?: Vec3;
  color?: string;
  radius?: number;
  intensity?: number;
  surface?: SurfaceType;
  durationSec?: number;
}

// ============================================================================
// External Asset Manifest Metadata (GLB Models, Photographic PBR, IBL Env)
// ============================================================================

export interface ModelManifestEntry {
  key?: string;
  path: string;
  category?: 'character' | 'weapon' | 'prop' | string;
  license?: string;
  source?: string;
  bytes?: number;
  scale?: number;
  groundOffsetY?: number;
  forwardYawRad?: number;
  boundingBox?: { width: number; height: number; depth: number };
  animations?: string[];
}

export interface PbrTextureSetEntry {
  key?: string;
  albedo?: string;
  diffuse?: string;
  normal?: string;
  roughness?: string;
  metallic?: string;
  ao?: string;
  arm?: string;
  tileSizeMeters?: number;
  license?: string;
  source?: string;
}

export interface EnvironmentManifestEntry {
  path: string;
  format?: 'env' | 'hdr' | string;
  intensity?: number;
  license?: string;
  source?: string;
}

export interface AssetManifest {
  version?: string | number;
  environment?: EnvironmentManifestEntry | EnvironmentManifestEntry[];
  env?: EnvironmentManifestEntry | Record<string, EnvironmentManifestEntry>;
  pbr?: Record<string, PbrTextureSetEntry>;
  textures?: Record<string, PbrTextureSetEntry>;
  models?: Record<string, ModelManifestEntry>;
  characters?: Record<string, ModelManifestEntry>;
  weapons?: Record<string, ModelManifestEntry>;
  props?: Record<string, ModelManifestEntry>;
}

// ============================================================================
// Engine Subsystem Contracts
// ============================================================================

export interface IGameSubsystem {
  update(dt: number): void;
  reset?(): void;
  dispose(): void;
}

export interface IPlayerSubsystem extends IGameSubsystem {
  getPosition(): Vec3;
  getYaw(): number;
  getHealth(): number;
  getMaxHealth(): number;
  teleport(position: Vec3, rotationY: number): void;
  setEnabled(enabled: boolean): void;
  applyDamage?(amount: number, sourcePosition?: Vec3): void;
  takeDamage?(amount: number, sourcePosition?: Vec3): void;
  applyScreenShake?(intensity: number, durationSec: number): void;
  isGamepadConnected?(): boolean;
  getSprintProgress?(): number;
}

export interface IWeaponSubsystem extends IGameSubsystem {
  getWeaponSnapshot(): WeaponStateSnapshot;
  getGrenadeCount(): number;
  getMaxGrenades(): number;
  getAseHudState(): AseHudState;
  setEnabled(enabled: boolean): void;
}

export interface IEnemySubsystem extends IGameSubsystem {
  getActiveEnemyCount(): number;
  getRadarBlips(): RadarBlip[];
}

export interface IMissionSubsystem extends IGameSubsystem {
  getCurrentObjective(): ObjectiveState | null;
  getZoneName(): string;
  getTrustDisksProgress(): { found: number; total: number };
  getInteractPrompt(): string | null;
  getRadarBlips?(): RadarBlip[];
}

export interface IVfxSubsystem extends IGameSubsystem {
  setAseOverlayActive?(active: boolean): void;
}

export interface IUISubsystem extends IGameSubsystem {
  setGameState?(state: GameState): void;
  updateHud?(snapshot: HudSnapshot): void;
  setLoadingProgress?(progress: number, label?: string): void;
}

export interface IAudioSubsystem extends IGameSubsystem {
  unlock?(): Promise<void> | void;
}

export interface EngineModules {
  level?: LevelData;
  player?: IPlayerSubsystem;
  weapons?: IWeaponSubsystem;
  enemies?: IEnemySubsystem;
  mission?: IMissionSubsystem;
  vfx?: IVfxSubsystem;
  ui?: IUISubsystem;
  audio?: IAudioSubsystem;
}

export interface EngineContext {
  scene: Scene;
  camera: Camera;
  canvas: HTMLCanvasElement;
  uiRoot: HTMLElement;
}
