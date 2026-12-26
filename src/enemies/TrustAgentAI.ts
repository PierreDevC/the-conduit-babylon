import { Vector3 } from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import { PatrolWaypoint, SpawnPoint, toVector3 } from '../core/types';
import {
  ENEMY_AI_TUNING,
  ENEMY_CONFIGS,
  EnemyBase,
  EnemyUpdateContext,
} from './EnemyBase';
import type { Scene } from '@babylonjs/core';

/**
 * Aggressive Trust Field Agents (USP45), Operatives (MP5 SMG), and Enforcers (SCAR).
 * Advances between cover nodes, peeks in coordinated bursts, and flanks entrenched players.
 */
export class TrustAgentAI extends EnemyBase {
  private currentWaypoint: PatrolWaypoint | null = null;
  private patrolWaitTimer = 0;
  private advanceRepathTimer = 0;
  private flankTargetPos: Vector3 | null = null;

  constructor(
    id: string,
    spawn: SpawnPoint,
    scene: Scene,
    assets: AssetRegistry,
    hpMultiplier = 1.0
  ) {
    const archetype =
      spawn.enemyType === 'trust_smg' ||
      spawn.enemyType === 'trust_heavy' ||
      spawn.enemyType === 'rappel_commando'
        ? spawn.enemyType
        : 'trust_trooper';
    super(id, spawn, ENEMY_CONFIGS[archetype], scene, assets, hpMultiplier);
  }

  protected updateIdle(dt: number, ctx: EnemyUpdateContext): void {
    if (this.canSeePlayer(ctx)) {
      this.alert(ctx.playerPosition, ctx);
      return;
    }

    // Optional patrol loop on zone PatrolWaypoints
    if (!this.currentWaypoint) {
      const zoneWaypoints = ctx.level.patrolWaypoints.filter((w) => w.zoneId === this.zoneId);
      if (zoneWaypoints.length > 0) {
        // Pick closest waypoint within 10m so stationary guards don't wander across rooms
        let closest: PatrolWaypoint | null = null;
        let minDist = 10;
        for (const wp of zoneWaypoints) {
          const d = Vector3.Distance(this.position, toVector3(wp.position));
          if (d < minDist) {
            minDist = d;
            closest = wp;
          }
        }
        this.currentWaypoint = closest;
      }
    }

    if (this.currentWaypoint) {
      if (this.patrolWaitTimer > 0) {
        this.patrolWaitTimer -= dt;
        return;
      }
      const target = toVector3(this.currentWaypoint.position);
      this.facePoint(target, dt, 4.0);
      const arrived = this.moveToward(target, this.config.moveSpeed * 0.45, dt, ctx);
      if (arrived) {
        this.patrolWaitTimer = this.currentWaypoint.waitSeconds ?? 2.5;
        if (this.currentWaypoint.nextId) {
          this.currentWaypoint =
            ctx.level.patrolWaypoints.find((w) => w.id === this.currentWaypoint?.nextId) ?? null;
        }
      }
    }
  }

  protected updateAlert(dt: number, ctx: EnemyUpdateContext): void {
    this.stateTimer += dt;
    this.facePoint(ctx.playerPosition, dt, 9.0);

    if (this.stateTimer >= ENEMY_AI_TUNING.alertReactionSec) {
      // Immediately try claiming cover or advancing to preferred range
      const cover = this.claimBestCover(ctx, false);
      if (cover) {
        this.enterState('advance');
      } else if (this.canSeePlayer(ctx) && ctx.requestShooterToken(this.id)) {
        this.startBurst();
        this.enterState('peek_shoot');
      } else {
        this.enterState('advance');
      }
    }
  }

  protected updateAdvance(dt: number, ctx: EnemyUpdateContext): void {
    this.advanceRepathTimer += dt;
    const distToPlayer = Vector3.Distance(this.position, ctx.playerPosition);

    // If we have a claimed cover node, sprint to it
    if (this.claimedCover) {
      const coverPos = toVector3(this.claimedCover.position);
      this.facePoint(coverPos, dt, 8.0);
      const reached = this.moveToward(coverPos, this.config.moveSpeed, dt, ctx);
      if (reached) {
        this.coverHoldDuration =
          ENEMY_AI_TUNING.coverHoldMinSec +
          Math.random() * (ENEMY_AI_TUNING.coverHoldMaxSec - ENEMY_AI_TUNING.coverHoldMinSec);
        this.enterState('take_cover');
        return;
      }

      // Snap-shoot if player rushes right into our face while advancing
      if (distToPlayer < 6.5 && this.canSeePlayer(ctx) && this.burstCooldown <= 0) {
        if (ctx.requestShooterToken(this.id)) {
          this.startBurst();
          this.enterState('peek_shoot');
        }
      }
      return;
    }

    // No cover node claimed yet — periodically look for one
    if (this.advanceRepathTimer >= 1.2) {
      this.advanceRepathTimer = 0;
      const preferFlank =
        this.config.archetype === 'trust_smg' &&
        ctx.playerCoverCampSeconds >= ENEMY_AI_TUNING.flankTriggerPlayerCoverSec;
      const found = this.claimBestCover(ctx, preferFlank);
      if (found) return;
    }

    // Move toward preferred range if too far or blocked LoS
    const seesPlayer = this.canSeePlayer(ctx);
    if (seesPlayer && distToPlayer <= this.config.preferredRange * 1.25 && this.burstCooldown <= 0) {
      if (ctx.requestShooterToken(this.id)) {
        this.startBurst();
        this.enterState('peek_shoot');
        return;
      }
    }

    const goal = this.lastKnownPlayerPos ?? ctx.playerPosition;
    if (seesPlayer) {
      this.lastKnownPlayerPos = ctx.playerPosition.clone();
    }
    this.facePoint(goal, dt, 7.5);
    if (distToPlayer > Math.max(5.5, this.config.preferredRange * 0.7)) {
      this.moveToward(goal, this.config.moveSpeed, dt, ctx);
    } else if (seesPlayer && this.burstCooldown <= 0 && ctx.requestShooterToken(this.id)) {
      this.startBurst();
      this.enterState('peek_shoot');
    }
  }

