import {
  AbstractMesh,
  Ray,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import {
  CharacterModelHandle,
  CharacterPose,
  createCharacterModel,
} from '../assets/CharacterModels';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus, GameEventMap } from '../core/EventBus';
import {
  CoverNode,
  EnemyAIState,
  EnemyArchetype,
  EnemyConfig,
  fromVector3,
  LevelData,
  PickupType,
  SpawnPoint,
  toVector3,
  Vec3,
  WeaponId,
} from '../core/types';

// ============================================================================
// Tuning Constants (Aligned with research/spec/physics-tuning.json)
// ============================================================================

export const ENEMY_AI_TUNING = {
  maxConcurrentShooters: 3,
  alertReactionSec: 0.35,
  sniperLaserTelegraphSec: 0.85,
  squadAlertRadiusMeters: 16.0,
  hearingGunfireRadiusMeters: 14.0,
  hearingExplosionRadiusMeters: 22.0,
  hearingSprintRadiusMeters: 4.5,
  sightFovDeg: 110.0,
  sightFovCos: Math.cos(((110.0 * 0.5) * Math.PI) / 180),
  firstShotExtraSpreadRad: 0.1,
  coverHoldMinSec: 1.2,
  coverHoldMaxSec: 2.2,
  flankTriggerPlayerCoverSec: 4.5,
  heavyHitStaggerThreshold: 45,
  heavyHitStaggerDurationSec: 0.35,
  meleeStaggerDurationSec: 0.65,
  staggerCooldownSec: 2.5,
  corpseDespawnSec: 8.0,
  stuckCheckIntervalSec: 2.0,
  stuckTeleportTimeoutSec: 10.0,
  stuckForceAdvanceSec: 20.0,
  outOfBoundsMinY: -15.0,
  enemyEyeHeight: 1.55,
  enemyCrouchEyeHeight: 1.05,
  enemyRadius: 0.4,
  rappelSpeed: 5.5,
  rappelSpawnGraceSec: 0.2,
  lowHpDropBoostThreshold: 45,
  lowHpHealthDropChance: 0.65,
} as const;

export const ENEMY_CONFIGS: Record<EnemyArchetype, EnemyConfig> = {
  trust_trooper: {
    archetype: 'trust_trooper',
    displayName: 'Trust Field Agent',
    maxHp: 90,
    moveSpeed: 3.8,
    weaponId: 'usp45',
    damagePerShot: 8,
    fireRateRpm: 240,
    burstCount: 3,
    burstCooldownSec: 1.35,
    accuracy: 0.62,
    sightRange: 38,
    preferredRange: 14,
    headshotMultiplier: 2.0,
    hasLaserSight: false,
    armorColor: '#1E222B',
    visorColor: '#2AC8E8',
    dropTable: [
      { type: 'health_small', chance: 0.35, amount: 25 },
      { type: 'ammo', chance: 0.45, amount: 30 },
      { type: 'grenade', chance: 0.12, amount: 1 },
    ],
  },
  trust_smg: {
    archetype: 'trust_smg',
    displayName: 'Trust Operative',
    maxHp: 115,
    moveSpeed: 4.3,
    weaponId: 'mp5',
    damagePerShot: 6,
    fireRateRpm: 540,
    burstCount: 5,
    burstCooldownSec: 1.45,
    accuracy: 0.56,
    sightRange: 40,
    preferredRange: 11,
    headshotMultiplier: 2.0,
    hasLaserSight: false,
    armorColor: '#28303B',
    visorColor: '#36F2FF',
    dropTable: [
      { type: 'health_small', chance: 0.38, amount: 25 },
      { type: 'ammo', chance: 0.5, amount: 40 },
      { type: 'grenade', chance: 0.18, amount: 1 },
    ],
  },
  trust_heavy: {
    archetype: 'trust_heavy',
    displayName: 'Trust Enforcer',
    maxHp: 175,
    moveSpeed: 3.1,
    weaponId: 'scar',
    damagePerShot: 11,
    fireRateRpm: 420,
    burstCount: 3,
    burstCooldownSec: 1.65,
    accuracy: 0.68,
    sightRange: 48,
    preferredRange: 18,
    headshotMultiplier: 2.0,
    hasLaserSight: false,
    armorColor: '#1F262E',
    visorColor: '#00FFCC',
    dropTable: [
      { type: 'health_large', chance: 0.3, amount: 50 },
      { type: 'health_small', chance: 0.45, amount: 25 },
      { type: 'ammo', chance: 0.65, amount: 45 },
      { type: 'weapon', chance: 1.0, amount: 36, weaponId: 'scar' },
    ],
  },
  balcony_sniper: {
    archetype: 'balcony_sniper',
    displayName: 'Concourse Marksman',
    maxHp: 85,
    moveSpeed: 2.8,
    weaponId: 'sniper',
    damagePerShot: 24,
    fireRateRpm: 40,
    burstCount: 1,
    burstCooldownSec: 2.4,
    accuracy: 0.84,
    sightRange: 75,
    preferredRange: 34,
    headshotMultiplier: 2.5,
    hasLaserSight: true,
    armorColor: '#242B34',
    visorColor: '#FF4242',
    dropTable: [
      { type: 'health_small', chance: 0.35, amount: 25 },
      { type: 'ammo', chance: 0.5, amount: 24 },
    ],
  },
  rappel_commando: {
    archetype: 'rappel_commando',
    displayName: 'Trust Rappel Commando',
    maxHp: 130,
    moveSpeed: 4.4,
    weaponId: 'scar',
    damagePerShot: 9,
    fireRateRpm: 480,
    burstCount: 4,
    burstCooldownSec: 1.35,
    accuracy: 0.65,
    sightRange: 45,
    preferredRange: 14,
    headshotMultiplier: 2.0,
    hasLaserSight: false,
    armorColor: '#1B242D',
    visorColor: '#22E8FF',
    dropTable: [
      { type: 'health_small', chance: 0.45, amount: 25 },
      { type: 'ammo', chance: 0.55, amount: 40 },
      { type: 'grenade', chance: 0.25, amount: 1 },
    ],
  },
};

