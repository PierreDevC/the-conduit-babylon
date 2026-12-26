import {
  AbstractMesh,
  Color3,
  MeshBuilder,
  PBRMaterial,
  Scene,
  TransformNode,
  UniversalCamera,
  Vector3,
} from '@babylonjs/core';
import {
  WeaponAnimationState,
  WeaponViewmodelHandle,
  createWeaponViewmodel,
} from '../assets/WeaponModels';
import { AssetRegistry } from '../core/AssetRegistry';
import { EventBus } from '../core/EventBus';
import {
  AseHudState,
  IWeaponSubsystem,
  LevelData,
  MeshMetadata,
  Vec3,
  WeaponId,
  WeaponStateSnapshot,
  fromVector3,
} from '../core/types';
import { PlayerController } from '../player/PlayerController';
import { AseScanner } from './AseScanner';
import { Ballistics, resolveMeshMetadata } from './Ballistics';
import { GrenadeSystem } from './GrenadeSystem';
import {
  ASE_TUNING,
  ExtendedWeaponDef,
  FIREARM_ORDER,
  MELEE_TUNING,
  ReloadPhase,
  WEAPON_GLOBAL_TUNING,
  getWeaponDef,
} from './WeaponDefs';

export interface WeaponManagerOptions {
  scene: Scene;
  camera: UniversalCamera;
  eventBus: EventBus;
  player: PlayerController;
  assets?: AssetRegistry;
  levelData?: LevelData;
  startingWeapons?: WeaponId[];
}

interface WeaponInventoryEntry {
  id: WeaponId;
  ammoInMag: number;
  ammoReserve: number;
}

interface ExtendedWeaponAnimationState extends WeaponAnimationState {
  adsProgress?: number;
  sprintProgress?: number;
  reloadPhase?: ReloadPhase;
  strafeTilt?: number;
  landingJolt?: number;
}

interface ExtendedWeaponViewmodelHandle extends WeaponViewmodelHandle {
  ejectPortNode?: TransformNode;
}

interface BuiltViewmodel {
  root: TransformNode;
  muzzle: TransformNode;
  ejectPort?: TransformNode;
  handle?: ExtendedWeaponViewmodelHandle;
  aseOrb?: TransformNode;
  aseRings?: TransformNode[];
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

const DEFAULT_STARTING_WEAPONS: WeaponId[] = ['usp45', 'mp5'];

const VIEWMODEL_HIP_OFFSET = new Vector3(0.22, -0.2, 0.44);
const VIEWMODEL_ADS_OFFSET = new Vector3(0.0, -0.145, 0.34);
const VIEWMODEL_ASE_OFFSET = new Vector3(0.2, -0.16, 0.46);

/**
 * Call of Duty-grade weapon & gadget sandbox implementing IWeaponSubsystem (PC + Gamepad):
 * - True Iron-Sight / Optic ADS (0..1 adsProgress over 0.16s, 75% tighter spread, FOV zoom, audio)
 * - Tactical Sprint-to-Fire (0.14s snap out of sprint when firing/ADS)
 * - Multi-stage animated reloads (mag_out -> mag_in -> bolt_rack) with per-stage audio
 * - Brass shell casing ejection ('shell_eject') + muzzle gunsmoke ('gunsmoke')
 * - Full Gamepad controls (RT/LT/X/RB/LB/Y/D-Pad) + Secondary Weapon HUD snapshot
 */
export class WeaponManager implements IWeaponSubsystem {
  public readonly ballistics: Ballistics;
  public readonly grenades: GrenadeSystem;
  public readonly ase: AseScanner;

  private readonly scene: Scene;
  private readonly camera: UniversalCamera;
  private readonly eventBus: EventBus;
  private readonly player: PlayerController;
  private readonly startingWeapons: WeaponId[];
  private assets?: AssetRegistry;

  private enabled = false;

  // Inventory & active weapon state
  private inventory = new Map<WeaponId, WeaponInventoryEntry>();
  private ownedOrder: WeaponId[] = [];
  private activeWeaponId: WeaponId = 'usp45';
  private previousFirearmId: WeaponId = 'usp45';

  // Firing, burst, ADS, sprint-to-fire, reload & switch state
  private mouseFireHeld = false;
  private mouseFireJustPressed = false;
  private mouseAdsHeld = false;
  private wasAdsWanted = false;
  private adsRawProgress = 0;
  private adsProgress = 0;
  private sprintToFireTimer = 0;

  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstBuffered = false;
  private emptyAutoReloadTimer = -1;

  private isReloading = false;
  private reloadElapsed = 0;
  private reloadDuration = 1.5;
  private reloadPhase: ReloadPhase = 'none';
  private reloadMagOutFired = false;
  private reloadMagInFired = false;
  private reloadBoltRackFired = false;

  private switchTimer = 0;
  private switchDuration: number = WEAPON_GLOBAL_TUNING.switchDurationSec;

  // Dynamic spread & recoil visual kick
  private spreadBloom = 0;
  private timeSinceLastShot = 999;
  private viewRecoilZ = 0;
  private viewRecoilPitch = 0;

  // Melee bash state
  private meleeTimer = 0;
  private meleeCooldown = 0;
  private meleeHitExecuted = false;

  // Viewmodel rig
  private readonly viewmodelAnchor: TransformNode;
  private viewmodels = new Map<WeaponId, BuiltViewmodel>();
  private swayX = 0;
  private swayY = 0;
  private bobTime = 0;
  private aseSpinAngle = 0;
  private ownMaterials: PBRMaterial[] = [];

  // DOM listeners & EventBus unsubscribers
  private readonly onMouseDownBound: (e: MouseEvent) => void;
  private readonly onMouseUpBound: (e: MouseEvent) => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onContextMenuBound: (e: MouseEvent) => void;
  private readonly onWindowBlurBound: () => void;
  private readonly unsubscribers: Array<() => void> = [];

