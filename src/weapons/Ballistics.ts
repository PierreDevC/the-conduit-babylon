import { AbstractMesh, Node, Ray, Scene, Vector3 } from '@babylonjs/core';
import { EventBus } from '../core/EventBus';
import {
  AudioEventId,
  ExplosiveBarrelDef,
  HitboxZone,
  LevelData,
  MeshMetadata,
  SurfaceType,
  Vec3,
  fromVector3,
  toVector3,
} from '../core/types';
import {
  CANISTER_TUNING,
  ExtendedWeaponDef,
  WEAPON_GLOBAL_TUNING,
} from './WeaponDefs';

export interface ShotHitResult {
  hit: boolean;
  hitPoint: Vec3;
  hitNormal?: Vec3;
  entityId?: string;
  hitboxZone: HitboxZone;
  isHeadshot: boolean;
  damageApplied: number;
}

interface CanisterRuntime {
  def: ExplosiveBarrelDef;
  initialHp: number;
  hp: number;
  detonated: boolean;
  cookOffTimer: number | null;
  sparkAccum: number;
}

interface PendingChainDetonation {
  canisterId: string;
  delaySec: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Walks up a mesh's parent hierarchy to retrieve MeshMetadata from composite models.
 */
export function resolveMeshMetadata(mesh: AbstractMesh | null | undefined): MeshMetadata {
  let current: Node | null | undefined = mesh;
  const merged: MeshMetadata = {};
  let depth = 0;

  while (current && depth < 6) {
    const meta = current.metadata as MeshMetadata | undefined;
    if (meta && typeof meta === 'object') {
      if (merged.tag === undefined && meta.tag !== undefined) merged.tag = meta.tag;
      if (merged.entityId === undefined && meta.entityId !== undefined) merged.entityId = meta.entityId;
      if (merged.hitboxZone === undefined && meta.hitboxZone !== undefined) {
        merged.hitboxZone = meta.hitboxZone;
      }
      if (merged.damageMultiplier === undefined && meta.damageMultiplier !== undefined) {
        merged.damageMultiplier = meta.damageMultiplier;
      }
      if (merged.destructible === undefined && meta.destructible !== undefined) {
        merged.destructible = meta.destructible;
      }
      if (merged.canisterId === undefined && meta.canisterId !== undefined) {
        merged.canisterId = meta.canisterId;
      }
      if (merged.scannableId === undefined && meta.scannableId !== undefined) {
        merged.scannableId = meta.scannableId;
      }
      if (merged.surfaceType === undefined && meta.surfaceType !== undefined) {
        merged.surfaceType = meta.surfaceType;
      }
    }
    current = current.parent;
    depth++;
  }

  return merged;
}

export function inferSurfaceType(mesh: AbstractMesh, meta: MeshMetadata): SurfaceType {
  if (meta.surfaceType) return meta.surfaceType;
  const lower = mesh.name.toLowerCase();
  if (lower.includes('glass') || lower.includes('window')) return 'glass';
  if (
    lower.includes('metal') ||
    lower.includes('steel') ||
    lower.includes('rail') ||
    lower.includes('escalator') ||
    lower.includes('train') ||
    lower.includes('door') ||
    lower.includes('canister') ||
    lower.includes('barrel')
  ) {
    return 'metal';
  }
  if (lower.includes('tile') || lower.includes('floor') || lower.includes('terrazzo')) {
    return 'tile';
  }
  if (lower.includes('carpet')) return 'carpet';
  return 'concrete';
}

function surfaceToImpactAudio(surface: SurfaceType): AudioEventId {
  switch (surface) {
    case 'metal':
      return 'impact_metal';
    case 'glass':
      return 'impact_glass';
    case 'flesh':
      return 'impact_flesh';
    default:
      return 'impact_concrete';
  }
}

/**
 * Generates a ray direction perturbed uniformly inside a spread cone of half-angle `spreadRad`.
 */
function applySpreadToDirection(dir: Vector3, spreadRad: number): Vector3 {
  if (spreadRad <= 0.00001) return dir.clone().normalize();

  const forward = dir.clone().normalize();
  const refUp = Math.abs(forward.y) > 0.95 ? Vector3.Right() : Vector3.Up();
  const right = Vector3.Cross(refUp, forward).normalize();
  const up = Vector3.Cross(forward, right).normalize();

  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.random()) * Math.tan(spreadRad);

  return forward
    .add(right.scale(Math.cos(angle) * radius))
    .add(up.scale(Math.sin(angle) * radius))
    .normalize();
}

