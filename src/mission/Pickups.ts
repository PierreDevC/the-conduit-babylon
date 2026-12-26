import {
  AbstractMesh,
  Color3,
  MeshBuilder,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import {
  AnimatedPickupHandle,
  createAmmoBox,
  createHealthPack,
  createTrustDataDisk,
} from '../assets/PropModels';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus } from '../core/EventBus';
import {
  AudioEventId,
  LevelData,
  MeshMetadata,
  PickupSpawn,
  PickupType,
  RadarBlip,
  toVector3,
  Vec3,
  WeaponId,
} from '../core/types';
import type { EnemyDropRequest } from '../enemies/EnemyBase';

interface ManagedPickup {
  def: PickupSpawn;
  root: TransformNode;
  propHandle?: AnimatedPickupHandle;
  baseY: number;
  isDynamicDrop: boolean;
  revealedByAse: boolean;
  phaseOffset: number;
}

export interface PickupsOptions {
  scene: Scene;
  eventBus: EventBus;
  assets: AssetRegistry;
  level: LevelData;
  getPlayerPosition: () => Vec3;
  getPlayerHealth: () => number;
  getPlayerMaxHealth: () => number;
}

const COLLECT_RADIUS_HORIZ = 1.75;
const COLLECT_RADIUS_VERT = 2.2;
const WEAPON_INTERACT_RADIUS = 2.75;

/**
 * Manages level-placed pickups, dynamic enemy drops (health/ammo/grenades/weapons),
 * and ASE-unlocked Trust Data Disks.
 */
export class Pickups {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly assets: AssetRegistry;
  private readonly level: LevelData;
  private readonly getPlayerPosition: () => Vec3;
  private readonly getPlayerHealth: () => number;
  private readonly getPlayerMaxHealth: () => number;

  private readonly items = new Map<string, ManagedPickup>();
  private readonly unsubscribers: Array<() => void> = [];
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  private dynamicDropCounter = 0;
  private animTime = 0;
  private aseActive = false;
  private currentInteractPrompt: string | null = null;
  private interactableWeaponId: string | null = null;