  constructor(options: WeaponManagerOptions) {
    this.scene = options.scene;
    this.camera = options.camera;
    this.eventBus = options.eventBus;
    this.player = options.player;
    this.assets = options.assets;
    this.startingWeapons =
      options.startingWeapons && options.startingWeapons.length > 0
        ? [...options.startingWeapons]
        : [...DEFAULT_STARTING_WEAPONS];

    // Ensure renderingGroupId = 1 clears depth buffer only so FPS viewmodels never clip into walls
    this.scene.setRenderingAutoClearDepthStencil(1, true, true, false);

    this.ballistics = new Ballistics(
      this.scene,
      this.eventBus,
      () => this.player.getPosition(),
      options.levelData
    );

    this.grenades = new GrenadeSystem(
      this.scene,
      this.eventBus,
      this.ballistics,
      () => this.player.getPosition()
    );

    this.ase = new AseScanner(
      this.scene,
      this.eventBus,
      this.player.aim,
      () => this.player.getPosition(),
      options.levelData
    );

    this.viewmodelAnchor = new TransformNode('playerViewmodelAnchor', this.scene);
    this.viewmodelAnchor.parent = this.camera;
    this.viewmodelAnchor.position.set(0, 0, 0);
    this.viewmodelAnchor.setEnabled(false);

    this.initializeStartingLoadout();
    this.ensureViewmodel(this.activeWeaponId);
    this.showOnlyViewmodel(this.activeWeaponId);

    this.onMouseDownBound = (e: MouseEvent) => this.handleMouseDown(e);
    this.onMouseUpBound = (e: MouseEvent) => this.handleMouseUp(e);
    this.onWheelBound = (e: WheelEvent) => this.handleWheel(e);
    this.onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
    this.onContextMenuBound = (e: MouseEvent) => {
      if (this.enabled) e.preventDefault();
    };
    this.onWindowBlurBound = () => {
      this.mouseFireHeld = false;
      this.mouseFireJustPressed = false;
      this.mouseAdsHeld = false;
    };

    window.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('blur', this.onWindowBlurBound);

    this.unsubscribers.push(
      this.eventBus.on('pickup:collected', ({ type, amount, weaponId }) => {
        if (type === 'ammo') {
          this.handleAmmoPickup(amount, weaponId);
        } else if (type === 'weapon' && weaponId) {
          this.handleWeaponPickup(weaponId, amount);
        }
      }),
      this.eventBus.on('game:phase_changed', ({ phase }) => {
        const showVm = phase === 'playing' || phase === 'paused';
        this.viewmodelAnchor.setEnabled(showVm);
        if (showVm) {
          this.showOnlyViewmodel(this.activeWeaponId);
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // Configuration & External Wiring
  // --------------------------------------------------------------------------

  public setLevelData(levelData: LevelData): void {
    this.ballistics.registerLevelCanisters(levelData);
    this.ase.setLevelData(levelData);
  }

  public setAssetRegistry(assets: AssetRegistry): void {
    this.assets = assets;
    this.disposeViewmodels();
    this.ensureViewmodel(this.activeWeaponId);
    this.showOnlyViewmodel(this.activeWeaponId);
  }

  public getActiveWeaponId(): WeaponId {
    return this.activeWeaponId;
  }

  // --------------------------------------------------------------------------
  // IWeaponSubsystem Implementation
  // --------------------------------------------------------------------------

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.viewmodelAnchor.setEnabled(true);
      this.showOnlyViewmodel(this.activeWeaponId);
    } else {
      this.mouseFireHeld = false;
      this.mouseFireJustPressed = false;
      this.mouseAdsHeld = false;
      this.wasAdsWanted = false;
      this.adsRawProgress = 0;
      this.adsProgress = 0;
      this.player.setAdsActive(false);
      this.player.aim.setAdsProgress(0, getWeaponDef(this.activeWeaponId).adsFov);
    }
  }

  private getSecondaryWeaponEntry(): WeaponInventoryEntry | null {
    if (this.ownedOrder.length <= 1) {
      if (this.activeWeaponId === 'ase' && this.ownedOrder.length === 1) {
        return this.inventory.get(this.ownedOrder[0]) ?? null;
      }
      return null;
    }

    if (
      this.previousFirearmId !== this.activeWeaponId &&
      this.inventory.has(this.previousFirearmId)
    ) {
      return this.inventory.get(this.previousFirearmId) ?? null;
    }

    const other = this.ownedOrder.find((id) => id !== this.activeWeaponId);
    return other ? (this.inventory.get(other) ?? null) : null;
  }

  public getWeaponSnapshot(): WeaponStateSnapshot {
    const def = getWeaponDef(this.activeWeaponId);
    const entry = this.inventory.get(this.activeWeaponId);
    const secondary = this.getSecondaryWeaponEntry();
    const secondaryDef = secondary ? getWeaponDef(secondary.id) : null;

    return {
      weaponId: this.activeWeaponId,
      weaponName: def.shortName,
      ammoInMag: this.activeWeaponId === 'ase' ? 1 : (entry?.ammoInMag ?? 0),
      ammoReserve: this.activeWeaponId === 'ase' ? 0 : (entry?.ammoReserve ?? 0),
      magSize: def.magSize,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? clamp(this.reloadElapsed / Math.max(0.01, this.reloadDuration), 0, 1)
        : 0,
      isAds: this.adsProgress > 0.5,
      adsProgress: this.adsProgress,
      sprintProgress: this.player.getSprintProgress(),
      crosshairSpread: this.computeCurrentSpread(),
      secondaryWeaponId: secondary?.id ?? null,
      secondaryWeaponName: secondaryDef?.shortName ?? null,
      secondaryAmmoInMag: secondary?.ammoInMag,
      secondaryAmmoReserve: secondary?.ammoReserve,
    };
  }

  public getGrenadeCount(): number {
    return this.grenades.getCount();
  }

  public getMaxGrenades(): number {
    return this.grenades.getMaxCount();
  }

  public getAseHudState(): AseHudState {
    return this.ase.getHudState();
  }

  public reset(): void {
    this.mouseFireHeld = false;
    this.mouseFireJustPressed = false;
    this.mouseAdsHeld = false;
    this.wasAdsWanted = false;
    this.adsRawProgress = 0;
    this.adsProgress = 0;
    this.sprintToFireTimer = 0;
    this.fireCooldown = 0;
    this.burstRemaining = 0;
    this.burstBuffered = false;
    this.emptyAutoReloadTimer = -1;
    this.cancelReload();
    this.switchTimer = 0;
    this.spreadBloom = 0;
    this.timeSinceLastShot = 999;
    this.viewRecoilZ = 0;
    this.viewRecoilPitch = 0;
    this.meleeTimer = 0;
    this.meleeCooldown = 0;
    this.meleeHitExecuted = false;

    this.ballistics.reset();
    this.grenades.reset();
    this.ase.reset();

    this.initializeStartingLoadout();
    this.ensureViewmodel(this.activeWeaponId);
    this.showOnlyViewmodel(this.activeWeaponId);

    this.player.setAdsActive(false);
    this.player.aim.setAdsProgress(0, getWeaponDef(this.activeWeaponId).adsFov);
  }

  // --------------------------------------------------------------------------
  // Loadout & Pickups
  // --------------------------------------------------------------------------

  private initializeStartingLoadout(): void {
    this.inventory.clear();
    this.ownedOrder = [];

    for (const id of this.startingWeapons) {
      if (id === 'ase') continue;
      this.grantWeapon(id, false);
    }

    if (this.ownedOrder.length === 0) {
      this.grantWeapon('usp45', false);
    }

    this.activeWeaponId = this.ownedOrder[0];
    this.previousFirearmId = this.ownedOrder[1] ?? this.ownedOrder[0];
  }

  public unlockWeapon(id: WeaponId, equipImmediately = false): void {
    if (id === 'ase') {
      if (equipImmediately) this.toggleAse(true);
      return;
    }
    this.grantWeapon(id, equipImmediately);
  }

  private grantWeapon(id: WeaponId, equipImmediately: boolean): void {
    const def = getWeaponDef(id);
    const existing = this.inventory.get(id);
    if (existing) {
      existing.ammoReserve = Math.min(
        def.maxReserve,
        existing.ammoReserve + def.magSize * 2
      );
    } else {
      this.inventory.set(id, {
        id,
        ammoInMag: def.magSize,
        ammoReserve: def.startingReserve,
      });
      this.ownedOrder.push(id);
      this.ownedOrder.sort(
        (a, b) => FIREARM_ORDER.indexOf(a) - FIREARM_ORDER.indexOf(b)
      );
    }

    if (equipImmediately) {
      this.switchToWeapon(id);
    }
  }

  private handleAmmoPickup(amount: number, weaponId?: WeaponId): void {
    if (weaponId && this.inventory.has(weaponId)) {
      const def = getWeaponDef(weaponId);
      const entry = this.inventory.get(weaponId)!;
      entry.ammoReserve = Math.min(
        def.maxReserve,
        entry.ammoReserve + Math.max(def.magSize, amount)
      );
    } else if (amount >= 100) {
      this.restockAllHumanWeapons();
    } else {
      const targetId =
        this.activeWeaponId === 'ase' ? this.previousFirearmId : this.activeWeaponId;
      for (const [id, entry] of this.inventory.entries()) {
        const def = getWeaponDef(id);
        const bonus =
          id === targetId
            ? Math.max(def.magSize * 2, amount)
            : Math.max(def.magSize, Math.round(amount * 0.5));
        entry.ammoReserve = Math.min(def.maxReserve, entry.ammoReserve + bonus);
      }
    }

    this.eventBus.emit('audio:play', { id: 'pickup_ammo', volume: 0.8 });
  }

  public restockAllHumanWeapons(): void {
    for (const [id, entry] of this.inventory.entries()) {
      const def = getWeaponDef(id);
      entry.ammoReserve = def.maxReserve;
    }
    this.grenades.addGrenades(this.grenades.getMaxCount());
  }

  private handleWeaponPickup(weaponId: WeaponId, amount: number): void {
    const alreadyOwned = this.inventory.has(weaponId);
    this.grantWeapon(weaponId, !alreadyOwned);
    if (alreadyOwned && amount > 0) {
      const def = getWeaponDef(weaponId);
      const entry = this.inventory.get(weaponId)!;
      entry.ammoReserve = Math.min(def.maxReserve, entry.ammoReserve + amount);
    }
    this.eventBus.emit('audio:play', { id: 'pickup_weapon', volume: 0.85 });
  }

  // --------------------------------------------------------------------------
  // Mouse & Keyboard Input
  // --------------------------------------------------------------------------

  private handleMouseDown(e: MouseEvent): void {
    if (!this.enabled) return;
    if (e.button === 0) {
      this.mouseFireHeld = true;
      this.mouseFireJustPressed = true;
    } else if (e.button === 2) {
      this.mouseAdsHeld = true;
      if (this.activeWeaponId === 'ase') {
        this.ase.triggerObjectiveGuidePulse();
      }
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.mouseFireHeld = false;
    } else if (e.button === 2) {
      this.mouseAdsHeld = false;
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.enabled || this.ownedOrder.length <= 1) return;
    if (Math.abs(e.deltaY) < 4) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.cycleWeapon(dir);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.enabled) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.toggleAse();
      return;
    }

    if (e.repeat) return;

    switch (e.code) {
      case 'KeyE':
        this.toggleAse();
        break;
      case 'KeyR':
        this.tryStartReload();
        break;
      case 'KeyG':
        this.tryThrowGrenade();
        break;
      case 'KeyV':
      case 'KeyF':
        this.tryMeleeBash();
        break;
      case 'KeyQ':
        this.quickSwapWeapon();
        break;
      case 'Digit1':
        this.switchToSlot(1);
        break;
      case 'Digit2':
        this.switchToSlot(2);
        break;
      case 'Digit3':
        this.switchToSlot(3);
        break;
      case 'Digit4':
        this.switchToSlot(4);
        break;
      case 'Digit5':
        this.toggleAse();
        break;
    }
  }

  // --------------------------------------------------------------------------
  // Weapon Switching & ASE Toggle
  // --------------------------------------------------------------------------

  private quickSwapWeapon(): void {
    if (this.activeWeaponId === 'ase') {
      this.switchToWeapon(this.previousFirearmId);
    } else if (
      this.previousFirearmId !== this.activeWeaponId &&
      this.inventory.has(this.previousFirearmId)
    ) {
      this.switchToWeapon(this.previousFirearmId);
    } else {
      this.cycleWeapon(1);
    }
  }

  private switchToSlot(slot: number): void {
    const candidates = this.ownedOrder.filter((id) => getWeaponDef(id).slot === slot);
    if (candidates.length === 0) return;
    if (candidates.length === 1) {
      this.switchToWeapon(candidates[0]);
      return;
    }
    const idx = candidates.indexOf(this.activeWeaponId);
    const next = candidates[(idx + 1) % candidates.length];
    this.switchToWeapon(next);
  }

  private cycleWeapon(direction: 1 | -1): void {
    if (this.ownedOrder.length === 0) return;
    const baseId =
      this.activeWeaponId === 'ase' ? this.previousFirearmId : this.activeWeaponId;
    const idx = Math.max(0, this.ownedOrder.indexOf(baseId));
    const nextIdx = (idx + direction + this.ownedOrder.length) % this.ownedOrder.length;
    this.switchToWeapon(this.ownedOrder[nextIdx]);
  }

  public switchToWeapon(id: WeaponId): boolean {
    if (id === 'ase') {
      this.toggleAse(true);
      return true;
    }
    if (!this.inventory.has(id)) return false;
    if (id === this.activeWeaponId && !this.ase.isActive()) return false;

    if (this.ase.isActive()) {
      this.ase.setActive(false);
    }

    if (this.activeWeaponId !== 'ase' && this.activeWeaponId !== id) {
      this.previousFirearmId = this.activeWeaponId;
    }

    this.activeWeaponId = id;
    this.cancelReload();
    this.burstRemaining = 0;
    this.burstBuffered = false;
    this.emptyAutoReloadTimer = -1;
    this.spreadBloom = 0;
    this.adsRawProgress = 0;
    this.adsProgress = 0;
    this.wasAdsWanted = false;

    this.switchDuration = WEAPON_GLOBAL_TUNING.switchDurationSec;
    this.switchTimer = this.switchDuration;

    this.ensureViewmodel(id);
    this.showOnlyViewmodel(id);

    this.eventBus.emit('weapon:switched', { weaponId: id });
    this.eventBus.emit('audio:play', { id: 'weapon_switch', volume: 0.72 });
    return true;
  }

  private toggleAse(forceState?: boolean): void {
    const targetActive = forceState !== undefined ? forceState : !this.ase.isActive();

    if (targetActive) {
      if (this.activeWeaponId !== 'ase') {
        this.previousFirearmId = this.activeWeaponId;
      }
      this.activeWeaponId = 'ase';
      this.cancelReload();
      this.burstRemaining = 0;
      this.burstBuffered = false;
      this.adsRawProgress = 0;
      this.adsProgress = 0;
      this.wasAdsWanted = false;
      this.switchDuration = ASE_TUNING.equipDurationSec;
      this.switchTimer = this.switchDuration;

      this.ensureViewmodel('ase');
      this.showOnlyViewmodel('ase');
      this.ase.setActive(true);
      this.eventBus.emit('weapon:switched', { weaponId: 'ase' });
    } else {
      this.ase.setActive(false);
      const restoreId = this.inventory.has(this.previousFirearmId)
        ? this.previousFirearmId
        : (this.ownedOrder[0] ?? 'usp45');
      this.activeWeaponId = restoreId;
      this.switchDuration = WEAPON_GLOBAL_TUNING.switchDurationSec;
      this.switchTimer = this.switchDuration;

      this.ensureViewmodel(restoreId);
      this.showOnlyViewmodel(restoreId);
      this.eventBus.emit('weapon:switched', { weaponId: restoreId });
      this.eventBus.emit('audio:play', { id: 'weapon_switch', volume: 0.65 });
    }
  }

  // --------------------------------------------------------------------------
  // Multi-Stage Reload, Grenade & Melee Actions
  // --------------------------------------------------------------------------

  private tryStartReload(): boolean {
    if (this.activeWeaponId === 'ase') return false;
    if (this.isReloading || this.switchTimer > 0 || this.meleeTimer > 0) return false;

    const def = getWeaponDef(this.activeWeaponId);
    const entry = this.inventory.get(this.activeWeaponId);
    if (!entry) return false;
    if (entry.ammoInMag >= def.magSize || entry.ammoReserve <= 0) return false;

    this.isReloading = true;
    this.reloadElapsed = 0;
    this.reloadDuration = def.reloadSeconds;
    this.reloadPhase = 'mag_out';
    this.reloadMagOutFired = false;
    this.reloadMagInFired = false;
    this.reloadBoltRackFired = false;
    this.burstRemaining = 0;
    this.burstBuffered = false;
    this.emptyAutoReloadTimer = -1;

    this.eventBus.emit('audio:play', { id: 'reload_start', volume: 0.72 });
    return true;
  }

  private cancelReload(): void {
    this.isReloading = false;
    this.reloadElapsed = 0;
    this.reloadPhase = 'none';
    this.reloadMagOutFired = false;
    this.reloadMagInFired = false;
    this.reloadBoltRackFired = false;
  }

  private updateReloadStages(): void {
    const p = clamp(this.reloadElapsed / Math.max(0.01, this.reloadDuration), 0, 1);

    if (p < WEAPON_GLOBAL_TUNING.reloadMagInAt) {
      this.reloadPhase = 'mag_out';
    } else if (p < WEAPON_GLOBAL_TUNING.reloadBoltRackAt) {
      this.reloadPhase = 'mag_in';
    } else {
      this.reloadPhase = 'bolt_rack';
    }

    if (!this.reloadMagOutFired && p >= WEAPON_GLOBAL_TUNING.reloadMagOutAt) {
      this.reloadMagOutFired = true;
      this.eventBus.emit('audio:play', { id: 'reload_mag_out', volume: 0.78 });
    }
    if (!this.reloadMagInFired && p >= WEAPON_GLOBAL_TUNING.reloadMagInAt) {
      this.reloadMagInFired = true;
      this.eventBus.emit('audio:play', { id: 'reload_mag_in', volume: 0.85 });
    }
    if (!this.reloadBoltRackFired && p >= WEAPON_GLOBAL_TUNING.reloadBoltRackAt) {
      this.reloadBoltRackFired = true;
      this.eventBus.emit('audio:play', { id: 'reload_bolt_rack', volume: 0.88 });
    }
  }

  private completeReload(): void {
    const def = getWeaponDef(this.activeWeaponId);
    const entry = this.inventory.get(this.activeWeaponId);
    this.cancelReload();
    if (!entry) return;

    const needed = def.magSize - entry.ammoInMag;
    const loaded = Math.min(needed, entry.ammoReserve);
    entry.ammoInMag += loaded;
    entry.ammoReserve -= loaded;

    this.eventBus.emit('weapon:reloaded', {
      weaponId: this.activeWeaponId,
      ammoInMag: entry.ammoInMag,
      ammoReserve: entry.ammoReserve,
    });

    this.eventBus.emit('audio:play', {
      id: def.audioReloadId,
      volume: 0.85,
    });
  }

  private tryThrowGrenade(): void {
    if (!this.grenades.canThrow()) return;
    this.player.cancelSprint(0.25);
    const aimRay = this.player.aim.getAimRay(40);
    const yaw = this.player.getYaw();
    const right: Vec3 = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
    const thrown = this.grenades.throwGrenade(
      this.player.getEyePosition(),
      fromVector3(aimRay.direction),
      right,
      this.player.getVelocity()
    );
    if (thrown) {
      this.viewRecoilPitch -= 0.14;
      this.viewRecoilZ -= 0.06;
    }
  }

  private tryMeleeBash(): void {
    if (this.meleeCooldown > 0) return;
    this.cancelReload();
    this.player.cancelSprint(0.25);
    this.burstRemaining = 0;
    this.burstBuffered = false;

    this.meleeTimer =
      MELEE_TUNING.windupSec + MELEE_TUNING.activeWindowSec + MELEE_TUNING.recoverySec;
    this.meleeCooldown = MELEE_TUNING.cooldownSec;
    this.meleeHitExecuted = false;

    this.viewmodels.get(this.activeWeaponId)?.handle?.triggerMelee();
    this.eventBus.emit('audio:play', { id: 'melee_swing', volume: 0.8 });
  }

  private executeMeleeHitCheck(): void {
    const aimRay = this.player.aim.getAimRay(MELEE_TUNING.rangeMeters);
    const origin = aimRay.origin;
    const forward = aimRay.direction.normalize();
    const minCos = Math.cos((MELEE_TUNING.arcHalfAngleDeg * Math.PI) / 180);

    let bestEnemy: {
      entityId: string;
      dist: number;
      point: Vector3;
      mesh: AbstractMesh;
    } | null = null;

    let bestCanister: {
      canisterId: string;
      dist: number;
      point: Vector3;
    } | null = null;

    const seenEntities = new Set<string>();
    for (const mesh of this.scene.meshes) {
      if (!mesh.isEnabled() || !mesh.isVisible) continue;
      if (mesh.name === 'playerCollider' || mesh.renderingGroupId === 1) continue;

      const meta = resolveMeshMetadata(mesh);
      if (!meta.entityId && !meta.canisterId && meta.hitboxZone !== 'canister') continue;

      const center = mesh.getBoundingInfo().boundingBox.centerWorld;
      const diff = center.subtract(origin);
      const dist = diff.length();
      if (dist > MELEE_TUNING.rangeMeters + 0.35 || dist < 0.05) continue;

      const dir = diff.scale(1 / dist);
      if (Vector3.Dot(forward, dir) < minCos) continue;

      if (meta.entityId) {
        if (
          seenEntities.has(meta.entityId) &&
          bestEnemy &&
          bestEnemy.entityId === meta.entityId &&
          dist >= bestEnemy.dist
        ) {
          continue;
        }
        seenEntities.add(meta.entityId);
        if (!bestEnemy || dist < bestEnemy.dist) {
          bestEnemy = { entityId: meta.entityId, dist, point: center.clone(), mesh };
        }
      } else {
        const canisterId = meta.canisterId ?? mesh.name;
        if (!bestCanister || dist < bestCanister.dist) {
          bestCanister = { canisterId, dist, point: center.clone() };
        }
      }
    }

    if (bestEnemy) {
      const enemyForward = bestEnemy.mesh.forward.clone();
      enemyForward.y = 0;
      const attackDirXZ = new Vector3(forward.x, 0, forward.z);
      let isBackstab = false;
      if (enemyForward.lengthSquared() > 0.01 && attackDirXZ.lengthSquared() > 0.01) {
        enemyForward.normalize();
        attackDirXZ.normalize();
        isBackstab = Vector3.Dot(enemyForward, attackDirXZ) > MELEE_TUNING.backstabDotThreshold;
      }

      const damage = isBackstab ? MELEE_TUNING.backstabDamage : MELEE_TUNING.damage;
      const hitPt = fromVector3(bestEnemy.point);

      this.eventBus.emit('combat:damage_enemy', {
        enemyId: bestEnemy.entityId,
        damage,
        hitPoint: hitPt,
        hitNormal: fromVector3(forward.scale(-1)),
        hitboxZone: 'torso',
        isHeadshot: isBackstab,
        source: 'melee',
      });

      this.eventBus.emit('weapon:melee', {
        origin: fromVector3(origin),
        direction: fromVector3(forward),
        hit: true,
        hitPoint: hitPt,
      });

      this.eventBus.emit('audio:play', { id: 'melee_hit', position: hitPt, volume: 0.95 });
      this.eventBus.emit('hud:hitmarker', { isHeadshot: isBackstab, killed: false });
      this.eventBus.emit('camera:shake', { intensity: 0.22, durationSec: 0.14 });
      return;
    }

    if (bestCanister) {
      const hitPt = fromVector3(bestCanister.point);
      this.eventBus.emit('combat:canister_damaged', {
        canisterId: bestCanister.canisterId,
        damage: MELEE_TUNING.canisterDamage,
        hitPoint: hitPt,
      });
      this.eventBus.emit('vfx:spawn', {
        type: 'spark_burst',
        position: hitPt,
        intensity: 1.0,
      });
      this.eventBus.emit('weapon:melee', {
        origin: fromVector3(origin),
        direction: fromVector3(forward),
        hit: true,
        hitPoint: hitPt,
      });
      this.eventBus.emit('audio:play', { id: 'melee_hit', position: hitPt, volume: 0.85 });
      return;
    }

    this.eventBus.emit('weapon:melee', {
      origin: fromVector3(origin),
      direction: fromVector3(forward),
      hit: false,
    });
  }

  // --------------------------------------------------------------------------
  // Frame Update (CoD ADS, Sprint-to-Fire, Gamepad, Reloads, Viewmodel Rig)
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    const safeDt = clamp(dt, 0.0001, 0.05);

    this.ballistics.update(safeDt);
    this.grenades.update(safeDt);

    if (!this.enabled) {
      this.mouseFireJustPressed = false;
      return;
    }

    // Consume latest Gamepad snapshot (polled by PlayerController.update)
    const gp = this.player.gamepad.getSnapshot();
    if (gp.reloadPressed) this.tryStartReload();
    if (gp.grenadePressed) this.tryThrowGrenade();
    if (gp.weaponNextPressed) this.cycleWeapon(1);
    if (gp.weaponSwapPressed) this.quickSwapWeapon();
    if (gp.aseTogglePressed) this.toggleAse();
    if (gp.meleePressed) this.tryMeleeBash();
    if (gp.adsPressed && this.activeWeaponId === 'ase') {
      this.ase.triggerObjectiveGuidePulse();
    }

    const fireHeld = this.mouseFireHeld || gp.fireHeld;
    const fireJustPressed = this.mouseFireJustPressed || gp.firePressed;
    const adsHeld = this.mouseAdsHeld || gp.adsHeld;

    // Timers
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - safeDt);
    if (this.switchTimer > 0) this.switchTimer = Math.max(0, this.switchTimer - safeDt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - safeDt);
    if (this.sprintToFireTimer > 0) {
      this.sprintToFireTimer = Math.max(0, this.sprintToFireTimer - safeDt);
    }
    this.timeSinceLastShot += safeDt;

