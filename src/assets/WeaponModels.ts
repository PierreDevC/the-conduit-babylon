import {
  AbstractMesh,
  Color3,
  MeshBuilder,
  Node,
  PBRMaterial,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';
import { WeaponId } from '../core/types';
import { ProceduralTextureLibrary } from './ProceduralTextures';
import {
  defaultWeaponAnimPlayer,
  WeaponAnimClipName,
} from './WeaponAnimPlayer';

export type ReloadPhase = 'none' | 'mag_out' | 'mag_in' | 'bolt_rack';

export interface WeaponAnimationState {
  isMoving: boolean;
  isSprinting: boolean;
  isAds: boolean;
  moveSpeedRatio: number;
  swayX: number;
  swayY: number;
  reloadProgress: number; // 0 when not reloading, 0..1 while reloading
  aseScanIntensity?: number; // 0..1 when ASE scanning
  // Phase 2 Call of Duty weapon feel hooks
  adsProgress?: number; // 0..1 smooth iron-sight / optic alignment
  sprintProgress?: number; // 0..1 tactical low-ready chest tuck
  reloadPhase?: ReloadPhase;
  strafeTilt?: number; // -1..1 lateral banking roll
  landingJolt?: number; // 0..1 landing impact dip
  // Phase 4 1-to-1 Quantum3 ROM animation clip state (backward-compatible)
  animClip?: WeaponAnimClipName;
  animTime?: number;
  animDuration?: number;
  chargeProgress?: number; // 0..1 for Strike Rifle / Deatomizer charge visuals
}

export interface WeaponViewmodelHandle {
  readonly weaponId: WeaponId;
  readonly root: TransformNode;
  readonly muzzleNode: TransformNode;
  readonly ejectPortNode?: TransformNode;
  readonly meshes: AbstractMesh[];
  setVisible(visible: boolean): void;
  triggerRecoil(strength?: number): void;
  triggerMelee(): void;
  update(dt: number, state: WeaponAnimationState): void;
  dispose(): void;
}

interface RomWeaponManifestEntry {
  url: string;
  scale?: number;
  forwardYawRad?: number;
  triangles?: number;
  childNodes?: string[];
  bboxMin?: [number, number, number];
  bboxMax?: [number, number, number];
  sizeMeters?: [number, number, number];
}

interface RomWeaponManifest {
  version?: number;
  weapons?: Partial<Record<WeaponId, RomWeaponManifestEntry>>;
}

interface ViewmodelRigConfig {
  hipPosition: Vector3;
  adsPosition: Vector3;
  hipRotation: Vector3;
  sprintPositionOffset: Vector3;
  sprintRotation: Vector3;
  recoilKickZ: number;
  recoilPitch: number;
  slideKickZ: number;
  glbScale: number;
  glbForwardYaw: number;
  glbLocalOffset: Vector3;
  // Calibrated 1-to-1 Wii ROM extracted GLB mounting offsets (+Z forward, +Y up, bbox-centered)
  romScale: number;
  romForwardYaw: number;
  romLocalOffset: Vector3;
  romAdsPosition: Vector3;
  romMuzzleLocal: Vector3;
  romEjectLocal: Vector3;
  muzzleLocal: Vector3;
  ejectLocal: Vector3;
  twoHanded: boolean;
}

const DEG2RAD = Math.PI / 180;
const ROM_WEAPON_MANIFEST_URL = '/assets/extracted/models/weapons/manifest.json';

function isLocalhostRuntime(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

const romPreloadPromises = new WeakMap<AssetRegistry, Promise<RomWeaponManifest | null>>();
const romManifestCache = new WeakMap<AssetRegistry, RomWeaponManifest | null>();
const loadedRomWeaponKeys = new Set<WeaponId>();

export function getRomWeaponContainerKey(weaponId: WeaponId): string {
  return `weapon_rom_${weaponId}`;
}

/**
 * Localhost-only preloader for 1-to-1 extracted Wii ROM weapon `.glb`s.
 * On public hosts (Cloudflare Workers), returns null immediately with zero network requests and zero 404s.
 */
export function preloadRomWeapons(assets: AssetRegistry): Promise<RomWeaponManifest | null> {
  if (!isLocalhostRuntime()) {
    return Promise.resolve(null);
  }
  const existing = romPreloadPromises.get(assets);
  if (existing) return existing;

  const task = (async (): Promise<RomWeaponManifest | null> => {
    try {
      const resp = await fetch(ROM_WEAPON_MANIFEST_URL);
      if (!resp.ok) return null;
      const ctype = resp.headers.get('content-type') ?? '';
      if (!ctype.includes('json') && !ctype.includes('text/plain')) return null;

      const manifest = (await resp.json()) as RomWeaponManifest;
      if (!manifest?.weapons || typeof manifest.weapons !== 'object') return null;

      romManifestCache.set(assets, manifest);

      const entries = Object.entries(manifest.weapons) as Array<
        [WeaponId, RomWeaponManifestEntry | undefined]
      >;
      await Promise.all(
        entries.map(async ([wid, entry]) => {
          if (!entry?.url) return;
          try {
            await assets.loadModelContainer(getRomWeaponContainerKey(wid), entry.url);
            loadedRomWeaponKeys.add(wid);
          } catch {
            // Fall back cleanly to public GLB if an individual local ROM model fails
          }
        })
      );

      if (typeof window !== 'undefined') {
        (window as unknown as Record<string, unknown>).__CONDUIT_ROM_WEAPONS_LOADED__ =
          Array.from(loadedRomWeaponKeys);
      }
      return manifest;
    } catch {
      return null;
    }
  })();

  romPreloadPromises.set(assets, task);
  return task;
}

/**
 * Calibrated transforms aligning each firearm's iron sights / optic dead-center at screen (0,0)
 * when adsProgress === 1.0, for BOTH public CC0/MIT `.glb`s AND localhost 1-to-1 ROM `.glb`s.
 */
const RIG_CONFIGS: Record<WeaponId, ViewmodelRigConfig> = {
  usp45: {
    hipPosition: new Vector3(0.2, -0.2, 0.43),
    adsPosition: new Vector3(0.0, -0.095, 0.34),
    hipRotation: new Vector3(0.015, -0.04, 0),
    sprintPositionOffset: new Vector3(-0.08, -0.08, -0.05),
    sprintRotation: new Vector3(0.26, -0.42, 0.22),
    recoilKickZ: 0.042,
    recoilPitch: 0.22,
    slideKickZ: 0.0296,
    glbScale: 1.05,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.02, 0.02),
    romScale: 1.08,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, 0.015, 0.04),
    romAdsPosition: new Vector3(0.0, -0.092, 0.34),
    romMuzzleLocal: new Vector3(0, 0.055, 0.165),
    romEjectLocal: new Vector3(0.026, 0.055, 0.05),
    muzzleLocal: new Vector3(0, 0.048, 0.17),
    ejectLocal: new Vector3(0.028, 0.05, 0.04),
    twoHanded: false,
  },
  mp5: {
    hipPosition: new Vector3(0.22, -0.22, 0.48),
    adsPosition: new Vector3(0.0, -0.105, 0.35),
    hipRotation: new Vector3(0.01, -0.03, 0),
    sprintPositionOffset: new Vector3(-0.12, -0.07, -0.04),
    sprintRotation: new Vector3(0.14, -0.58, 0.24),
    recoilKickZ: 0.034,
    recoilPitch: 0.11,
    slideKickZ: 0.0642,
    glbScale: 0.92,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.02, 0.04),
    romScale: 0.95,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, -0.045, 0.08),
    romAdsPosition: new Vector3(0.0, -0.102, 0.36),
    romMuzzleLocal: new Vector3(0, 0.05, 0.275),
    romEjectLocal: new Vector3(0.034, 0.05, 0.09),
    muzzleLocal: new Vector3(0, 0.048, 0.26),
    ejectLocal: new Vector3(0.035, 0.055, 0.09),
    twoHanded: true,
  },
  scar: {
    hipPosition: new Vector3(0.24, -0.23, 0.52),
    adsPosition: new Vector3(0.0, -0.138, 0.34),
    hipRotation: new Vector3(0.01, -0.025, 0),
    sprintPositionOffset: new Vector3(-0.14, -0.08, -0.05),
    sprintRotation: new Vector3(0.15, -0.62, 0.26),
    recoilKickZ: 0.048,
    recoilPitch: 0.14,
    slideKickZ: 0.1096,
    glbScale: 0.85,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.0, 0.04),
    romScale: 0.84,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, -0.03, 0.06),
    romAdsPosition: new Vector3(0.0, -0.092, 0.32),
    romMuzzleLocal: new Vector3(0, 0.03, 0.43),
    romEjectLocal: new Vector3(0.038, 0.04, 0.12),
    muzzleLocal: new Vector3(0, 0.028, 0.44),
    ejectLocal: new Vector3(0.042, 0.045, 0.12),
    twoHanded: true,
  },
  shotgun: {
    hipPosition: new Vector3(0.24, -0.24, 0.52),
    adsPosition: new Vector3(0.0, -0.125, 0.36),
    hipRotation: new Vector3(0.015, -0.03, 0),
    sprintPositionOffset: new Vector3(-0.14, -0.08, -0.05),
    sprintRotation: new Vector3(0.16, -0.6, 0.24),
    recoilKickZ: 0.085,
    recoilPitch: 0.28,
    slideKickZ: 0.0773,
    glbScale: 0.92,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.02, 0.08),
    romScale: 0.86,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, -0.035, 0.08),
    romAdsPosition: new Vector3(0.0, -0.102, 0.35),
    romMuzzleLocal: new Vector3(0, 0.055, 0.47),
    romEjectLocal: new Vector3(0.04, 0.045, 0.14),
    muzzleLocal: new Vector3(0, 0.065, 0.38),
    ejectLocal: new Vector3(0.045, 0.055, 0.14),
    twoHanded: true,
  },
  sniper: {
    hipPosition: new Vector3(0.24, -0.23, 0.54),
    adsPosition: new Vector3(0.0, -0.115, 0.28),
    hipRotation: new Vector3(0.01, -0.02, 0),
    sprintPositionOffset: new Vector3(-0.15, -0.08, -0.05),
    sprintRotation: new Vector3(0.16, -0.64, 0.24),
    recoilKickZ: 0.075,
    recoilPitch: 0.22,
    slideKickZ: 0.045,
    glbScale: 0.88,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.015, 0.05),
    romScale: 0.78,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, -0.035, 0.08),
    romAdsPosition: new Vector3(0.0, -0.108, 0.3),
    romMuzzleLocal: new Vector3(0, 0.04, 0.52),
    romEjectLocal: new Vector3(0.04, 0.05, 0.12),
    muzzleLocal: new Vector3(0, 0.045, 0.54),
    ejectLocal: new Vector3(0.04, 0.05, 0.12),
    twoHanded: true,
  },
  deatomizer: {
    hipPosition: new Vector3(0.24, -0.22, 0.5),
    adsPosition: new Vector3(0.0, -0.11, 0.36),
    hipRotation: new Vector3(0.012, -0.025, 0),
    sprintPositionOffset: new Vector3(-0.13, -0.07, -0.05),
    sprintRotation: new Vector3(0.15, -0.56, 0.22),
    recoilKickZ: 0.042,
    recoilPitch: 0.12,
    slideKickZ: 0.057,
    glbScale: 1.45,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.0, 0.06),
    romScale: 0.94,
    romForwardYaw: 0,
    romLocalOffset: new Vector3(0, -0.02, 0.08),
    romAdsPosition: new Vector3(0.0, -0.092, 0.35),
    romMuzzleLocal: new Vector3(0, 0.045, 0.35),
    romEjectLocal: new Vector3(0.035, 0.05, 0.1),
    muzzleLocal: new Vector3(0, 0.075, 0.36),
    ejectLocal: new Vector3(0.04, 0.06, 0.12),
    twoHanded: true,
  },
  ase: {
    hipPosition: new Vector3(0.23, -0.18, 0.46),
    adsPosition: new Vector3(0.04, -0.13, 0.42),
    hipRotation: new Vector3(0, 0, 0),
    sprintPositionOffset: new Vector3(-0.04, -0.06, -0.04),
    sprintRotation: new Vector3(0.12, -0.2, 0.1),
    recoilKickZ: 0.02,
    recoilPitch: 0.05,
    slideKickZ: 0,
    glbScale: 1,
    glbForwardYaw: 0,
    glbLocalOffset: Vector3.Zero(),
    romScale: 1.15,
    romForwardYaw: 0,
    romLocalOffset: Vector3.Zero(),
    romAdsPosition: new Vector3(0.04, -0.13, 0.42),
    romMuzzleLocal: new Vector3(0, 0, 0.14),
    romEjectLocal: new Vector3(0.05, 0, 0.08),
    muzzleLocal: new Vector3(0, 0, 0.16),
    ejectLocal: new Vector3(0.05, 0, 0.08),
    twoHanded: false,
  },
};

