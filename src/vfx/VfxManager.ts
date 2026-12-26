import {
  AbstractMesh,
  Color3,
  Color4,
  Constants,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PBRMaterial,
  PointLight,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { EventBus } from '../core/EventBus';
import {
  AseScanTarget,
  IVfxSubsystem,
  MeshMetadata,
  SurfaceType,
  toVector3,
  Vec3,
  VfxEvent,
} from '../core/types';

interface TimedEffect {
  elapsed: number;
  duration: number;
  update: (t: number, dt: number) => void;
  cleanup: () => void;
}

interface ActiveShell {
  mesh: Mesh;
  velocity: Vector3;
  rotVel: Vector3;
  elapsed: number;
  lifetime: number;
  floorY: number;
  bounces: number;
}

interface PooledLight {
  light: PointLight;
  remaining: number;
  duration: number;
  peakIntensity: number;
}

interface AseBeacon {
  targetMesh: AbstractMesh;
  beaconMesh: Mesh;
  baseVisibility: number;
}

const MAX_BULLET_DECALS = 64;
const MAX_SCORCH_DECALS = 16;
const MAX_POOLED_LIGHTS = 4;
const MAX_ACTIVE_SHELLS = 28;

export class VfxManager implements IVfxSubsystem {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly unsubscribers: Array<() => void> = [];

  // Shared procedural textures (zero external URLs)
  private readonly softParticleTex: DynamicTexture;
  private readonly muzzleFlashTex: DynamicTexture;
  private readonly bulletHoleTex: DynamicTexture;
  private readonly scorchTex: DynamicTexture;
  private readonly aseRingTex: DynamicTexture;

  // Shared reusable materials
  private readonly bulletHoleMat: StandardMaterial;
  private readonly scorchMat: StandardMaterial;
  private readonly muzzleMat: StandardMaterial;
  private readonly aseOverlayRingMat: StandardMaterial;
  private readonly brassShellMat: PBRMaterial;
  private readonly shotgunShellMat: PBRMaterial;

  // Active transient effects & pools
  private readonly timedEffects: TimedEffect[] = [];
  private readonly activeShells: ActiveShell[] = [];
  private readonly lightPool: PooledLight[] = [];
  private readonly bulletDecals: Mesh[] = [];
  private readonly scorchDecals: Mesh[] = [];
  private readonly recentExplosions: Array<{ pos: Vector3; time: number }> = [];

  // ASE overlay state
  private aseActive = false;
  private asePulseTimer = 0;
  private aseTime = 0;
  private readonly aseBeacons: AseBeacon[] = [];
  private savedFogColor: Color3 | null = null;
  private savedFogDensity: number | null = null;

  private elapsedTotal = 0;

  constructor(scene: Scene, eventBus: EventBus) {
    this.scene = scene;
    this.eventBus = eventBus;

    this.softParticleTex = this.createSoftParticleTexture();
    this.muzzleFlashTex = this.createMuzzleFlashTexture();
    this.bulletHoleTex = this.createBulletHoleTexture();
    this.scorchTex = this.createScorchTexture();
    this.aseRingTex = this.createAseRingTexture();

    this.bulletHoleMat = new StandardMaterial('vfx_bulletHoleMat', scene);
    this.bulletHoleMat.diffuseTexture = this.bulletHoleTex;
    this.bulletHoleMat.diffuseTexture.hasAlpha = true;
    this.bulletHoleMat.useAlphaFromDiffuseTexture = true;
    this.bulletHoleMat.specularColor = Color3.Black();
    this.bulletHoleMat.backFaceCulling = false;
    this.bulletHoleMat.zOffset = -2;

    this.scorchMat = new StandardMaterial('vfx_scorchMat', scene);
    this.scorchMat.diffuseTexture = this.scorchTex;
    this.scorchMat.diffuseTexture.hasAlpha = true;
    this.scorchMat.useAlphaFromDiffuseTexture = true;
    this.scorchMat.specularColor = Color3.Black();
    this.scorchMat.backFaceCulling = false;
    this.scorchMat.zOffset = -2;

    this.muzzleMat = new StandardMaterial('vfx_muzzleMat', scene);
    this.muzzleMat.diffuseTexture = this.muzzleFlashTex;
    this.muzzleMat.emissiveTexture = this.muzzleFlashTex;
    this.muzzleMat.emissiveColor = new Color3(1.0, 0.82, 0.42);
    this.muzzleMat.diffuseTexture.hasAlpha = true;
    this.muzzleMat.useAlphaFromDiffuseTexture = true;
    this.muzzleMat.alphaMode = Constants.ALPHA_ADD;
    this.muzzleMat.disableLighting = true;
    this.muzzleMat.backFaceCulling = false;

    this.aseOverlayRingMat = new StandardMaterial('vfx_aseBeaconMat', scene);
    this.aseOverlayRingMat.diffuseTexture = this.aseRingTex;
    this.aseOverlayRingMat.emissiveTexture = this.aseRingTex;
    this.aseOverlayRingMat.emissiveColor = new Color3(0.25, 0.92, 1.0);
    this.aseOverlayRingMat.diffuseTexture.hasAlpha = true;
    this.aseOverlayRingMat.useAlphaFromDiffuseTexture = true;
    this.aseOverlayRingMat.disableLighting = true;
    this.aseOverlayRingMat.backFaceCulling = false;

    this.brassShellMat = new PBRMaterial('vfx_brassShellMat', scene);
    this.brassShellMat.albedoColor = new Color3(0.88, 0.72, 0.28);
    this.brassShellMat.metallic = 0.94;
    this.brassShellMat.roughness = 0.22;

    this.shotgunShellMat = new PBRMaterial('vfx_shotgunShellMat', scene);
    this.shotgunShellMat.albedoColor = new Color3(0.76, 0.14, 0.12);
    this.shotgunShellMat.metallic = 0.25;
    this.shotgunShellMat.roughness = 0.36;

    // Pre-allocate dynamic point light pool so muzzle flashes & explosions stay 60 FPS
    for (let i = 0; i < MAX_POOLED_LIGHTS; i++) {
      const light = new PointLight(`vfx_pool_light_${i}`, Vector3.Zero(), scene);
      light.intensity = 0;
      light.range = 12;
      light.setEnabled(false);
      this.lightPool.push({ light, remaining: 0, duration: 0.1, peakIntensity: 0 });
    }

    this.bindEvents();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('vfx:spawn', (evt) => this.handleVfxEvent(evt)),
      this.eventBus.on('ase:toggled', ({ active }) => this.setAseOverlayActive(active)),
      this.eventBus.on('ase:scan_completed', ({ position }) => {
        this.spawnAsePulse(toVector3(position), 6.5);
      }),
      this.eventBus.on('combat:explosion', ({ position, radius, source }) => {
        const pos = toVector3(position);
        if (source === 'canister') {
          this.spawnCanisterBlast(pos, radius);
        } else if (source === 'grenade') {
          this.spawnGrenadeBlast(pos, radius);
        } else {
          this.spawnExplosion(pos, radius, 1.2);
        }
      })
    );
  }

  public handleVfxEvent(evt: VfxEvent): void {
    const pos = toVector3(evt.position);
    const normal = evt.normal ? toVector3(evt.normal).normalize() : Vector3.Up();

    switch (evt.type) {
      case 'muzzle_flash':
        this.spawnMuzzleFlash(
          pos,
          evt.intensity ?? 1.0,
          evt.color,
          evt.direction ? toVector3(evt.direction) : undefined
        );
        break;
      case 'tracer':
        if (evt.endPosition) {
          this.spawnTracer(pos, toVector3(evt.endPosition), evt.color ?? '#ffd27a', evt.durationSec ?? 0.08);
        }
        break;
      case 'shell_eject': {
        const dir = evt.direction
          ? toVector3(evt.direction)
          : new Vector3(1, 0.4, 0);
        this.spawnShellEject(pos, dir, evt.color === 'shotgun');
        break;
      }
      case 'gunsmoke':
        this.spawnGunsmoke(pos, evt.intensity ?? 1.0);
        break;
      case 'impact':
        this.spawnImpact(pos, normal, evt.surface ?? 'concrete');
        break;
      case 'blood':
        this.spawnBlood(pos, normal);
        break;
      case 'explosion':
        this.spawnExplosion(pos, evt.radius ?? 5.5, evt.intensity ?? 1.0);
        break;
      case 'canister_blast':
        this.spawnCanisterBlast(pos, evt.radius ?? 7.0);
        break;
      case 'grenade_blast':
        this.spawnGrenadeBlast(pos, evt.radius ?? 6.0);
        break;
      case 'ase_pulse':
        this.spawnAsePulse(pos, evt.radius ?? 14.0);
        break;
      case 'sniper_laser':
        if (evt.endPosition) {
          this.spawnSniperLaser(pos, toVector3(evt.endPosition), evt.durationSec ?? 0.12);
        }
        break;
      case 'spark_burst':
        this.spawnSparkBurst(pos, normal, evt.intensity ?? 1.0);
        break;
      case 'rappel_smoke':
        this.spawnRappelSmoke(pos);
        break;
      case 'screen_shake':
        this.eventBus.emit('camera:shake', {
          intensity: evt.intensity ?? 0.35,
          durationSec: evt.durationSec ?? 0.3,
        });
        break;
    }
  }

  // ==========================================================================
  // Public Combat VFX Spawners
  // ==========================================================================

  /**
   * Volumetric multi-card CoD muzzle flash (starburst billboards + forward flame cone + gunsmoke wisp + flash light).
   */
  public spawnMuzzleFlash(
    position: Vector3,
    intensity = 1.0,
    colorHex?: string,
    forwardDir?: Vector3
  ): void {
    const size = 0.28 * Math.max(0.55, intensity);
    const crossA = MeshBuilder.CreatePlane('vfx_mf_a', { size }, this.scene);
    const crossB = MeshBuilder.CreatePlane('vfx_mf_b', { size: size * 0.88 }, this.scene);
    crossA.position.copyFrom(position);
    crossB.position.copyFrom(position);
    crossA.billboardMode = Mesh.BILLBOARDMODE_ALL;
    crossB.billboardMode = Mesh.BILLBOARDMODE_ALL;
    crossA.rotation.z = Math.random() * Math.PI * 2;
    crossB.rotation.z = crossA.rotation.z + Math.PI / 4;
    crossA.material = this.muzzleMat;
    crossB.material = this.muzzleMat;
    crossA.isPickable = false;
    crossB.isPickable = false;
    crossA.renderingGroupId = 1;
    crossB.renderingGroupId = 1;

    // Optional volumetric forward flame plume card
    let plume: Mesh | null = null;
    if (forwardDir && forwardDir.lengthSquared() > 0.01) {
      const dir = forwardDir.normalize();
      plume = MeshBuilder.CreateCylinder(
        'vfx_mf_plume',
        { diameterTop: 0.02, diameterBottom: size * 0.55, height: size * 1.15, tessellation: 8 },
        this.scene
      );
      plume.position.copyFrom(position.add(dir.scale(size * 0.45)));
      const up = Vector3.Up();
      const dot = Vector3.Dot(up, dir);
      if (Math.abs(dot) > 0.999) {
        plume.rotation.x = dot > 0 ? 0 : Math.PI;
      } else {
        plume.rotate(Vector3.Cross(up, dir).normalize(), Math.acos(Math.max(-1, Math.min(1, dot))));
      }
      plume.material = this.muzzleMat;
      plume.isPickable = false;
      plume.renderingGroupId = 1;
    }

    const lightColor = colorHex ? Color3.FromHexString(colorHex) : new Color3(1.0, 0.74, 0.34);
    this.triggerFlashLight(position, lightColor, 15 * intensity, 9.5, 0.065);

    // Subtle lingering gunsmoke wisp after the flash
    this.spawnGunsmoke(position, 0.55 * intensity);

    this.timedEffects.push({
      elapsed: 0,
      duration: 0.055,
      update: (t) => {
        const s = 1.0 + t * 0.48;
        crossA.scaling.setAll(s);
        crossB.scaling.setAll(s * 0.85);
        crossA.visibility = 1 - t;
        crossB.visibility = 1 - t;
        if (plume) {
          plume.scaling.set(1 - t * 0.35, 1 + t * 0.5, 1 - t * 0.35);
          plume.visibility = (1 - t) * 0.85;
        }
      },
      cleanup: () => {
        crossA.dispose(false, false);
        crossB.dispose(false, false);
        plume?.dispose(false, false);
      },
    });
  }

  /**
   * Ejects a tumbling metallic brass (or red shotgun) shell casing from the weapon ejection port.
   */
  public spawnShellEject(position: Vector3, ejectDir: Vector3, isShotgunShell = false): void {
    const dir = ejectDir.lengthSquared() > 0.001 ? ejectDir.normalize() : new Vector3(1, 0.4, 0).normalize();
    const shell = MeshBuilder.CreateCylinder(
      'vfx_shell',
      {
        diameter: isShotgunShell ? 0.018 : 0.0095,
        height: isShotgunShell ? 0.052 : 0.024,
        tessellation: 8,
      },
      this.scene
    );
    shell.position.copyFrom(position);
    shell.material = isShotgunShell ? this.shotgunShellMat : this.brassShellMat;
    shell.isPickable = false;
    shell.checkCollisions = false;

    const jitter = new Vector3(
      (Math.random() - 0.5) * 0.45,
      0.35 + Math.random() * 0.45,
      (Math.random() - 0.5) * 0.45
    );
    const speed = isShotgunShell ? 2.1 : 2.6 + Math.random() * 0.8;
    const velocity = dir.scale(speed).add(jitter);

    const rotVel = new Vector3(
      (Math.random() - 0.5) * 26,
      (Math.random() - 0.5) * 26,
      (Math.random() - 0.5) * 26
    );

    // Estimate local floor Y below player/emitter
    const floorY = Math.max(position.y - 1.55, -7.0);

    this.activeShells.push({
      mesh: shell,
      velocity,
      rotVel,
      elapsed: 0,
      lifetime: 1.55,
      floorY,
      bounces: 0,
    });

    while (this.activeShells.length > MAX_ACTIVE_SHELLS) {
      const oldest = this.activeShells.shift();
      oldest?.mesh.dispose(false, false);
    }
  }

  /**
   * Lingering gunsmoke wisps curling upward from barrel / breech after shots.
   */
  public spawnGunsmoke(position: Vector3, intensity = 1.0): void {
    const count = Math.max(4, Math.round(7 * intensity));
    const ps = new ParticleSystem('vfx_gunsmoke', count + 2, this.scene);
    ps.particleTexture = this.softParticleTex;
    ps.emitter = position.clone();
    ps.color1 = new Color4(0.72, 0.75, 0.78, 0.24 * Math.min(1.4, intensity));
    ps.color2 = new Color4(0.45, 0.48, 0.52, 0.16 * Math.min(1.4, intensity));
    ps.colorDead = new Color4(0.35, 0.38, 0.42, 0.0);
    ps.minSize = 0.05;
    ps.maxSize = 0.24 * Math.max(0.7, intensity);
    ps.minLifeTime = 0.28;
    ps.maxLifeTime = 0.65;
    ps.emitRate = 0;
    ps.manualEmitCount = count;
    ps.gravity = new Vector3(0, 0.55, 0);
    ps.direction1 = new Vector3(-0.22, 0.2, -0.22);
    ps.direction2 = new Vector3(0.22, 0.65, 0.22);
    ps.minEmitPower = 0.2;
    ps.maxEmitPower = 0.65;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.04;
    ps.start();
  }

  public spawnTracer(
    start: Vector3,
    end: Vector3,
    colorHex = '#ffd478',
    durationSec = 0.075
  ): void {
    const delta = end.subtract(start);
    const dist = delta.length();
    if (dist < 0.05) return;

    const beam = MeshBuilder.CreateCylinder(
      'vfx_tracer',
      { diameter: 0.02, height: dist, tessellation: 5 },
      this.scene
    );
    const mid = start.add(delta.scale(0.5));
    beam.position.copyFrom(mid);

    // Align cylinder +Y axis along bullet direction
    const dir = delta.scale(1 / dist);
    const up = Vector3.Up();
    const dot = Vector3.Dot(up, dir);
    if (Math.abs(dot) > 0.999) {
      beam.rotation.x = dot > 0 ? 0 : Math.PI;
    } else {
      const axis = Vector3.Cross(up, dir).normalize();
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      beam.rotate(axis, angle);
    }

    const mat = new StandardMaterial('vfx_tracerMat', this.scene);
    const c = Color3.FromHexString(colorHex);
    mat.emissiveColor = c;
    mat.diffuseColor = c;
    mat.disableLighting = true;
    mat.alpha = 0.85;
    beam.material = mat;
    beam.isPickable = false;

    this.timedEffects.push({
      elapsed: 0,
      duration: durationSec,
      update: (t) => {
        mat.alpha = (1 - t) * 0.85;
        beam.scaling.x = 1 - t * 0.6;
        beam.scaling.z = 1 - t * 0.6;
      },
      cleanup: () => {
        beam.dispose(false, false);
        mat.dispose(false, false);
      },
    });
  }

  public spawnImpact(position: Vector3, normal: Vector3, surface: SurfaceType): void {
    if (surface === 'flesh') {
      this.spawnBlood(position, normal);
      return;
    }

    if (surface === 'metal' || surface === 'energy') {
      this.spawnSparkBurst(position, normal, surface === 'energy' ? 1.25 : 0.95, surface === 'energy');
      this.spawnBulletHoleDecal(position, normal, 0.14);
      return;
    }

    // Concrete / Tile / Glass / Carpet impact dust or shattering glass shards
    const isGlass = surface === 'glass';
    const ps = new ParticleSystem('vfx_impact_dust', isGlass ? 32 : 24, this.scene);
    ps.particleTexture = this.softParticleTex;
    ps.emitter = position.add(normal.scale(0.03));

    ps.color1 = isGlass ? new Color4(0.82, 0.95, 1.0, 0.95) : new Color4(0.76, 0.74, 0.7, 0.85);
    ps.color2 = isGlass ? new Color4(0.5, 0.78, 0.96, 0.75) : new Color4(0.42, 0.44, 0.46, 0.6);
    ps.colorDead = new Color4(0.25, 0.25, 0.25, 0.0);

    ps.minSize = isGlass ? 0.035 : 0.08;
    ps.maxSize = isGlass ? 0.11 : 0.26;
    ps.minLifeTime = 0.16;
    ps.maxLifeTime = isGlass ? 0.55 : 0.44;
    ps.emitRate = 0;
    ps.manualEmitCount = isGlass ? 26 : 16;
    ps.gravity = new Vector3(0, isGlass ? -11.5 : -3.4, 0);

    const spread = isGlass ? 1.15 : 0.75;
    ps.direction1 = normal.scale(2.4).add(new Vector3(-spread, -spread * 0.5, -spread));
    ps.direction2 = normal.scale(4.8).add(new Vector3(spread, spread, spread));
    ps.minEmitPower = 1.2;
    ps.maxEmitPower = isGlass ? 4.6 : 2.6;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.05;
    ps.start();

    this.spawnBulletHoleDecal(position, normal, isGlass ? 0.24 : 0.16);
  }

  public spawnBlood(position: Vector3, normal: Vector3): void {
    const ps = new ParticleSystem('vfx_blood', 28, this.scene);
    ps.particleTexture = this.softParticleTex;
    ps.emitter = position.clone();
    ps.color1 = new Color4(0.78, 0.05, 0.06, 0.95);
    ps.color2 = new Color4(0.45, 0.02, 0.03, 0.85);
    ps.colorDead = new Color4(0.18, 0.01, 0.01, 0.0);
    ps.minSize = 0.07;
    ps.maxSize = 0.22;
    ps.minLifeTime = 0.18;
    ps.maxLifeTime = 0.45;
    ps.manualEmitCount = 22;
    ps.emitRate = 0;
    ps.gravity = new Vector3(0, -6.5, 0);
    ps.direction1 = normal.scale(1.8).add(new Vector3(-1.1, -0.4, -1.1));
    ps.direction2 = normal.scale(3.6).add(new Vector3(1.1, 1.3, 1.1));
    ps.minEmitPower = 1.2;
    ps.maxEmitPower = 2.8;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.05;
    ps.start();
  }

  public spawnSparkBurst(
    position: Vector3,
    normal: Vector3,
    intensity = 1.0,
    isCyanEnergy = false
  ): void {
    const count = Math.round(28 * intensity);
    const ps = new ParticleSystem('vfx_sparks', count, this.scene);
    ps.particleTexture = this.softParticleTex;
    ps.emitter = position.add(normal.scale(0.04));

    if (isCyanEnergy) {
      ps.color1 = new Color4(0.4, 0.95, 1.0, 1.0);
      ps.color2 = new Color4(0.15, 0.65, 1.0, 0.9);
    } else {
      ps.color1 = new Color4(1.0, 0.94, 0.6, 1.0);
      ps.color2 = new Color4(1.0, 0.46, 0.1, 0.95);
    }
    ps.colorDead = new Color4(0.4, 0.1, 0.0, 0.0);
    ps.blendMode = ParticleSystem.BLENDMODE_ADD;
    ps.minSize = 0.028;
    ps.maxSize = 0.095;
    ps.minLifeTime = 0.14;
    ps.maxLifeTime = 0.4;
    ps.manualEmitCount = count;
    ps.emitRate = 0;
    ps.gravity = new Vector3(0, -11.5, 0);
    ps.direction1 = normal.scale(2.5).add(new Vector3(-1.9, -0.5, -1.9));
    ps.direction2 = normal.scale(5.8).add(new Vector3(1.9, 2.6, 1.9));
    ps.minEmitPower = 1.6;
    ps.maxEmitPower = 4.6;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.05;
    ps.start();

    this.triggerFlashLight(
      position,
      isCyanEnergy ? new Color3(0.2, 0.85, 1.0) : new Color3(1.0, 0.68, 0.25),
      8 * intensity,
      6.5,
      0.065
    );
  }

  public spawnCanisterBlast(position: Vector3, radius = 7.0): void {
    if (this.isDuplicateExplosion(position)) return;
    this.spawnExplosionCore(position, radius, 1.35, new Color3(1.0, 0.42, 0.08));
    this.eventBus.emit('camera:shake', { intensity: 0.62, durationSec: 0.52 });
  }

  public spawnGrenadeBlast(position: Vector3, radius = 6.0): void {
    if (this.isDuplicateExplosion(position)) return;
    this.spawnExplosionCore(position, radius, 1.1, new Color3(1.0, 0.55, 0.14));
    this.eventBus.emit('camera:shake', { intensity: 0.48, durationSec: 0.42 });
  }

  public spawnExplosion(position: Vector3, radius = 5.5, intensity = 1.0): void {
    if (this.isDuplicateExplosion(position)) return;
    this.spawnExplosionCore(position, radius, intensity, new Color3(1.0, 0.48, 0.12));
    this.eventBus.emit('camera:shake', {
      intensity: Math.min(0.85, 0.45 * intensity),
      durationSec: 0.45,
    });
  }

  private isDuplicateExplosion(pos: Vector3): boolean {
    for (let i = this.recentExplosions.length - 1; i >= 0; i--) {
      const rec = this.recentExplosions[i];
      if (this.elapsedTotal - rec.time > 0.12) {
        this.recentExplosions.splice(i, 1);
      } else if (Vector3.DistanceSquared(rec.pos, pos) < 0.64) {
        return true;
      }
    }
    this.recentExplosions.push({ pos: pos.clone(), time: this.elapsedTotal });
    return false;
  }

  private spawnExplosionCore(
    position: Vector3,
    radius: number,
    intensity: number,
    flashColor: Color3
  ): void {
    // 1. Expanding fiery core sphere
    const fireball = MeshBuilder.CreateSphere('vfx_fireball', { diameter: 1.0, segments: 16 }, this.scene);
    fireball.position.copyFrom(position);
    fireball.isPickable = false;

    const fireMat = new StandardMaterial('vfx_fireMat', this.scene);
    fireMat.emissiveColor = new Color3(1.0, 0.72, 0.25);
    fireMat.diffuseColor = new Color3(1.0, 0.4, 0.05);
    fireMat.disableLighting = true;
    fireMat.alpha = 0.95;
    fireball.material = fireMat;

    // 2. Expanding shockwave ring
    const shockwave = MeshBuilder.CreateTorus(
      'vfx_shockwave',
      { diameter: 1.2, thickness: 0.18, tessellation: 28 },
      this.scene
    );
    shockwave.position.copyFrom(position);
    shockwave.position.y = Math.max(0.18, position.y);
    shockwave.isPickable = false;

    const shockMat = new StandardMaterial('vfx_shockMat', this.scene);
    shockMat.emissiveColor = new Color3(1.0, 0.78, 0.4);
    shockMat.disableLighting = true;
    shockMat.alpha = 0.85;
    shockwave.material = shockMat;

    // 3. Fire + Embers + Smoke particle burst
    const firePs = new ParticleSystem('vfx_blast_fire', 85, this.scene);
    firePs.particleTexture = this.softParticleTex;
    firePs.emitter = position.clone();
    firePs.color1 = new Color4(1.0, 0.85, 0.35, 1.0);
    firePs.color2 = new Color4(1.0, 0.32, 0.05, 0.9);
    firePs.colorDead = new Color4(0.12, 0.1, 0.1, 0.0);
    firePs.blendMode = ParticleSystem.BLENDMODE_ADD;
    firePs.minSize = 0.45 * intensity;
    firePs.maxSize = 1.45 * intensity;
    firePs.minLifeTime = 0.28;
    firePs.maxLifeTime = 0.75;
    firePs.manualEmitCount = 72;
    firePs.emitRate = 0;
    firePs.gravity = new Vector3(0, 2.6, 0);
    firePs.createSphereEmitter(0.4);
    firePs.minEmitPower = 3.5;
    firePs.maxEmitPower = 9.8 * intensity;
    firePs.disposeOnStop = true;
    firePs.targetStopDuration = 0.08;
    firePs.start();

    const smokePs = new ParticleSystem('vfx_blast_smoke', 48, this.scene);
    smokePs.particleTexture = this.softParticleTex;
    smokePs.emitter = position.add(new Vector3(0, 0.3, 0));
    smokePs.color1 = new Color4(0.24, 0.22, 0.2, 0.72);
    smokePs.color2 = new Color4(0.1, 0.1, 0.11, 0.55);
    smokePs.colorDead = new Color4(0.05, 0.05, 0.05, 0.0);
    smokePs.minSize = 0.85;
    smokePs.maxSize = 2.7 * intensity;
    smokePs.minLifeTime = 0.8;
    smokePs.maxLifeTime = 1.75;
    smokePs.manualEmitCount = 38;
    smokePs.emitRate = 0;
    smokePs.gravity = new Vector3(0, 1.8, 0);
    smokePs.createSphereEmitter(0.6);
    smokePs.minEmitPower = 1.2;
    smokePs.maxEmitPower = 4.4;
    smokePs.disposeOnStop = true;
    smokePs.targetStopDuration = 0.1;
    smokePs.start();

    // 4. Dynamic bright explosion light
    this.triggerFlashLight(position.add(new Vector3(0, 0.6, 0)), flashColor, 48 * intensity, radius * 3.2, 0.38);

    // 5. Persistent ground scorch decal
    this.spawnScorchDecal(new Vector3(position.x, Math.max(0.02, position.y - 0.45), position.z), radius * 0.55);

    const maxFireScale = Math.max(2.2, radius * 0.58);
    const maxShockScale = Math.max(4.5, radius * 1.45);

    this.timedEffects.push({
      elapsed: 0,
      duration: 0.48,
      update: (t) => {
        const easeOut = 1 - Math.pow(1 - t, 3);
        const fs = 0.5 + easeOut * maxFireScale;
        fireball.scaling.setAll(fs);
        fireMat.emissiveColor.set(1.0, Math.max(0.18, 0.8 - t * 0.7), Math.max(0.02, 0.35 - t * 0.35));
        fireMat.alpha = Math.max(0, (1 - t) * 0.92);

        const ss = 0.8 + easeOut * maxShockScale;
        shockwave.scaling.set(ss, 1 + t * 0.5, ss);
        shockMat.alpha = Math.max(0, (1 - t) * 0.8);
      },
      cleanup: () => {
        fireball.dispose(false, false);
        fireMat.dispose(false, false);
        shockwave.dispose(false, false);
        shockMat.dispose(false, false);
      },
    });
  }

  public spawnAsePulse(position: Vector3, radius = 14.0): void {
    const sphere = MeshBuilder.CreateSphere('vfx_ase_pulse', { diameter: 1.0, segments: 24 }, this.scene);
    sphere.position.copyFrom(position);
    sphere.isPickable = false;

    const mat = new StandardMaterial('vfx_asePulseMat', this.scene);
    mat.emissiveColor = new Color3(0.22, 0.9, 1.0);
    mat.diffuseColor = new Color3(0.1, 0.6, 0.9);
    mat.disableLighting = true;
    mat.wireframe = true;
    mat.alpha = 0.55;
    mat.backFaceCulling = false;
    sphere.material = mat;

    const ring = MeshBuilder.CreateTorus(
      'vfx_ase_ring',
      { diameter: 1.0, thickness: 0.06, tessellation: 36 },
      this.scene
    );
    ring.position.copyFrom(position);
    ring.isPickable = false;

    const ringMat = new StandardMaterial('vfx_aseRingMat', this.scene);
    ringMat.emissiveColor = new Color3(0.45, 0.95, 1.0);
    ringMat.disableLighting = true;
    ringMat.alpha = 0.85;
    ring.material = ringMat;

    this.triggerFlashLight(position, new Color3(0.2, 0.88, 1.0), 16, radius, 0.35);

    this.timedEffects.push({
      elapsed: 0,
      duration: 0.95,
      update: (t) => {
        const ease = 1 - Math.pow(1 - t, 2.2);
        const s = 0.6 + ease * radius * 2;
        sphere.scaling.setAll(s);
        mat.alpha = (1 - t) * 0.38;

        ring.scaling.set(s, 1.0, s);
        ringMat.alpha = (1 - t) * 0.85;
      },
      cleanup: () => {
        sphere.dispose(false, false);
        mat.dispose(false, false);
        ring.dispose(false, false);
        ringMat.dispose(false, false);
      },
    });
  }

  public spawnSniperLaser(start: Vector3, end: Vector3, durationSec = 0.14): void {
    this.spawnTracer(start, end, '#ff1e2e', durationSec);
  }

  public spawnRappelSmoke(position: Vector3): void {
    const ps = new ParticleSystem('vfx_rappel_smoke', 48, this.scene);
    ps.particleTexture = this.softParticleTex;
    ps.emitter = position.clone();
    ps.color1 = new Color4(0.62, 0.68, 0.74, 0.58);
    ps.color2 = new Color4(0.32, 0.38, 0.44, 0.45);
    ps.colorDead = new Color4(0.2, 0.24, 0.28, 0.0);
    ps.minSize = 0.8;
    ps.maxSize = 2.4;
    ps.minLifeTime = 1.2;
    ps.maxLifeTime = 2.4;
    ps.manualEmitCount = 36;
    ps.emitRate = 0;
    ps.gravity = new Vector3(0, 0.35, 0);
    ps.createCylinderEmitter(1.1, 0.4, 0.2, 0);
    ps.minEmitPower = 0.6;
    ps.maxEmitPower = 2.4;
    ps.disposeOnStop = true;
    ps.targetStopDuration = 0.15;
    ps.start();
  }

  // ==========================================================================
  // ASE Overlay & Through-Wall Scannable Highlight System
  // ==========================================================================

  public setAseOverlayActive(active: boolean): void {
    if (this.aseActive === active) return;
    this.aseActive = active;

    if (active) {
      this.savedFogColor = this.scene.fogColor.clone();
      this.savedFogDensity = this.scene.fogDensity;
      this.scene.fogColor = new Color3(0.03, 0.16, 0.24);
      this.scene.fogDensity = Math.max(this.scene.fogDensity, 0.011);

      this.refreshAseBeacons();
      const camPos = this.scene.activeCamera?.globalPosition ?? Vector3.Zero();
      this.spawnAsePulse(camPos, 18.0);
      this.asePulseTimer = 1.8;
    } else {
      if (this.savedFogColor) {
        this.scene.fogColor.copyFrom(this.savedFogColor);
      }
      if (this.savedFogDensity !== null) {
        this.scene.fogDensity = this.savedFogDensity;
      }
      this.clearAseBeacons();
    }
  }

  public registerAseHighlightTargets(targets: AseScanTarget[]): void {
    if (!this.aseActive) return;
    for (const t of targets) {
      if (t.mesh && !t.scanned) {
        this.attachAseBeacon(t.mesh);
      }
    }
  }

  private refreshAseBeacons(): void {
    this.clearAseBeacons();
    for (const mesh of this.scene.meshes) {
      const meta = mesh.metadata as MeshMetadata | undefined;
      if (meta && (meta.scannableId || meta.tag === 'ase_target')) {
        this.attachAseBeacon(mesh);
      }
    }
  }

  private attachAseBeacon(targetMesh: AbstractMesh): void {
    if (this.aseBeacons.some((b) => b.targetMesh === targetMesh)) return;
    const beaconMesh = MeshBuilder.CreatePlane('vfx_ase_beacon', { size: 1.1 }, this.scene);
    beaconMesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    beaconMesh.material = this.aseOverlayRingMat;
    beaconMesh.isPickable = false;
    beaconMesh.renderingGroupId = 2; // Draws visibly through walls when ASE is active
    beaconMesh.position.copyFrom(targetMesh.getAbsolutePosition());

    const baseVisibility = targetMesh.visibility;
    targetMesh.visibility = 1.0;

    this.aseBeacons.push({ targetMesh, beaconMesh, baseVisibility });
  }

  private clearAseBeacons(): void {
    for (const b of this.aseBeacons) {
      if (!b.targetMesh.isDisposed()) {
        b.targetMesh.visibility = b.baseVisibility;
      }
      b.beaconMesh.dispose(false, false);
    }
    this.aseBeacons.length = 0;
  }

  // ==========================================================================
  // Decals & Pooled Flash Lights
  // ==========================================================================

  private spawnBulletHoleDecal(position: Vector3, normal: Vector3, size: number): void {
    const plane = MeshBuilder.CreatePlane('vfx_bulletHole', { size }, this.scene);
    plane.position.copyFrom(position.add(normal.scale(0.016)));
    plane.lookAt(position.add(normal.scale(2.0)));
    plane.rotation.z = Math.random() * Math.PI * 2;
    plane.material = this.bulletHoleMat;
    plane.isPickable = false;
    plane.checkCollisions = false;

    this.bulletDecals.push(plane);
    while (this.bulletDecals.length > MAX_BULLET_DECALS) {
      const oldest = this.bulletDecals.shift();
      oldest?.dispose(false, false);
    }
  }

  private spawnScorchDecal(position: Vector3, radius: number): void {
    const decal = MeshBuilder.CreateGround(
      'vfx_scorch',
      { width: radius * 2, height: radius * 2 },
      this.scene
    );
    decal.position.copyFrom(position);
    decal.rotation.y = Math.random() * Math.PI * 2;
    decal.material = this.scorchMat;
    decal.isPickable = false;
    decal.checkCollisions = false;

    this.scorchDecals.push(decal);
    while (this.scorchDecals.length > MAX_SCORCH_DECALS) {
      const oldest = this.scorchDecals.shift();
      oldest?.dispose(false, false);
    }
  }

  private triggerFlashLight(
    position: Vector3,
    color: Color3,
    intensity: number,
    range: number,
    duration: number
  ): void {
    let slot = this.lightPool[0];
    for (const candidate of this.lightPool) {
      if (candidate.remaining <= 0) {
        slot = candidate;
        break;
      }
      if (candidate.remaining < slot.remaining) {
        slot = candidate;
      }
    }

    slot.light.position.copyFrom(position);
    slot.light.diffuse.copyFrom(color);
    slot.light.specular.copyFrom(color);
    slot.light.range = range;
    slot.light.intensity = intensity;
    slot.light.setEnabled(true);
    slot.peakIntensity = intensity;
    slot.duration = Math.max(0.02, duration);
    slot.remaining = slot.duration;
  }

  // ==========================================================================
  // Per-Frame Update, Reset & Dispose
  // ==========================================================================

  public update(dt: number): void {
    this.elapsedTotal += dt;

    // Update timed mesh/beam/fireball animations
    for (let i = this.timedEffects.length - 1; i >= 0; i--) {
      const eff = this.timedEffects[i];
      eff.elapsed += dt;
      const t = Math.min(1, eff.elapsed / eff.duration);
      eff.update(t, dt);
      if (eff.elapsed >= eff.duration) {
        eff.cleanup();
        this.timedEffects.splice(i, 1);
      }
    }

    // Update ejected tumbling brass shell casings
    for (let i = this.activeShells.length - 1; i >= 0; i--) {
      const s = this.activeShells[i];
      s.elapsed += dt;
      if (s.elapsed >= s.lifetime) {
        s.mesh.dispose(false, false);
        this.activeShells.splice(i, 1);
        continue;
      }

      s.velocity.y -= 13.5 * dt;
      s.mesh.position.addInPlaceFromFloats(
        s.velocity.x * dt,
        s.velocity.y * dt,
        s.velocity.z * dt
      );
      s.mesh.rotation.addInPlaceFromFloats(
        s.rotVel.x * dt,
        s.rotVel.y * dt,
        s.rotVel.z * dt
      );

      if (s.mesh.position.y <= s.floorY && s.velocity.y < 0) {
        s.mesh.position.y = s.floorY;
        s.velocity.y = -s.velocity.y * 0.38;
        s.velocity.x *= 0.62;
        s.velocity.z *= 0.62;
        s.rotVel.scaleInPlace(0.55);
        s.bounces += 1;
        if (s.bounces === 1) {
          this.eventBus.emit('audio:play', { id: 'shell_casing', volume: 0.35 });
        }
      }

      if (s.elapsed > s.lifetime - 0.35) {
        s.mesh.visibility = Math.max(0, (s.lifetime - s.elapsed) / 0.35);
      }
    }

    // Decay pooled dynamic flash lights
    for (const slot of this.lightPool) {
      if (slot.remaining > 0) {
        slot.remaining = Math.max(0, slot.remaining - dt);
        const ratio = slot.remaining / slot.duration;
        slot.light.intensity = slot.peakIntensity * ratio * ratio;
        if (slot.remaining <= 0) {
          slot.light.setEnabled(false);
        }
      }
    }

    // Update ASE through-wall highlight beacons & periodic sonar pulse
    if (this.aseActive) {
      this.aseTime += dt;
      this.asePulseTimer -= dt;
      if (this.asePulseTimer <= 0) {
        this.asePulseTimer = 2.1;
        const camPos = this.scene.activeCamera?.globalPosition ?? Vector3.Zero();
        this.spawnAsePulse(camPos, 16.0);
      }

      const pulseScale = 1.0 + Math.sin(this.aseTime * 5.0) * 0.14;
      for (let i = this.aseBeacons.length - 1; i >= 0; i--) {
        const b = this.aseBeacons[i];
        if (b.targetMesh.isDisposed() || !b.targetMesh.isEnabled()) {
          b.beaconMesh.dispose(false, false);
          this.aseBeacons.splice(i, 1);
          continue;
        }
        b.beaconMesh.position.copyFrom(b.targetMesh.getAbsolutePosition());
        b.beaconMesh.scaling.setAll(pulseScale);
      }
    }
  }

  public reset(): void {
    this.setAseOverlayActive(false);
    for (const eff of this.timedEffects) {
      eff.cleanup();
    }
    this.timedEffects.length = 0;

    for (const s of this.activeShells) {
      s.mesh.dispose(false, false);
    }
    this.activeShells.length = 0;

    for (const d of this.bulletDecals) {
      d.dispose(false, false);
    }
    this.bulletDecals.length = 0;

    for (const s of this.scorchDecals) {
      s.dispose(false, false);
    }
    this.scorchDecals.length = 0;

    for (const slot of this.lightPool) {
      slot.remaining = 0;
      slot.light.intensity = 0;
      slot.light.setEnabled(false);
    }
    this.recentExplosions.length = 0;
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.reset();

    for (const slot of this.lightPool) {
      slot.light.dispose();
    }
    this.lightPool.length = 0;

    this.bulletHoleMat.dispose(false, false);
    this.scorchMat.dispose(false, false);
    this.muzzleMat.dispose(false, false);
    this.aseOverlayRingMat.dispose(false, false);
    this.brassShellMat.dispose(false, false);
    this.shotgunShellMat.dispose(false, false);

    this.softParticleTex.dispose();
    this.muzzleFlashTex.dispose();
    this.bulletHoleTex.dispose();
    this.scorchTex.dispose();
    this.aseRingTex.dispose();
  }

  // ==========================================================================
  // Procedural Canvas VFX Textures (Zero External Assets, invertY = true)
  // ==========================================================================

  private createSoftParticleTexture(): DynamicTexture {
    const size = 64;
    const tex = new DynamicTexture('vfx_tex_particle', { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, size, size);
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
  }

  private createMuzzleFlashTexture(): DynamicTexture {
    const size = 128;
    const tex = new DynamicTexture('vfx_tex_muzzle', { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);

    const g = ctx.createRadialGradient(c, c, 4, c, c, c);
    g.addColorStop(0, 'rgba(255,255,245,1)');
    g.addColorStop(0.28, 'rgba(255,205,85,0.92)');
    g.addColorStop(0.65, 'rgba(255,110,20,0.42)');
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // 6-point sharp starburst rays
    ctx.fillStyle = 'rgba(255,248,200,0.92)';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.94);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, c * 0.94);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
  }

  private createBulletHoleTexture(): DynamicTexture {
    const size = 64;
    const tex = new DynamicTexture('vfx_tex_bullethole', { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);

    const g = ctx.createRadialGradient(c, c, 3, c, c, 26);
    g.addColorStop(0, 'rgba(8,8,10,0.96)');
    g.addColorStop(0.35, 'rgba(26,26,28,0.85)');
    g.addColorStop(0.68, 'rgba(92,92,94,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(28,28,30,0.78)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7 + 0.3;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 6, c + Math.sin(a) * 6);
      ctx.lineTo(c + Math.cos(a) * 23, c + Math.sin(a) * 23);
      ctx.stroke();
    }
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
  }

  private createScorchTexture(): DynamicTexture {
    const size = 128;
    const tex = new DynamicTexture('vfx_tex_scorch', { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);

    const g = ctx.createRadialGradient(c, c, 8, c, c, c);
    g.addColorStop(0, 'rgba(8,8,8,0.94)');
    g.addColorStop(0.45, 'rgba(20,16,14,0.74)');
    g.addColorStop(0.8, 'rgba(30,24,18,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.hasAlpha = true;
    tex.update(true);
    return tex;
  }

  private createAseRingTexture(): DynamicTexture {
    const size = 128;
    const tex = new DynamicTexture('vfx_tex_asering', { width: size, height: size }, this.scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);

    ctx.strokeStyle = '#5cf4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c, c, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffd659';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(c, c, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(92,244,255,0.45)';
    ctx.beginPath();
    ctx.arc(c, c, 10, 0, Math.PI * 2);
    ctx.fill();

    tex.hasAlpha = true;
    tex.update(true);
    return tex;
  }
}

export type { Vec3 };