// ============================================================================
// Context Passed Each Frame by EnemyManager
// ============================================================================

export interface EnemyDropRequest {
  type: PickupType;
  position: Vec3;
  amount: number;
  weaponId?: WeaponId;
  zoneId: string;
}

export interface EnemyUpdateContext {
  scene: Scene;
  eventBus: EventBus;
  level: LevelData;
  playerPosition: Vector3;
  playerEyePosition: Vector3;
  playerYaw: number;
  playerHealth: number;
  playerMaxHealth: number;
  playerCoverCampSeconds: number;
  damageMultiplier: number;
  accuracyMultiplier: number;
  activeWaveEnemyCount: number;
  requestShooterToken: (enemyId: string) => boolean;
  releaseShooterToken: (enemyId: string) => void;
  hasShooterToken: (enemyId: string) => boolean;
  alertSquadNear: (origin: Vector3, radius: number, excludeId: string) => void;
  spawnDrop: (drop: EnemyDropRequest) => void;
  hasGuaranteedScarDropped: () => boolean;
  markGuaranteedScarDropped: () => void;
  isWorldCollisionMesh: (mesh: AbstractMesh) => boolean;
}

// ============================================================================
// EnemyBase Abstract Class
// ============================================================================

export abstract class EnemyBase {
  public readonly id: string;
  public readonly config: EnemyConfig;
  public readonly spawn: SpawnPoint;
  public readonly waveId?: string;
  public readonly zoneId: string;

  public state: EnemyAIState = 'idle';
  public hp: number;
  public readonly maxHp: number;
  public readonly position: Vector3;
  public rotationY: number;
  public alerted = false;
  public despawned = false;

  public readonly rootNode: TransformNode;
  protected readonly model: CharacterModelHandle;
  protected readonly hitboxMeshes: AbstractMesh[] = [];
  protected readonly scene: Scene;
  protected readonly assets: AssetRegistry;

  protected claimedCover: CoverNode | null = null;
  protected stateTimer = 0;
  protected coverHoldDuration = 1.6;
  protected burstShotsRemaining = 0;
  protected shotCooldown = 0;
  protected burstCooldown = 0;
  protected staggerCooldown = 0;
  protected hitFlinchTimer = 0;
  protected hasFiredFirstShot = false;
  protected isCrouched = false;
  protected currentMoveSpeed = 0;
  protected groundedInitial = false;
  protected spawnGraceTimer = 0;
  protected deathTimer = 0;
  protected lastKnownPlayerPos: Vector3 | null = null;

  // Anti-softlock tracking
  protected stuckCheckTimer = 0;
  protected totalStuckSeconds = 0;
  protected lastStuckCheckPos: Vector3;

  // Reusable scratch vectors to avoid GC pressure
  protected readonly tmpVecA = new Vector3();
  protected readonly tmpVecB = new Vector3();
  protected readonly tmpDir = new Vector3();

