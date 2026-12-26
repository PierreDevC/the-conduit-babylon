import weaponAnimCurvesData from '../../research/rom/weapons/weapon-anim-curves.json';
import weaponEngineSpecData from '../../research/rom/weapons/weapon-engine-spec.json';
import { WeaponId } from '../core/types';

export type WeaponAnimClipName =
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

export interface BoneSample {
  /** Decoded Quantum3 bone translation delta in meters [x, y, z] relative to rest frame 0. */
  posDelta: [number, number, number];
  /** Decoded Quantum3 bone unwrapped Euler rotation delta in degrees [x, y, z]. */
  rotDeltaDeg: [number, number, number];
}

export type WeaponClipSample = Record<string, BoneSample>;

export interface RomClipEvent {
  t: number;
  sec: number;
  event: string;
}

interface PosKeyframe {
  t: number;
  dPos: [number, number, number];
}

interface RotKeyframe {
  t: number;
  dRotDeg: [number, number, number];
}

interface RawBoneTrack {
  translationDeltaMeters?: PosKeyframe[];
  rotationDeltaDeg?: RotKeyframe[];
}

interface RawPropCurveClip {
  frames?: number;
  fps?: number;
  durationSec?: number;
  blendInSec?: number;
  blendOutSec?: number;
  events?: RomClipEvent[];
  boneTracks?: Record<string, RawBoneTrack>;
}

interface RawFpsClipMeta {
  romClipName?: string;
  frames?: number;
  fps?: number;
  durationSec?: number;
  events?: RomClipEvent[];
}

interface RawWeaponAnimEntry {
  romCodename?: string;
  fpsClips?: Record<string, RawFpsClipMeta>;
  propCurves?: Record<string, RawPropCurveClip>;
}

interface RawAnimCurvesFile {
  weapons: Record<string, RawWeaponAnimEntry>;
}

const ANIM_DATA = weaponAnimCurvesData as unknown as RawAnimCurvesFile;

interface RawWeaponEngineSpecEntry {
  timingsFromRom?: Record<string, unknown>;
}

const ENGINE_SPEC = weaponEngineSpecData as unknown as {
  weapons: Record<string, RawWeaponEngineSpecEntry>;
};

const PROP_CURVE_ALIASES: Record<WeaponAnimClipName, string[]> = {
  idle: ['idle'],
  draw: ['draw'],
  holster: ['holster'],
  shoot: ['shoot'],
  reload: ['reload'],
  reload_start: ['reloadStart', 'reload'],
  reload_shell: ['reload', 'reloadShell'],
  reload_end: ['reloadEnd'],
  melee: ['melee'],
  charge: ['charge'],
};

const FPS_CLIP_ALIASES: Record<WeaponAnimClipName, string[]> = {
  idle: ['idle'],
  draw: ['draw'],
  holster: ['holster'],
  shoot: ['shoot'],
  reload: ['reload'],
  reload_start: ['reloadStart'],
  reload_shell: ['reloadShell'],
  reload_end: ['reloadEnd'],
  melee: ['melee'],
  charge: ['charge'],
};

/**
 * Smooth Catmull-Rom / cubic Hermite interpolation for a 3-component keyframe track
 * indexed by normalized timestamp t in [0, 1].
 */