  protected updateTakeCover(dt: number, ctx: EnemyUpdateContext): void {
    this.stateTimer += dt;
    this.facePoint(ctx.playerPosition, dt, 6.5);

    // Abandon cover if player flanked around it
    if (this.isCoverFlankedByPlayer(ctx)) {
      this.releaseCover();
      const newCover = this.claimBestCover(ctx, this.config.archetype === 'trust_smg');
      this.enterState(newCover ? 'advance' : 'flank');
      return;
    }

    // SMG operatives flank entrenched players
    if (
      this.config.archetype === 'trust_smg' &&
      ctx.playerCoverCampSeconds >= ENEMY_AI_TUNING.flankTriggerPlayerCoverSec &&
      this.stateTimer >= 0.8
    ) {
      const flankNode = this.claimBestCover(ctx, true);
      if (flankNode) {
        this.flankTargetPos = toVector3(flankNode.position);
        this.enterState('flank');
        return;
      }
    }

    if (this.stateTimer >= this.coverHoldDuration && this.burstCooldown <= 0) {
      // Stand up briefly to check LoS and acquire shooter token
      const standEye = new Vector3(
        this.position.x,
        this.position.y + ENEMY_AI_TUNING.enemyEyeHeight,
        this.position.z
      );
      if (this.hasLineOfSight(ctx, standEye, ctx.playerEyePosition)) {
        if (ctx.requestShooterToken(this.id)) {
          this.startBurst();
          this.enterState('peek_shoot');
        } else {
          // Wait a bit longer or reposition closer
          this.stateTimer = this.coverHoldDuration * 0.5;
        }
      } else {
        // Cannot see player from this cover — advance to better angle
        this.releaseCover();
        this.enterState('advance');
      }
    }
  }

  protected updatePeekShoot(dt: number, ctx: EnemyUpdateContext): void {
    this.stateTimer += dt;
    this.facePoint(ctx.playerPosition, dt, 10.0);

    // Slight peek step out of cover
    if (this.stateTimer < 0.22) {
      return; // Telegraph stand-up before firing
    }

    if (this.burstShotsRemaining > 0 && this.shotCooldown <= 0) {
      this.fireShotAtPlayer(ctx);
      this.burstShotsRemaining -= 1;
      this.shotCooldown = 60 / this.config.fireRateRpm;
    }

    if (this.burstShotsRemaining <= 0) {
      ctx.releaseShooterToken(this.id);
      this.burstCooldown =
        this.config.burstCooldownSec * (0.85 + Math.random() * 0.3);

      if (this.claimedCover && !this.isCoverFlankedByPlayer(ctx)) {
        this.coverHoldDuration =
          ENEMY_AI_TUNING.coverHoldMinSec +
          Math.random() * (ENEMY_AI_TUNING.coverHoldMaxSec - ENEMY_AI_TUNING.coverHoldMinSec);
        this.enterState('take_cover');
      } else {
        this.releaseCover();
        this.enterState('advance');
      }
    }
  }

  protected updateFlank(dt: number, ctx: EnemyUpdateContext): void {
    this.stateTimer += dt;

    if (!this.flankTargetPos) {
      // Pick a lateral point 6m to side of player line
      const toPlayer = ctx.playerPosition.subtract(this.position);
      toPlayer.y = 0;
      if (toPlayer.lengthSquared() > 0.01) {
        toPlayer.normalize();
        const side = Math.random() < 0.5 ? 1 : -1;
        this.flankTargetPos = new Vector3(
          this.position.x + (-toPlayer.z * side + toPlayer.x * 0.6) * 5.5,
          this.position.y,
          this.position.z + (toPlayer.x * side + toPlayer.z * 0.6) * 5.5
        );
      } else {
        this.enterState('advance');
        return;
      }
    }

    this.facePoint(this.flankTargetPos, dt, 8.5);
    const reached = this.moveToward(
      this.flankTargetPos,
      this.config.moveSpeed * 1.08,
      dt,
      ctx
    );

    if (reached || this.stateTimer >= 3.2) {
      this.flankTargetPos = null;
      if (this.canSeePlayer(ctx) && ctx.requestShooterToken(this.id)) {
        this.startBurst();
        this.enterState('peek_shoot');
      } else if (this.claimedCover) {
        this.enterState('take_cover');
      } else {
        this.enterState('advance');
      }
    }
  }

  private startBurst(): void {
    this.burstShotsRemaining = this.config.burstCount;
    this.shotCooldown = 0;
  }
}
