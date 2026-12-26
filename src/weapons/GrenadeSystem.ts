import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Ray,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { EventBus } from '../core/EventBus';
import { Vec3, fromVector3, toVector3 } from '../core/types';
import { Ballistics } from './Ballistics';
import { GRENADE_TUNING } from './WeaponDefs';

interface ActiveGrenade {
  root: TransformNode;
  bodyMesh: Mesh;
  ledMesh: Mesh;
  ledMat: PBRMaterial;
  position: Vector3;
  velocity: Vector3;
  spin: Vector3;
  fuseRemaining: number;
  atRest: boolean;
  blinkAccum: number;
  ledOn: boolean;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Tactical Frag Grenade system (G key):
 * - Parabolic launch inheriting aim direction + upward lob bias + partial player velocity
 * - Ray-swept wall/floor bounce with restitution, tangential friction, and floor settle
 * - Blinking red fuse indicator & warning ticks before detonation
 * - Radial blast damage (with cover occlusion) + explosion EventBus emissions
 */
export class GrenadeSystem {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly ballistics: Ballistics;
  private readonly getPlayerPosition: () => Vec3;

  private bodyMat: PBRMaterial;
  private bandMat: PBRMaterial;

  private grenades: number = GRENADE_TUNING.startingGrenades;
  private readonly maxGrenades: number = GRENADE_TUNING.maxGrenades;
  private throwCooldown = 0;
  private activeGrenades: ActiveGrenade[] = [];
  private grenadeSeq = 0;

  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    scene: Scene,
    eventBus: EventBus,
    ballistics: Ballistics,
    getPlayerPosition: () => Vec3
  ) {
    this.scene = scene;
    this.eventBus = eventBus;
    this.ballistics = ballistics;
    this.getPlayerPosition = getPlayerPosition;

    this.bodyMat = new PBRMaterial('fragGrenadeBodyMat', this.scene);
    this.bodyMat.albedoColor = new Color3(0.18, 0.24, 0.16);
    this.bodyMat.metallic = 0.35;
    this.bodyMat.roughness = 0.55;

    this.bandMat = new PBRMaterial('fragGrenadeBandMat', this.scene);
    this.bandMat.albedoColor = new Color3(0.85, 0.65, 0.12);
    this.bandMat.metallic = 0.6;
    this.bandMat.roughness = 0.35;

    this.unsubscribers.push(
      this.eventBus.on('pickup:collected', ({ type, amount }) => {
        if (type === 'grenade') {
          this.addGrenades(Math.max(1, amount));
        }
      })
    );
  }

  public getCount(): number {
    return this.grenades;
  }

  public getMaxCount(): number {
    return this.maxGrenades;
  }

  public addGrenades(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.grenades = Math.min(this.maxGrenades, this.grenades + Math.round(amount));
  }

  public canThrow(): boolean {
    return this.grenades > 0 && this.throwCooldown <= 0;
  }

  public throwGrenade(
    eyeOrigin: Vec3,
    aimDirection: Vec3,
    playerRight: Vec3,
    playerVelocity: Vec3
  ): boolean {
    if (!this.canThrow()) return false;

    this.grenades -= 1;
    this.throwCooldown = GRENADE_TUNING.throwCooldownSec;

    const dir = toVector3(aimDirection).normalize();
    const right = toVector3(playerRight).normalize();
    const spawnPos = toVector3(eyeOrigin)
      .add(dir.scale(0.48))
      .add(right.scale(0.12))
      .add(new Vector3(0, -0.08, 0));

    const velocity = dir
      .scale(GRENADE_TUNING.throwSpeed)
      .add(new Vector3(0, GRENADE_TUNING.upwardLobBias, 0))
      .add(toVector3(playerVelocity).scale(GRENADE_TUNING.playerVelocityInheritance));

    const grenade = this.createGrenadeMesh(spawnPos, velocity);
    this.activeGrenades.push(grenade);

    this.eventBus.emit('weapon:grenade_thrown', {
      origin: fromVector3(spawnPos),
      velocity: fromVector3(velocity),
    });

    this.eventBus.emit('audio:play', {
      id: 'grenade_throw',
      position: fromVector3(spawnPos),
      volume: 0.8,
    });

    return true;
  }