/**
 * Handles ballistic raycasting, enemy hitbox detection (head 2x+, torso 1x, limb 0.75x),
 * environmental impact VFX/audio, explosive canister durability/cook-off/chain reactions,
 * and radial explosion damage to enemies with cover occlusion.
 */
export class Ballistics {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly getPlayerPosition: () => Vec3;

  private canisters = new Map<string, CanisterRuntime>();
  private chainQueue: PendingChainDetonation[] = [];
  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    scene: Scene,
    eventBus: EventBus,
    getPlayerPosition: () => Vec3,
    levelData?: LevelData
  ) {
    this.scene = scene;
    this.eventBus = eventBus;
    this.getPlayerPosition = getPlayerPosition;

    if (levelData) {
      this.registerLevelCanisters(levelData);
    }

    this.unsubscribers.push(
      this.eventBus.on('combat:canister_damaged', ({ canisterId, damage, hitPoint }) => {
        this.applyCanisterDamageInternal(canisterId, damage, hitPoint);
      }),
      this.eventBus.on('combat:explosion', ({ position, radius, damage, sourceId }) => {
        this.checkExplosionCanisterChain(position, radius, damage, sourceId);
      })
    );
  }

  public registerLevelCanisters(levelData: LevelData): void {
    this.canisters.clear();
    this.chainQueue.length = 0;

    for (const barrel of levelData.explosiveBarrels) {
      const hp = barrel.hp > 0 ? barrel.hp : CANISTER_TUNING.defaultHp;
      this.canisters.set(barrel.id, {
        def: barrel,
        initialHp: hp,
        hp,
        detonated: Boolean(barrel.detonated),
        cookOffTimer: null,
        sparkAccum: 0,
      });
    }
  }

  public isBulletPickable(mesh: AbstractMesh): boolean {
    if (!mesh.isEnabled() || !mesh.isVisible) return false;
    if (!mesh.isPickable) return false;
    if (mesh.name === 'playerCollider') return false;
    if (mesh.renderingGroupId === 1) return false; // Never hit own FPS viewmodel
    const meta = resolveMeshMetadata(mesh);
    if (meta.tag === 'viewmodel' || meta.tag === 'pickup' || meta.tag === 'trigger') {
      return false;
    }
    return true;
  }

  public isWorldOccludingMesh(mesh: AbstractMesh): boolean {
    if (!mesh.isEnabled() || !mesh.checkCollisions) return false;
    if (mesh.name === 'playerCollider') return false;
    if (mesh.renderingGroupId === 1) return false;
    const meta = resolveMeshMetadata(mesh);
    if (meta.entityId || meta.canisterId || meta.tag === 'viewmodel' || meta.tag === 'pickup') {
      return false;
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // Fire Weapon (Single Shot or Multi-Pellet Shotgun)
  // --------------------------------------------------------------------------

  public fireWeapon(
    weapon: ExtendedWeaponDef,
    aimRay: Ray,
    muzzleWorldPos: Vec3,
    spreadRad: number
  ): ShotHitResult[] {
    const pellets = weapon.pellets && weapon.pellets > 1 ? weapon.pellets : 1;
    const results: ShotHitResult[] = [];
    let anyEnemyHit = false;
    let anyHeadshot = false;

    for (let i = 0; i < pellets; i++) {
      const perturbedDir = applySpreadToDirection(aimRay.direction, spreadRad);
      const shotRay = new Ray(aimRay.origin, perturbedDir, weapon.range);
      const pick = this.scene.pickWithRay(shotRay, (mesh) => this.isBulletPickable(mesh));

      if (!pick?.hit || !pick.pickedPoint || !pick.pickedMesh) {
        const farEnd = aimRay.origin.add(perturbedDir.scale(Math.min(weapon.range, 85)));
        const endVec = fromVector3(farEnd);
        this.eventBus.emit('vfx:spawn', {
          type: 'tracer',
          position: muzzleWorldPos,
          endPosition: endVec,
          color: weapon.tracerColor,
        });
        results.push({
          hit: false,
          hitPoint: endVec,
          hitboxZone: 'world',
          isHeadshot: false,
          damageApplied: 0,
        });
        continue;
      }

      const hitPoint = fromVector3(pick.pickedPoint);
      const normalRaw = pick.getNormal(true, true);
      const hitNormal = normalRaw ? fromVector3(normalRaw) : { x: 0, y: 1, z: 0 };
      const dist = pick.distance;
      const meta = resolveMeshMetadata(pick.pickedMesh);

      // Compute range falloff
      const falloffStart =
        weapon.falloffStartMeters ?? weapon.range * (weapon.falloffStartRatio ?? 0.65);
      let falloffMult = 1.0;
      if (dist > falloffStart && weapon.range > falloffStart) {
        const t = clamp((dist - falloffStart) / (weapon.range - falloffStart), 0, 1);
        falloffMult = 1 - t * (1 - weapon.minFalloffMultiplier);
      }

      // Emit tracer from weapon muzzle to impact point
      this.eventBus.emit('vfx:spawn', {
        type: 'tracer',
        position: muzzleWorldPos,
        endPosition: hitPoint,
        color: weapon.tracerColor,
      });

      // 1. Enemy hitbox detection
      if (meta.entityId) {
        const zone: HitboxZone = meta.hitboxZone ?? 'torso';
        const isHeadshot = zone === 'head';
        let zoneMult = 1.0;
        if (isHeadshot) {
          zoneMult = meta.damageMultiplier ?? weapon.headshotMultiplier;
        } else if (zone === 'limb') {
          zoneMult = meta.damageMultiplier ?? WEAPON_GLOBAL_TUNING.limbDamageMultiplier;
        } else if (meta.damageMultiplier !== undefined) {
          zoneMult = meta.damageMultiplier;
        }

        const damage = Math.max(1, Math.round(weapon.damage * zoneMult * falloffMult));
        anyEnemyHit = true;
        if (isHeadshot) anyHeadshot = true;

        this.eventBus.emit('combat:damage_enemy', {
          enemyId: meta.entityId,
          damage,
          hitPoint,
          hitNormal,
          hitboxZone: zone,
          isHeadshot,
          source: 'bullet',
        });

        this.eventBus.emit('vfx:spawn', {
          type: 'blood',
          position: hitPoint,
          normal: hitNormal,
          surface: 'flesh',
          intensity: isHeadshot ? 1.35 : 0.9,
        });

        if (i === 0) {
          this.eventBus.emit('audio:play', {
            id: 'impact_flesh',
            position: hitPoint,
            volume: 0.7,
          });
        }

        results.push({
          hit: true,
          hitPoint,
          hitNormal,
          entityId: meta.entityId,
          hitboxZone: zone,
          isHeadshot,
          damageApplied: damage,
        });
        continue;
      }

      // 2. Explosive canister detection
      const canisterId =
        meta.canisterId ??
        (meta.hitboxZone === 'canister' ? pick.pickedMesh.name : undefined);
      if (canisterId) {
        const damage = Math.max(1, Math.round(weapon.damage * falloffMult));
        this.eventBus.emit('combat:canister_damaged', {
          canisterId,
          damage,
          hitPoint,
        });
        this.eventBus.emit('vfx:spawn', {
          type: 'spark_burst',
          position: hitPoint,
          normal: hitNormal,
          surface: 'metal',
          intensity: 1.1,
        });
        this.eventBus.emit('audio:play', {
          id: 'impact_metal',
          position: hitPoint,
          volume: 0.75,
        });
        results.push({
          hit: true,
          hitPoint,
          hitNormal,
          hitboxZone: 'canister',
          isHeadshot: false,
          damageApplied: damage,
        });
        continue;
      }

      // 3. World surface impact
      const surface = inferSurfaceType(pick.pickedMesh, meta);
      this.eventBus.emit('vfx:spawn', {
        type: 'impact',
        position: hitPoint,
        normal: hitNormal,
        surface,
        intensity: pellets > 1 ? 0.65 : 1.0,
      });

      if (i === 0 || i === Math.floor(pellets * 0.5)) {
        this.eventBus.emit('audio:play', {
          id: surfaceToImpactAudio(surface),
          position: hitPoint,
          volume: pellets > 1 ? 0.5 : 0.68,
        });
      }

      results.push({
        hit: true,
        hitPoint,
        hitNormal,
        hitboxZone: 'world',
        isHeadshot: false,
        damageApplied: 0,
      });
    }

    // Emit consolidated hitmarker audio/HUD feedback for multi-pellet shots
    if (anyEnemyHit) {
      this.eventBus.emit('hud:hitmarker', { isHeadshot: anyHeadshot, killed: false });
      this.eventBus.emit('audio:play', {
        id: anyHeadshot ? 'headshot_ping' : 'hitmarker',
        volume: anyHeadshot ? 0.9 : 0.75,
      });
    }

    return results;
  }

  // --------------------------------------------------------------------------
  // Radial Explosion Damage to Enemies (Shared by Grenades & Canisters)
  // --------------------------------------------------------------------------

  public applyRadialEnemyBlastDamage(
    origin: Vec3,
    radius: number,
    innerFullRadius: number,
    minEdgeRatio: number,
    maxDamage: number,
    coverOcclusionMult: number,
    source: 'grenade' | 'canister'
  ): void {
    const blastVec = toVector3(origin);
    const blastRayOrigin = blastVec.add(new Vector3(0, 0.25, 0));

    // Find closest mesh per unique entityId within blast radius
    const closestByEntity = new Map<string, { dist: number; point: Vector3 }>();

    for (const mesh of this.scene.meshes) {
      if (!mesh.isEnabled()) continue;
      const meta = resolveMeshMetadata(mesh);
      if (!meta.entityId) continue;

      const worldCenter = mesh.getBoundingInfo().boundingBox.centerWorld;
      const dist = Vector3.Distance(blastVec, worldCenter);
      if (dist > radius) continue;

      const existing = closestByEntity.get(meta.entityId);
      if (!existing || dist < existing.dist) {
        closestByEntity.set(meta.entityId, { dist, point: worldCenter.clone() });
      }
    }

    let hitAny = false;
    for (const [entityId, info] of closestByEntity.entries()) {
      let falloff = 1.0;
      if (info.dist > innerFullRadius && radius > innerFullRadius) {
        const t = clamp((info.dist - innerFullRadius) / (radius - innerFullRadius), 0, 1);
        falloff = 1 - t * (1 - minEdgeRatio);
      }

      // World-only LoS occlusion check so thick airport walls reduce splash damage
      const toTarget = info.point.subtract(blastRayOrigin);
      const len = toTarget.length();
      let coverMult = 1.0;
      if (len > 0.35) {
        const ray = new Ray(blastRayOrigin, toTarget.scale(1 / len), len - 0.25);
        const occluder = this.scene.pickWithRay(ray, (m) => this.isWorldOccludingMesh(m));
        if (occluder?.hit) {
          coverMult = coverOcclusionMult;
        }
      }

      const damage = Math.max(1, Math.round(maxDamage * falloff * coverMult));
      hitAny = true;

      const normalDir = len > 0.001 ? toTarget.scale(1 / len) : Vector3.Up();
      this.eventBus.emit('combat:damage_enemy', {
        enemyId: entityId,
        damage,
        hitPoint: fromVector3(info.point),
        hitNormal: fromVector3(normalDir),
        hitboxZone: 'torso',
        isHeadshot: false,
        source,
      });
    }

    if (hitAny) {
      this.eventBus.emit('hud:hitmarker', { isHeadshot: false, killed: false });
      this.eventBus.emit('audio:play', { id: 'hitmarker', volume: 0.8 });
    }
  }

  // --------------------------------------------------------------------------
  // Explosive Canister Cook-Off & Chain Reactions
  // --------------------------------------------------------------------------

  private applyCanisterDamageInternal(
    canisterId: string,
    damage: number,
    hitPoint: Vec3
  ): void {
    let runtime = this.canisters.get(canisterId);

    // Fallback: if level created a canister mesh dynamically not in explosiveBarrels
    if (!runtime) {
      const mesh = this.scene.meshes.find((m) => {
        const meta = resolveMeshMetadata(m);
        return meta.canisterId === canisterId || m.name === canisterId;
      });
      if (!mesh) return;
      const pos = fromVector3(mesh.getAbsolutePosition());
      const def: ExplosiveBarrelDef = {
        id: canisterId,
        position: pos,
        zoneId: 'unknown',
        radius: CANISTER_TUNING.defaultRadius,
        damage: CANISTER_TUNING.defaultDamage,
        hp: CANISTER_TUNING.defaultHp,
        mesh,
      };
      runtime = {
        def,
        initialHp: def.hp,
        hp: def.hp,
        detonated: false,
        cookOffTimer: null,
        sparkAccum: 0,
      };
      this.canisters.set(canisterId, runtime);
    }

    if (runtime.detonated) return;

    runtime.hp -= damage;

    if (runtime.hp <= 0) {
      this.detonateCanister(runtime);
    } else if (
      runtime.hp <= CANISTER_TUNING.cookOffHpThreshold &&
      runtime.cookOffTimer === null
    ) {
      runtime.cookOffTimer = CANISTER_TUNING.cookOffSec;
      this.eventBus.emit('vfx:spawn', {
        type: 'spark_burst',
        position: hitPoint,
        intensity: 1.4,
      });
    }
  }

  private detonateCanister(runtime: CanisterRuntime): void {
    if (runtime.detonated) return;
    runtime.detonated = true;
    runtime.cookOffTimer = null;
    runtime.def.detonated = true;

    const mesh = runtime.def.mesh;
    const position = mesh ? fromVector3(mesh.getAbsolutePosition()) : { ...runtime.def.position };

    if (mesh) {
      mesh.setEnabled(false);
      mesh.checkCollisions = false;
      mesh.isPickable = false;
    }

    const radius = runtime.def.radius > 0 ? runtime.def.radius : CANISTER_TUNING.defaultRadius;
    const damage = runtime.def.damage > 0 ? runtime.def.damage : CANISTER_TUNING.defaultDamage;

    this.eventBus.emit('vfx:spawn', {
      type: 'canister_blast',
      position,
      radius,
      intensity: 1.4,
    });

    this.eventBus.emit('audio:play', {
      id: 'explosion_canister',
      position,
      volume: 1.0,
    });

    const playerDist = Vector3.Distance(
      toVector3(position),
      toVector3(this.getPlayerPosition())
    );
    if (playerDist < CANISTER_TUNING.screenShakeMaxRangeMeters) {
      const factor = 1 - playerDist / CANISTER_TUNING.screenShakeMaxRangeMeters;
      this.eventBus.emit('camera:shake', {
        intensity: clamp(factor * CANISTER_TUNING.screenShakeIntensity, 0.1, 0.55),
        durationSec: CANISTER_TUNING.screenShakeDurationSec,
      });
    }

    // Apply radial damage to nearby enemies
    this.applyRadialEnemyBlastDamage(
      position,
      radius,
      CANISTER_TUNING.innerFullDamageRadius,
      CANISTER_TUNING.minEdgeDamageRatio,
      damage,
      0.2,
      'canister'
    );

    // Emit global explosion event (triggers player splash, enemy alert, and chain reactions)
    this.eventBus.emit('combat:explosion', {
      position,
      radius,
      damage,
      source: 'canister',
      sourceId: runtime.def.id,
    });
  }

  private checkExplosionCanisterChain(
    origin: Vec3,
    radius: number,
    _damage: number,
    sourceId?: string
  ): void {
    const originVec = toVector3(origin);
    for (const runtime of this.canisters.values()) {
      if (runtime.detonated) continue;
      if (sourceId && runtime.def.id === sourceId) continue;

      const pos = runtime.def.mesh
        ? runtime.def.mesh.getAbsolutePosition()
        : toVector3(runtime.def.position);
      const dist = Vector3.Distance(originVec, pos);

      if (dist <= radius * 1.15) {
        const alreadyQueued = this.chainQueue.some((q) => q.canisterId === runtime.def.id);
        if (!alreadyQueued) {
          this.chainQueue.push({
            canisterId: runtime.def.id,
            delaySec: CANISTER_TUNING.chainReactionDelaySec + Math.random() * 0.05,
          });
        }
      }
    }
  }

  public update(dt: number): void {
    const safeDt = clamp(dt, 0, 0.05);

    // Update canister cook-off timers
    for (const runtime of this.canisters.values()) {
      if (runtime.detonated || runtime.cookOffTimer === null) continue;
      runtime.cookOffTimer -= safeDt;
      runtime.sparkAccum += safeDt;
      if (runtime.sparkAccum >= 0.09) {
        runtime.sparkAccum = 0;
        const pos = runtime.def.mesh
          ? fromVector3(runtime.def.mesh.getAbsolutePosition())
          : runtime.def.position;
        this.eventBus.emit('vfx:spawn', {
          type: 'spark_burst',
          position: { x: pos.x, y: pos.y + 0.5, z: pos.z },
          intensity: 1.15,
        });
      }
      if (runtime.cookOffTimer <= 0) {
        this.detonateCanister(runtime);
      }
    }

    // Update staggered chain reaction queue
    for (let i = this.chainQueue.length - 1; i >= 0; i--) {
      const item = this.chainQueue[i];
      item.delaySec -= safeDt;
      if (item.delaySec <= 0) {
        this.chainQueue.splice(i, 1);
        const runtime = this.canisters.get(item.canisterId);
        if (runtime && !runtime.detonated) {
          this.detonateCanister(runtime);
        }
      }
    }
  }

  public reset(): void {
    this.chainQueue.length = 0;
    for (const runtime of this.canisters.values()) {
      runtime.hp = runtime.initialHp;
      runtime.detonated = false;
      runtime.cookOffTimer = null;
      runtime.sparkAccum = 0;
      runtime.def.detonated = false;
      if (runtime.def.mesh) {
        runtime.def.mesh.setEnabled(true);
        runtime.def.mesh.checkCollisions = true;
        runtime.def.mesh.isPickable = true;
      }
    }
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.canisters.clear();
    this.chainQueue.length = 0;
  }
}
