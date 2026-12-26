import { AbstractMesh, Scene, Vector3 } from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus } from '../core/EventBus';
import {
  fromVector3,
  IEnemySubsystem,
  LevelData,
  MeshMetadata,
  RadarBlip,
  SpawnPoint,
  toVector3,
  Vec3,
} from '../core/types';
import { BalconySniperAI } from './BalconySniperAI';
import {
  ENEMY_AI_TUNING,
  EnemyBase,
  EnemyDropRequest,
  EnemyUpdateContext,
} from './EnemyBase';
import { RappelSquad } from './RappelSquad';
import { TrustAgentAI } from './TrustAgentAI';

export interface EnemyManagerOptions {
  scene: Scene;
  eventBus: EventBus;
  assets: AssetRegistry;
  level: LevelData;
  getPlayerPosition: () => Vec3;
  getPlayerYaw: () => number;
  getPlayerHealth?: () => number;
  getPlayerMaxHealth?: () => number;
  onSpawnDrop?: (drop: EnemyDropRequest) => void;
  difficultyMultiplier?: {
    hp?: number;
    damage?: number;
    accuracy?: number;
  };
}

export class EnemyManager implements IEnemySubsystem {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly assets: AssetRegistry;
  private readonly level: LevelData;
  private readonly rappelSquad: RappelSquad;

  private readonly getPlayerPosition: () => Vec3;
  private readonly getPlayerYaw: () => number;
  private readonly getPlayerHealth: () => number;
  private readonly getPlayerMaxHealth: () => number;
  private onSpawnDrop?: (drop: EnemyDropRequest) => void;

  private readonly hpMult: number;
  private readonly damageMult: number;
  private readonly accuracyMult: number;

  private readonly enemies = new Map<string, EnemyBase>();
  private readonly spawnedWaveIds = new Set<string>();
  private readonly spawnedPointIds = new Set<string>();
  private readonly shooterTokens = new Set<string>();
  private readonly collisionMeshSet = new Set<AbstractMesh>();
  private readonly unsubscribers: Array<() => void> = [];

  private nextEnemyIndex = 0;
  private guaranteedScarDropped = false;

  // Player cover-camp tracking for flanking logic
  private lastPlayerAnchor = new Vector3();
  private playerCoverCampSeconds = 0;

  constructor(options: EnemyManagerOptions) {
    this.scene = options.scene;
    this.eventBus = options.eventBus;
    this.assets = options.assets;
    this.level = options.level;
    this.getPlayerPosition = options.getPlayerPosition;
    this.getPlayerYaw = options.getPlayerYaw;
    this.getPlayerHealth = options.getPlayerHealth ?? (() => 100);
    this.getPlayerMaxHealth = options.getPlayerMaxHealth ?? (() => 100);
    this.onSpawnDrop = options.onSpawnDrop;

    this.hpMult = options.difficultyMultiplier?.hp ?? 1.0;
    this.damageMult = options.difficultyMultiplier?.damage ?? 1.0;
    this.accuracyMult = options.difficultyMultiplier?.accuracy ?? 1.0;

    this.rappelSquad = new RappelSquad(this.scene, this.assets, this.eventBus);
    this.rebuildCollisionSet();
    this.bindEvents();
  }

  public setDropHandler(handler: (drop: EnemyDropRequest) => void): void {
    this.onSpawnDrop = handler;
  }

  private rebuildCollisionSet(): void {
    this.collisionMeshSet.clear();
    for (const mesh of this.level.collisionMeshes) {
      this.collisionMeshSet.add(mesh);
    }
    for (const door of this.level.doors) {
      if (door.mesh) {
        this.collisionMeshSet.add(door.mesh);
      }
    }
  }

  private isWorldCollisionMesh = (mesh: AbstractMesh): boolean => {
    if (!mesh.isEnabled() || !mesh.isVisible) return false;
    const meta = mesh.metadata as MeshMetadata | undefined;
    if (meta?.tag === 'enemy' || meta?.pickupId || meta?.scannableId) return false;
    if (this.collisionMeshSet.has(mesh)) return true;
    return mesh.checkCollisions === true && mesh.isPickable !== false;
  };

  // --------------------------------------------------------------------------
  // EventBus Bindings
  // --------------------------------------------------------------------------