function sampleVec3Track(
  keys: Array<{ t: number; v: [number, number, number] }>,
  tNorm: number
): [number, number, number] {
  const n = keys.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1 || tNorm <= keys[0].t) {
    const v = keys[0].v;
    return [v[0], v[1], v[2]];
  }
  if (tNorm >= keys[n - 1].t) {
    const v = keys[n - 1].v;
    return [v[0], v[1], v[2]];
  }

  // Binary search enclosing segment [i, i + 1]
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].t <= tNorm) lo = mid;
    else hi = mid;
  }

  const k1 = keys[lo];
  const k2 = keys[hi];
  const span = Math.max(1e-5, k2.t - k1.t);
  const u = Math.max(0, Math.min(1, (tNorm - k1.t) / span));

  // Use smooth cubic Catmull-Rom when neighboring keyframes exist, clamped to avoid overshoot on sharp impulses
  const k0 = keys[Math.max(0, lo - 1)];
  const k3 = keys[Math.min(n - 1, hi + 1)];
  const u2 = u * u;
  const u3 = u2 * u;

  const out: [number, number, number] = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    const p0 = k0.v[axis];
    const p1 = k1.v[axis];
    const p2 = k2.v[axis];
    const p3 = k3.v[axis];

    const cubic =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * u +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * u3);

    const minBound = Math.min(p1, p2) - Math.abs(p2 - p1) * 0.12;
    const maxBound = Math.max(p1, p2) + Math.abs(p2 - p1) * 0.12;
    out[axis] = Math.max(minBound, Math.min(maxBound, cubic));
  }
  return out;
}

interface CompiledTrack {
  posKeys: Array<{ t: number; v: [number, number, number] }>;
  rotKeys: Array<{ t: number; v: [number, number, number] }>;
}

interface CompiledClip {
  durationSec: number;
  events: RomClipEvent[];
  bones: Record<string, CompiledTrack>;
}

export class WeaponAnimPlayer {
  private readonly compiledCache = new Map<string, CompiledClip | null>();

  private getCompiledPropClip(
    weaponId: WeaponId,
    clipName: WeaponAnimClipName
  ): CompiledClip | null {
    const cacheKey = `${weaponId}:${clipName}`;
    if (this.compiledCache.has(cacheKey)) {
      return this.compiledCache.get(cacheKey) ?? null;
    }

    const weaponEntry = ANIM_DATA.weapons[weaponId];
    if (!weaponEntry?.propCurves) {
      this.compiledCache.set(cacheKey, null);
      return null;
    }

    const aliases = PROP_CURVE_ALIASES[clipName] ?? [clipName];
    let rawClip: RawPropCurveClip | undefined;
    for (const key of aliases) {
      if (weaponEntry.propCurves[key]) {
        rawClip = weaponEntry.propCurves[key];
        break;
      }
    }

    if (!rawClip || !rawClip.boneTracks) {
      this.compiledCache.set(cacheKey, null);
      return null;
    }

    const bones: Record<string, CompiledTrack> = {};
    for (const [boneName, rawTrack] of Object.entries(rawClip.boneTracks)) {
      bones[boneName] = {
        posKeys: (rawTrack.translationDeltaMeters ?? []).map((k) => ({
          t: k.t,
          v: k.dPos,
        })),
        rotKeys: (rawTrack.rotationDeltaDeg ?? []).map((k) => ({
          t: k.t,
          v: k.dRotDeg,
        })),
      };
    }

    const compiled: CompiledClip = {
      durationSec: Math.max(0.05, rawClip.durationSec ?? 1.0),
      events: rawClip.events ?? [],
      bones,
    };
    this.compiledCache.set(cacheKey, compiled);
    return compiled;
  }

  /**
   * Returns the official reverse-engineered ROM clip duration in seconds for any weapon + clip.
   */
  public getClipDurationSec(weaponId: WeaponId, clipName: WeaponAnimClipName): number {
    const weaponEntry = ANIM_DATA.weapons[weaponId];
    const fpsClips = weaponEntry?.fpsClips;
    if (fpsClips) {
      const aliases = FPS_CLIP_ALIASES[clipName] ?? [clipName];
      for (const a of aliases) {
        const meta = fpsClips[a];
        if (meta && typeof meta.durationSec === 'number' && meta.durationSec > 0) {
          return meta.durationSec;
        }
      }
    }

    const compiled = this.getCompiledPropClip(weaponId, clipName);
    if (compiled) return compiled.durationSec;

    // Fallback defaults matching weapon-engine-spec.json
    const spec = ENGINE_SPEC.weapons[weaponId]?.timingsFromRom;
    if (spec) {
      if (clipName === 'draw' && typeof spec.drawSec === 'number') return spec.drawSec;
      if (clipName === 'holster' && typeof spec.holsterSec === 'number') return spec.holsterSec;
      if (clipName === 'reload' && typeof spec.reloadSec === 'number') return spec.reloadSec;
      if (clipName === 'melee' && typeof spec.meleeSec === 'number') return spec.meleeSec;
    }
    return 1.0;
  }

