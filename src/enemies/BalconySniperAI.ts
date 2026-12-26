import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  Vector3,
} from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import { fromVector3, SpawnPoint, toVector3 } from '../core/types';
import {
  ENEMY_AI_TUNING,
  ENEMY_CONFIGS,
  EnemyBase,
  EnemyUpdateContext,
} from './EnemyBase';

/**
 * Upper-level concourse marksman with a visible crimson laser sight telegraph
 * before firing high-damage precision rounds.
 */
export class BalconySniperAI extends EnemyBase {
  private laserBeam: Mesh | null = null;
  private laserMat: PBRMaterial | null = null;
  private laserTelegraphTimer = 0;
  private laserVfxEmitTimer = 0;
  private readonly perchPosition: Vector3;

  constructor(
    id: string,
    spawn: SpawnPoint,
    scene: Scene,
    assets: AssetRegistry,
    hpMultiplier = 1.0
  ) {
    super(id, spawn, ENEMY_CONFIGS.balcony_sniper, scene, assets, hpMultiplier);
    this.perchPosition = toVector3(spawn.position);
    this.model.setLaserSight(false);
    this.createLaserBeam();
  }

  private createLaserBeam(): void {
    const mat = this.assets.getOrCreatePBR('sniper_laser_beam_mat', (m) => {
      m.albedoColor = new Color3(1.0, 0.1, 0.1);
      m.emissiveColor = new Color3(2.4, 0.18, 0.15);
      m.alpha = 0.72;
      m.unlit = true;
      m.metallic = 0;
      m.roughness = 1;
    });
    this.laserMat = mat;

    const beam = MeshBuilder.CreateCylinder(
      `sniper_laser_${this.id}`,
      { diameter: 0.028, height: 1, tessellation: 6 },
      this.scene
    );
    beam.material = mat;
    beam.isPickable = false;
    beam.checkCollisions = false;
    beam.setEnabled(false);
    this.laserBeam = beam;
  }

  private updateLaserVisual(
    dt: number,
    start: Vector3,
    end: Vector3,
    pulsePhase: number,
    ctx: EnemyUpdateContext
  ): void {
    if (!this.laserBeam) return;
    const diff = end.subtract(start);
    const len = diff.length();
    if (len < 0.2) {
      this.laserBeam.setEnabled(false);
      return;
    }

    const mid = start.add(diff.scale(0.5));
    this.laserBeam.setEnabled(true);
    this.laserBeam.position.copyFrom(mid);
    this.laserBeam.scaling.set(1 + pulsePhase * 0.65, len, 1 + pulsePhase * 0.65);

    // Align cylinder (+Y local axis) along diff direction
    const dir = diff.scale(1 / len);
    const yaw = Math.atan2(dir.x, dir.z);
    const pitch = Math.acos(Math.max(-1, Math.min(1, dir.y)));
    this.laserBeam.rotation.set(pitch, yaw, 0);

    if (this.laserMat) {
      this.laserMat.alpha = 0.55 + pulsePhase * 0.4;
    }

    this.laserVfxEmitTimer -= dt;
    if (this.laserVfxEmitTimer <= 0) {
      this.laserVfxEmitTimer = 0.18;
      ctx.eventBus.emit('vfx:spawn', {
        type: 'sniper_laser',
        position: fromVector3(start),
        endPosition: fromVector3(end),
        color: '#FF2A2A',
        durationSec: 0.2,
      });
    }
  }

  private hideLaser(): void {
    if (this.laserBeam) {
      this.laserBeam.setEnabled(false);
    }
  }

  protected override onDeathCleanup(): void {
    this.hideLaser();
    if (this.laserBeam) {
      this.laserBeam.dispose();
      this.laserBeam = null;
    }
  }

  protected override updateStagger(dt: number, ctx: EnemyUpdateContext): void {
    this.hideLaser();
    super.updateStagger(dt, ctx);
  }

  protected updateIdle(_dt: number, ctx: EnemyUpdateContext): void {
    this.hideLaser();
    if (this.canSeePlayer(ctx)) {
      this.alert(ctx.playerPosition, ctx);
    }
  }

  protected updateAlert(dt: number, ctx: EnemyUpdateContext): void {
    this.stateTimer += dt;
    this.facePoint(ctx.playerPosition, dt, 8.0);
    if (this.stateTimer >= ENEMY_AI_TUNING.alertReactionSec) {
      this.laserTelegraphTimer = 0;
      this.enterState('peek_shoot');
    }
  }

  protected updateAdvance(dt: number, ctx: EnemyUpdateContext): void {
    this.hideLaser();
    // Hold balcony perch rather than jumping down into concourse
    const distFromPerch = Vector3.Distance(this.position, this.perchPosition);
    if (distFromPerch > 1.5) {
      this.facePoint(this.perchPosition, dt, 6.0);
      this.moveToward(this.perchPosition, this.config.moveSpeed, dt, ctx);
      return;
    }

    this.facePoint(ctx.playerPosition, dt, 7.0);
    if (this.canSeePlayer(ctx) && this.burstCooldown <= 0) {
      this.laserTelegraphTimer = 0;
      this.enterState('peek_shoot');
    }
  }

  protected updateTakeCover(dt: number, ctx: EnemyUpdateContext): void {
    this.hideLaser();
    this.stateTimer += dt;
    this.facePoint(ctx.playerPosition, dt, 6.0);

    if (this.stateTimer >= this.config.burstCooldownSec * 0.75 && this.burstCooldown <= 0) {
      const standEye = new Vector3(
        this.position.x,
        this.position.y + ENEMY_AI_TUNING.enemyEyeHeight,
        this.position.z
      );
      if (this.hasLineOfSight(ctx, standEye, ctx.playerEyePosition)) {
        this.laserTelegraphTimer = 0;
        this.enterState('peek_shoot');
      } else {
        this.stateTimer = 0;
      }
    }
  }

  protected updatePeekShoot(dt: number, ctx: EnemyUpdateContext): void {
    this.facePoint(ctx.playerPosition, dt, 9.0);
    const muzzle = this.getMuzzleWorldPosition();
    const target = ctx.playerEyePosition.clone();
    target.y -= 0.12;

    if (!this.hasLineOfSight(ctx, muzzle, target)) {
      this.hideLaser();
      this.laserTelegraphTimer = 0;
      this.enterState('take_cover');
      return;
    }

    // Require shooter token only when ready to fire, always show laser lock-on telegraph
    this.laserTelegraphTimer += dt;
    const progress = Math.min(1, this.laserTelegraphTimer / ENEMY_AI_TUNING.sniperLaserTelegraphSec);

    // Subtle sweep-in toward player chest during first half of lock-on
    const sweepOffset = (1 - progress) * 0.55;
    const laserEnd = target.clone();
    laserEnd.y += sweepOffset;

    const pulse = progress > 0.7 ? Math.abs(Math.sin(this.laserTelegraphTimer * 28)) : 0;
    this.updateLaserVisual(dt, muzzle, laserEnd, pulse, ctx);

    if (this.laserTelegraphTimer >= ENEMY_AI_TUNING.sniperLaserTelegraphSec) {
      if (ctx.requestShooterToken(this.id)) {
        this.fireShotAtPlayer(ctx);
        ctx.releaseShooterToken(this.id);
        this.hideLaser();
        this.laserTelegraphTimer = 0;
        this.burstCooldown = this.config.burstCooldownSec;
        this.enterState('take_cover');
      }
    }
  }

  protected updateFlank(dt: number, ctx: EnemyUpdateContext): void {
    // Snipers stay on their elevated perch
    this.updateAdvance(dt, ctx);
  }
}
