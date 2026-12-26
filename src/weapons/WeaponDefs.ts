import { AudioEventId, WeaponDef, WeaponId } from '../core/types';

export type ReloadPhase = 'none' | 'mag_out' | 'mag_in' | 'bolt_rack';

export type WeaponAnimClip =
  | 'idle'
  | 'draw'
  | 'holster'
  | 'shoot'
  | 'reload'
  | 'reload_start'
  | 'reload_shell'
  | 'reload_end'
  | 'melee'
  | 'charge';

export interface ReloadAudioEvent {
  timeSec: number;
  audioId: AudioEventId;
  volume?: number;
  pitch?: number;
  phase?: ReloadPhase;
}

export interface RomWeaponTimings {
  drawSec: number;
  drawCancelAfterSec: number;
  drawCockEventSec?: number;
  holsterSec: number;
  shootClipSec: number;
  shootPumpSfxSec?: number;
  reloadSec: number;
  reloadEvents: ReloadAudioEvent[];
  // Interruptible shell-by-shell reload (SPAS-12)
  shellByShell?: boolean;
  reloadStartSec?: number;
  reloadPerShellSec?: number;
  reloadEndSec?: number;
  reloadEndPumpSfxSec?: number;
  // Weapon-specific melee
  meleeSec: number;
  meleeImpactSec: number;
  meleeFlipSec?: number;
  meleeCamShakeOnImpact?: boolean;
  // ADS timing
  adsTransitionSec: number;
}

export interface ExtendedWeaponDef extends WeaponDef {
  burstCount?: number;
  burstIntervalSec?: number;
  burstDelaySec?: number;
  falloffStartRatio?: number;
  falloffStartMeters?: number;
  minFalloffMultiplier: number;
  shellReloadInterruptible?: boolean;
  ejectsShells?: boolean;
  shellColor?: string;
  romTimings: RomWeaponTimings;
}

export const WEAPON_GLOBAL_TUNING = {
  spreadRecoveryRateRadPerSec: 0.15,
  spreadRecoveryDelaySec: 0.09,
  crouchSpreadMultiplier: 0.65,
  moveSpreadMultiplier: 1.35,
  airSprintSpreadMultiplier: 1.85,
  adsSpreadReductionFactor: 0.25,
  adsRecoilMultiplier: 0.62,
  limbDamageMultiplier: 0.75,
  switchDurationSec: 0.26,
  autoReloadDelaySec: 0.25,
  adsEnterSec: 0.16,
  adsExitSec: 0.13,
  sprintToFireSec: 0.14,
} as const;

export const MELEE_TUNING = {
  damage: 65,
  backstabDamage: 130,
  backstabDotThreshold: 0.35,
  canisterDamage: 20,
  rangeMeters: 2.1,
  arcHalfAngleDeg: 32.0,
  windupSec: 0.08,
  activeWindowSec: 0.1,
  recoverySec: 0.42,
  cooldownSec: 0.6,
} as const;

export const GRENADE_TUNING = {
  startingGrenades: 3,
  maxGrenades: 5,
  fuseSec: 2.6,
  radius: 6.5,
  innerFullDamageRadius: 2.2,
  minEdgeDamageRatio: 0.15,
  maxDamage: 165,
  coverOcclusionDamageMultiplier: 0.2,
  throwSpeed: 18.5,
  upwardLobBias: 2.4,
  playerVelocityInheritance: 0.4,
  gravity: 16.0,
  colliderRadius: 0.09,
  restitution: 0.42,
  bounceFriction: 0.78,
  restSpeedThreshold: 0.55,
  throwCooldownSec: 0.9,
  warningBeepFinalSec: 0.8,
} as const;

export const CANISTER_TUNING = {
  defaultHp: 35,
  cookOffHpThreshold: 15,
  cookOffSec: 0.35,
  defaultRadius: 6.0,
  innerFullDamageRadius: 2.0,
  minEdgeDamageRatio: 0.2,
  defaultDamage: 180,
  chainReactionDelaySec: 0.18,
  screenShakeIntensity: 0.45,
  screenShakeMaxRangeMeters: 18.0,
  screenShakeDurationSec: 0.45,
} as const;