  /**
   * Returns canonical ROM animation event timestamps (e.g. ClipOut, Reload, MeleeFlip, SPAS_pump_sfx).
   */
  public getClipEvents(weaponId: WeaponId, clipName: WeaponAnimClipName): RomClipEvent[] {
    const weaponEntry = ANIM_DATA.weapons[weaponId];
    const fpsClips = weaponEntry?.fpsClips;
    if (fpsClips) {
      const aliases = FPS_CLIP_ALIASES[clipName] ?? [clipName];
      for (const a of aliases) {
        const meta = fpsClips[a];
        if (meta?.events && meta.events.length > 0) {
          return meta.events;
        }
      }
    }
    return this.getCompiledPropClip(weaponId, clipName)?.events ?? [];
  }

  /**
   * Samples all decoded 30fps Quantum3 bone tracks for `(weaponId, clipName)` at `timeSec`.
   * If `overrideDurationSec` is provided, normalizes `timeSec / overrideDurationSec` onto `[0, 1]`.
   */
  public sampleClip(
    weaponId: WeaponId,
    clipName: WeaponAnimClipName,
    timeSec: number,
    overrideDurationSec?: number
  ): WeaponClipSample {
    const compiled = this.getCompiledPropClip(weaponId, clipName);
    if (!compiled) return {};

    const dur = Math.max(0.02, overrideDurationSec ?? compiled.durationSec);
    const tNorm = Math.max(0, Math.min(1, timeSec / dur));

    const result: WeaponClipSample = {};
    for (const [boneName, track] of Object.entries(compiled.bones)) {
      result[boneName] = {
        posDelta: sampleVec3Track(track.posKeys, tNorm),
        rotDeltaDeg: sampleVec3Track(track.rotKeys, tNorm),
      };
    }
    return result;
  }

  /**
   * Samples ASE's decoded popup lens ring curves (`D_popup_01`, `D_popup_02`) from `eventLevel2End`.
   */
  public sampleAsePopupCurve(tNorm: number): {
    popup1: [number, number, number];
    popup2: [number, number, number];
  } {
    const aseEntry = ANIM_DATA.weapons.ase;
    const rawClip = aseEntry?.propCurves?.eventLevel2End;
    if (!rawClip?.boneTracks) {
      return { popup1: [0, 0, 0], popup2: [0, 0, 0] };
    }

    const clamped = Math.max(0, Math.min(1, tNorm));
    const p1Track = rawClip.boneTracks.D_popup_01?.translationDeltaMeters ?? [];
    const p2Track = rawClip.boneTracks.D_popup_02?.translationDeltaMeters ?? [];

    return {
      popup1: sampleVec3Track(
        p1Track.map((k) => ({ t: k.t, v: k.dPos })),
        clamped
      ),
      popup2: sampleVec3Track(
        p2Track.map((k) => ({ t: k.t, v: k.dPos })),
        clamped
      ),
    };
  }
}

export const defaultWeaponAnimPlayer = new WeaponAnimPlayer();

export function sampleWeaponClip(
  weaponId: WeaponId,
  clipName: WeaponAnimClipName,
  timeSec: number,
  overrideDurationSec?: number
): WeaponClipSample {
  return defaultWeaponAnimPlayer.sampleClip(weaponId, clipName, timeSec, overrideDurationSec);
}