    // Melee hit window
    if (this.meleeTimer > 0) {
      const totalMelee =
        MELEE_TUNING.windupSec + MELEE_TUNING.activeWindowSec + MELEE_TUNING.recoverySec;
      const elapsed = totalMelee - this.meleeTimer;
      if (!this.meleeHitExecuted && elapsed >= MELEE_TUNING.windupSec) {
        this.meleeHitExecuted = true;
        this.executeMeleeHitCheck();
      }
      this.meleeTimer = Math.max(0, this.meleeTimer - safeDt);
    }

    // Spread bloom recovery
    if (this.timeSinceLastShot >= WEAPON_GLOBAL_TUNING.spreadRecoveryDelaySec) {
      this.spreadBloom = Math.max(
        0,
        this.spreadBloom - WEAPON_GLOBAL_TUNING.spreadRecoveryRateRadPerSec * safeDt
      );
    }

    // True Iron-Sight / Optic ADS interpolation (0 -> 1 in 0.16s, cancels sprint immediately!)
    const def = getWeaponDef(this.activeWeaponId);
    const adsWanted =
      adsHeld &&
      this.activeWeaponId !== 'ase' &&
      !this.isReloading &&
      this.switchTimer <= 0 &&
      this.meleeTimer <= 0;

    if (adsWanted && !this.wasAdsWanted) {
      if (this.player.getSprintProgress() > 0.15) {
        this.player.cancelSprint(0.2);
      }
      this.eventBus.emit('audio:play', { id: 'ads_in', volume: 0.34 });
    } else if (!adsWanted && this.wasAdsWanted && this.adsRawProgress > 0.25) {
      this.eventBus.emit('audio:play', { id: 'ads_out', volume: 0.3 });
    }
    this.wasAdsWanted = adsWanted;