  constructor(options: PickupsOptions) {
    this.scene = options.scene;
    this.eventBus = options.eventBus;
    this.assets = options.assets;
    this.level = options.level;
    this.getPlayerPosition = options.getPlayerPosition;
    this.getPlayerHealth = options.getPlayerHealth;
    this.getPlayerMaxHealth = options.getPlayerMaxHealth;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && this.interactableWeaponId) {
        const item = this.items.get(this.interactableWeaponId);
        if (item && !item.def.collected) {
          this.collectItem(item);
        }
      }
    };
    window.addEventListener('keydown', this.onKeyDownBound);

    this.bindEvents();
    this.initializeLevelPickups();
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('ase:toggled', ({ active }) => {
        this.aseActive = active;
        this.refreshAseVisibility();
      })
    );

    this.unsubscribers.push(
      this.eventBus.on('ase:scan_completed', ({ targetId, kind, unlocksId }) => {
        // Reveal any pickup unlocked by this ASE scan, or collect Trust Disk pickup
        for (const item of this.items.values()) {
          if (item.def.collected) continue;
          if (unlocksId && item.def.id === unlocksId) {
            item.revealedByAse = true;
            item.def.requiresAse = false;
            item.root.setEnabled(true);
          }
          if (kind === 'trust_disk' && (item.def.id === targetId || item.def.id === unlocksId)) {
            this.collectItem(item);
          }
        }
      })
    );
  }

  private initializeLevelPickups(): void {
    for (const def of this.level.pickups) {
      def.collected = false;
      this.registerPickup(def, false);
    }
    this.refreshAseVisibility();
  }

  public spawnDrop(drop: EnemyDropRequest): void {
    const id = `drop_${this.dynamicDropCounter++}_${drop.type}`;
    const def: PickupSpawn = {
      id,
      type: drop.type,
      position: { ...drop.position },
      zoneId: drop.zoneId,
      amount: drop.amount,
      weaponId: drop.weaponId,
      requiresAse: false,
      collected: false,
    };
    this.registerPickup(def, true);
  }

  private registerPickup(def: PickupSpawn, isDynamicDrop: boolean): void {
    const root = new TransformNode(`pickup_root_${def.id}`, this.scene);
    root.position.copyFrom(toVector3(def.position));

    let propHandle: AnimatedPickupHandle | undefined;
    if (def.mesh) {
      // Reuse mesh created by level-builder if already present
      def.mesh.parent = root;
      def.mesh.position.set(0, 0, 0);
      this.tagPickupMesh(def.mesh, def.id);
    } else {
      const built = this.createPickupVisual(def);
      built.root.parent = root;
      propHandle = built.handle;
    }

    const managed: ManagedPickup = {
      def,
      root,
      propHandle,
      baseY: def.position.y,
      isDynamicDrop,
      revealedByAse: !def.requiresAse,
      phaseOffset: Math.random() * Math.PI * 2,
    };

    if (def.requiresAse && !this.aseActive) {
      if (propHandle?.setAseRevealed) {
        propHandle.setAseRevealed(false);
      } else {
        root.setEnabled(false);
      }
    }

    this.items.set(def.id, managed);
  }

  private createPickupVisual(
    def: PickupSpawn
  ): { root: TransformNode; handle?: AnimatedPickupHandle } {
    if (def.type === 'health_small' || def.type === 'health_large') {
      const handle = createHealthPack(this.scene, this.assets, def.id, Vector3.Zero());
      const scale = def.type === 'health_large' ? 1.25 : 0.9;
      handle.root.scaling.setAll(scale);
      for (const m of handle.meshes) this.tagPickupMesh(m, def.id);
      return { root: handle.root, handle };
    }

    if (def.type === 'ammo') {
      const handle = createAmmoBox(this.scene, this.assets, def.id, Vector3.Zero());
      for (const m of handle.meshes) this.tagPickupMesh(m, def.id);
      return { root: handle.root, handle };
    }

    if (def.type === 'trust_disk') {
      const handle = createTrustDataDisk(
        this.scene,
        this.assets,
        def.id,
        Vector3.Zero(),
        def.requiresAse ?? true
      );
      for (const m of handle.meshes) {
        // Keep scannable metadata for ASE scanner while non-blocking
        m.checkCollisions = false;
      }
      return { root: handle.root, handle };
    }

    return { root: this.buildProceduralPickupMesh(def) };
  }

  private buildProceduralPickupMesh(def: PickupSpawn): TransformNode {
    const holder = new TransformNode(`pickup_visual_${def.id}`, this.scene);

    switch (def.type) {
      case 'health_small':
      case 'health_large': {
        const isLarge = def.type === 'health_large';
        const bodyMat = this.assets.getOrCreatePBR('pickup_medkit_body', (m) => {
          m.albedoColor = new Color3(0.92, 0.95, 0.98);
          m.metallic = 0.2;
          m.roughness = 0.35;
        });
        const crossMat = this.assets.getOrCreatePBR('pickup_medkit_cross', (m) => {
          m.albedoColor = new Color3(0.15, 0.95, 0.45);
          m.emissiveColor = new Color3(0.2, 1.5, 0.55);
          m.metallic = 0.1;
          m.roughness = 0.25;
        });
        const scale = isLarge ? 1.25 : 0.85;
        const box = MeshBuilder.CreateBox(
          `medkit_box_${def.id}`,
          { width: 0.42 * scale, height: 0.2 * scale, depth: 0.32 * scale },
          this.scene
        );
        box.parent = holder;
        box.material = bodyMat;
        this.tagPickupMesh(box, def.id);

        const crossA = MeshBuilder.CreateBox(
          `medkit_ca_${def.id}`,
          { width: 0.22 * scale, height: 0.22 * scale, depth: 0.08 * scale },
          this.scene
        );
        crossA.parent = holder;
        crossA.material = crossMat;
        this.tagPickupMesh(crossA, def.id);

        const crossB = MeshBuilder.CreateBox(
          `medkit_cb_${def.id}`,
          { width: 0.08 * scale, height: 0.22 * scale, depth: 0.22 * scale },
          this.scene
        );
        crossB.parent = holder;
        crossB.material = crossMat;
        this.tagPickupMesh(crossB, def.id);
        break;
      }

      case 'ammo': {
        const ammoMat = this.assets.getOrCreatePBR('pickup_ammo_mat', (m) => {
          m.albedoColor = new Color3(0.22, 0.32, 0.2);
          m.metallic = 0.45;
          m.roughness = 0.48;
        });
        const stripeMat = this.assets.getOrCreatePBR('pickup_ammo_stripe', (m) => {
          m.albedoColor = new Color3(0.95, 0.78, 0.18);
          m.emissiveColor = new Color3(1.1, 0.85, 0.15);
          m.metallic = 0.2;
          m.roughness = 0.35;
        });
        const crate = MeshBuilder.CreateBox(
          `ammo_crate_${def.id}`,
          { width: 0.46, height: 0.28, depth: 0.32 },
          this.scene
        );
        crate.parent = holder;
        crate.material = ammoMat;
        this.tagPickupMesh(crate, def.id);

        const stripe = MeshBuilder.CreateBox(
          `ammo_stripe_${def.id}`,
          { width: 0.48, height: 0.06, depth: 0.34 },
          this.scene
        );
        stripe.parent = holder;
        stripe.position.y = 0.04;
        stripe.material = stripeMat;
        this.tagPickupMesh(stripe, def.id);
        break;
      }

      case 'grenade': {
        const grenMat = this.assets.getOrCreatePBR('pickup_grenade_mat', (m) => {
          m.albedoColor = new Color3(0.22, 0.28, 0.22);
          m.emissiveColor = new Color3(0.9, 0.25, 0.1);
          m.metallic = 0.5;
          m.roughness = 0.4;
        });
        const orb = MeshBuilder.CreateSphere(
          `grenade_pickup_${def.id}`,
          { diameter: 0.24, segments: 10 },
          this.scene
        );
        orb.parent = holder;
        orb.material = grenMat;
        this.tagPickupMesh(orb, def.id);
        break;
      }

      case 'trust_disk': {
        const diskMat = this.assets.getOrCreatePBR('pickup_disk_mat', (m) => {
          m.albedoColor = new Color3(0.2, 0.85, 1.0);
          m.emissiveColor = new Color3(0.45, 1.7, 2.2);
          m.metallic = 0.85;
          m.roughness = 0.15;
        });
        const disc = MeshBuilder.CreateCylinder(
          `trust_disk_${def.id}`,
          { diameter: 0.38, height: 0.06, tessellation: 18 },
          this.scene
        );
        disc.parent = holder;
        disc.rotation.x = Math.PI * 0.5;
        disc.material = diskMat;
        this.tagPickupMesh(disc, def.id);
        break;
      }

      case 'weapon': {
        const gunMat = this.assets.getOrCreatePBR('pickup_weapon_steel', (m) => {
          m.albedoColor = new Color3(0.22, 0.26, 0.32);
          m.emissiveColor = new Color3(0.18, 0.65, 0.95);
          m.metallic = 0.8;
          m.roughness = 0.28;
        });
        const body = MeshBuilder.CreateBox(
          `weapon_pickup_${def.id}`,
          { width: 0.12, height: 0.18, depth: 0.72 },
          this.scene
        );
        body.parent = holder;
        body.material = gunMat;
        this.tagPickupMesh(body, def.id);
        break;
      }
    }

    return holder;
  }

  private tagPickupMesh(mesh: AbstractMesh, pickupId: string): void {
    const existing = (mesh.metadata ?? {}) as MeshMetadata;
    mesh.metadata = {
      ...existing,
      tag: 'pickup',
      pickupId,
    };
    mesh.isPickable = false;
    mesh.checkCollisions = false;
  }

  private refreshAseVisibility(): void {
    for (const item of this.items.values()) {
      if (item.def.collected) {
        item.root.setEnabled(false);
        continue;
      }
      if (item.def.requiresAse) {
        const revealed = this.aseActive || item.revealedByAse;
        if (item.propHandle?.setAseRevealed) {
          item.root.setEnabled(true);
          item.propHandle.setAseRevealed(revealed);
        } else {
          item.root.setEnabled(revealed);
        }
      } else {
        item.root.setEnabled(true);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Frame Update & Proximity Collection
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    this.animTime += dt;
    const playerPos = this.getPlayerPosition();
    const health = this.getPlayerHealth();
    const maxHealth = this.getPlayerMaxHealth();

    this.currentInteractPrompt = null;
    this.interactableWeaponId = null;

    for (const item of this.items.values()) {
      if (item.def.collected) continue;
      if (item.def.requiresAse && !item.revealedByAse) {
        // Requires ASE scan first — still animate subtly
        if (item.propHandle) {
          item.propHandle.update(dt);
        } else if (this.aseActive) {
          item.root.rotation.y = this.animTime * 2.2 + item.phaseOffset;
          item.root.position.y = item.baseY + Math.sin(this.animTime * 3.0 + item.phaseOffset) * 0.08;
        }
        continue;
      }

      // Animate via PropModels handle if available, else gentle hover + spin
      if (item.propHandle) {
        item.propHandle.update(dt);
      } else {
        item.root.rotation.y = this.animTime * 1.8 + item.phaseOffset;
        item.root.position.y =
          item.baseY + 0.22 + Math.sin(this.animTime * 2.6 + item.phaseOffset) * 0.08;
      }

      const dx = playerPos.x - item.def.position.x;
      const dz = playerPos.z - item.def.position.z;
      const dy = Math.abs(playerPos.y - item.def.position.y);
      const horizDist = Math.hypot(dx, dz);

      if (dy > COLLECT_RADIUS_VERT) continue;

      // Weapon pickups: prompt within 2.75m and auto-collect within 1.45m
      if (item.def.type === 'weapon') {
        if (horizDist <= 1.45) {
          this.collectItem(item);
        } else if (horizDist <= WEAPON_INTERACT_RADIUS) {
          const label = (item.def.weaponId ?? 'weapon').toUpperCase();
          this.currentInteractPrompt = `Press [F] or walk over to pick up ${label}`;
          this.interactableWeaponId = item.def.id;
        }
        continue;
      }

      // Standard walk-over collection
      if (horizDist <= COLLECT_RADIUS_HORIZ) {
        if (
          (item.def.type === 'health_small' || item.def.type === 'health_large') &&
          health >= maxHealth
        ) {
          this.currentInteractPrompt = 'Health at maximum';
          continue;
        }
        this.collectItem(item);
      }
    }
  }

  private collectItem(item: ManagedPickup): void {
    if (item.def.collected) return;
    item.def.collected = true;
    item.root.setEnabled(false);

    this.eventBus.emit('pickup:collected', {
      pickupId: item.def.id,
      type: item.def.type,
      amount: item.def.amount,
      weaponId: item.def.weaponId,
      position: { ...item.def.position },
    });

    const audioMap: Record<PickupType, AudioEventId> = {
      health_small: 'pickup_health',
      health_large: 'pickup_health',
      ammo: 'pickup_ammo',
      grenade: 'pickup_ammo',
      weapon: 'pickup_weapon',
      trust_disk: 'pickup_disk',
    };

    this.eventBus.emit('audio:play', {
      id: audioMap[item.def.type],
      position: { ...item.def.position },
      volume: 0.85,
    });
  }

  public getInteractPrompt(): string | null {
    return this.currentInteractPrompt;
  }

  public getRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    const playerPos = this.getPlayerPosition();

    for (const item of this.items.values()) {
      if (item.def.collected) continue;
      if (item.def.requiresAse && !this.aseActive && !item.revealedByAse) continue;

      const dist = Math.hypot(
        playerPos.x - item.def.position.x,
        playerPos.z - item.def.position.z
      );
      if (dist > 24) continue;

      blips.push({
        id: item.def.id,
        kind: item.def.type === 'trust_disk' ? 'ase' : 'pickup',
        position: { ...item.def.position },
      });
    }
    return blips;
  }

  public reset(): void {
    for (const [id, item] of Array.from(this.items.entries())) {
      if (item.isDynamicDrop) {
        if (item.propHandle) {
          item.propHandle.dispose();
        }
        item.root.dispose(false, true);
        this.items.delete(id);
      } else {
        item.def.collected = false;
        item.revealedByAse = !item.def.requiresAse;
        item.root.position.copyFrom(toVector3(item.def.position));
        if (item.def.requiresAse && item.propHandle?.setAseRevealed) {
          item.root.setEnabled(true);
          item.propHandle.setAseRevealed(false);
        } else {
          item.root.setEnabled(!item.def.requiresAse);
        }
      }
    }
    this.aseActive = false;
    this.currentInteractPrompt = null;
    this.interactableWeaponId = null;
    this.dynamicDropCounter = 0;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    for (const item of this.items.values()) {
      // Detach level-owned meshes before disposing wrapper roots
      if (item.def.mesh && item.def.mesh.parent === item.root) {
        item.def.mesh.parent = null;
      }
      if (item.propHandle) {
        item.propHandle.dispose();
      }
      item.root.dispose(false, true);
    }
    this.items.clear();
  }
}