  private bindEvents(): void {
    // Apply enemy damage ONLY on combat:damage_enemy (zero double-damage with combat:explosion)
    this.unsubscribers.push(
      this.eventBus.on('combat:damage_enemy', (payload) => {
        const enemy = this.enemies.get(payload.enemyId);
        if (!enemy) return;
        const ctx = this.createUpdateContext();
        enemy.applyDamage(payload, ctx);
      })
    );

    // Nearby explosions alert & flinch enemies without applying extra damage
    this.unsubscribers.push(
      this.eventBus.on('combat:explosion', (payload) => {
        const origin = toVector3(payload.position);
        const ctx = this.createUpdateContext();
        for (const enemy of this.enemies.values()) {
          if (enemy.isAlive()) {
            enemy.onNearbyExplosion(origin, payload.radius, ctx);
          }
        }
      })
    );

    // Player gunfire alerts nearby idle enemies within hearing radius
    this.unsubscribers.push(
      this.eventBus.on('weapon:fired', (payload) => {
        const origin = toVector3(payload.origin);
        const ctx = this.createUpdateContext();
        for (const enemy of this.enemies.values()) {
          if (!enemy.isAlive() || enemy.alerted) continue;
          const dist = Vector3.Distance(enemy.position, origin);
          if (dist <= ENEMY_AI_TUNING.hearingGunfireRadiusMeters) {
            enemy.alert(origin, ctx);
          }
        }
      })
    );

    // Wave spawning triggered by MissionDirector
    this.unsubscribers.push(
      this.eventBus.on('mission:wave_spawn', ({ waveId, zoneId }) => {
        const spawned = this.spawnWave(waveId);
        if (spawned.length === 0 && zoneId) {
          this.spawnZone(zoneId);
        }
      })
    );

    // Security alarm alerts everyone in the triggered zone
    this.unsubscribers.push(
      this.eventBus.on('trigger:entered', ({ eventType, zoneId }) => {
        if (eventType === 'alarm') {
          this.alertZone(zoneId);
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // Spawning & Encounter Query API
  // --------------------------------------------------------------------------

  public spawnWave(waveId: string): EnemyBase[] {
    if (this.spawnedWaveIds.has(waveId)) return [];
    const matching = this.level.enemySpawns.filter(
      (s) => s.waveId === waveId && !this.spawnedPointIds.has(s.id)
    );
    if (matching.length === 0) return [];
    this.spawnedWaveIds.add(waveId);
    return this.spawnFromList(matching, waveId);
  }

  private zoneMatches(zoneId: string, needle: string): boolean {
    if (zoneId === needle) return true;
    const a = zoneId.toLowerCase();
    const b = needle.toLowerCase();
    return a === b || a.includes(b) || b.includes(a);
  }

  public spawnZone(zoneId: string, includeRappel = true): EnemyBase[] {
    const matching = this.level.enemySpawns.filter(
      (s) =>
        this.zoneMatches(s.zoneId, zoneId) &&
        !this.spawnedPointIds.has(s.id) &&
        (includeRappel || s.kind !== 'rappel')
    );
    if (matching.length === 0) return [];
    return this.spawnFromList(matching, zoneId);
  }

  public spawnRappelByZone(zoneId: string, waveId?: string): EnemyBase[] {
    const matching = this.level.enemySpawns.filter(
      (s) =>
        !this.spawnedPointIds.has(s.id) &&
        (s.kind === 'rappel' || s.enemyType === 'rappel_commando') &&
        (waveId
          ? s.waveId === waveId || this.zoneMatches(s.zoneId, zoneId)
          : this.zoneMatches(s.zoneId, zoneId))
    );
    if (matching.length === 0) return [];
    if (waveId) this.spawnedWaveIds.add(waveId);
    return this.spawnFromList(matching, waveId ?? `${zoneId}_rappel`);
  }

  private spawnFromList(spawns: SpawnPoint[], batchKey: string): EnemyBase[] {
    const created: EnemyBase[] = [];
    const rappelSpawns: SpawnPoint[] = [];

    for (const spawn of spawns) {
      this.spawnedPointIds.add(spawn.id);
      if (spawn.kind === 'rappel' || spawn.enemyType === 'rappel_commando') {
        rappelSpawns.push(spawn);
        continue;
      }

      const id = `enemy_${this.nextEnemyIndex++}_${spawn.id}`;
      let enemy: EnemyBase;
      if (spawn.kind === 'sniper' || spawn.enemyType === 'balcony_sniper') {
        enemy = new BalconySniperAI(id, spawn, this.scene, this.assets, this.hpMult);
      } else {
        enemy = new TrustAgentAI(id, spawn, this.scene, this.assets, this.hpMult);
      }

      this.enemies.set(enemy.id, enemy);
      created.push(enemy);
    }

    if (rappelSpawns.length > 0) {
      const squad = this.rappelSquad.spawnSquad(rappelSpawns, batchKey, this.hpMult);
      for (const commando of squad) {
        this.enemies.set(commando.id, commando);
        created.push(commando);
      }
    }

    return created;
  }

  public alertZone(zoneId: string): void {
    const playerPos = toVector3(this.getPlayerPosition());
    const ctx = this.createUpdateContext();
    for (const enemy of this.enemies.values()) {
      if (enemy.isAlive() && this.zoneMatches(enemy.zoneId, zoneId)) {
        enemy.alert(playerPos, ctx);
      }
    }
  }

  public getRemainingInWave(waveId: string): number {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (enemy.isAlive() && enemy.waveId === waveId) count += 1;
    }
    return count;
  }

  public getRemainingInZone(zoneId: string): number {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (enemy.isAlive() && this.zoneMatches(enemy.zoneId, zoneId)) count += 1;
    }
    return count;
  }

  public hasSpawnedWave(waveId: string): boolean {
    return this.spawnedWaveIds.has(waveId);
  }

  public getActiveEnemyCount(): number {
    let count = 0;
    for (const enemy of this.enemies.values()) {
      if (enemy.isAlive()) count += 1;
    }
    return count;
  }

  public getRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    for (const enemy of this.enemies.values()) {
      if (!enemy.isAlive()) continue;
      blips.push({
        id: enemy.id,
        kind: 'enemy',
        position: fromVector3(enemy.position),
        alerted: enemy.alerted,
      });
    }
    return blips;
  }

  // --------------------------------------------------------------------------
  // Frame Update
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    // Update player cover-camp duration for flanking decisions
    const playerPos = toVector3(this.getPlayerPosition());
    if (Vector3.Distance(playerPos, this.lastPlayerAnchor) > 2.6) {
      this.lastPlayerAnchor.copyFrom(playerPos);
      this.playerCoverCampSeconds = 0;
    } else if (this.getActiveEnemyCount() > 0) {
      this.playerCoverCampSeconds += dt;
    }

    // Prune stale shooter tokens from dead or removed enemies
    for (const tokenOwner of Array.from(this.shooterTokens)) {
      const e = this.enemies.get(tokenOwner);
      if (!e || !e.isAlive()) {
        this.shooterTokens.delete(tokenOwner);
      }
    }

    const ctx = this.createUpdateContext();
    const toRemove: string[] = [];

    for (const [id, enemy] of this.enemies.entries()) {
      enemy.update(dt, ctx);
      if (enemy.despawned) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      this.enemies.delete(id);
    }
  }

  private createUpdateContext(): EnemyUpdateContext {
    const playerPos = toVector3(this.getPlayerPosition());
    const playerEye = playerPos.clone();
    playerEye.y += 1.55; // Eye height approximation if getPlayerPosition is feet; safe if camera pos too

    // Detect if getPlayerPosition already returns camera eye height vs ground feet by checking delta vs nearest zone floor
    const playerZone = this.level.zones.find(
      (z) =>
        playerPos.x >= z.min.x &&
        playerPos.x <= z.max.x &&
        playerPos.z >= z.min.z &&
        playerPos.z <= z.max.z
    );
    if (playerZone && playerPos.y - playerZone.min.y > 1.2) {
      // Position is already at camera/eye height
      playerEye.y = playerPos.y;
    }

    const activeCount = this.getActiveEnemyCount();

    return {
      scene: this.scene,
      eventBus: this.eventBus,
      level: this.level,
      playerPosition: playerPos,
      playerEyePosition: playerEye,
      playerYaw: this.getPlayerYaw(),
      playerHealth: this.getPlayerHealth(),
      playerMaxHealth: this.getPlayerMaxHealth(),
      playerCoverCampSeconds: this.playerCoverCampSeconds,
      damageMultiplier: this.damageMult,
      accuracyMultiplier: this.accuracyMult,
      activeWaveEnemyCount: activeCount,
      requestShooterToken: (enemyId: string) => {
        if (this.shooterTokens.has(enemyId)) return true;
        if (this.shooterTokens.size >= ENEMY_AI_TUNING.maxConcurrentShooters) return false;
        this.shooterTokens.add(enemyId);
        return true;
      },
      releaseShooterToken: (enemyId: string) => {
        this.shooterTokens.delete(enemyId);
      },
      hasShooterToken: (enemyId: string) => this.shooterTokens.has(enemyId),
      alertSquadNear: (origin: Vector3, radius: number, excludeId: string) => {
        for (const other of this.enemies.values()) {
          if (other.id === excludeId || !other.isAlive() || other.alerted) continue;
          if (Vector3.Distance(other.position, origin) <= radius) {
            other.alert(playerPos);
          }
        }
      },
      spawnDrop: (drop: EnemyDropRequest) => {
        this.onSpawnDrop?.(drop);
      },
      hasGuaranteedScarDropped: () => this.guaranteedScarDropped,
      markGuaranteedScarDropped: () => {
        this.guaranteedScarDropped = true;
      },
      isWorldCollisionMesh: this.isWorldCollisionMesh,
    };
  }

  // --------------------------------------------------------------------------
  // Reset & Dispose
  // --------------------------------------------------------------------------

  public reset(): void {
    for (const enemy of this.enemies.values()) {
      enemy.dispose();
    }
    this.enemies.clear();
    this.spawnedWaveIds.clear();
    this.spawnedPointIds.clear();
    this.shooterTokens.clear();
    this.nextEnemyIndex = 0;
    this.guaranteedScarDropped = false;
    this.playerCoverCampSeconds = 0;

    for (const cover of this.level.coverNodes) {
      cover.occupiedBy = null;
    }
    this.rebuildCollisionSet();
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.reset();
  }
}