  constructor(
    id: string,
    spawn: SpawnPoint,
    config: EnemyConfig,
    scene: Scene,
    assets: AssetRegistry,
    hpMultiplier = 1.0
  ) {
    this.id = id;
    this.spawn = spawn;
    this.config = config;
    this.waveId = spawn.waveId;
    this.zoneId = spawn.zoneId;
    this.scene = scene;
    this.assets = assets;

    this.maxHp = Math.round(config.maxHp * hpMultiplier);
    this.hp = this.maxHp;
    this.position = toVector3(spawn.position);
    this.rotationY = spawn.rotationY ?? 0;
    this.lastStuckCheckPos = this.position.clone();

    this.model = createCharacterModel(scene, assets, {
      entityId: id,
      archetype: config.archetype,
      headshotMultiplier: config.headshotMultiplier,
      armorColorHex: config.armorColor,
      visorColorHex: config.visorColor,
    });

    this.rootNode = this.model.root;
    this.rootNode.position.copyFrom(this.position);
    this.rootNode.rotation.y = this.rotationY;

    this.hitboxMeshes.push(...this.model.hitboxMeshes);
    // Initialize skeletal pose immediately so enemies never flash a T-pose on frame 0
    this.model.updateAnimation(0.016, 'idle', 0);
  }

  // --------------------------------------------------------------------------
  // Public Lifecycle & Combat Interface
  // --------------------------------------------------------------------------

  public isAlive(): boolean {
    return this.state !== 'dead';
  }

  public getEyePosition(): Vector3 {
    const headPos = this.model.getHeadWorldPosition();
    const minY = this.position.y + 0.85;
    const maxY = this.position.y + 1.95;
    if (Number.isFinite(headPos.y) && headPos.y >= minY && headPos.y <= maxY) {
      return headPos;
    }
    const h = this.isCrouched
      ? ENEMY_AI_TUNING.enemyCrouchEyeHeight
      : ENEMY_AI_TUNING.enemyEyeHeight;
    return new Vector3(this.position.x, this.position.y + h, this.position.z);
  }

  public getMuzzleWorldPosition(): Vector3 {
    this.rootNode.computeWorldMatrix(true);
    return this.model.getMuzzleWorldPosition();
  }

  public alert(sourcePos: Vector3, ctx?: EnemyUpdateContext): void {
    if (!this.isAlive()) return;
    this.lastKnownPlayerPos = sourcePos.clone();
    if (!this.alerted) {
      this.alerted = true;
      if (this.state === 'idle') {
        this.enterState('alert');
      }
      ctx?.eventBus.emit('audio:play', {
        id: 'enemy_alert',
        position: fromVector3(this.position),
        volume: 0.75,
      });
      ctx?.alertSquadNear(this.position, ENEMY_AI_TUNING.squadAlertRadiusMeters, this.id);
    }
  }

  public applyDamage(
    payload: GameEventMap['combat:damage_enemy'],
    ctx: EnemyUpdateContext
  ): void {
    if (!this.isAlive()) return;
    if (this.spawnGraceTimer > 0) return;

    const actualDamage = Math.max(1, Math.round(payload.damage));
    this.hp = Math.max(0, this.hp - actualDamage);
    const killed = this.hp <= 0;

    ctx.eventBus.emit('combat:hit_confirmed', {
      isHeadshot: payload.isHeadshot,
      killed,
      damage: actualDamage,
      targetId: this.id,
    });

    ctx.eventBus.emit('audio:play', {
      id: 'impact_flesh',
      position: payload.hitPoint,
      volume: 0.7,
    });

    ctx.eventBus.emit('audio:play', {
      id: payload.isHeadshot ? 'headshot_ping' : 'hitmarker',
      volume: payload.isHeadshot ? 0.9 : 0.65,
    });

    ctx.eventBus.emit('vfx:spawn', {
      type: payload.isHeadshot ? 'spark_burst' : 'blood',
      position: payload.hitPoint,
      normal: payload.hitNormal,
      color: payload.isHeadshot ? '#FFE066' : '#B81D24',
      intensity: payload.isHeadshot ? 1.35 : 0.9,
    });

    if (killed) {
      const knockDir = this.position.subtract(toVector3(payload.hitPoint));
      knockDir.y = 0;
      if (knockDir.lengthSquared() > 0.0001) {
        knockDir.normalize();
      }
      this.die(payload.isHeadshot, ctx, knockDir);
      return;
    }

    this.hitFlinchTimer = 0.14;
    this.model.triggerHitFlash();
    ctx.eventBus.emit('audio:play', {
      id: 'enemy_hurt',
      position: payload.hitPoint,
      volume: 0.78,
    });
    this.alert(ctx.playerPosition, ctx);

    // Stagger on melee bash or heavy single-hit burst (respecting staggerCooldown)
    const shouldStagger =
      payload.source === 'melee' ||
      (actualDamage >= ENEMY_AI_TUNING.heavyHitStaggerThreshold && this.staggerCooldown <= 0);

    if (shouldStagger && this.state !== 'rappelling') {
      const duration =
        payload.source === 'melee'
          ? ENEMY_AI_TUNING.meleeStaggerDurationSec
          : ENEMY_AI_TUNING.heavyHitStaggerDurationSec;
      this.staggerCooldown = ENEMY_AI_TUNING.staggerCooldownSec;
      this.burstShotsRemaining = 0;
      ctx.releaseShooterToken(this.id);
      this.enterState('stagger');
      this.stateTimer = duration;
    }
  }