  private createGrenadeMesh(spawnPos: Vector3, velocity: Vector3): ActiveGrenade {
    const id = ++this.grenadeSeq;
    const root = new TransformNode(`fragGrenade_${id}`, this.scene);
    root.position.copyFrom(spawnPos);

    const bodyMesh = MeshBuilder.CreateSphere(
      `fragBody_${id}`,
      { diameterX: 0.14, diameterY: 0.18, diameterZ: 0.14, segments: 10 },
      this.scene
    );
    bodyMesh.material = this.bodyMat;
    bodyMesh.isPickable = false;
    bodyMesh.checkCollisions = false;
    bodyMesh.parent = root;

    const band = MeshBuilder.CreateCylinder(
      `fragBand_${id}`,
      { height: 0.03, diameter: 0.146, tessellation: 12 },
      this.scene
    );
    band.material = this.bandMat;
    band.isPickable = false;
    band.checkCollisions = false;
    band.parent = root;

    const ledMat = new PBRMaterial(`fragLedMat_${id}`, this.scene);
    ledMat.albedoColor = new Color3(1, 0.15, 0.1);
    ledMat.emissiveColor = new Color3(2.4, 0.2, 0.15);
    ledMat.metallic = 0.1;
    ledMat.roughness = 0.2;

    const ledMesh = MeshBuilder.CreateSphere(
      `fragLed_${id}`,
      { diameter: 0.05, segments: 6 },
      this.scene
    );
    ledMesh.position.set(0, 0.1, 0);
    ledMesh.material = ledMat;
    ledMesh.isPickable = false;
    ledMesh.checkCollisions = false;
    ledMesh.parent = root;

    return {
      root,
      bodyMesh,
      ledMesh,
      ledMat,
      position: spawnPos.clone(),
      velocity,
      spin: new Vector3(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      ),
      fuseRemaining: GRENADE_TUNING.fuseSec,
      atRest: false,
      blinkAccum: 0,
      ledOn: true,
    };
  }