    if (adsWanted) {
      this.adsRawProgress = clamp(
        this.adsRawProgress + safeDt / WEAPON_GLOBAL_TUNING.adsEnterSec,
        0,
        1
      );
    } else {
      this.adsRawProgress = clamp(
        this.adsRawProgress - safeDt / WEAPON_GLOBAL_TUNING.adsExitSec,
        0,
        1
      );
    }
    this.adsProgress = easeOutCubic(this.adsRawProgress);

    this.player.setAdsActive(adsWanted);
    this.player.aim.setAdsProgress(this.adsProgress, def.adsFov);

    // ASE scanner update
    this.ase.update(safeDt, this.activeWeaponId === 'ase' && fireHeld);

    // Firearm logic (reload, sprint-to-fire, burst, trigger)
    if (this.activeWeaponId !== 'ase') {
      this.updateFirearmLogic(safeDt, def, fireHeld, fireJustPressed);
    }

    this.mouseFireJustPressed = false;

    // Animate first-person viewmodel
    this.updateViewmodelTransform(safeDt);
  }

  private computeCurrentSpread(): number {
    if (this.activeWeaponId === 'ase') return 0;
    const def = getWeaponDef(this.activeWeaponId);
    const hipTarget = def.hipSpread;
    const adsTarget = Math.min(
      def.adsSpread,
      def.hipSpread * WEAPON_GLOBAL_TUNING.adsSpreadReductionFactor
    );
    const base = hipTarget + (adsTarget - hipTarget) * this.adsProgress;

    let stanceMult = 1.0;
    if (!this.player.isGrounded() || this.player.getSprintProgress() > 0.45) {
      stanceMult = WEAPON_GLOBAL_TUNING.airSprintSpreadMultiplier;
    } else if (this.player.isCrouching()) {
      stanceMult = WEAPON_GLOBAL_TUNING.crouchSpreadMultiplier;
    } else if (this.player.getMovementSpeedRatio() > 0.15) {
      stanceMult = WEAPON_GLOBAL_TUNING.moveSpreadMultiplier;
    }
    // ADS significantly dampens movement spread penalty for crisp CoD ads accuracy
    const effectiveStanceMult = 1 + (stanceMult - 1) * (1 - this.adsProgress * 0.75);

    return clamp(base * effectiveStanceMult + this.spreadBloom * (1 - this.adsProgress * 0.45), 0, def.maxSpread);
  }