function ensureWeaponMaterials(scene: Scene, assets: AssetRegistry) {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const polymer = lib.getMaterial('weapon_polymer');
  const steel = lib.getMaterial('weapon_steel');
  const gunmetal = lib.getMaterial('dark_gunmetal');
  const visorCyan = lib.getMaterial('visor_cyan');
  const visorAmber = lib.getMaterial('visor_amber');

  const chromeSlide = assets.getOrCreatePBR('conduit_usp_chrome_slide', (m) => {
    m.albedoColor = Color3.FromHexString('#C2CAD2');
    m.metallic = 0.92;
    m.roughness = 0.21;
    m.environmentIntensity = 1.35;
  });

  const matteBlackReceiver = assets.getOrCreatePBR('conduit_matte_black_metal', (m) => {
    m.albedoColor = Color3.FromHexString('#1E2228');
    m.metallic = 0.48;
    m.roughness = 0.44;
    m.environmentIntensity = 1.05;
  });

  const mp5SilverMag = assets.getOrCreatePBR('conduit_mp5_silver_mag', (m) => {
    m.albedoColor = Color3.FromHexString('#808994');
    m.metallic = 0.86;
    m.roughness = 0.28;
    m.environmentIntensity = 1.2;
  });

  const selectorRed = assets.getOrCreatePBR('conduit_selector_red', (m) => {
    m.albedoColor = Color3.FromHexString('#CC2E2E');
    m.emissiveColor = Color3.FromHexString('#400808');
    m.metallic = 0.1;
    m.roughness = 0.5;
  });

  const scarScopeLens = assets.getOrCreatePBR('conduit_scar_scope_lens', (m) => {
    m.albedoColor = Color3.FromHexString('#1E5242');
    m.emissiveColor = Color3.FromHexString('#163C38');
    m.emissiveIntensity = 0.9;
    m.metallic = 0.25;
    m.roughness = 0.06;
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 1.0;
    m.clearCoat.roughness = 0.05;
  });

  const shotgunShellRed = assets.getOrCreatePBR('conduit_spas_shell_red', (m) => {
    m.albedoColor = Color3.FromHexString('#B81D18');
    m.metallic = 0.2;
    m.roughness = 0.35;
  });

  const shotgunShellBrass = assets.getOrCreatePBR('conduit_spas_shell_brass', (m) => {
    m.albedoColor = Color3.FromHexString('#D8B44C');
    m.metallic = 0.94;
    m.roughness = 0.22;
  });

  const drudgeChitin = assets.getOrCreatePBR('conduit_drudge_chitin', (m) => {
    m.albedoColor = Color3.FromHexString('#302D24');
    m.metallic = 0.28;
    m.roughness = 0.44;
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 0.35;
    m.clearCoat.roughness = 0.32;
  });

  const moltenBioOrb = assets.getOrCreatePBR('conduit_molten_bio_orb', (m) => {
    m.albedoColor = Color3.FromHexString('#FF8818');
    m.emissiveColor = Color3.FromHexString('#FF6A10');
    m.emissiveIntensity = 2.6;
    m.metallic = 0.1;
    m.roughness = 0.18;
  });

  const trustBlueLed = assets.getOrCreatePBR('conduit_trust_blue_led', (m) => {
    m.albedoColor = Color3.FromHexString('#2588FF');
    m.emissiveColor = Color3.FromHexString('#22A4FF');
    m.emissiveIntensity = 2.2;
    m.metallic = 0.1;
    m.roughness = 0.15;
  });

  const trustOpticScreen = assets.getOrCreatePBR('conduit_trust_optic_screen', (m) => {
    m.albedoColor = Color3.FromHexString('#3CF2D0');
    m.emissiveColor = Color3.FromHexString('#28D8C8');
    m.emissiveIntensity = 1.6;
    m.metallic = 0.1;
    m.roughness = 0.12;
  });

  const aseTitaniumPetal = assets.getOrCreatePBR('conduit_ase_titanium_petal', (m) => {
    m.albedoColor = Color3.FromHexString('#545E68');
    m.metallic = 0.88;
    m.roughness = 0.26;
    m.environmentIntensity = 1.3;
  });

  const aseAmberIris = assets.getOrCreatePBR('conduit_ase_amber_iris', (m) => {
    m.albedoColor = Color3.FromHexString('#FFD466');
    m.emissiveColor = Color3.FromHexString('#FFA424');
    m.emissiveIntensity = 2.8;
    m.metallic = 0.15;
    m.roughness = 0.12;
  });

  const aseVioletVentral = assets.getOrCreatePBR('conduit_ase_violet_ventral', (m) => {
    m.albedoColor = Color3.FromHexString('#8B4DFF');
    m.emissiveColor = Color3.FromHexString('#7A3BFF');
    m.emissiveIntensity = 2.1;
    m.metallic = 0.2;
    m.roughness = 0.2;
  });

  const gloveMat = assets.getOrCreatePBR('viewmodel_tactical_glove', (m) => {
    m.albedoColor = new Color3(0.11, 0.12, 0.14);
    m.metallic = 0.08;
    m.roughness = 0.74;
  });

  const sleeveMat = assets.getOrCreatePBR('viewmodel_suit_sleeve', (m) => {
    m.albedoColor = new Color3(0.07, 0.08, 0.1);
    m.metallic = 0.06;
    m.roughness = 0.82;
  });

  const whiteSightDot = assets.getOrCreatePBR('conduit_sight_white_dot', (m) => {
    m.albedoColor = new Color3(0.96, 0.98, 1.0);
    m.emissiveColor = new Color3(0.8, 0.9, 1.0);
    m.emissiveIntensity = 1.2;
    m.metallic = 0.1;
    m.roughness = 0.2;
  });

  const ironSightGlow = assets.getOrCreatePBR('weapon_tritium_sight', (m) => {
    m.albedoColor = new Color3(0.2, 1.0, 0.45);
    m.emissiveColor = new Color3(0.25, 1.0, 0.48);
    m.emissiveIntensity = 1.9;
    m.metallic = 0.1;
    m.roughness = 0.2;
  });

  return {
    polymer,
    steel,
    gunmetal,
    visorCyan,
    visorAmber,
    chromeSlide,
    matteBlackReceiver,
    mp5SilverMag,
    selectorRed,
    scarScopeLens,
    shotgunShellRed,
    shotgunShellBrass,
    drudgeChitin,
    moltenBioOrb,
    trustBlueLed,
    trustOpticScreen,
    aseTitaniumPetal,
    aseAmberIris,
    aseVioletVentral,
    gloveMat,
    sleeveMat,
    whiteSightDot,
    ironSightGlow,
  };
}