  public update(dt: number): void {
    const safeDt = clamp(dt, 0, 0.05);
    if (this.throwCooldown > 0) {
      this.throwCooldown = Math.max(0, this.throwCooldown - safeDt);
    }

    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuseRemaining -= safeDt;

      // Blink LED faster during final warning phase
      const blinkRate = g.fuseRemaining <= GRENADE_TUNING.warningBeepFinalSec ? 0.08 : 0.22;
      g.blinkAccum += safeDt;
      if (g.blinkAccum >= blinkRate) {
        g.blinkAccum = 0;
        g.ledOn = !g.ledOn;
        g.ledMat.emissiveColor = g.ledOn
          ? new Color3(2.8, 0.18, 0.12)
          : new Color3(0.25, 0.02, 0.02);
      }

      if (!g.atRest) {
        this.stepGrenadePhysics(g, safeDt);
      }

      if (g.fuseRemaining <= 0) {
        this.detonateGrenade(g);
        this.activeGrenades.splice(i, 1);
      }
    }
  }

  private stepGrenadePhysics(g: ActiveGrenade, dt: number): void {
    g.velocity.y -= GRENADE_TUNING.gravity * dt;

    const displacement = g.velocity.scale(dt);
    const stepLen = displacement.length();

    if (stepLen > 0.0005) {
      const dir = displacement.scale(1 / stepLen);
      const sweepRay = new Ray(
        g.position,
        dir,
        stepLen + GRENADE_TUNING.colliderRadius
      );
      const hit = this.scene.pickWithRay(sweepRay, (mesh) =>
        this.ballistics.isWorldOccludingMesh(mesh)
      );

      if (hit?.hit && hit.pickedPoint) {
        const normal = hit.getNormal(true, true) ?? Vector3.Up();
        // Place grenade cleanly outside impacted surface
        g.position.copyFrom(
          hit.pickedPoint.add(normal.scale(GRENADE_TUNING.colliderRadius + 0.01))
        );

        // Reflect velocity with restitution & tangential friction
        const vn = Vector3.Dot(g.velocity, normal);
        if (vn < 0) {
          const normalComp = normal.scale(vn);
          const tangentComp = g.velocity.subtract(normalComp);
          g.velocity = tangentComp
            .scale(GRENADE_TUNING.bounceFriction)
            .subtract(normalComp.scale(GRENADE_TUNING.restitution));

          const impactSpeed = Math.abs(vn);
          if (impactSpeed > 1.2) {
            this.eventBus.emit('audio:play', {
              id: 'grenade_bounce',
              position: fromVector3(g.position),
              volume: clamp(impactSpeed / 12, 0.2, 0.8),
              pitch: 0.92 + Math.random() * 0.18,
            });
          }

          g.spin.scaleInPlace(0.65);

          // Settle neatly when rolling slowly on a horizontal floor
          if (normal.y > 0.65 && g.velocity.length() < GRENADE_TUNING.restSpeedThreshold) {
            g.velocity.set(0, 0, 0);
            g.spin.set(0, 0, 0);
            g.atRest = true;
          }
        }
      } else {
        g.position.addInPlace(displacement);
      }
    }

    g.root.position.copyFrom(g.position);
    g.root.rotation.x += g.spin.x * dt;
    g.root.rotation.y += g.spin.y * dt;
    g.root.rotation.z += g.spin.z * dt;
  }

  private detonateGrenade(g: ActiveGrenade): void {
    const pos = fromVector3(g.position);
    g.ledMat.dispose();
    g.root.dispose(false, true);

    const radius = GRENADE_TUNING.radius;
    const damage = GRENADE_TUNING.maxDamage;

    this.eventBus.emit('vfx:spawn', {
      type: 'grenade_blast',
      position: pos,
      radius,
      intensity: 1.35,
    });

    this.eventBus.emit('audio:play', {
      id: 'explosion_grenade',
      position: pos,
      volume: 1.0,
    });

    const playerDist = Vector3.Distance(
      toVector3(pos),
      toVector3(this.getPlayerPosition())
    );
    if (playerDist < 20) {
      const shakeFactor = 1 - playerDist / 20;
      this.eventBus.emit('camera:shake', {
        intensity: clamp(shakeFactor * 0.5, 0.12, 0.55),
        durationSec: 0.42,
      });
    }

    // Apply radial damage to enemies (with cover occlusion)
    this.ballistics.applyRadialEnemyBlastDamage(
      pos,
      radius,
      GRENADE_TUNING.innerFullDamageRadius,
      GRENADE_TUNING.minEdgeDamageRatio,
      damage,
      GRENADE_TUNING.coverOcclusionDamageMultiplier,
      'grenade'
    );

    // Emit global explosion event (player splash/knockback, canister chain, enemy alert)
    this.eventBus.emit('combat:explosion', {
      position: pos,
      radius,
      damage,
      source: 'grenade',
    });
  }

  private clearActiveGrenades(): void {
    for (const g of this.activeGrenades) {
      g.ledMat.dispose();
      g.root.dispose(false, true);
    }
    this.activeGrenades.length = 0;
  }

  public reset(): void {
    this.clearActiveGrenades();
    this.grenades = GRENADE_TUNING.startingGrenades;
    this.throwCooldown = 0;
  }

  public dispose(): void {
    this.clearActiveGrenades();
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.bodyMat.dispose();
    this.bandMat.dispose();
  }
}