  private updateFirearmLogic(
    dt: number,
    def: ExtendedWeaponDef,
    fireHeld: boolean,
    fireJustPressed: boolean
  ): void {
    const entry = this.inventory.get(this.activeWeaponId);
    if (!entry) return;

    if (this.emptyAutoReloadTimer >= 0) {
      this.emptyAutoReloadTimer -= dt;
      if (this.emptyAutoReloadTimer <= 0) {
        this.emptyAutoReloadTimer = -1;
        this.tryStartReload();
      }
    }

    if (this.isReloading) {
      if (def.shellReloadInterruptible && fireJustPressed && entry.ammoInMag > 0) {
        this.cancelReload();
      } else {
        this.reloadElapsed += dt;
        this.updateReloadStages();
        if (this.reloadElapsed >= this.reloadDuration) {
          this.completeReload();
        }
        return;
      }
    }

    if (this.switchTimer > 0 || this.meleeTimer > 0) return;

    // Active 3-round SCAR burst
    if (this.burstRemaining > 0) {
      if (fireJustPressed && this.fireCooldown <= 0.08) {
        this.burstBuffered = true;
      }
      if (this.fireCooldown <= 0) {
        if (entry.ammoInMag > 0) {
          this.fireSingleRound(def, entry);
          this.burstRemaining -= 1;
          if (this.burstRemaining <= 0) {
            this.fireCooldown = def.burstDelaySec ?? 0.24;
          }
        } else {
          this.burstRemaining = 0;
          this.handleEmptyTrigger(entry);
        }
      }
      return;
    }

    // Trigger evaluation
    let wantsFire = false;
    if (def.fireMode === 'auto') {
      wantsFire = fireHeld;
    } else if (def.fireMode === 'burst') {
      wantsFire = fireJustPressed || this.burstBuffered;
    } else {
      wantsFire = fireJustPressed;
    }

    if (!wantsFire) return;

    // Fast CoD sprint-to-fire transition (0.14s) when firing out of tactical sprint
    const sprintProg = this.player.getSprintProgress();
    if (sprintProg > 0.25 && this.sprintToFireTimer <= 0) {
      this.player.cancelSprint(0.24);
      this.sprintToFireTimer = WEAPON_GLOBAL_TUNING.sprintToFireSec * sprintProg;
      return;
    }
    if (this.sprintToFireTimer > 0) {
      this.player.cancelSprint(0.2);
      return;
    }

    if (this.fireCooldown > 0) {
      if (def.fireMode === 'burst' && fireJustPressed && this.fireCooldown <= 0.08) {
        this.burstBuffered = true;
      }
      return;
    }

    this.burstBuffered = false;

    if (entry.ammoInMag <= 0) {
      this.handleEmptyTrigger(entry);
      return;
    }

    if (def.fireMode === 'burst') {
      const burstSize = def.burstCount ?? 3;
      this.fireSingleRound(def, entry);
      this.burstRemaining = Math.max(0, Math.min(burstSize - 1, entry.ammoInMag));
      if (this.burstRemaining === 0) {
        this.fireCooldown = def.burstDelaySec ?? 0.24;
      }
    } else {
      this.fireSingleRound(def, entry);
    }
  }