function configureViewmodelMesh(mesh: AbstractMesh, parent?: TransformNode): AbstractMesh {
  if (parent) {
    mesh.parent = parent;
  }
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  mesh.renderingGroupId = 1;
  return mesh;
}

function addTacticalGlovedHands(
  scene: Scene,
  parent: TransformNode,
  mats: ReturnType<typeof ensureWeaponMaterials>,
  meshes: AbstractMesh[]
): void {
  const gripHand = configureViewmodelMesh(
    MeshBuilder.CreateBox('vm_rhand', { width: 0.044, height: 0.068, depth: 0.056 }, scene),
    parent
  );
  gripHand.position = new Vector3(0.0, -0.105, -0.055);
  gripHand.rotation.x = 0.22;
  gripHand.material = mats.gloveMat;
  meshes.push(gripHand);

  const rearWrist = configureViewmodelMesh(
    MeshBuilder.CreateBox('vm_rsleeve', { width: 0.054, height: 0.062, depth: 0.18 }, scene),
    parent
  );
  rearWrist.position = new Vector3(0.018, -0.148, -0.185);
  rearWrist.rotation = new Vector3(0.18, -0.08, 0);
  rearWrist.material = mats.sleeveMat;
  meshes.push(rearWrist);
}

function findNodeByNameIncludes(root: Node, patterns: string[]): TransformNode | null {
  const descendants = root.getDescendants(false);
  for (const pat of patterns) {
    const lower = pat.toLowerCase();
    for (const node of descendants) {
      if (node instanceof TransformNode && node.name.toLowerCase().includes(lower)) {
        return node;
      }
    }
  }
  return null;
}

function applyMaterialToSubtree(node: Node, material: PBRMaterial): void {
  if (node instanceof AbstractMesh) {
    node.material = material;
  }
  for (const m of node.getChildMeshes(false)) {
    m.material = material;
  }
}