  public onNearbyExplosion(origin: Vector3, radius: number, ctx: EnemyUpdateContext): void {
    if (!this.isAlive()) return;
    const dist = Vector3.Distance(this.position, origin);
    if (dist <= ENEMY_AI_TUNING.hearingExplosionRadiusMeters) {
      this.alert(ctx.playerPosition, ctx);
    }
    // Brief flinch/re-evaluate cover if close to blast (zero extra damage: Ballistics/Grenade emits combat:damage_enemy)
    if (dist <= radius * 1.15 && this.state !== 'rappelling' && this.staggerCooldown <= 0) {
      this.hitFlinchTimer = 0.25;
    }
  }

  protected die(isHeadshot: boolean, ctx: EnemyUpdateContext, knockbackDir?: Vector3): void {
    this.state = 'dead';
    this.deathTimer = 0;
    this.burstShotsRemaining = 0;
    this.releaseCover();
    ctx.releaseShooterToken(this.id);
    this.onDeathCleanup();
    this.snapToGround(ctx);
    this.rootNode.position.copyFrom(this.position);
    this.model.triggerDeath(knockbackDir);

    for (const mesh of this.hitboxMeshes) {
      mesh.isPickable = false;
    }

    ctx.eventBus.emit('audio:play', {
      id: 'enemy_death',
      position: fromVector3(this.position),
      volume: 0.85,
    });

    ctx.eventBus.emit('combat:enemy_killed', {
      enemyId: this.id,
      archetype: this.config.archetype,
      position: fromVector3(this.position),
      isHeadshot,
      waveId: this.waveId,
    });

    this.rollAndSpawnDrops(ctx);
  }

  protected onDeathCleanup(): void {
    // Subclasses override to hide lasers, ropes, etc.
  }