  private handleEmptyTrigger(entry: WeaponInventoryEntry): void {
    this.fireCooldown = 0.22;
    this.eventBus.emit('audio:play', { id: 'dry_fire', volume: 0.72 });
    if (entry.ammoReserve > 0 && this.emptyAutoReloadTimer < 0) {
      this.emptyAutoReloadTimer = WEAPON_GLOBAL_TUNING.autoReloadDelaySec;
    }
  }

  private fireSingleRound(def: ExtendedWeaponDef, entry: WeaponInventoryEntry): void {
    entry.ammoInMag -= 1;
    this.fireCooldown = 60 / Math.max(1, def.rpm);
    this.timeSinceLastShot = 0;
    this.emptyAutoReloadTimer = -1;
    this.player.cancelSprint(0.22);

    const spread = this.computeCurrentSpread();
    const aimRay = this.player.aim.getAimRay(def.range);
    const muzzleWorldPos = this.getActiveMuzzleWorldPosition();

    // Execute ballistics raycast(s)
    const results = this.ballistics.fireWeapon(def, aimRay, muzzleWorldPos, spread);
    const firstHit = results.find((r) => r.hit);

    // Apply spread bloom & punchy camera/viewmodel recoil
    this.spreadBloom = Math.min(def.maxSpread, this.spreadBloom + def.spreadPerShot);

    const recoilMult =
      1 - (1 - WEAPON_GLOBAL_TUNING.adsRecoilMultiplier) * Math.max(this.adsProgress, this.player.isCrouching() ? 0.8 : 0);
    const pitchKick = def.recoilPitch * recoilMult;
    const yawKick = (Math.random() * 2 - 1) * def.recoilYaw * recoilMult;
    this.player.aim.addRecoil(pitchKick, yawKick);

    this.viewRecoilZ = clamp(this.viewRecoilZ + 0.044 + pitchKick * 0.65, 0, 0.11);
    this.viewRecoilPitch = clamp(this.viewRecoilPitch + 0.085 + pitchKick * 1.9, 0, 0.28);
    this.viewmodels
      .get(this.activeWeaponId)
      ?.handle?.triggerRecoil(def.id === 'shotgun' || def.id === 'sniper' ? 1.25 : 1.0);

    // Muzzle flash + gunsmoke VFX
    this.eventBus.emit('vfx:spawn', {
      type: 'muzzle_flash',
      position: muzzleWorldPos,
      direction: fromVector3(aimRay.direction),
      color: def.tracerColor,
      intensity: def.id === 'shotgun' || def.id === 'sniper' ? 1.45 : 1.0,
    });

    this.eventBus.emit('vfx:spawn', {
      type: 'gunsmoke',
      position: muzzleWorldPos,
      direction: fromVector3(aimRay.direction),
      intensity: def.id === 'shotgun' ? 1.3 : 0.75,
    });

    // Brass / Shotgun shell ejection from ejectPortNode
    if (def.ejectsShells) {
      const ejectPos = this.getActiveEjectPortWorldPosition(muzzleWorldPos);
      const camRight = this.camera.getDirection(Vector3.Right()).normalize();
      const camUp = this.camera.getDirection(Vector3.Up()).normalize();
      const camBack = this.camera.getDirection(Vector3.Forward()).scale(-0.22);
      const ejectDir = camRight
        .scale(1.0 + Math.random() * 0.35)
        .add(camUp.scale(0.55 + Math.random() * 0.25))
        .add(camBack)
        .normalize();

      this.eventBus.emit('vfx:spawn', {
        type: 'shell_eject',
        position: ejectPos,
        direction: fromVector3(ejectDir),
        color: def.shellColor ?? '#D6B156',
        intensity: def.id === 'shotgun' ? 1.2 : 0.9,
      });
    }

    this.eventBus.emit('audio:play', {
      id: def.audioFireId,
      position: muzzleWorldPos,
      volume: 0.9,
      pitch: 0.96 + Math.random() * 0.08,
    });

    this.eventBus.emit('weapon:fired', {
      weaponId: def.id,
      origin: fromVector3(aimRay.origin),
      direction: fromVector3(aimRay.direction),
      hitPoint: firstHit?.hitPoint,
      ammoInMag: entry.ammoInMag,
    });
  }

  private getActiveMuzzleWorldPosition(): Vec3 {
    const vm = this.viewmodels.get(this.activeWeaponId);
    if (vm) {
      vm.muzzle.computeWorldMatrix(true);
      return fromVector3(vm.muzzle.getAbsolutePosition());
    }
    const forward = this.camera.getDirection(Vector3.Forward()).normalize();
    return fromVector3(this.camera.globalPosition.add(forward.scale(0.55)));
  }

  private getActiveEjectPortWorldPosition(fallbackMuzzle: Vec3): Vec3 {
    const vm = this.viewmodels.get(this.activeWeaponId);
    const ejectNode = vm?.handle?.ejectPortNode ?? vm?.ejectPort;
    if (ejectNode) {
      ejectNode.computeWorldMatrix(true);
      return fromVector3(ejectNode.getAbsolutePosition());
    }
    // Receiver-right offset behind muzzle
    const camRight = this.camera.getDirection(Vector3.Right()).normalize();
    const camForward = this.camera.getDirection(Vector3.Forward()).normalize();
    return {
      x: fallbackMuzzle.x + camRight.x * 0.05 - camForward.x * 0.22,
      y: fallbackMuzzle.y + camRight.y * 0.05 - camForward.y * 0.22 + 0.01,
      z: fallbackMuzzle.z + camRight.z * 0.05 - camForward.z * 0.22,
    };
  }

  // --------------------------------------------------------------------------
  // First-Person Viewmodel Rig & Procedural Fallback Builder
  // --------------------------------------------------------------------------