export function createWeaponViewmodel(
  scene: Scene,
  assets: AssetRegistry,
  weaponId: WeaponId,
  parentCamera?: TransformNode
): WeaponViewmodelHandle {
  const mats = ensureWeaponMaterials(scene, assets);
  const cfg = RIG_CONFIGS[weaponId];

  const root = new TransformNode(`vm_root_${weaponId}`, scene);
  if (parentCamera) {
    root.parent = parentCamera;
  }
  root.position.copyFrom(cfg.hipPosition);
  root.rotation.copyFrom(cfg.hipRotation);

  const animPivot = new TransformNode(`vm_pivot_${weaponId}`, scene);
  animPivot.parent = root;

  const modelHost = new TransformNode(`vm_host_${weaponId}`, scene);
  modelHost.parent = animPivot;

  const muzzleNode = new TransformNode(`vm_muzzle_${weaponId}`, scene);
  muzzleNode.parent = animPivot;
  muzzleNode.position.copyFrom(cfg.muzzleLocal);

  const ejectPortNode = new TransformNode(`vm_eject_${weaponId}`, scene);
  ejectPortNode.parent = animPivot;
  ejectPortNode.position.copyFrom(cfg.ejectLocal);

  const meshes: AbstractMesh[] = [];
  let usingRomGlb = false;
  let activeAdsPosition = cfg.adsPosition.clone();

  let slideNode: TransformNode | null = null;
  let slideRestPos = Vector3.Zero();
  let slideKickDir = -1;
  let magNode: TransformNode | null = null;
  let magRestPos = Vector3.Zero();
  let magRestRot = Vector3.Zero();

  let spasShellNode: TransformNode | null = null;
  let spasShellRestPos = new Vector3(0, -0.055, 0.08);
  let strikeBioOrb: TransformNode | null = null;
  let strikeJawTop: TransformNode | null = null;
  let strikeJawBot: TransformNode | null = null;
  let deatRailUp: TransformNode | null = null;
  let deatRailDown: TransformNode | null = null;
  const deatRailRestUpY = 0.095;
  const deatRailRestDownY = 0.032;

  // ASE animated nodes (works for BOTH 1-to-1 ROM `ase.glb` AND public procedural 16-part ASE!)
  let aseCoreNode: AbstractMesh | null = null;
  let asePlateRotate: TransformNode | null = null;
  let asePopup01: TransformNode | null = null;
  let asePopup02: TransformNode | null = null;
  let asePopup01RestPos = Vector3.Zero();
  let asePopup02RestPos = Vector3.Zero();
  let aseBeamMesh: AbstractMesh | null = null;
  const asePetals: Array<{ node: TransformNode; restPos: Vector3; radialDir: Vector3 }> = [];
  const aseRings: TransformNode[] = [];

  let instantiatedRoot: TransformNode | null = null;
  let visible = true;
  let disposed = false;

  const clearCurrentVisuals = () => {
    for (const m of meshes) {
      if (!m.isDisposed()) {
        m.dispose(false, false);
      }
    }
    meshes.length = 0;
    if (instantiatedRoot) {
      instantiatedRoot.dispose(false, true);
      instantiatedRoot = null;
    }
    for (const child of modelHost.getChildren()) {
      child.dispose(false, true);
    }
    slideNode = null;
    magNode = null;
    spasShellNode = null;
    strikeBioOrb = null;
    strikeJawTop = null;
    strikeJawBot = null;
    deatRailUp = null;
    deatRailDown = null;
    aseCoreNode = null;
    asePlateRotate = null;
    asePopup01 = null;
    asePopup02 = null;
    aseBeamMesh = null;
    asePetals.length = 0;
    aseRings.length = 0;
  };

  /**
   * Mounts a 1-to-1 extracted Wii ROM `.glb` weapon (localhost only) preserving all real
   * embedded CMPR diffuse textures and binding every separated ROM part node (`Slide`, `Bolt`,
   * `Magazine`, `Pump`, `Shell`, `Jaw_Top`, `Jaw_Bot`, `Eye`, `Plate_01..05`, `Popup_01..02`).
   */
  const mountRomWeaponGlb = (): boolean => {
    const romKey = getRomWeaponContainerKey(weaponId);
    if (!assets.hasModelContainer(romKey)) return false;

    const entries = assets.instantiateModel(romKey, `vm_rom_${weaponId}`, {
      doNotInstantiate: true,
      cloneMaterials: false,
    });
    if (!entries || entries.rootNodes.length === 0) return false;

    clearCurrentVisuals();
    usingRomGlb = true;
    activeAdsPosition = cfg.romAdsPosition.clone();
    muzzleNode.position.copyFrom(cfg.romMuzzleLocal);
    ejectPortNode.position.copyFrom(cfg.romEjectLocal);

    const manifestEntry = romManifestCache.get(assets)?.weapons?.[weaponId];
    const wrapper = new TransformNode(`vm_rom_wrap_${weaponId}`, scene);
    wrapper.parent = modelHost;
    wrapper.position.copyFrom(cfg.romLocalOffset);
    wrapper.rotation.y = (manifestEntry?.forwardYawRad ?? 0) + cfg.romForwardYaw;
    wrapper.scaling.setAll((manifestEntry?.scale ?? 1.0) * cfg.romScale);
    instantiatedRoot = wrapper;

    for (const rn of entries.rootNodes) {
      rn.parent = wrapper;
    }

    const romMeshes = wrapper.getChildMeshes(false);
    for (const m of romMeshes) {
      configureViewmodelMesh(m);
      m.isVisible = visible;
      if (m.material instanceof PBRMaterial) {
        m.material.environmentIntensity = 1.18;
        m.material.backFaceCulling = false;
        if (weaponId === 'usp45' && m.name.toLowerCase().includes('slide')) {
          // Real Wii USP45 chrome sheen boost while keeping embedded diffuse texture!
          m.material.metallic = 0.86;
          m.material.roughness = 0.22;
        } else if (weaponId === 'ase') {
          m.material.metallic = 0.78;
          m.material.roughness = 0.28;
        } else if (weaponId === 'sniper' && m.name.toLowerCase().includes('eye')) {
          m.material.emissiveColor = Color3.FromHexString('#FF6A10');
          m.material.emissiveIntensity = 1.9;
        } else {
          m.material.metallic = Math.max(m.material.metallic ?? 0.35, 0.42);
          m.material.roughness = Math.min(m.material.roughness ?? 0.55, 0.45);
        }
      }
      meshes.push(m);
    }

    // Bind exact ROM child part nodes for 1-to-1 Quantum3 curve playback!
    // Remember: inside glTF __root__ (which has scale.z = -1, rotY = PI), local +Z is forward,
    // so backward blowback on Slide/Bolt/Pump is -Z in glTF local space.
    slideNode = findNodeByNameIncludes(wrapper, ['slide', 'bolt', 'pump']);
    if (slideNode) {
      slideRestPos = slideNode.position.clone();
      slideKickDir = -1;
    }

    magNode = findNodeByNameIncludes(wrapper, ['magazine']);
    if (magNode) {
      magRestPos = magNode.position.clone();
      magRestRot = magNode.rotation.clone();
    }

    if (weaponId === 'shotgun') {
      spasShellNode = findNodeByNameIncludes(wrapper, ['shell']);
      if (spasShellNode) {
        spasShellRestPos = spasShellNode.position.clone();
        for (const sm of spasShellNode.getChildMeshes(false)) {
          sm.isVisible = false;
        }
      }
    } else if (weaponId === 'sniper') {
      strikeBioOrb = findNodeByNameIncludes(wrapper, ['eye']);
      strikeJawTop = findNodeByNameIncludes(wrapper, ['jaw_top']);
      strikeJawBot = findNodeByNameIncludes(wrapper, ['jaw_bot']);
    } else if (weaponId === 'ase') {
      asePlateRotate = wrapper;
      for (let i = 1; i <= 5; i++) {
        const pNode = findNodeByNameIncludes(wrapper, [`plate_0${i}`]);
        if (pNode) {
          const rp = pNode.position.clone();
          const rad = rp.lengthSquared() > 1e-6 ? rp.clone().normalize() : new Vector3(Math.cos((i * Math.PI * 2) / 5), Math.sin((i * Math.PI * 2) / 5), 0);
          asePetals.push({ node: pNode, restPos: rp, radialDir: rad });
        }
      }
      asePopup01 = findNodeByNameIncludes(wrapper, ['popup_01']);
      if (asePopup01) asePopup01RestPos = asePopup01.position.clone();
      asePopup02 = findNodeByNameIncludes(wrapper, ['popup_02']);
      if (asePopup02) asePopup02RestPos = asePopup02.position.clone();

      // Add glowing amber-gold inner iris core + volumetric scan beam + violet ventral glow
      aseCoreNode = configureViewmodelMesh(
        MeshBuilder.CreateSphere('ase_rom_amber_core', { diameter: 0.068, segments: 18 }, scene),
        modelHost
      );
      aseCoreNode.material = mats.aseAmberIris;
      aseCoreNode.isVisible = visible;
      meshes.push(aseCoreNode);

      const beamMat = assets.getOrCreatePBR('ase_scan_beam_cone', (m) => {
        m.albedoColor = new Color3(0.42, 0.92, 1.0);
        m.emissiveColor = new Color3(0.55, 0.9, 1.0);
        m.emissiveIntensity = 1.65;
        m.alpha = 0.22;
        m.metallic = 0;
        m.roughness = 0.2;
        m.backFaceCulling = false;
      });
      aseBeamMesh = configureViewmodelMesh(
        MeshBuilder.CreateCylinder(
          'ase_rom_scan_cone',
          { diameterTop: 0.44, diameterBottom: 0.045, height: 0.88, tessellation: 18 },
          scene
        ),
        modelHost
      );
      aseBeamMesh.rotation.x = Math.PI / 2;
      aseBeamMesh.position = new Vector3(0, 0, 0.52);
      aseBeamMesh.material = beamMat;
      aseBeamMesh.visibility = 0.14;
      aseBeamMesh.isVisible = visible;
      meshes.push(aseBeamMesh);
    }

    if (weaponId !== 'ase') {
      addTacticalGlovedHands(scene, modelHost, mats, meshes);
    }
    return true;
  };

  /**
   * Mounts the public CC0/MIT `.glb` weapon (for Cloudflare production builds or fallback)
   * with authentic Conduit PBR styling and signature attachments.
   */
  const mountPublicFallbackWeapon = () => {
    clearCurrentVisuals();
    usingRomGlb = false;
    activeAdsPosition = cfg.adsPosition.clone();
    muzzleNode.position.copyFrom(cfg.muzzleLocal);
    ejectPortNode.position.copyFrom(cfg.ejectLocal);

    let usedGlb = false;
    if (weaponId !== 'ase' && assets.hasModelContainer(weaponId)) {
      const entries = assets.instantiateModel(weaponId, `vm_${weaponId}`, {
        doNotInstantiate: true,
        cloneMaterials: false,
      });
      if (entries && entries.rootNodes.length > 0) {
        usedGlb = true;
        const modelWrapper = new TransformNode(`vm_glb_wrap_${weaponId}`, scene);
        modelWrapper.parent = modelHost;
        modelWrapper.position.copyFrom(cfg.glbLocalOffset);
        modelWrapper.rotation.y = cfg.glbForwardYaw;
        modelWrapper.scaling.setAll(cfg.glbScale);
        instantiatedRoot = modelWrapper;

        for (const rn of entries.rootNodes) {
          rn.parent = modelWrapper;
        }

        const glbMeshes = modelWrapper.getChildMeshes(false);
        for (const m of glbMeshes) {
          configureViewmodelMesh(m);
          if (m.material instanceof PBRMaterial) {
            m.material.environmentIntensity = 1.15;
          }
          meshes.push(m);
        }

        slideNode = findNodeByNameIncludes(modelWrapper, ['slide', 'bolt']);
        if (slideNode) {
          slideRestPos = slideNode.position.clone();
          slideKickDir = cfg.glbForwardYaw > 1.5 ? 1 : -1;
        }

        magNode = findNodeByNameIncludes(modelWrapper, ['magazine', 'mag']);
        if (magNode) {
          magRestPos = magNode.position.clone();
          magRestRot = magNode.rotation.clone();
        }

        if (weaponId === 'usp45') {
          for (const m of glbMeshes) {
            const n = m.name.toLowerCase();
            if (n.includes('slide')) m.material = mats.chromeSlide;
            else if (n.includes('mag') || n.includes('trigger') || n.includes('hammer')) m.material = mats.gunmetal;
            else m.material = mats.polymer;
          }
          if (slideNode) applyMaterialToSubtree(slideNode, mats.chromeSlide);

          const barrelTip = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('usp_threaded_tip', { diameter: 0.015, height: 0.022, tessellation: 12 }, scene),
            modelHost
          );
          barrelTip.rotation.x = Math.PI / 2;
          barrelTip.position = new Vector3(0, 0.058, 0.16);
          barrelTip.material = mats.matteBlackReceiver;
          meshes.push(barrelTip);

          const rearDot = configureViewmodelMesh(
            MeshBuilder.CreateSphere('usp_rear_dot', { diameter: 0.004, segments: 8 }, scene),
            modelHost
          );
          rearDot.position = new Vector3(0, 0.088, -0.055);
          rearDot.material = mats.whiteSightDot;
          meshes.push(rearDot);

          const frontPip = configureViewmodelMesh(
            MeshBuilder.CreateSphere('usp_front_pip', { diameter: 0.0045, segments: 8 }, scene),
            modelHost
          );
          frontPip.position = new Vector3(0, 0.09, 0.13);
          frontPip.material = mats.ironSightGlow;
          meshes.push(frontPip);
        } else if (weaponId === 'mp5') {
          for (const m of glbMeshes) {
            const n = m.name.toLowerCase();
            if (n.includes('mag')) m.material = mats.mp5SilverMag;
            else if (n.includes('bolt')) m.material = mats.steel;
            else m.material = mats.matteBlackReceiver;
          }
          if (magNode) applyMaterialToSubtree(magNode, mats.mp5SilverMag);

          const selectorStrip = configureViewmodelMesh(
            MeshBuilder.CreateBox('mp5_selector_marking', { width: 0.048, height: 0.007, depth: 0.028 }, scene),
            modelHost
          );
          selectorStrip.position = new Vector3(0, -0.005, -0.015);
          selectorStrip.material = mats.selectorRed;
          meshes.push(selectorStrip);

          const frontRing = configureViewmodelMesh(
            MeshBuilder.CreateTorus('mp5_hood_ring', { diameter: 0.024, thickness: 0.0035, tessellation: 18 }, scene),
            modelHost
          );
          frontRing.position = new Vector3(0, 0.102, 0.21);
          frontRing.material = mats.matteBlackReceiver;
          meshes.push(frontRing);

          const frontPip = configureViewmodelMesh(
            MeshBuilder.CreateSphere('mp5_tritium', { diameter: 0.0042, segments: 8 }, scene),
            modelHost
          );
          frontPip.position = new Vector3(0, 0.1, 0.21);
          frontPip.material = mats.ironSightGlow;
          meshes.push(frontPip);
        } else if (weaponId === 'scar') {
          for (const m of glbMeshes) m.material = mats.matteBlackReceiver;

          const silverBarrel = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('scar_silver_barrel', { diameter: 0.021, height: 0.22, tessellation: 14 }, scene),
            modelHost
          );
          silverBarrel.rotation.x = Math.PI / 2;
          silverBarrel.position = new Vector3(0, 0.028, 0.34);
          silverBarrel.material = mats.chromeSlide;
          meshes.push(silverBarrel);

          const scopeTube = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('scar_aimpoint_40mm', { diameter: 0.046, height: 0.16, tessellation: 18 }, scene),
            modelHost
          );
          scopeTube.rotation.x = Math.PI / 2;
          scopeTube.position = new Vector3(0, 0.118, 0.04);
          scopeTube.material = mats.matteBlackReceiver;
          meshes.push(scopeTube);

          const scopeLens = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('scar_aimpoint_lens', { diameter: 0.039, height: 0.006, tessellation: 18 }, scene),
            modelHost
          );
          scopeLens.rotation.x = Math.PI / 2;
          scopeLens.position = new Vector3(0, 0.118, -0.041);
          scopeLens.material = mats.scarScopeLens;
          meshes.push(scopeLens);

          if (!slideNode) {
            slideNode = new TransformNode('scar_rom_bolt', scene);
            slideNode.parent = modelHost;
            slideRestPos = new Vector3(-0.036, 0.05, 0.14);
            slideNode.position.copyFrom(slideRestPos);
            slideKickDir = -1;
            const handle = configureViewmodelMesh(
              MeshBuilder.CreateCylinder('scar_bolt_handle', { diameter: 0.011, height: 0.032, tessellation: 10 }, scene),
              slideNode
            );
            handle.rotation.z = Math.PI / 2;
            handle.material = mats.chromeSlide;
            meshes.push(handle);
          }
          if (!magNode) {
            magNode = new TransformNode('scar_rom_mag', scene);
            magNode.parent = modelHost;
            magRestPos = new Vector3(0, -0.09, 0.09);
            magNode.position.copyFrom(magRestPos);
            const magMesh = configureViewmodelMesh(
              MeshBuilder.CreateBox('scar_stanag_mag', { width: 0.028, height: 0.13, depth: 0.058 }, scene),
              magNode
            );
            magMesh.rotation.x = -0.14;
            magMesh.material = mats.polymer;
            meshes.push(magMesh);
          }
        } else if (weaponId === 'shotgun') {
          for (const m of glbMeshes) m.material = mats.matteBlackReceiver;

          const heatshield = configureViewmodelMesh(
            MeshBuilder.CreateBox('spas_heatshield', { width: 0.046, height: 0.028, depth: 0.34 }, scene),
            modelHost
          );
          heatshield.position = new Vector3(0, 0.078, 0.21);
          heatshield.material = mats.gunmetal;
          meshes.push(heatshield);

          const chromeChoke = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('spas_chrome_choke', { diameter: 0.032, height: 0.048, tessellation: 16 }, scene),
            modelHost
          );
          chromeChoke.rotation.x = Math.PI / 2;
          chromeChoke.position = new Vector3(0, 0.064, 0.38);
          chromeChoke.material = mats.chromeSlide;
          meshes.push(chromeChoke);

          const frontBlade = configureViewmodelMesh(
            MeshBuilder.CreateBox('spas_front_blade', { width: 0.005, height: 0.018, depth: 0.014 }, scene),
            modelHost
          );
          frontBlade.position = new Vector3(0, 0.09, 0.37);
          frontBlade.material = mats.chromeSlide;
          meshes.push(frontBlade);

          slideNode = new TransformNode('spas_rom_pump', scene);
          slideNode.parent = modelHost;
          slideRestPos = new Vector3(0, 0.022, 0.23);
          slideNode.position.copyFrom(slideRestPos);
          slideKickDir = -1;

          const forend = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('spas_forend', { diameter: 0.054, height: 0.16, tessellation: 16 }, scene),
            slideNode
          );
          forend.rotation.x = Math.PI / 2;
          forend.material = mats.polymer;
          meshes.push(forend);

          spasShellNode = new TransformNode('spas_rom_shell', scene);
          spasShellNode.parent = modelHost;
          spasShellRestPos = new Vector3(0, -0.06, 0.07);
          spasShellNode.position.copyFrom(spasShellRestPos);

          const shellHull = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('spas_shell_hull', { diameter: 0.02, height: 0.048, tessellation: 12 }, scene),
            spasShellNode
          );
          shellHull.rotation.x = Math.PI / 2;
          shellHull.material = mats.shotgunShellRed;
          shellHull.isVisible = false;
          meshes.push(shellHull);

          const shellBrass = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('spas_shell_brass', { diameter: 0.021, height: 0.016, tessellation: 12 }, scene),
            spasShellNode
          );
          shellBrass.rotation.x = Math.PI / 2;
          shellBrass.position.z = -0.022;
          shellBrass.material = mats.shotgunShellBrass;
          shellBrass.isVisible = false;
          meshes.push(shellBrass);
        } else if (weaponId === 'sniper') {
          for (const m of glbMeshes) m.material = mats.drudgeChitin;

          const orb = configureViewmodelMesh(
            MeshBuilder.CreateSphere('strike_bio_orb', { diameter: 0.088, segments: 20 }, scene),
            modelHost
          );
          orb.position = new Vector3(0, 0.026, 0.14);
          orb.material = mats.moltenBioOrb;
          meshes.push(orb);
          strikeBioOrb = orb;

          strikeJawTop = new TransformNode('strike_jaw_top', scene);
          strikeJawTop.parent = modelHost;
          strikeJawTop.position = new Vector3(0, 0.062, 0.28);

          const topProng = configureViewmodelMesh(
            MeshBuilder.CreateBox('strike_top_prong', { width: 0.026, height: 0.018, depth: 0.24 }, scene),
            strikeJawTop
          );
          topProng.position.z = 0.1;
          topProng.material = mats.drudgeChitin;
          meshes.push(topProng);

          const topTendril = configureViewmodelMesh(
            MeshBuilder.CreateCylinder('strike_top_wire', { diameter: 0.006, height: 0.24, tessellation: 8 }, scene),
            strikeJawTop
          );
          topTendril.rotation.x = Math.PI / 2;
          topTendril.position = new Vector3(0, 0.012, 0.08);
          topTendril.material = mats.moltenBioOrb;
          meshes.push(topTendril);

          strikeJawBot = new TransformNode('strike_jaw_bot', scene);
          strikeJawBot.parent = modelHost;
          strikeJawBot.position = new Vector3(0, -0.006, 0.28);

          for (const sx of [-0.024, 0.024]) {
            const sideProng = configureViewmodelMesh(
              MeshBuilder.CreateBox(`strike_bot_prong_${sx}`, { width: 0.016, height: 0.016, depth: 0.22 }, scene),
              strikeJawBot
            );
            sideProng.position = new Vector3(sx, 0, 0.1);
            sideProng.material = mats.drudgeChitin;
            meshes.push(sideProng);

            const sideWire = configureViewmodelMesh(
              MeshBuilder.CreateCylinder(`strike_bot_wire_${sx}`, { diameter: 0.005, height: 0.22, tessellation: 8 }, scene),
              strikeJawBot
            );
            sideWire.rotation.x = Math.PI / 2;
            sideWire.position = new Vector3(sx, -0.008, 0.08);
            sideWire.material = mats.moltenBioOrb;
            meshes.push(sideWire);
          }
        } else if (weaponId === 'deatomizer') {
          for (const m of glbMeshes) m.material = mats.matteBlackReceiver;

          deatRailUp = new TransformNode('deat_bone_up', scene);
          deatRailUp.parent = modelHost;
          deatRailUp.position = new Vector3(0, deatRailRestUpY, 0.24);
          const upRail = configureViewmodelMesh(
            MeshBuilder.CreateBox('deat_rail_up', { width: 0.044, height: 0.012, depth: 0.22 }, scene),
            deatRailUp
          );
          upRail.material = mats.trustBlueLed;
          meshes.push(upRail);

          deatRailDown = new TransformNode('deat_bone_down', scene);
          deatRailDown.parent = modelHost;
          deatRailDown.position = new Vector3(0, deatRailRestDownY, 0.24);
          const downRail = configureViewmodelMesh(
            MeshBuilder.CreateBox('deat_rail_down', { width: 0.044, height: 0.01, depth: 0.2 }, scene),
            deatRailDown
          );
          downRail.material = mats.trustBlueLed;
          meshes.push(downRail);

          const rearHud = configureViewmodelMesh(
            MeshBuilder.CreatePlane('deat_rear_hud', { width: 0.038, height: 0.03 }, scene),
            modelHost
          );
          rearHud.position = new Vector3(0, 0.115, -0.04);
          rearHud.material = mats.trustOpticScreen;
          meshes.push(rearHud);

          if (!magNode) {
            magNode = new TransformNode('deat_power_cell', scene);
            magNode.parent = modelHost;
            magRestPos = new Vector3(0, -0.085, 0.14);
            magNode.position.copyFrom(magRestPos);
            const cell = configureViewmodelMesh(
              MeshBuilder.CreateBox('deat_cell_mesh', { width: 0.032, height: 0.14, depth: 0.046 }, scene),
              magNode
            );
            cell.rotation.x = 0.28;
            cell.material = mats.trustBlueLed;
            meshes.push(cell);
          }
        }

        addTacticalGlovedHands(scene, modelHost, mats, meshes);
      }
    }

    if (weaponId === 'ase') {
      aseCoreNode = configureViewmodelMesh(
        MeshBuilder.CreateSphere('ase_amber_iris_core', { diameter: 0.112, segments: 24 }, scene),
        modelHost
      );
      aseCoreNode.material = mats.aseAmberIris;
      meshes.push(aseCoreNode);

      asePlateRotate = new TransformNode('D_Plate_Rotate', scene);
      asePlateRotate.parent = modelHost;

      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5;
        const petalPivot = new TransformNode(`D_Plate_0${i + 1}`, scene);
        petalPivot.parent = asePlateRotate;
        petalPivot.rotation.z = angle;

        const petal = configureViewmodelMesh(
          MeshBuilder.CreateBox(`ase_petal_${i + 1}`, { width: 0.046, height: 0.072, depth: 0.022 }, scene),
          petalPivot
        );
        petal.position = new Vector3(0, 0.088, 0.022);
        petal.material = mats.aseTitaniumPetal;
        meshes.push(petal);

        const amberSeam = configureViewmodelMesh(
          MeshBuilder.CreateBox(`ase_petal_seam_${i + 1}`, { width: 0.012, height: 0.042, depth: 0.024 }, scene),
          petalPivot
        );
        amberSeam.position = new Vector3(0, 0.092, 0.023);
        amberSeam.material = mats.aseAmberIris;
        meshes.push(amberSeam);

        asePetals.push({
          node: petalPivot,
          restPos: Vector3.Zero(),
          radialDir: new Vector3(Math.cos(angle), Math.sin(angle), 0),
        });
      }

      asePopup01 = new TransformNode('D_popup_01', scene);
      asePopup01.parent = modelHost;
      asePopup01RestPos = Vector3.Zero();
      const lensRing1 = configureViewmodelMesh(
        MeshBuilder.CreateTorus('ase_popup_ring_1', { diameter: 0.118, thickness: 0.012, tessellation: 28 }, scene),
        asePopup01
      );
      lensRing1.rotation.x = Math.PI / 2;
      lensRing1.position.z = 0.052;
      lensRing1.material = mats.chromeSlide;
      meshes.push(lensRing1);

      asePopup02 = new TransformNode('D_popup_02', scene);
      asePopup02.parent = modelHost;
      asePopup02RestPos = Vector3.Zero();
      const lensRing2 = configureViewmodelMesh(
        MeshBuilder.CreateTorus('ase_popup_ring_2', { diameter: 0.082, thickness: 0.009, tessellation: 24 }, scene),
        asePopup02
      );
      lensRing2.rotation.x = Math.PI / 2;
      lensRing2.position.z = 0.078;
      lensRing2.material = mats.aseAmberIris;
      meshes.push(lensRing2);

      const ringConfigs = [
        { diameter: 0.172, thickness: 0.012, rot: new Vector3(0.45, 0.2, 0) },
        { diameter: 0.202, thickness: 0.01, rot: new Vector3(-0.55, 0.6, 0.3) },
      ];
      ringConfigs.forEach((rc, idx) => {
        const ringPivot = new TransformNode(`ase_gyro_${idx}`, scene);
        ringPivot.parent = modelHost;
        ringPivot.rotation.copyFrom(rc.rot);
        const torus = configureViewmodelMesh(
          MeshBuilder.CreateTorus(
            `ase_gyro_mesh_${idx}`,
            { diameter: rc.diameter, thickness: rc.thickness, tessellation: 28 },
            scene
          ),
          ringPivot
        );
        torus.material = idx === 0 ? mats.aseTitaniumPetal : mats.chromeSlide;
        meshes.push(torus);
        aseRings.push(ringPivot);
      });

      const sideProjector = configureViewmodelMesh(
        MeshBuilder.CreateCylinder('ase_side_emitter', { diameter: 0.036, height: 0.032, tessellation: 12 }, scene),
        modelHost
      );
      sideProjector.rotation.z = Math.PI / 2;
      sideProjector.position = new Vector3(-0.088, 0.008, 0.01);
      sideProjector.material = mats.aseTitaniumPetal;
      meshes.push(sideProjector);

      for (let d = 0; d < 3; d++) {
        const da = (d * Math.PI * 2) / 3;
        const dot = configureViewmodelMesh(
          MeshBuilder.CreateSphere(`ase_dot_${d}`, { diameter: 0.007, segments: 6 }, scene),
          modelHost
        );
        dot.position = new Vector3(-0.105, 0.008 + Math.sin(da) * 0.009, 0.01 + Math.cos(da) * 0.009);
        dot.material = mats.aseAmberIris;
        meshes.push(dot);
      }

      const ventralSocket = configureViewmodelMesh(
        MeshBuilder.CreateCylinder('ase_ventral_violet', { diameter: 0.056, height: 0.018, tessellation: 14 }, scene),
        modelHost
      );
      ventralSocket.position = new Vector3(0, -0.068, 0);
      ventralSocket.material = mats.aseVioletVentral;
      meshes.push(ventralSocket);

      const palm = configureViewmodelMesh(
        MeshBuilder.CreateBox('ase_palm', { width: 0.072, height: 0.022, depth: 0.086 }, scene),
        modelHost
      );
      palm.position = new Vector3(0, -0.145, -0.02);
      palm.rotation.x = 0.22;
      palm.material = mats.gloveMat;
      meshes.push(palm);

      const beamMat = assets.getOrCreatePBR('ase_scan_beam_cone', (m) => {
        m.albedoColor = new Color3(0.42, 0.92, 1.0);
        m.emissiveColor = new Color3(0.55, 0.9, 1.0);
        m.emissiveIntensity = 1.65;
        m.alpha = 0.22;
        m.metallic = 0;
        m.roughness = 0.2;
        m.backFaceCulling = false;
      });
      aseBeamMesh = configureViewmodelMesh(
        MeshBuilder.CreateCylinder(
          'ase_scan_cone',
          { diameterTop: 0.44, diameterBottom: 0.045, height: 0.88, tessellation: 18 },
          scene
        ),
        modelHost
      );
      aseBeamMesh.rotation.x = Math.PI / 2;
      aseBeamMesh.position = new Vector3(0, 0, 0.54);
      aseBeamMesh.material = beamMat;
      aseBeamMesh.visibility = 0.14;
      meshes.push(aseBeamMesh);
    } else if (!usedGlb) {
      const receiver = configureViewmodelMesh(
        MeshBuilder.CreateBox(`${weaponId}_fb_rec`, { width: 0.048, height: 0.064, depth: 0.36 }, scene),
        modelHost
      );
      receiver.position = new Vector3(0, 0.01, 0.08);
      receiver.material = mats.matteBlackReceiver;
      meshes.push(receiver);

      const barrel = configureViewmodelMesh(
        MeshBuilder.CreateCylinder(`${weaponId}_fb_brl`, { diameter: 0.022, height: 0.24, tessellation: 12 }, scene),
        modelHost
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position = new Vector3(0, 0.02, 0.34);
      barrel.material = mats.chromeSlide;
      meshes.push(barrel);

      slideNode = new TransformNode(`${weaponId}_fb_slide`, scene);
      slideNode.parent = modelHost;
      slideRestPos = new Vector3(0, 0.036, 0.08);
      slideNode.position.copyFrom(slideRestPos);
      const slideMesh = configureViewmodelMesh(
        MeshBuilder.CreateBox(`${weaponId}_fb_slidemesh`, { width: 0.042, height: 0.026, depth: 0.22 }, scene),
        slideNode
      );
      slideMesh.material = weaponId === 'usp45' ? mats.chromeSlide : mats.steel;
      meshes.push(slideMesh);

      magNode = new TransformNode(`${weaponId}_fb_mag`, scene);
      magNode.parent = modelHost;
      magRestPos = new Vector3(0, -0.095, 0.08);
      magNode.position.copyFrom(magRestPos);
      const magMesh = configureViewmodelMesh(
        MeshBuilder.CreateBox(`${weaponId}_fb_magmesh`, { width: 0.028, height: 0.13, depth: 0.048 }, scene),
        magNode
      );
      magMesh.material = mats.polymer;
      meshes.push(magMesh);

      addTacticalGlovedHands(scene, modelHost, mats, meshes);
    }
  };

  // Mount immediately: prefer already-loaded localhost 1-to-1 ROM `.glb`, otherwise mount public fallback
  // and hot-swap seamlessly as soon as localhost ROM `.glb` finishes loading (~25ms).
  if (!mountRomWeaponGlb()) {
    mountPublicFallbackWeapon();
    if (isLocalhostRuntime()) {
      void preloadRomWeapons(assets).then(() => {
        if (!disposed && !usingRomGlb) {
          mountRomWeaponGlb();
        }
      });
    }
  }

  // Runtime CoD + 1-to-1 Quantum3 ROM animation state
  let recoilAmount = 0;
  let shootClipTimer = -1;
  let meleeTimer = 0;
  let bobPhase = 0;
  let adsBlend = 0;
  let sprintBlend = 0;
  let strafeRoll = 0;
  let landingOffset = 0;
  let livingTime = 0;
  let swayOffsetX = 0;
  let swayOffsetY = 0;

  const setVisible = (v: boolean) => {
    visible = v;
    root.setEnabled(v);
    for (const m of meshes) {
      if (spasShellNode && (m === spasShellNode || m.parent === spasShellNode)) {
        m.isVisible = false;
      } else {
        m.isVisible = v;
      }
    }
  };

  const triggerRecoil = (strength = 1.0) => {
    recoilAmount = Math.min(1.65, recoilAmount + strength);
    shootClipTimer = 0;
  };

  const triggerMelee = () => {
    meleeTimer = defaultWeaponAnimPlayer.getClipDurationSec(weaponId, 'melee');
  };

  const setSpasShellVisible = (show: boolean) => {
    if (!spasShellNode) return;
    if (spasShellNode instanceof AbstractMesh) {
      spasShellNode.isVisible = show && visible;
    }
    for (const m of spasShellNode.getChildMeshes(false)) {
      m.isVisible = show && visible;
    }
  };

  const update = (dt: number, state: WeaponAnimationState) => {
    if (!visible || disposed) return;
    livingTime += dt;

    const clip: WeaponAnimClipName =
      state.animClip ??
      (state.reloadProgress > 0
        ? 'reload'
        : meleeTimer > 0
          ? 'melee'
          : shootClipTimer >= 0
            ? 'shoot'
            : 'idle');

    const isReloadClip =
      clip === 'reload' ||
      clip === 'reload_start' ||
      clip === 'reload_shell' ||
      clip === 'reload_end' ||
      state.reloadProgress > 0;
    const isEquipClip = clip === 'draw' || clip === 'holster';
    const isMeleeClip = clip === 'melee' || meleeTimer > 0;

    if (shootClipTimer >= 0) {
      const shootDur = defaultWeaponAnimPlayer.getClipDurationSec(weaponId, 'shoot');
      shootClipTimer += dt;
      if (shootClipTimer > shootDur) shootClipTimer = -1;
    }
    if (meleeTimer > 0 && state.animClip !== 'melee') {
      meleeTimer = Math.max(0, meleeTimer - dt);
    }

    const animDur = Math.max(
      0.05,
      state.animDuration ?? defaultWeaponAnimPlayer.getClipDurationSec(weaponId, clip)
    );
    const animTime =
      state.animTime !== undefined
        ? state.animTime
        : isReloadClip
          ? state.reloadProgress * animDur
          : clip === 'melee'
            ? Math.max(0, animDur - meleeTimer)
            : clip === 'shoot' && shootClipTimer >= 0
              ? shootClipTimer
              : livingTime % animDur;

    const romSample = defaultWeaponAnimPlayer.sampleClip(weaponId, clip, animTime, animDur);

    // 1. Smooth CoD ADS blend
    const adsTarget =
      isReloadClip || isEquipClip || isMeleeClip
        ? 0
        : state.adsProgress !== undefined
          ? Math.max(0, Math.min(1, state.adsProgress))
          : state.isAds
            ? 1
            : 0;
    adsBlend += (adsTarget - adsBlend) * Math.min(1, dt * 18);

    // 2. Smooth CoD tactical sprint blend
    const sprintTarget =
      isReloadClip || isEquipClip || isMeleeClip || adsBlend > 0.25
        ? 0
        : state.sprintProgress !== undefined
          ? Math.max(0, Math.min(1, state.sprintProgress))
          : state.isSprinting
            ? 1
            : 0;
    sprintBlend += (sprintTarget - sprintBlend) * Math.min(1, dt * 13);

    // 3. Mouse-turn inertia sway
    const swayScale = 0.026 * (1 - adsBlend * 0.85);
    swayOffsetX += (Math.max(-1, Math.min(1, state.swayX)) * swayScale - swayOffsetX) * Math.min(1, dt * 11);
    swayOffsetY += (Math.max(-1, Math.min(1, state.swayY)) * swayScale - swayOffsetY) * Math.min(1, dt * 11);

    // 4. Lateral strafe banking & landing impact dip
    const targetStrafe = (state.strafeTilt ?? 0) * (1 - adsBlend * 0.72) * 0.065;
    strafeRoll += (targetStrafe - strafeRoll) * Math.min(1, dt * 10);

    const targetLanding = (state.landingJolt ?? 0) * (1 - adsBlend * 0.5) * 0.045;
    landingOffset += (targetLanding - landingOffset) * Math.min(1, dt * 16);

    // 5. Figure-8 idle breathing & walk/sprint bob
    if (state.isMoving) {
      const freq = 8.4 + sprintBlend * 4.4;
      bobPhase += dt * freq * Math.max(0.35, state.moveSpeedRatio);
    } else {
      bobPhase += dt * 1.45;
    }
    const baseBob = state.isMoving
      ? (0.0085 + sprintBlend * 0.012) * (1 - adsBlend * 0.82)
      : 0.0018 * (1 - adsBlend * 0.6);
    const bobX = Math.cos(bobPhase) * baseBob;
    const bobY = Math.sin(bobPhase * 2) * baseBob * 0.65;

    // 6. Snappy recoil recovery
    recoilAmount = Math.max(0, recoilAmount - dt * 8.5);
    const adsRecoilDamp = 1 - adsBlend * 0.35;

    // 7. Draw / Holster weapon raise & lower choreography
    let equipOffsetY = 0;
    let equipPitch = 0;
    let equipRoll = 0;
    if (clip === 'draw') {
      const t = Math.max(0, Math.min(1, animTime / animDur));
      const raise = Math.pow(1 - Math.min(1, t / 0.55), 2);
      equipOffsetY = -0.22 * raise;
      equipPitch = -0.45 * raise;
      equipRoll = 0.25 * raise;
    } else if (clip === 'holster') {
      const t = Math.max(0, Math.min(1, animTime / animDur));
      const lower = t * t;
      equipOffsetY = -0.24 * lower;
      equipPitch = -0.5 * lower;
      equipRoll = 0.22 * lower;
    }

    // 8. Weapon-specific Melee choreography (including iconic USP45 MeleeFlip pistol twirl @ 0.533s!)
    let meleeX = 0;
    let meleeY = 0;
    let meleeZ = 0;
    let meleePitch = 0;
    let meleeYaw = 0;
    let meleeRoll = 0;
    if (isMeleeClip) {
      const t = Math.max(0, Math.min(1, animTime / animDur));
      if (weaponId === 'usp45') {
        if (t < 0.42) {
          const jab = Math.sin((t / 0.42) * Math.PI);
          meleeX = -0.14 * jab;
          meleeY = -0.05 * jab;
          meleeZ = 0.2 * jab;
          meleePitch = 0.55 * jab;
          meleeYaw = -0.42 * jab;
        } else if (t < 0.88) {
          const spinT = (t - 0.42) / 0.46;
          const spinEase = spinT * spinT * (3 - 2 * spinT);
          meleePitch = -Math.PI * 2 * spinEase;
          meleeY = 0.04 * Math.sin(spinT * Math.PI);
        }
      } else if (weaponId === 'scar') {
        const sweep = Math.sin(t * Math.PI);
        meleeX = -0.22 * sweep;
        meleeZ = 0.16 * sweep;
        meleeYaw = -0.85 * sweep;
        meleeRoll = 0.32 * sweep;
      } else if (weaponId === 'shotgun') {
        const bash = Math.sin(t * Math.PI);
        meleeX = -0.14 * bash;
        meleeZ = 0.24 * bash;
        meleeRoll = 0.95 * bash;
        meleeYaw = -0.35 * bash;
      } else {
        const jab = Math.sin(t * Math.PI);
        meleeX = -0.15 * jab;
        meleeZ = 0.22 * jab;
        meleeYaw = -0.58 * jab;
      }
    }

    // 9. Quantum3 1-to-1 Reload + Slide/Bolt/Pump + Magazine + SPAS-12 Shell Kinematics
    let reloadPitch = 0;
    let reloadYaw = 0;
    let reloadRoll = 0;
    let reloadDropY = 0;
    let slideTravelMeters = 0;
    let magDeltaX = 0;
    let magDeltaY = 0;
    let magDeltaZ = 0;
    let magRotZ = 0;
    let magRotX = 0;
    setSpasShellVisible(false);

    if (clip === 'shoot' || shootClipTimer >= 0) {
      const sTime = clip === 'shoot' ? animTime : shootClipTimer;
      const sDur = defaultWeaponAnimPlayer.getClipDurationSec(weaponId, 'shoot');
      const sSample = defaultWeaponAnimPlayer.sampleClip(weaponId, 'shoot', sTime, sDur);
      if (weaponId === 'usp45' && sSample.D_glock_slide) {
        slideTravelMeters = Math.max(slideTravelMeters, Math.abs(sSample.D_glock_slide.posDelta[1]));
      } else if (weaponId === 'shotgun' && sSample.D_slide) {
        slideTravelMeters = Math.max(slideTravelMeters, Math.abs(sSample.D_slide.posDelta[0]));
        const pumpEnv = Math.min(1, slideTravelMeters / 0.06);
        reloadRoll += 0.14 * pumpEnv;
      } else {
        slideTravelMeters = Math.max(slideTravelMeters, recoilAmount * cfg.slideKickZ);
      }
    }

    if (clip === 'draw') {
      const sBone = romSample.D_glock_slide ?? romSample.D_slide;
      if (sBone) {
        slideTravelMeters = Math.max(
          slideTravelMeters,
          Math.max(Math.abs(sBone.posDelta[0]), Math.abs(sBone.posDelta[1]))
        );
      }
    }

    if (isReloadClip) {
      const p = Math.max(0, Math.min(1, animTime / animDur));

      if (weaponId === 'shotgun') {
        if (clip === 'reload_start') {
          const ease = Math.sin(p * Math.PI * 0.5);
          reloadRoll = -0.68 * ease;
          reloadPitch = 0.22 * ease;
          reloadDropY = -0.04 * ease;
        } else if (clip === 'reload_shell') {
          reloadRoll = -0.68;
          reloadPitch = 0.22 + Math.sin(p * Math.PI) * 0.08;
          reloadDropY = -0.04;
          setSpasShellVisible(true);
          if (spasShellNode) {
            const shellTrack = romSample.D_Shell;
            if (shellTrack) {
              const upTravel = Math.max(0, shellTrack.posDelta[1]);
              spasShellNode.position.set(
                spasShellRestPos.x + shellTrack.posDelta[0] * 0.25,
                spasShellRestPos.y - 0.14 + upTravel * 0.9,
                spasShellRestPos.z + shellTrack.posDelta[2] * 0.4
              );
              spasShellNode.rotation.z = shellTrack.rotDeltaDeg[2] * DEG2RAD * 0.25;
            } else {
              spasShellNode.position.set(
                spasShellRestPos.x,
                spasShellRestPos.y - 0.14 * (1 - p),
                spasShellRestPos.z
              );
            }
          }
        } else if (clip === 'reload_end') {
          const ret = 1 - p;
          reloadRoll = -0.68 * ret;
          reloadPitch = 0.22 * ret;
          reloadDropY = -0.04 * ret;
          const pumpTrack = romSample.D_slide;
          slideTravelMeters = Math.max(
            slideTravelMeters,
            pumpTrack ? Math.abs(pumpTrack.posDelta[0]) : Math.sin(p * Math.PI) * 0.069
          );
        }
      } else if (weaponId === 'usp45') {
        const env = Math.sin(p * Math.PI);
        reloadRoll = 0.56 * env;
        reloadPitch = -0.2 * env;
        reloadDropY = -0.04 * env;
        const clipBone = romSample.D_glock_clip;
        if (clipBone) {
          magDeltaX = clipBone.posDelta[0] * 0.5;
          magDeltaY = clipBone.posDelta[2] * 0.42;
          magDeltaZ = clipBone.posDelta[1] * 0.4;
        }
        const slideBone = romSample.D_glock_slide;
        if (slideBone) slideTravelMeters = Math.max(slideTravelMeters, Math.abs(slideBone.posDelta[1]));
      } else if (weaponId === 'mp5') {
        const env = Math.sin(p * Math.PI);
        reloadRoll = 0.46 * env;
        reloadPitch = -0.18 * env;
        reloadYaw = -0.18 * env;
        reloadDropY = -0.035 * env;
        const slideBone = romSample.D_slide;
        if (slideBone) slideTravelMeters = Math.max(slideTravelMeters, Math.abs(slideBone.posDelta[0]));
        const clipBone = romSample.D_clip;
        if (clipBone) {
          magDeltaX = clipBone.posDelta[0] * 0.45;
          magDeltaY = clipBone.posDelta[2] * 0.48;
          magDeltaZ = clipBone.posDelta[1] * 0.4;
          const spinStart = 1.0 / 2.933;
          const spinEnd = 2.167 / 2.933;
          if (p >= spinStart && p <= spinEnd) {
            const st = (p - spinStart) / (spinEnd - spinStart);
            magRotX = -336.6 * DEG2RAD * st;
          } else {
            magRotZ = clipBone.rotDeltaDeg[2] * DEG2RAD * 0.4;
          }
        }
        const slapT = 2.367 / 2.933;
        if (Math.abs(p - slapT) < 0.06) {
          const slap = 1 - Math.abs(p - slapT) / 0.06;
          reloadRoll -= 0.16 * slap;
          reloadDropY -= 0.022 * slap;
        }
      } else if (weaponId === 'scar') {
        const env = Math.sin(p * Math.PI);
        reloadRoll = 0.42 * env;
        reloadPitch = -0.18 * env;
        reloadDropY = -0.035 * env;
        const slideBone = romSample.D_slide;
        if (slideBone) slideTravelMeters = Math.max(slideTravelMeters, Math.abs(slideBone.posDelta[1]));
        const clipBone = romSample.D_clip;
        if (clipBone) {
          magDeltaX = clipBone.posDelta[0] * 0.35;
          magDeltaY = clipBone.posDelta[2] * 0.35;
          magDeltaZ = clipBone.posDelta[1] * 0.3;
        }
      } else if (weaponId === 'deatomizer') {
        const env = Math.sin(p * Math.PI);
        reloadRoll = 0.44 * env;
        reloadPitch = -0.16 * env;
        reloadDropY = -0.03 * env;
        const clipBone = romSample.D_clip;
        if (clipBone) {
          magDeltaX = clipBone.posDelta[0] * 0.4;
          magDeltaY = clipBone.posDelta[2] * 0.42;
          magDeltaZ = clipBone.posDelta[1] * 0.35;
        }
        const slideBone = romSample.D_slide;
        if (slideBone) slideTravelMeters = Math.max(slideTravelMeters, Math.abs(slideBone.posDelta[1]));
      } else {
        const env = Math.sin(p * Math.PI);
        reloadRoll = 0.48 * env;
        reloadPitch = -0.22 * env;
        reloadDropY = -0.04 * env;
      }
    }

    if (magNode) {
      magNode.position.set(
        magRestPos.x + magDeltaX,
        magRestPos.y + magDeltaY,
        magRestPos.z + magDeltaZ
      );
      magNode.rotation.set(
        magRestRot.x + magRotX,
        magRestRot.y,
        magRestRot.z + magRotZ
      );
    }

    if (slideNode) {
      const kick = Math.max(slideTravelMeters, recoilAmount * cfg.slideKickZ * 0.85);
      slideNode.position.set(
        slideRestPos.x,
        slideRestPos.y,
        slideRestPos.z + slideKickDir * kick
      );
    }

    // 10. Living sci-fi kinematics (Strike Rifle orb/jaws, Deatomizer rails, ASE iris plates/popup rings)
    const charge = Math.max(0, Math.min(1, state.chargeProgress ?? 0));

    if (weaponId === 'sniper') {
      const breath = 1.0 + Math.sin(livingTime * 3.77) * 0.06 + charge * 0.24;
      if (strikeBioOrb) strikeBioOrb.scaling.setAll(breath);
      const jawOpen =
        (isReloadClip ? Math.sin(Math.min(1, animTime / animDur) * Math.PI) * 0.42 : 0) +
        charge * 0.26 +
        recoilAmount * 0.14;
      if (strikeJawTop) strikeJawTop.rotation.x = -jawOpen;
      if (strikeJawBot) strikeJawBot.rotation.x = jawOpen;
    }

    if (weaponId === 'deatomizer') {
      const split = recoilAmount * 0.014 + charge * 0.022 + (isReloadClip ? 0.012 : 0);
      if (deatRailUp) deatRailUp.position.y = deatRailRestUpY + split;
      if (deatRailDown) deatRailDown.position.y = deatRailRestDownY - split;
    }

    if (weaponId === 'ase') {
      const scan = Math.max(0, Math.min(1, state.aseScanIntensity ?? 0));
      const aseSpeed = 1.0 + scan * 3.8;
      const hoverBob = Math.sin(livingTime * 3.2) * 0.008;

      if (aseCoreNode) {
        const pulse = 1.0 + Math.sin(livingTime * (5.5 + scan * 7)) * (0.05 + scan * 0.1);
        aseCoreNode.scaling.setAll(pulse);
        aseCoreNode.position.y = hoverBob;
      }

      if (asePlateRotate) {
        asePlateRotate.rotation.z += dt * (0.55 * aseSpeed);
        asePlateRotate.position.y = hoverBob;
      }

      // Flare the 5 radial iris plates cleanly outward (supports both ROM pivoted plates & fallback)
      for (let i = 0; i < asePetals.length; i++) {
        const p = asePetals[i];
        if (usingRomGlb) {
          const flare = 0.008 + scan * 0.022;
          p.node.position.set(
            p.restPos.x + p.radialDir.x * flare,
            p.restPos.y + p.radialDir.y * flare,
            p.restPos.z + p.radialDir.z * flare * 0.5
          );
        } else {
          p.node.rotation.x = -(0.22 + scan * 0.48);
        }
      }

      const popupSample = defaultWeaponAnimPlayer.sampleAsePopupCurve((livingTime * 0.12) % 1);
      if (asePopup01) {
        asePopup01.position.set(
          asePopup01RestPos.x + popupSample.popup1[0] * 0.4,
          asePopup01RestPos.y + (usingRomGlb ? 0 : hoverBob) + popupSample.popup1[1] * 0.4,
          asePopup01RestPos.z + scan * 0.024 + Math.abs(popupSample.popup1[2])
        );
      }
      if (asePopup02) {
        asePopup02.position.set(
          asePopup02RestPos.x + popupSample.popup2[0] * 0.4,
          asePopup02RestPos.y + (usingRomGlb ? 0 : hoverBob) + popupSample.popup2[1] * 0.4,
          asePopup02RestPos.z + scan * 0.04 + Math.abs(popupSample.popup2[2])
        );
      }

      if (aseRings[0]) {
        aseRings[0].rotation.x += dt * (1.1 * aseSpeed);
        aseRings[0].rotation.y += dt * (0.85 * aseSpeed);
      }
      if (aseRings[1]) {
        aseRings[1].rotation.y -= dt * (1.35 * aseSpeed);
        aseRings[1].rotation.z += dt * (0.95 * aseSpeed);
      }

      if (aseBeamMesh) {
        const beamVis = 0.14 + scan * 0.62 + Math.sin(livingTime * 9) * 0.04;
        aseBeamMesh.visibility = Math.max(0.1, Math.min(0.84, beamVis));
        const beamLen = 0.72 + scan * 0.88;
        aseBeamMesh.scaling.set(0.85 + scan * 0.58, beamLen, 0.85 + scan * 0.58);
        aseBeamMesh.position.z = 0.12 + beamLen * 0.44;
      }
    }

    // 11. Combine Hip -> ADS -> Sprint -> Draw/Holster -> Recoil -> Reload -> Melee transforms
    const basePos = Vector3.Lerp(cfg.hipPosition, activeAdsPosition, adsBlend);
    root.position.set(
      basePos.x + cfg.sprintPositionOffset.x * sprintBlend + bobX - swayOffsetX + meleeX,
      basePos.y +
        cfg.sprintPositionOffset.y * sprintBlend -
        bobY -
        swayOffsetY -
        landingOffset +
        reloadDropY +
        equipOffsetY +
        meleeY,
      basePos.z +
        cfg.sprintPositionOffset.z * sprintBlend -
        recoilAmount * cfg.recoilKickZ * adsRecoilDamp +
        meleeZ
    );

    const restRotFactor = 1 - adsBlend;
    animPivot.rotation.set(
      cfg.hipRotation.x * restRotFactor +
        cfg.sprintRotation.x * sprintBlend -
        recoilAmount * cfg.recoilPitch * adsRecoilDamp +
        reloadPitch +
        equipPitch +
        meleePitch,
      cfg.hipRotation.y * restRotFactor +
        cfg.sprintRotation.y * sprintBlend +
        reloadYaw +
        meleeYaw,
      cfg.sprintRotation.z * sprintBlend + reloadRoll + equipRoll + meleeRoll - strafeRoll
    );
  };

  const dispose = () => {
    disposed = true;
    clearCurrentVisuals();
    root.dispose(false, true);
  };

  return {
    weaponId,
    root,
    muzzleNode,
    ejectPortNode,
    meshes,
    setVisible,
    triggerRecoil,
    triggerMelee,
    update,
    dispose,
  };
}

export function registerWeaponViewmodelFactories(assets: AssetRegistry): void {
  const weapons: WeaponId[] = ['usp45', 'mp5', 'scar', 'shotgun', 'sniper', 'deatomizer', 'ase'];
  for (const weaponId of weapons) {
    assets.registerMeshFactory(`viewmodel_${weaponId}`, (scene, _name) => {
      return createWeaponViewmodel(scene, assets, weaponId).root;
    });
  }
}