export const ASE_TUNING = {
  equipDurationSec: 0.35,
  scanRangeMeters: 22.0,
  revealAuraRadiusMeters: 22.0,
  nearbyCounterRadiusMeters: 25.0,
  pulseIntervalSec: 1.8,
  coneHalfAngleDeg: 18.0,
  autoScanConeHalfAngleDeg: 7.5,
  autoScanRateMultiplier: 0.72,
  progressDecayPerSec: 0.45,
  objectiveGuideDurationSec: 3.0,
} as const;

const DEG_TO_RAD = Math.PI / 180;

/**
 * 1-to-1 Quantum3 Wii ROM weapon specifications (from research/rom/weapons/weapon-engine-spec.json)
 */
export const WEAPON_DEFS: Record<WeaponId, ExtendedWeaponDef> = {
  usp45: {
    id: 'usp45',
    name: 'USP45 Tactical',
    shortName: 'USP45',
    slot: 1,
    fireMode: 'semi',
    damage: 24,
    headshotMultiplier: 2.4,
    rpm: 400,
    magSize: 18,
    startingReserve: 90,
    maxReserve: 126,
    reloadSeconds: 1.933,
    hipSpread: 1.6 * DEG_TO_RAD,
    adsSpread: 0.4 * DEG_TO_RAD,
    spreadPerShot: 0.0075,
    maxSpread: 0.065,
    recoilPitch: 1.8 * DEG_TO_RAD,
    recoilYaw: 0.006,
    adsFov: 58,
    range: 65,
    falloffStartRatio: 0.65,
    minFalloffMultiplier: 0.6,
    ejectsShells: true,
    shellColor: '#D6B156',
    tracerColor: '#FFD27D',
    audioFireId: 'fire_usp45',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 1.367,
      drawCancelAfterSec: 0.36,
      drawCockEventSec: 0.8,
      holsterSec: 0.567,
      shootClipSec: 0.6,
      reloadSec: 1.933,
      reloadEvents: [
        { timeSec: 0.0, audioId: 'reload_mag_out', volume: 0.8, phase: 'mag_out' },
        { timeSec: 1.467, audioId: 'reload_mag_in', volume: 0.86, phase: 'mag_in' },
        { timeSec: 1.65, audioId: 'reload_bolt_rack', volume: 0.88, phase: 'bolt_rack' },
      ],
      meleeSec: 1.067,
      meleeImpactSec: 0.2,
      meleeFlipSec: 0.533,
      adsTransitionSec: 0.14,
    },
  },
  mp5: {
    id: 'mp5',
    name: 'MP5KA4 SMG',
    shortName: 'MP5KA4',
    slot: 2,
    fireMode: 'auto',
    damage: 17,
    headshotMultiplier: 2.0,
    rpm: 780,
    magSize: 32,
    startingReserve: 128,
    maxReserve: 224,
    reloadSeconds: 2.933,
    hipSpread: 2.4 * DEG_TO_RAD,
    adsSpread: 0.75 * DEG_TO_RAD,
    spreadPerShot: 0.0065,
    maxSpread: 0.095,
    recoilPitch: 1.15 * DEG_TO_RAD,
    recoilYaw: 0.0085,
    adsFov: 55,
    range: 55,
    falloffStartRatio: 0.55,
    minFalloffMultiplier: 0.55,
    ejectsShells: true,
    shellColor: '#D6B156',
    tracerColor: '#FFC25C',
    audioFireId: 'fire_mp5',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 0.767,
      drawCancelAfterSec: 0.3,
      holsterSec: 0.8,
      shootClipSec: 0.967,
      reloadSec: 2.933,
      reloadEvents: [
        { timeSec: 0.2, audioId: 'reload_bolt_rack', volume: 0.78, pitch: 1.08, phase: 'mag_out' },
        { timeSec: 1.0, audioId: 'reload_mag_out', volume: 0.82, phase: 'mag_out' },
        { timeSec: 1.567, audioId: 'reload_mag_in', volume: 0.88, phase: 'mag_in' },
        { timeSec: 2.367, audioId: 'reload_bolt_rack', volume: 0.92, pitch: 0.96, phase: 'bolt_rack' },
      ],
      meleeSec: 0.933,
      meleeImpactSec: 0.133,
      meleeCamShakeOnImpact: true,
      adsTransitionSec: 0.15,
    },
  },
  scar: {
    id: 'scar',
    name: 'SCAR Assault Rifle',
    shortName: 'SCAR',
    slot: 3,
    fireMode: 'burst',
    burstCount: 3,
    burstIntervalSec: 0.075,
    burstDelaySec: 0.24,
    damage: 28,
    headshotMultiplier: 2.35,
    rpm: 560,
    magSize: 36,
    startingReserve: 144,
    maxReserve: 252,
    reloadSeconds: 2.233,
    hipSpread: 2.1 * DEG_TO_RAD,
    adsSpread: 0.28 * DEG_TO_RAD,
    spreadPerShot: 0.005,
    maxSpread: 0.06,
    recoilPitch: 1.55 * DEG_TO_RAD,
    recoilYaw: 0.005,
    adsFov: 34,
    range: 115,
    falloffStartRatio: 0.7,
    minFalloffMultiplier: 0.65,
    ejectsShells: true,
    shellColor: '#DFB95E',
    tracerColor: '#FFE49E',
    audioFireId: 'fire_scar',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 1.433,
      drawCancelAfterSec: 0.38,
      holsterSec: 0.567,
      shootClipSec: 0.967,
      reloadSec: 2.233,
      reloadEvents: [
        { timeSec: 0.35, audioId: 'reload_mag_out', volume: 0.82, phase: 'mag_out' },
        { timeSec: 1.067, audioId: 'reload_mag_in', volume: 0.88, phase: 'mag_in' },
        { timeSec: 1.72, audioId: 'reload_bolt_rack', volume: 0.9, phase: 'bolt_rack' },
      ],
      meleeSec: 0.867,
      meleeImpactSec: 0.1,
      adsTransitionSec: 0.17,
    },
  },
  shotgun: {
    id: 'shotgun',
    name: 'SPAS 12 Shotgun',
    shortName: 'SPAS-12',
    slot: 4,
    fireMode: 'semi',
    pellets: 8,
    damage: 18,
    headshotMultiplier: 1.75,
    rpm: 68,
    magSize: 8,
    startingReserve: 32,
    maxReserve: 56,
    reloadSeconds: 2.6,
    shellReloadInterruptible: true,
    hipSpread: 5.8 * DEG_TO_RAD,
    adsSpread: 3.8 * DEG_TO_RAD,
    spreadPerShot: 0.022,
    maxSpread: 0.11,
    recoilPitch: 5.2 * DEG_TO_RAD,
    recoilYaw: 0.014,
    adsFov: 60,
    range: 28,
    falloffStartMeters: 10,
    minFalloffMultiplier: 0.3,
    ejectsShells: true,
    shellColor: '#C42B2B',
    tracerColor: '#FFB04D',
    audioFireId: 'fire_shotgun',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 1.033,
      drawCancelAfterSec: 0.35,
      holsterSec: 0.967,
      shootClipSec: 1.567,
      shootPumpSfxSec: 0.733,
      reloadSec: 2.366,
      reloadEvents: [],
      shellByShell: true,
      reloadStartSec: 0.333,
      reloadPerShellSec: 0.7,
      reloadEndSec: 1.333,
      reloadEndPumpSfxSec: 0.4,
      meleeSec: 0.933,
      meleeImpactSec: 0.1,
      adsTransitionSec: 0.18,
    },
  },
  sniper: {
    id: 'sniper',
    name: 'Strike Rifle',
    shortName: 'STRIKE RIFLE',
    slot: 4,
    fireMode: 'semi',
    damage: 78,
    headshotMultiplier: 2.8,
    rpm: 75,
    magSize: 6,
    startingReserve: 24,
    maxReserve: 36,
    reloadSeconds: 3.6,
    hipSpread: 3.2 * DEG_TO_RAD,
    adsSpread: 0.08 * DEG_TO_RAD,
    spreadPerShot: 0.024,
    maxSpread: 0.09,
    recoilPitch: 4.2 * DEG_TO_RAD,
    recoilYaw: 0.01,
    adsFov: 24,
    range: 160,
    falloffStartRatio: 0.85,
    minFalloffMultiplier: 0.8,
    ejectsShells: false,
    tracerColor: '#FF9B40',
    audioFireId: 'fire_sniper',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 1.033,
      drawCancelAfterSec: 0.35,
      holsterSec: 0.4,
      shootClipSec: 0.967,
      reloadSec: 3.6,
      reloadEvents: [
        { timeSec: 0.5, audioId: 'reload_mag_out', volume: 0.82, phase: 'mag_out' },
        { timeSec: 2.1, audioId: 'reload_mag_in', volume: 0.88, phase: 'mag_in' },
        { timeSec: 3.0, audioId: 'reload_bolt_rack', volume: 0.88, phase: 'bolt_rack' },
      ],
      meleeSec: 1.133,
      meleeImpactSec: 0.15,
      adsTransitionSec: 0.18,
    },
  },
  deatomizer: {
    id: 'deatomizer',
    name: 'Deatomizer Mk4',
    shortName: 'DEATOMIZER',
    slot: 4,
    fireMode: 'auto',
    damage: 26,
    headshotMultiplier: 2.0,
    rpm: 420,
    magSize: 18,
    startingReserve: 54,
    maxReserve: 90,
    reloadSeconds: 3.0,
    hipSpread: 1.4 * DEG_TO_RAD,
    adsSpread: 0.35 * DEG_TO_RAD,
    spreadPerShot: 0.006,
    maxSpread: 0.05,
    recoilPitch: 1.3 * DEG_TO_RAD,
    recoilYaw: 0.005,
    adsFov: 50,
    range: 85,
    projectileSpeed: 65,
    falloffStartRatio: 0.75,
    minFalloffMultiplier: 0.7,
    ejectsShells: false,
    tracerColor: '#45F0FF',
    audioFireId: 'fire_scar',
    audioReloadId: 'reload_complete',
    romTimings: {
      drawSec: 0.8,
      drawCancelAfterSec: 0.3,
      holsterSec: 0.767,
      shootClipSec: 2.8,
      reloadSec: 3.0,
      reloadEvents: [
        { timeSec: 0.45, audioId: 'reload_mag_out', volume: 0.82, phase: 'mag_out' },
        { timeSec: 1.5, audioId: 'reload_mag_in', volume: 0.88, phase: 'mag_in' },
        { timeSec: 2.3, audioId: 'reload_bolt_rack', volume: 0.86, pitch: 1.15, phase: 'bolt_rack' },
      ],
      meleeSec: 1.133,
      meleeImpactSec: 0.1,
      adsTransitionSec: 0.16,
    },
  },
  ase: {
    id: 'ase',
    name: 'All-Seeing Eye',
    shortName: 'ASE',
    slot: 5,
    fireMode: 'scan',
    damage: 0,
    headshotMultiplier: 1.0,
    rpm: 60,
    magSize: 1,
    startingReserve: 0,
    maxReserve: 0,
    reloadSeconds: 0,
    hipSpread: 0,
    adsSpread: 0,
    spreadPerShot: 0,
    maxSpread: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    adsFov: 68,
    range: 22,
    minFalloffMultiplier: 1.0,
    ejectsShells: false,
    tracerColor: '#38E4FF',
    audioFireId: 'ase_scan_tick',
    audioReloadId: 'ase_toggle',
    romTimings: {
      drawSec: 0.35,
      drawCancelAfterSec: 0.12,
      holsterSec: 0.25,
      shootClipSec: 0.5,
      reloadSec: 0,
      reloadEvents: [],
      meleeSec: 0.7,
      meleeImpactSec: 0.15,
      adsTransitionSec: 0.16,
    },
  },
};

export const FIREARM_ORDER: WeaponId[] = [
  'usp45',
  'mp5',
  'scar',
  'shotgun',
  'sniper',
  'deatomizer',
];

export function getWeaponDef(id: WeaponId): ExtendedWeaponDef {
  return WEAPON_DEFS[id];
}