  private updateViewmodelTransform(dt: number): void {
    const adsAlpha = this.adsProgress;
    const sprintProg = this.player.getSprintProgress();
    const speedRatio = this.player.isGrounded() ? this.player.getMovementSpeedRatio() : 0;
    const strafeTilt = this.player.getStrafeInput();
    const landingJolt = this.player.getLandingJolt();
    const activeVm = this.viewmodels.get(this.activeWeaponId);

    // Switch dip
    let switchDropY = 0;
    let switchPitch = 0;
    if (this.switchTimer > 0 && this.switchDuration > 0) {
      const t = this.switchTimer / this.switchDuration;
      switchDropY = -0.22 * t * t;
      switchPitch = 0.45 * t;
    }

    // Mouse/Gamepad look lag sway
    const lookDelta = this.player.aim.getLookDelta();
    const swayAtten = 1 - adsAlpha * 0.86;
    const targetSwayX = clamp(-lookDelta.x * 0.00055, -0.032, 0.032) * swayAtten;
    const targetSwayY = clamp(lookDelta.y * 0.00045, -0.025, 0.025) * swayAtten;
    const swayLerp = 1 - Math.exp(-12 * dt);
    this.swayX += (targetSwayX - this.swayX) * swayLerp;
    this.swayY += (targetSwayY - this.swayY) * swayLerp;

    // Landing weapon jolt dip
    const joltDipY = -landingJolt * 0.028 * (1 - adsAlpha * 0.7);

    // Delegate articulated animation to @assets-vfx WeaponViewmodelHandle
    if (activeVm?.handle) {
      this.viewmodelAnchor.position.set(0, switchDropY + joltDipY, 0);
      this.viewmodelAnchor.rotation.set(
        switchPitch + landingJolt * 0.05 * (1 - adsAlpha * 0.7),
        0,
        -strafeTilt * 0.035 * (1 - adsAlpha * 0.85)
      );

      const aseHud = this.ase.getHudState();
      const aseIntensity =
        this.activeWeaponId === 'ase'
          ? aseHud.scanning
            ? 0.45 + aseHud.progress * 0.55
            : 0.15
          : 0;

      const animState: ExtendedWeaponAnimationState = {
        isMoving: speedRatio > 0.08,
        isSprinting: this.player.isSprinting(),
        isAds: adsAlpha > 0.5,
        adsProgress: adsAlpha,
        sprintProgress: sprintProg,
        moveSpeedRatio: speedRatio,
        swayX: -lookDelta.x * 0.05,
        swayY: lookDelta.y * 0.05,
        reloadProgress: this.isReloading
          ? clamp(this.reloadElapsed / Math.max(0.01, this.reloadDuration), 0, 1)
          : 0,
        reloadPhase: this.isReloading ? this.reloadPhase : 'none',
        strafeTilt,
        landingJolt,
        aseScanIntensity: aseIntensity,
      };
      activeVm.handle.update(dt, animState);
      return;
    }

    // Fallback procedural CoD viewmodel animation
    if (speedRatio > 0.05) {
      this.bobTime += dt * (9.2 + sprintProg * 4.5);
    }
    const walkX = Math.cos(this.bobTime) * (0.014 + sprintProg * 0.012) * speedRatio * swayAtten;
    const walkY = Math.abs(Math.sin(this.bobTime)) * -(0.013 + sprintProg * 0.01) * speedRatio * swayAtten;
    const idleX = Math.cos(performance.now() * 0.0014) * 0.0022 * swayAtten;
    const idleY = Math.sin(performance.now() * 0.0028) * 0.0028 * swayAtten;

    const recoilDecay = Math.exp(-16 * dt);
    this.viewRecoilZ *= recoilDecay;
    this.viewRecoilPitch *= recoilDecay;

    const targetPos =
      this.activeWeaponId === 'ase'
        ? VIEWMODEL_ASE_OFFSET.clone()
        : Vector3.Lerp(VIEWMODEL_HIP_OFFSET, VIEWMODEL_ADS_OFFSET, adsAlpha);

    // Multi-stage reload motion (mag_out -> mag_in -> bolt_rack)
    let reloadDropY = 0;
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadZ = 0;
    if (this.isReloading && this.reloadDuration > 0) {
      const p = clamp(this.reloadElapsed / this.reloadDuration, 0, 1);
      if (p < 0.45) {
        const t = easeOutCubic(p / 0.45);
        reloadDropY = -0.11 * t;
        reloadRoll = 0.56 * t;
        reloadPitch = 0.28 * t;
      } else if (p < 0.78) {
        const t = (p - 0.45) / 0.33;
        const slam = Math.sin(t * Math.PI) * 0.04;
        reloadDropY = -0.11 + 0.03 * t + slam;
        reloadRoll = 0.56 * (1 - t * 0.35);
        reloadPitch = 0.28 - 0.08 * t;
      } else {
        const t = (p - 0.78) / 0.22;
        const rack = Math.sin(t * Math.PI);
        reloadDropY = -0.08 * (1 - t);
        reloadRoll = 0.36 * (1 - t);
        reloadPitch = 0.2 * (1 - t) - rack * 0.1;
        reloadZ = -rack * 0.045;
      }
    }

    // Melee lunge arc
    let meleeZ = 0;
    let meleeX = 0;
    let meleeYaw = 0;
    let meleePitch = 0;
    if (this.meleeTimer > 0) {
      const total =
        MELEE_TUNING.windupSec + MELEE_TUNING.activeWindowSec + MELEE_TUNING.recoverySec;
      const elapsed = total - this.meleeTimer;
      if (elapsed < MELEE_TUNING.windupSec) {
        const t = elapsed / MELEE_TUNING.windupSec;
        meleeZ = -0.08 * t;
        meleeX = 0.08 * t;
      } else if (elapsed < MELEE_TUNING.windupSec + MELEE_TUNING.activeWindowSec) {
        const t = (elapsed - MELEE_TUNING.windupSec) / MELEE_TUNING.activeWindowSec;
        meleeZ = -0.08 + 0.34 * t;
        meleeX = 0.08 - 0.28 * t;
        meleeYaw = -0.65 * t;
        meleePitch = 0.18 * t;
      } else {
        const t =
          (elapsed - MELEE_TUNING.windupSec - MELEE_TUNING.activeWindowSec) /
          MELEE_TUNING.recoverySec;
        const ease = 1 - t;
        meleeZ = 0.26 * ease;
        meleeX = -0.2 * ease;
        meleeYaw = -0.65 * ease;
        meleePitch = 0.18 * ease;
      }
    }

    // CoD tactical sprint diagonal chest tuck
    const sprintFactor = !this.isReloading && this.meleeTimer <= 0 ? sprintProg * (1 - adsAlpha) : 0;

    this.viewmodelAnchor.position.set(
      targetPos.x + walkX + idleX + this.swayX + meleeX - sprintFactor * 0.09,
      targetPos.y + walkY + idleY + this.swayY + switchDropY + reloadDropY + joltDipY - sprintFactor * 0.055,
      targetPos.z - this.viewRecoilZ + reloadZ + meleeZ - sprintFactor * 0.04
    );

    this.viewmodelAnchor.rotation.set(
      -this.viewRecoilPitch + switchPitch + reloadPitch + meleePitch + sprintFactor * 0.18,
      meleeYaw - sprintFactor * 0.52,
      reloadRoll + sprintFactor * 0.36 - strafeTilt * 0.045 * (1 - adsAlpha * 0.85)
    );

    if (this.activeWeaponId === 'ase' && activeVm?.aseOrb) {
      const spinSpeed = this.ase.isScanning() ? 6.8 : 1.9;
      this.aseSpinAngle += dt * spinSpeed;
      activeVm.aseOrb.rotation.y = this.aseSpinAngle;
      activeVm.aseOrb.position.y = Math.sin(this.aseSpinAngle * 1.4) * 0.014;
      if (activeVm.aseRings && activeVm.aseRings.length >= 2) {
        activeVm.aseRings[0].rotation.x = this.aseSpinAngle * 1.3;
        activeVm.aseRings[1].rotation.z = -this.aseSpinAngle * 1.7;
      }
    }
  }

  private showOnlyViewmodel(activeId: WeaponId): void {
    for (const [id, vm] of this.viewmodels.entries()) {
      const visible = id === activeId;
      if (vm.handle) {
        vm.handle.setVisible(visible);
      } else {
        vm.root.setEnabled(visible);
      }
    }
  }