  private rollAndSpawnDrops(ctx: EnemyUpdateContext): void {
    const basePos = fromVector3(this.position);
    const lowHp = ctx.playerHealth < ENEMY_AI_TUNING.lowHpDropBoostThreshold;
    let offsetIdx = 0;

    const emitOffsetDrop = (type: PickupType, amount: number, weaponId?: WeaponId) => {
      const angle = offsetIdx * 1.9 + Math.random() * 0.5;
      const r = offsetIdx === 0 ? 0.25 : 0.65;
      offsetIdx += 1;
      ctx.spawnDrop({
        type,
        amount,
        weaponId,
        zoneId: this.zoneId,
        position: {
          x: basePos.x + Math.cos(angle) * r,
          y: basePos.y + 0.25,
          z: basePos.z + Math.sin(angle) * r,
        },
      });
    };

    // Guaranteed SCAR drop on first trust_heavy killed
    if (this.config.archetype === 'trust_heavy' && !ctx.hasGuaranteedScarDropped()) {
      ctx.markGuaranteedScarDropped();
      emitOffsetDrop('weapon', 36, 'scar');
    }

    let droppedHealth = false;
    for (const entry of this.config.dropTable) {
      if (entry.type === 'weapon' && entry.weaponId === 'scar' && this.config.archetype === 'trust_heavy') {
        // Already handled by guaranteed first-heavy rule; don't duplicate
        continue;
      }
      if ((entry.type === 'health_small' || entry.type === 'health_large') && droppedHealth) {
        continue;
      }

      let chance = entry.chance;
      if (lowHp && entry.type === 'health_small') {
        chance = Math.max(chance, ENEMY_AI_TUNING.lowHpHealthDropChance);
      }

      if (Math.random() <= chance) {
        emitOffsetDrop(entry.type, entry.amount, entry.weaponId);
        if (entry.type === 'health_small' || entry.type === 'health_large') {
          droppedHealth = true;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // Per-Frame Update & State Machine Dispatch
  // --------------------------------------------------------------------------

  public update(dt: number, ctx: EnemyUpdateContext): void {
    if (this.despawned) return;

    if (this.spawnGraceTimer > 0) {
      this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);
    }
    if (this.staggerCooldown > 0) {
      this.staggerCooldown = Math.max(0, this.staggerCooldown - dt);
    }
    if (this.shotCooldown > 0) {
      this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    }
    if (this.burstCooldown > 0) {
      this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    }
    if (this.hitFlinchTimer > 0) {
      this.hitFlinchTimer = Math.max(0, this.hitFlinchTimer - dt);
    }

    if (this.state === 'dead') {
      this.updateDead(dt);
      return;
    }

    // One-shot initial ground snap for non-rappelling spawns so boots sit cleanly on the floor
    if (!this.groundedInitial && this.state !== 'rappelling') {
      this.groundedInitial = true;
      this.snapToGround(ctx);
    }

    this.currentMoveSpeed = 0;

    switch (this.state) {
      case 'idle':
        this.updateIdle(dt, ctx);
        break;
      case 'rappelling':
        this.updateRappelling(dt, ctx);
        break;
      case 'alert':
        this.updateAlert(dt, ctx);
        break;
      case 'advance':
        this.updateAdvance(dt, ctx);
        break;
      case 'take_cover':
        this.updateTakeCover(dt, ctx);
        break;
      case 'peek_shoot':
        this.updatePeekShoot(dt, ctx);
        break;
      case 'flank':
        this.updateFlank(dt, ctx);
        break;
      case 'stagger':
        this.updateStagger(dt, ctx);
        break;
    }

    this.runAntiSoftlockCheck(dt, ctx);
    this.syncTransformAndPose(dt);
  }

  protected enterState(next: EnemyAIState): void {
    this.state = next;
    this.stateTimer = 0;
    this.isCrouched = next === 'take_cover';
  }

  protected abstract updateIdle(dt: number, ctx: EnemyUpdateContext): void;
  protected abstract updateAlert(dt: number, ctx: EnemyUpdateContext): void;
  protected abstract updateAdvance(dt: number, ctx: EnemyUpdateContext): void;
  protected abstract updateTakeCover(dt: number, ctx: EnemyUpdateContext): void;
  protected abstract updatePeekShoot(dt: number, ctx: EnemyUpdateContext): void;
  protected abstract updateFlank(dt: number, ctx: EnemyUpdateContext): void;

  protected updateRappelling(_dt: number, _ctx: EnemyUpdateContext): void {
    // Overridden by RappelCommandoAI
    this.enterState('alert');
  }

  protected updateStagger(dt: number, _ctx: EnemyUpdateContext): void {
    this.stateTimer -= dt;
    if (this.stateTimer <= 0) {
      this.enterState(this.claimedCover ? 'take_cover' : 'advance');
    }
  }

  private updateDead(dt: number): void {
    this.deathTimer += dt;
    this.model.updateAnimation(dt, 'dead', 0);

    // Fade/sink out after corpseDespawnSec
    if (this.deathTimer >= ENEMY_AI_TUNING.corpseDespawnSec) {
      const fade = (this.deathTimer - ENEMY_AI_TUNING.corpseDespawnSec) / 0.8;
      this.rootNode.position.y = this.position.y - fade * 0.9;
      if (fade >= 1) {
        this.despawned = true;
        this.dispose();
      }
    }
  }

  private syncTransformAndPose(dt: number): void {
    this.rootNode.position.copyFrom(this.position);
    this.rootNode.rotation.y = this.rotationY;

    let pose: CharacterPose = 'idle';
    if (this.hitFlinchTimer > 0 && this.state !== 'rappelling' && this.state !== 'dead') {
      pose = 'stagger';
    } else {
      switch (this.state) {
        case 'rappelling':
          pose = 'rappel';
          break;
        case 'stagger':
          pose = 'stagger';
          break;
        case 'take_cover':
          pose = 'crouch';
          break;
        case 'peek_shoot':
        case 'alert':
          pose = 'aim';
          break;
        case 'advance':
        case 'flank':
          pose = this.currentMoveSpeed > 0.2 ? 'run' : 'aim';
          break;
        case 'idle':
          pose = this.currentMoveSpeed > 0.2 ? 'walk' : 'idle';
          break;
        case 'dead':
          pose = 'dead';
          break;
      }
    }

    this.model.updateAnimation(dt, pose, Math.max(1.5, this.currentMoveSpeed));
  }

  protected snapToGround(ctx: EnemyUpdateContext): void {
    const ray = new Ray(
      new Vector3(this.position.x, this.position.y + 1.1, this.position.z),
      new Vector3(0, -1, 0),
      2.6
    );
    const hit = ctx.scene.pickWithRay(ray, (m) => ctx.isWorldCollisionMesh(m));
    if (hit?.hit && hit.pickedPoint && Math.abs(hit.pickedPoint.y - this.position.y) <= 1.2) {
      this.position.y = hit.pickedPoint.y;
    }
  }

  // --------------------------------------------------------------------------
  // Perception, Line-of-Sight & Navigation Helpers
  // --------------------------------------------------------------------------

  protected hasLineOfSight(
    ctx: EnemyUpdateContext,
    fromPos?: Vector3,
    toPos?: Vector3
  ): boolean {
    const start = fromPos ?? this.getEyePosition();
    const target = toPos ?? ctx.playerEyePosition;
    target.subtractToRef(start, this.tmpDir);
    const dist = this.tmpDir.length();
    if (dist < 0.05) return true;
    this.tmpDir.scaleInPlace(1 / dist);

    const ray = new Ray(start, this.tmpDir, dist - 0.12);
    const pick = ctx.scene.pickWithRay(ray, (mesh) => ctx.isWorldCollisionMesh(mesh));
    return !pick || !pick.hit;
  }

  protected canSeePlayer(ctx: EnemyUpdateContext): boolean {
    const eye = this.getEyePosition();
    ctx.playerEyePosition.subtractToRef(eye, this.tmpVecA);
    const dist = this.tmpVecA.length();
    if (dist > this.config.sightRange) return false;

    if (!this.alerted && dist > 3.5) {
      // Check horizontal FOV cone when unalerted
      const horizLen = Math.hypot(this.tmpVecA.x, this.tmpVecA.z);
      if (horizLen > 0.001) {
        const fwdX = Math.sin(this.rotationY);
        const fwdZ = Math.cos(this.rotationY);
        const dot = (this.tmpVecA.x * fwdX + this.tmpVecA.z * fwdZ) / horizLen;
        if (dot < ENEMY_AI_TUNING.sightFovCos) {
          return false;
        }
      }
    }

    return this.hasLineOfSight(ctx, eye, ctx.playerEyePosition);
  }

  protected facePoint(target: Vector3, dt: number, turnSpeed = 7.5): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    if (dx * dx + dz * dz < 0.0001) return;

    const desiredYaw = Math.atan2(dx, dz);
    let delta = desiredYaw - this.rotationY;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    const maxStep = turnSpeed * dt;
    if (Math.abs(delta) <= maxStep) {
      this.rotationY = desiredYaw;
    } else {
      this.rotationY += Math.sign(delta) * maxStep;
    }
  }

  protected moveToward(
    target: Vector3,
    speed: number,
    dt: number,
    ctx: EnemyUpdateContext
  ): boolean {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    const horizDist = Math.hypot(dx, dz);

    if (horizDist < 0.35) {
      this.currentMoveSpeed = 0;
      return true;
    }

    let dirX = dx / horizDist;
    let dirZ = dz / horizDist;
    const step = Math.min(horizDist, speed * dt);

    // Chest-height obstacle ray probe with lateral slide fallback
    const probeOrigin = new Vector3(this.position.x, this.position.y + 0.9, this.position.z);
    const probeDir = new Vector3(dirX, 0, dirZ);
    const probeDist = ENEMY_AI_TUNING.enemyRadius + step + 0.3;
    const hitAhead = ctx.scene.pickWithRay(
      new Ray(probeOrigin, probeDir, probeDist),
      (m) => ctx.isWorldCollisionMesh(m)
    );

    if (hitAhead?.hit) {
      // Try sliding left or right around pillar/bench
      const leftDir = new Vector3(-dirZ, 0, dirX);
      const rightDir = new Vector3(dirZ, 0, -dirX);
      const hitLeft = ctx.scene.pickWithRay(
        new Ray(probeOrigin, leftDir, probeDist + 0.3),
        (m) => ctx.isWorldCollisionMesh(m)
      );
      const hitRight = ctx.scene.pickWithRay(
        new Ray(probeOrigin, rightDir, probeDist + 0.3),
        (m) => ctx.isWorldCollisionMesh(m)
      );

      if (!hitLeft?.hit) {
        dirX = leftDir.x;
        dirZ = leftDir.z;
      } else if (!hitRight?.hit) {
        dirX = rightDir.x;
        dirZ = rightDir.z;
      } else {
        // Blocked in all forward directions: let anti-softlock handle if prolonged
        return false;
      }
    }

    this.position.x += dirX * step;
    this.position.z += dirZ * step;

    // Ground snap raycast (handles escalators, ramps, platforms smoothly)
    const groundRay = new Ray(
      new Vector3(this.position.x, this.position.y + 1.15, this.position.z),
      new Vector3(0, -1, 0),
      2.6
    );
    const groundHit = ctx.scene.pickWithRay(groundRay, (m) => ctx.isWorldCollisionMesh(m));
    if (groundHit?.hit && groundHit.pickedPoint) {
      const targetY = groundHit.pickedPoint.y;
      if (Math.abs(targetY - this.position.y) <= 1.2) {
        this.position.y += (targetY - this.position.y) * Math.min(1, dt * 14);
      }
    }

    this.currentMoveSpeed = speed;
    return false;
  }

  // --------------------------------------------------------------------------
  // Cover Node Management
  // --------------------------------------------------------------------------

  protected releaseCover(): void {
    if (this.claimedCover && this.claimedCover.occupiedBy === this.id) {
      this.claimedCover.occupiedBy = null;
    }
    this.claimedCover = null;
  }

  protected claimBestCover(ctx: EnemyUpdateContext, preferFlank = false): CoverNode | null {
    const candidates = ctx.level.coverNodes;
    if (candidates.length === 0) return null;

    let bestNode: CoverNode | null = null;
    let bestScore = -Infinity;

    const playerFwdX = Math.sin(ctx.playerYaw);
    const playerFwdZ = Math.cos(ctx.playerYaw);

    for (const node of candidates) {
      if (node.occupiedBy && node.occupiedBy !== this.id) continue;

      const nodePos = toVector3(node.position);
      const distFromSelf = Vector3.Distance(this.position, nodePos);
      if (distFromSelf > 22 && node.zoneId !== this.zoneId) continue;

      const distToPlayer = Vector3.Distance(nodePos, ctx.playerPosition);
      if (distToPlayer < 4.5 || distToPlayer > this.config.sightRange * 0.95) continue;

      // Does cover face toward player?
      const toPlayerX = (ctx.playerPosition.x - nodePos.x) / Math.max(distToPlayer, 0.01);
      const toPlayerZ = (ctx.playerPosition.z - nodePos.z) / Math.max(distToPlayer, 0.01);
      const coverDot = node.normal.x * toPlayerX + node.normal.z * toPlayerZ;

      let score = 0;
      if (node.zoneId === this.zoneId) score += 10;
      score += coverDot * 14;
      score -= Math.abs(distToPlayer - this.config.preferredRange) * 0.8;
      score -= distFromSelf * 0.45;

      if (preferFlank) {
        // Favor cover nodes 35°–75° off player's current forward sightline
        const fromPlayerX = -toPlayerX;
        const fromPlayerZ = -toPlayerZ;
        const angleCos = fromPlayerX * playerFwdX + fromPlayerZ * playerFwdZ;
        // Ideal cos(55°) ≈ 0.57
        const flankFit = 1 - Math.abs(angleCos - 0.5);
        score += flankFit * 18;
      }

      if (score > bestScore) {
        bestScore = score;
        bestNode = node;
      }
    }

    if (bestNode) {
      this.releaseCover();
      bestNode.occupiedBy = this.id;
      this.claimedCover = bestNode;
    }
    return bestNode;
  }

  protected isCoverFlankedByPlayer(ctx: EnemyUpdateContext): boolean {
    if (!this.claimedCover) return false;
    const nodePos = toVector3(this.claimedCover.position);
    const dx = ctx.playerPosition.x - nodePos.x;
    const dz = ctx.playerPosition.z - nodePos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 5.2) return true;
    const dot = (dx * this.claimedCover.normal.x + dz * this.claimedCover.normal.z) / dist;
    return dot < -0.15;
  }

  // --------------------------------------------------------------------------
  // Weapon Fire & Telegraphing
  // --------------------------------------------------------------------------

  protected fireShotAtPlayer(ctx: EnemyUpdateContext): void {
    const muzzle = this.getMuzzleWorldPosition();
    const targetPos = ctx.playerEyePosition.clone();
    targetPos.y -= 0.18; // Aim at upper torso

    if (!this.hasLineOfSight(ctx, muzzle, targetPos)) {
      this.burstShotsRemaining = 0;
      return;
    }

    const toTarget = targetPos.subtract(muzzle);
    const dist = toTarget.length();
    const dir = dist > 0.01 ? toTarget.scale(1 / dist) : new Vector3(0, 0, 1);

    // Accuracy roll with first-shot grace so player always gets fair warning
    const effAccuracy = Math.min(0.92, this.config.accuracy * ctx.accuracyMultiplier);
    const distanceFactor = Math.max(0.35, 1 - dist / (this.config.sightRange * 1.4));
    const firstShotPenalty = this.hasFiredFirstShot ? 1.0 : 0.32;
    const hitChance = effAccuracy * distanceFactor * firstShotPenalty;
    const didHit = Math.random() < hitChance;

    const spreadRad = this.hasFiredFirstShot
      ? (1 - effAccuracy) * 0.08
      : ENEMY_AI_TUNING.firstShotExtraSpreadRad;
    this.hasFiredFirstShot = true;

    let endPoint: Vector3;
    if (didHit) {
      endPoint = targetPos;
    } else {
      // Intentional near-miss tracer for cinematic feedback
      const missAngle = (Math.random() - 0.5) * 2 * Math.max(0.045, spreadRad);
      const missPitch = (Math.random() - 0.5) * 2 * Math.max(0.03, spreadRad * 0.7);
      const right = Vector3.Cross(Vector3.Up(), dir).normalize();
      const up = Vector3.Cross(dir, right).normalize();
      const missDir = dir
        .add(right.scale(Math.sin(missAngle)))
        .add(up.scale(Math.sin(missPitch)))
        .normalize();
      endPoint = muzzle.add(missDir.scale(Math.min(dist + 4, this.config.sightRange)));
    }

    const muzzleVec = fromVector3(muzzle);
    const endVec = fromVector3(endPoint);
    const dirVec = fromVector3(dir);

    // Muzzle flash VFX from real weapon muzzle anchor
    ctx.eventBus.emit('vfx:spawn', {
      type: 'muzzle_flash',
      position: muzzleVec,
      normal: dirVec,
      direction: dirVec,
      color: this.config.weaponId === 'sniper' ? '#FF5544' : '#FFAD42',
      intensity: 1.0,
    });

    // Subtle lingering barrel gunsmoke wisp
    ctx.eventBus.emit('vfx:spawn', {
      type: 'gunsmoke',
      position: muzzleVec,
      direction: dirVec,
      intensity: 0.65,
    });

    // Tracer VFX
    ctx.eventBus.emit('vfx:spawn', {
      type: 'tracer',
      position: muzzleVec,
      endPosition: endVec,
      direction: dirVec,
      color: this.config.weaponId === 'sniper' ? '#FF6655' : '#FFD07A',
    });

    // Audio
    const fireAudio =
      this.config.weaponId === 'sniper'
        ? 'fire_sniper'
        : this.config.weaponId === 'scar'
          ? 'fire_scar'
          : this.config.weaponId === 'mp5'
            ? 'fire_mp5'
            : 'fire_enemy';

    ctx.eventBus.emit('audio:play', {
      id: fireAudio,
      position: muzzleVec,
      volume: 0.75,
    });

    if (didHit) {
      const dmg = Math.max(1, Math.round(this.config.damagePerShot * ctx.damageMultiplier));
      ctx.eventBus.emit('combat:damage_player', {
        amount: dmg,
        sourcePosition: muzzleVec,
        source: 'enemy',
      });
    }
  }

  // --------------------------------------------------------------------------
  // Anti-Softlock Guard
  // --------------------------------------------------------------------------

  private runAntiSoftlockCheck(dt: number, ctx: EnemyUpdateContext): void {
    // Immediate out-of-bounds rescue
    if (this.position.y < ENEMY_AI_TUNING.outOfBoundsMinY || Number.isNaN(this.position.x)) {
      this.position.copyFrom(toVector3(this.spawn.position));
      this.totalStuckSeconds = 0;
      return;
    }

    // Only check movement stalls when actively trying to reposition
    if (this.state !== 'advance' && this.state !== 'flank') {
      this.stuckCheckTimer = 0;
      this.totalStuckSeconds = 0;
      this.lastStuckCheckPos.copyFrom(this.position);
      return;
    }

    this.stuckCheckTimer += dt;
    if (this.stuckCheckTimer < ENEMY_AI_TUNING.stuckCheckIntervalSec) return;
    this.stuckCheckTimer = 0;

    const moved = Vector3.Distance(this.position, this.lastStuckCheckPos);
    this.lastStuckCheckPos.copyFrom(this.position);

    if (moved < 0.3) {
      this.totalStuckSeconds += ENEMY_AI_TUNING.stuckCheckIntervalSec;

      if (this.totalStuckSeconds >= ENEMY_AI_TUNING.stuckTeleportTimeoutSec) {
        const playerSeesMe = this.hasLineOfSight(ctx, ctx.playerEyePosition, this.getEyePosition());
        if (!playerSeesMe) {
          // Teleport cleanly back to valid spawn node in zone
          this.releaseCover();
          this.position.copyFrom(toVector3(this.spawn.position));
          this.totalStuckSeconds = 0;
          this.enterState('advance');
        } else if (
          this.totalStuckSeconds >= ENEMY_AI_TUNING.stuckForceAdvanceSec &&
          ctx.activeWaveEnemyCount <= 2
        ) {
          // Last straggler safeguard: release cover & fight directly
          this.releaseCover();
          this.enterState('peek_shoot');
          this.totalStuckSeconds = 0;
        }
      }
    } else {
      this.totalStuckSeconds = 0;
    }
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  public dispose(): void {
    this.releaseCover();
    this.onDeathCleanup();
    this.model.dispose();
  }
}
