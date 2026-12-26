import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  Vector3,
} from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus } from '../core/EventBus';
import { fromVector3, SpawnPoint } from '../core/types';
import {
  ENEMY_AI_TUNING,
  ENEMY_CONFIGS,
  EnemyUpdateContext,
} from './EnemyBase';
import { TrustAgentAI } from './TrustAgentAI';

/**
 * Scripted mid-concourse ambush soldier that rappels down a visible ceiling rope
 * with skylight smoke VFX, then immediately joins aggressive flanking combat.
 */
export class RappelCommandoAI extends TrustAgentAI {
  private readonly landingY: number;
  private readonly startY: number;
  private startDelaySec: number;
  private hasStartedDescent = false;
  private ropeMesh: Mesh | null = null;
  private ropeFadeTimer = 0;
  private detachedRope = false;

  constructor(
    id: string,
    spawn: SpawnPoint,
    scene: Scene,
    assets: AssetRegistry,
    hpMultiplier = 1.0,
    startDelaySec = 0
  ) {
    // Override archetype to rappel_commando so CharacterModels builds the commando rig
    const rappelSpawn: SpawnPoint = { ...spawn, enemyType: 'rappel_commando' };
    super(id, rappelSpawn, scene, assets, hpMultiplier);

    this.landingY = spawn.position.y;
    this.startY = spawn.rappelStartY ?? this.landingY + 9.5;
    this.startDelaySec = startDelaySec;
    this.spawnGraceTimer = ENEMY_AI_TUNING.rappelSpawnGraceSec + startDelaySec;
    this.alerted = true;

    this.position.y = this.startY;
    this.rootNode.position.copyFrom(this.position);
    this.enterState('rappelling');
    this.model.updateAnimation(0.016, 'rappel', 0);
    this.createRappelRope();
  }

  private createRappelRope(): void {
    const ropeMat = this.assets.getOrCreatePBR('rappel_rope_mat', (mat) => {
      mat.albedoColor = new Color3(0.09, 0.1, 0.12);
      mat.metallic = 0.2;
      mat.roughness = 0.85;
    });

    const ropeHeight = Math.max(2, this.startY - this.landingY + 1.2);
    const rope = MeshBuilder.CreateCylinder(
      `rappel_rope_${this.id}`,
      { diameter: 0.045, height: ropeHeight, tessellation: 6 },
      this.scene
    );
    rope.position.set(
      this.position.x,
      this.landingY + ropeHeight * 0.5,
      this.position.z
    );
    rope.material = ropeMat;
    rope.isPickable = false;
    rope.checkCollisions = false;
    this.ropeMesh = rope;
  }

  protected override updateRappelling(dt: number, ctx: EnemyUpdateContext): void {
    if (this.startDelaySec > 0) {
      this.startDelaySec -= dt;
      return;
    }

    if (!this.hasStartedDescent) {
      this.hasStartedDescent = true;
      ctx.eventBus.emit('vfx:spawn', {
        type: 'rappel_smoke',
        position: fromVector3(this.position),
        radius: 1.6,
        color: '#B8C4CC',
      });
      ctx.eventBus.emit('audio:play', {
        id: 'jump',
        position: fromVector3(this.position),
        volume: 0.65,
        pitch: 0.8,
      });
    }

    this.facePoint(ctx.playerPosition, dt, 6.0);
    this.position.y -= ENEMY_AI_TUNING.rappelSpeed * dt;

    if (this.position.y <= this.landingY) {
      this.position.y = this.landingY;
      this.snapToGround(ctx);
      this.groundedInitial = true;
      this.detachedRope = true;
      this.ropeFadeTimer = 1.6;

      ctx.eventBus.emit('vfx:spawn', {
        type: 'rappel_smoke',
        position: fromVector3(this.position),
        radius: 1.2,
        color: '#9BA8B4',
      });
      ctx.eventBus.emit('audio:play', {
        id: 'land',
        position: fromVector3(this.position),
        volume: 0.85,
      });

      this.alert(ctx.playerPosition, ctx);
      const cover = this.claimBestCover(ctx, true);
      this.enterState(cover ? 'advance' : 'flank');
    }
  }

  public override update(dt: number, ctx: EnemyUpdateContext): void {
    super.update(dt, ctx);

    // Retract and clean up rope shortly after touchdown
    if (this.detachedRope && this.ropeMesh) {
      this.ropeFadeTimer -= dt;
      this.ropeMesh.position.y += dt * 4.2;
      if (this.ropeFadeTimer <= 0) {
        this.ropeMesh.dispose();
        this.ropeMesh = null;
      }
    }
  }

  protected override onDeathCleanup(): void {
    if (this.ropeMesh) {
      this.ropeMesh.dispose();
      this.ropeMesh = null;
    }
  }
}

/**
 * Coordinates scripted multi-soldier concourse skylight rappel entries.
 */
export class RappelSquad {
  private readonly scene: Scene;
  private readonly assets: AssetRegistry;
  private readonly eventBus: EventBus;

  constructor(scene: Scene, assets: AssetRegistry, eventBus: EventBus) {
    this.scene = scene;
    this.assets = assets;
    this.eventBus = eventBus;
  }

  public spawnSquad(
    spawns: SpawnPoint[],
    idPrefix: string,
    hpMultiplier = 1.0
  ): RappelCommandoAI[] {
    const commandos: RappelCommandoAI[] = [];

    spawns.forEach((spawn, idx) => {
      const id = `${idPrefix}_rappel_${idx}_${spawn.id}`;
      const staggerDelay = idx * 0.35;
      const commando = new RappelCommandoAI(
        id,
        spawn,
        this.scene,
        this.assets,
        hpMultiplier,
        staggerDelay
      );
      commandos.push(commando);
    });

    if (commandos.length > 0) {
      this.eventBus.emit('camera:shake', { intensity: 0.18, durationSec: 0.35 });
    }

    return commandos;
  }
}