  private ensureViewmodel(id: WeaponId): BuiltViewmodel {
    const existing = this.viewmodels.get(id);
    if (existing) return existing;

    if (this.assets) {
      const handle = createWeaponViewmodel(
        this.scene,
        this.assets,
        id
      ) as ExtendedWeaponViewmodelHandle;
      handle.root.parent = this.viewmodelAnchor;
      this.prepareViewmodelHierarchy(handle.root);
      const built: BuiltViewmodel = {
        root: handle.root,
        muzzle: handle.muzzleNode,
        ejectPort: handle.ejectPortNode,
        handle,
      };
      this.viewmodels.set(id, built);
      return built;
    }

    const built = this.buildProceduralViewmodel(id);
    this.viewmodels.set(id, built);
    return built;
  }

  private prepareViewmodelHierarchy(root: TransformNode): void {
    const meta: MeshMetadata = { tag: 'viewmodel' };
    root.metadata = meta;
    for (const child of root.getChildMeshes(false)) {
      child.isPickable = false;
      child.checkCollisions = false;
      child.renderingGroupId = 1;
      child.metadata = meta;
    }
  }

  private makeMat(
    name: string,
    albedo: Color3,
    metallic: number,
    roughness: number,
    emissive?: Color3
  ): PBRMaterial {
    const mat = new PBRMaterial(name, this.scene);
    mat.albedoColor = albedo;
    mat.metallic = metallic;
    mat.roughness = roughness;
    if (emissive) mat.emissiveColor = emissive;
    this.ownMaterials.push(mat);
    return mat;
  }

  private buildProceduralViewmodel(id: WeaponId): BuiltViewmodel {
    const root = new TransformNode(`vm_${id}`, this.scene);
    root.parent = this.viewmodelAnchor;

    const gunmetal = this.makeMat(`vm_gunmetal_${id}`, new Color3(0.14, 0.16, 0.19), 0.78, 0.34);
    const polymer = this.makeMat(`vm_polymer_${id}`, new Color3(0.08, 0.09, 0.11), 0.18, 0.62);
    const chrome = this.makeMat(`vm_chrome_${id}`, new Color3(0.55, 0.58, 0.62), 0.88, 0.22);
    const tan = this.makeMat(`vm_tan_${id}`, new Color3(0.56, 0.49, 0.36), 0.22, 0.55);
    const cyanGlow = this.makeMat(
      `vm_cyan_${id}`,
      new Color3(0.15, 0.8, 1.0),
      0.3,
      0.2,
      new Color3(0.35, 1.8, 2.3)
    );
    const goldMat = this.makeMat(`vm_gold_${id}`, new Color3(0.76, 0.58, 0.22), 0.88, 0.24);

    const muzzle = new TransformNode(`muzzle_${id}`, this.scene);
    muzzle.parent = root;

    const ejectPort = new TransformNode(`eject_${id}`, this.scene);
    ejectPort.parent = root;
    ejectPort.position.set(0.038, 0.035, 0.08);

    if (id === 'ase') {
      const orbRoot = new TransformNode('aseOrbRoot', this.scene);
      orbRoot.parent = root;

      const core = MeshBuilder.CreateSphere('aseCore', { diameter: 0.13, segments: 18 }, this.scene);
      core.material = polymer;
      core.parent = orbRoot;

      const eye = MeshBuilder.CreateSphere('aseEye', { diameter: 0.075, segments: 14 }, this.scene);
      eye.position.set(0, 0, 0.048);
      eye.material = cyanGlow;
      eye.parent = orbRoot;

      const ring1 = MeshBuilder.CreateTorus(
        'aseRing1',
        { diameter: 0.18, thickness: 0.015, tessellation: 24 },
        this.scene
      );
      ring1.material = goldMat;
      ring1.parent = orbRoot;

      const ring2 = MeshBuilder.CreateTorus(
        'aseRing2',
        { diameter: 0.21, thickness: 0.012, tessellation: 24 },
        this.scene
      );
      ring2.rotation.y = Math.PI * 0.5;
      ring2.material = chrome;
      ring2.parent = orbRoot;

      muzzle.position.set(0, 0, 0.12);
      this.prepareViewmodelHierarchy(root);
      return { root, muzzle, ejectPort, aseOrb: orbRoot, aseRings: [ring1, ring2] };
    }

    if (id === 'usp45') {
      const slide = MeshBuilder.CreateBox('uspSlide', { width: 0.042, height: 0.044, depth: 0.25 }, this.scene);
      slide.position.set(0, 0.03, 0.06);
      slide.material = chrome;
      slide.parent = root;

      const frame = MeshBuilder.CreateBox('uspFrame', { width: 0.038, height: 0.032, depth: 0.23 }, this.scene);
      frame.position.set(0, -0.004, 0.05);
      frame.material = polymer;
      frame.parent = root;

      const grip = MeshBuilder.CreateBox('uspGrip', { width: 0.036, height: 0.12, depth: 0.055 }, this.scene);
      grip.position.set(0, -0.068, -0.035);
      grip.rotation.x = 0.24;
      grip.material = polymer;
      grip.parent = root;

      muzzle.position.set(0, 0.03, 0.2);
    } else if (id === 'mp5') {
      const body = MeshBuilder.CreateBox('mp5Body', { width: 0.054, height: 0.072, depth: 0.34 }, this.scene);
      body.position.set(0, 0.02, 0.08);
      body.material = gunmetal;
      body.parent = root;

      const barrel = MeshBuilder.CreateCylinder('mp5Barrel', { height: 0.14, diameter: 0.024 }, this.scene);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.024, 0.3);
      barrel.material = chrome;
      barrel.parent = root;

      const mag = MeshBuilder.CreateBox('mp5Mag', { width: 0.028, height: 0.16, depth: 0.04 }, this.scene);
      mag.position.set(0, -0.085, 0.14);
      mag.rotation.x = -0.18;
      mag.material = polymer;
      mag.parent = root;

      muzzle.position.set(0, 0.024, 0.38);
    } else if (id === 'scar') {
      const upper = MeshBuilder.CreateBox('scarUpper', { width: 0.06, height: 0.082, depth: 0.44 }, this.scene);
      upper.position.set(0, 0.02, 0.12);
      upper.material = tan;
      upper.parent = root;

      const barrel = MeshBuilder.CreateCylinder('scarBarrel', { height: 0.2, diameter: 0.022 }, this.scene);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.025, 0.42);
      barrel.material = gunmetal;
      barrel.parent = root;

      const scope = MeshBuilder.CreateCylinder('scarScope', { height: 0.15, diameter: 0.036 }, this.scene);
      scope.rotation.x = Math.PI * 0.5;
      scope.position.set(0, 0.084, 0.1);
      scope.material = gunmetal;
      scope.parent = root;

      muzzle.position.set(0, 0.025, 0.53);
    } else {
      const receiver = MeshBuilder.CreateBox(`${id}Body`, { width: 0.06, height: 0.075, depth: 0.4 }, this.scene);
      receiver.position.set(0, 0.015, 0.1);
      receiver.material = gunmetal;
      receiver.parent = root;

      const barrel = MeshBuilder.CreateCylinder(`${id}Barrel`, { height: 0.28, diameter: 0.028 }, this.scene);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.03, 0.42);
      barrel.material = chrome;
      barrel.parent = root;

      muzzle.position.set(0, 0.03, 0.56);
    }

    this.prepareViewmodelHierarchy(root);
    return { root, muzzle, ejectPort };
  }

  private disposeViewmodels(): void {
    for (const vm of this.viewmodels.values()) {
      if (vm.handle) {
        vm.handle.dispose();
      } else {
        vm.root.dispose(false, true);
      }
    }
    this.viewmodels.clear();
    for (const mat of this.ownMaterials) {
      mat.dispose();
    }
    this.ownMaterials.length = 0;
  }

  public dispose(): void {
    window.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('blur', this.onWindowBlurBound);

    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.ase.dispose();
    this.grenades.dispose();
    this.ballistics.dispose();
    this.disposeViewmodels();
    this.viewmodelAnchor.dispose();
  }
}
