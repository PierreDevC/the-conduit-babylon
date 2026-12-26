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
  muzzleLocal: Vector3;
  ejectLocal: Vector3;
  twoHanded: boolean;
}

/**
 * Calibrated transforms aligning each downloaded GLB firearm's iron sights / optic
 * dead-center at screen (0,0) when adsProgress === 1.0, and sleek CoD low-ready when sprinting.
 */
const RIG_CONFIGS: Record<WeaponId, ViewmodelRigConfig> = {
  usp45: {
    hipPosition: new Vector3(0.21, -0.21, 0.44),
    adsPosition: new Vector3(0.0, -0.095, 0.34),
    hipRotation: new Vector3(0.015, -0.04, 0),
    sprintPositionOffset: new Vector3(-0.08, -0.08, -0.05),
    sprintRotation: new Vector3(0.26, -0.42, 0.22),
    recoilKickZ: 0.055,
    recoilPitch: 0.24,
    slideKickZ: 0.042,
    glbScale: 1.05,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.02, 0.02),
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
    recoilKickZ: 0.038,
    recoilPitch: 0.11,
    slideKickZ: 0.032,
    glbScale: 0.92,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.02, 0.04),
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
    recoilKickZ: 0.055,
    recoilPitch: 0.14,
    slideKickZ: 0.035,
    glbScale: 0.85,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.0, 0.04),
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
    recoilKickZ: 0.11,
    recoilPitch: 0.28,
    slideKickZ: 0.075,
    glbScale: 0.92,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.02, 0.08),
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
    recoilKickZ: 0.1,
    recoilPitch: 0.24,
    slideKickZ: 0.055,
    glbScale: 0.88,
    glbForwardYaw: Math.PI,
    glbLocalOffset: new Vector3(0, 0.015, 0.05),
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
    recoilKickZ: 0.05,
    recoilPitch: 0.12,
    slideKickZ: 0.025,
    glbScale: 1.45,
    glbForwardYaw: 0,
    glbLocalOffset: new Vector3(0, 0.0, 0.06),
    muzzleLocal: new Vector3(0, 0.075, 0.36),
    ejectLocal: new Vector3(0.04, 0.06, 0.12),
    twoHanded: true,
  },
  ase: {
    hipPosition: new Vector3(0.24, -0.19, 0.48),
    adsPosition: new Vector3(0.04, -0.14, 0.44),
    hipRotation: new Vector3(0, 0, 0),
    sprintPositionOffset: new Vector3(-0.04, -0.06, -0.04),
    sprintRotation: new Vector3(0.12, -0.2, 0.1),
    recoilKickZ: 0.02,
    recoilPitch: 0.05,
    slideKickZ: 0,
    glbScale: 1,
    glbForwardYaw: 0,
    glbLocalOffset: Vector3.Zero(),
    muzzleLocal: new Vector3(0, 0, 0.14),
    ejectLocal: new Vector3(0.05, 0, 0.08),
    twoHanded: false,
  },
};

function ensureWeaponMaterials(scene: Scene, assets: AssetRegistry) {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const polymer = lib.getMaterial('weapon_polymer');
  const steel = lib.getMaterial('weapon_steel');
  const gunmetal = lib.getMaterial('dark_gunmetal');
  const tan = lib.getMaterial('weapon_tan');
  const aseCore = lib.getMaterial('ase_energy_core');
  const visorCyan = lib.getMaterial('visor_cyan');
  const visorAmber = lib.getMaterial('visor_amber');

  const gloveMat = assets.getOrCreatePBR('viewmodel_tactical_glove', (m) => {
    m.albedoColor = new Color3(0.13, 0.14, 0.16);
    m.metallic = 0.08;
    m.roughness = 0.68;
  });

  const sleeveMat = assets.getOrCreatePBR('viewmodel_suit_sleeve', (m) => {
    m.albedoColor = new Color3(0.08, 0.09, 0.11);
    m.metallic = 0.06;
    m.roughness = 0.78;
  });

  const cuffMat = assets.getOrCreatePBR('viewmodel_shirt_cuff', (m) => {
    m.albedoColor = new Color3(0.86, 0.89, 0.93);
    m.metallic = 0.02;
    m.roughness = 0.74;
  });

  const bronzeMat = assets.getOrCreatePBR('ase_bronze_shell', (m) => {
    m.albedoColor = new Color3(0.54, 0.44, 0.3);
    m.metallic = 0.92;
    m.roughness = 0.22;
    m.environmentIntensity = 1.3;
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
    tan,
    aseCore,
    visorCyan,
    visorAmber,
    gloveMat,
    sleeveMat,
    cuffMat,
    bronzeMat,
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
  meshes: AbstractMesh[],
  _twoHanded: boolean
): void {
  // Compact, dark matte tactical glove tucked cleanly beneath the pistol grip
  // so zero bulky primitive cylinders ever protrude beside the GLB receiver or ADS sights.
  const gripHand = configureViewmodelMesh(
    MeshBuilder.CreateBox(
      'vm_rhand',
      { width: 0.044, height: 0.068, depth: 0.056 },
      scene
    ),
    parent
  );
  gripHand.position = new Vector3(0.0, -0.105, -0.055);
  gripHand.rotation.x = 0.22;
  gripHand.material = mats.gloveMat;
  meshes.push(gripHand);

  const rearWrist = configureViewmodelMesh(
    MeshBuilder.CreateBox(
      'vm_rsleeve',
      { width: 0.054, height: 0.062, depth: 0.18 },
      scene
    ),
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

  const muzzleNode = new TransformNode(`vm_muzzle_${weaponId}`, scene);
  muzzleNode.parent = animPivot;
  muzzleNode.position.copyFrom(cfg.muzzleLocal);

  const ejectPortNode = new TransformNode(`vm_eject_${weaponId}`, scene);
  ejectPortNode.parent = animPivot;
  ejectPortNode.position.copyFrom(cfg.ejectLocal);

  const meshes: AbstractMesh[] = [];
  let slideNode: TransformNode | null = null;
  let slideRestPos = Vector3.Zero();
  let slideKickDir = -1; // -Z in animPivot or +Z in rotated glb
  let magNode: TransformNode | null = null;
  let magRestPos = Vector3.Zero();

  let aseCoreNode: AbstractMesh | null = null;
  let aseBeamMesh: AbstractMesh | null = null;
  const aseRings: TransformNode[] = [];
  const asePetals: TransformNode[] = [];

  let instantiatedRoot: TransformNode | null = null;
  let usedGlb = false;

  // 1. Try instantiating real preloaded GLB firearm model!
  if (weaponId !== 'ase' && assets.hasModelContainer(weaponId)) {
    const entries = assets.instantiateModel(weaponId, `vm_${weaponId}`, {
      doNotInstantiate: true,
      cloneMaterials: false,
    });
    if (entries && entries.rootNodes.length > 0) {
      usedGlb = true;
      const modelWrapper = new TransformNode(`vm_glb_wrap_${weaponId}`, scene);
      modelWrapper.parent = animPivot;
      modelWrapper.position.copyFrom(cfg.glbLocalOffset);
      modelWrapper.rotation.y = cfg.glbForwardYaw;
      modelWrapper.scaling.setAll(cfg.glbScale);
      instantiatedRoot = modelWrapper;

      for (const rn of entries.rootNodes) {
        rn.parent = modelWrapper;
      }

      // Configure every GLB mesh for crisp FPS viewmodel depth rendering & PBR environment shine
      const glbMeshes = modelWrapper.getChildMeshes(false);
      for (const m of glbMeshes) {
        configureViewmodelMesh(m);
        if (m.material instanceof PBRMaterial) {
          m.material.environmentIntensity = 1.15;
        }
        meshes.push(m);
      }

      // Bind real rigged GLB Slide/Bolt & Magazine nodes if present (usp45, mp5, sniper!)
      slideNode = findNodeByNameIncludes(modelWrapper, ['slide', 'bolt']);
      if (slideNode) {
        slideRestPos = slideNode.position.clone();
        // If weapon GLB was rotated by PI, backward blowback is +Z in model local space
        slideKickDir = cfg.glbForwardYaw > 1.5 ? 1 : -1;
      }

      magNode = findNodeByNameIncludes(modelWrapper, ['magazine', 'mag']);
      if (magNode) {
        magRestPos = magNode.position.clone();
      }

      // Add subtle glowing green tritium front sight pip for razor-sharp ADS targeting
      if (weaponId === 'usp45' || weaponId === 'mp5') {
        const pip = configureViewmodelMesh(
          MeshBuilder.CreateSphere(`vm_${weaponId}_tritium`, { diameter: 0.0045, segments: 8 }, scene),
          animPivot
        );
        pip.position =
          weaponId === 'usp45' ? new Vector3(0, 0.088, 0.13) : new Vector3(0, 0.098, 0.2);
        pip.material = mats.ironSightGlow;
        meshes.push(pip);
      }

      addTacticalGlovedHands(scene, animPivot, mats, meshes, cfg.twoHanded);
    }
  }

  // 2. Build iconic high-craft All-Seeing Eye (ASE) OR fallback firearm geometry if GLB absent
  if (weaponId === 'ase') {
    aseCoreNode = configureViewmodelMesh(
      MeshBuilder.CreateSphere('ase_core', { diameter: 0.11, segments: 24 }, scene),
      animPivot
    );
    aseCoreNode.material = mats.aseCore;
    meshes.push(aseCoreNode);

    const ringConfigs = [
      { diameter: 0.16, thickness: 0.014, rot: new Vector3(0.4, 0.2, 0) },
      { diameter: 0.195, thickness: 0.012, rot: new Vector3(-0.6, 0.5, 0.3) },
      { diameter: 0.228, thickness: 0.01, rot: new Vector3(0.2, -0.7, 0.8) },
    ];
    ringConfigs.forEach((rc, idx) => {
      const ringPivot = new TransformNode(`ase_ring_pivot_${idx}`, scene);
      ringPivot.parent = animPivot;
      ringPivot.rotation.copyFrom(rc.rot);
      const torus = configureViewmodelMesh(
        MeshBuilder.CreateTorus(
          `ase_ring_${idx}`,
          { diameter: rc.diameter, thickness: rc.thickness, tessellation: 28 },
          scene
        ),
        ringPivot
      );
      torus.material = idx === 1 ? mats.steel : mats.bronzeMat;
      meshes.push(torus);
      aseRings.push(ringPivot);
    });

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const petalPivot = new TransformNode(`ase_petal_pivot_${i}`, scene);
      petalPivot.parent = animPivot;
      petalPivot.rotation.z = angle;

      const petal = configureViewmodelMesh(
        MeshBuilder.CreateBox(`ase_petal_${i}`, { width: 0.032, height: 0.072, depth: 0.022 }, scene),
        petalPivot
      );
      petal.position = new Vector3(0, 0.112, 0.02);
      petal.material = mats.bronzeMat;
      meshes.push(petal);

      const runeTip = configureViewmodelMesh(
        MeshBuilder.CreateBox(`ase_petal_tip_${i}`, { width: 0.014, height: 0.024, depth: 0.024 }, scene),
        petalPivot
      );
      runeTip.position = new Vector3(0, 0.136, 0.022);
      runeTip.material = mats.visorCyan;
      meshes.push(runeTip);

      asePetals.push(petalPivot);
    }

    const palm = configureViewmodelMesh(
      MeshBuilder.CreateBox('ase_palm', { width: 0.08, height: 0.028, depth: 0.095 }, scene),
      animPivot
    );
    palm.position = new Vector3(0, -0.148, -0.02);
    palm.rotation.x = 0.25;
    palm.material = mats.gloveMat;
    meshes.push(palm);

    const beamMat = assets.getOrCreatePBR('ase_scan_beam_cone', (m) => {
      m.albedoColor = new Color3(0.22, 0.92, 1.0);
      m.emissiveColor = new Color3(0.25, 0.92, 1.0);
      m.emissiveIntensity = 1.8;
      m.alpha = 0.24;
      m.metallic = 0;
      m.roughness = 0.2;
      m.backFaceCulling = false;
    });
    aseBeamMesh = configureViewmodelMesh(
      MeshBuilder.CreateCylinder(
        'ase_scan_cone',
        { diameterTop: 0.42, diameterBottom: 0.04, height: 0.85, tessellation: 18 },
        scene
      ),
      animPivot
    );
    aseBeamMesh.rotation.x = Math.PI / 2;
    aseBeamMesh.position = new Vector3(0, 0, 0.52);
    aseBeamMesh.material = beamMat;
    aseBeamMesh.visibility = 0.12;
    meshes.push(aseBeamMesh);
  } else if (!usedGlb) {
    // Clean fallback composite firearm if GLB container wasn't preloaded
    const receiver = configureViewmodelMesh(
      MeshBuilder.CreateBox(`${weaponId}_fb_rec`, { width: 0.048, height: 0.064, depth: 0.36 }, scene),
      animPivot
    );
    receiver.position = new Vector3(0, 0.01, 0.08);
    receiver.material = weaponId === 'scar' ? mats.tan : mats.gunmetal;
    meshes.push(receiver);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder(`${weaponId}_fb_brl`, { diameter: 0.022, height: 0.24, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.02, 0.34);
    barrel.material = mats.steel;
    meshes.push(barrel);

    slideNode = new TransformNode(`${weaponId}_fb_slide`, scene);
    slideNode.parent = animPivot;
    slideRestPos = new Vector3(0, 0.036, 0.08);
    slideNode.position.copyFrom(slideRestPos);
    const slideMesh = configureViewmodelMesh(
      MeshBuilder.CreateBox(`${weaponId}_fb_slidemesh`, { width: 0.042, height: 0.026, depth: 0.22 }, scene),
      slideNode
    );
    slideMesh.material = mats.steel;
    meshes.push(slideMesh);

    magNode = new TransformNode(`${weaponId}_fb_mag`, scene);
    magNode.parent = animPivot;
    magRestPos = new Vector3(0, -0.095, 0.08);
    magNode.position.copyFrom(magRestPos);
    const magMesh = configureViewmodelMesh(
      MeshBuilder.CreateBox(`${weaponId}_fb_magmesh`, { width: 0.028, height: 0.13, depth: 0.048 }, scene),
      magNode
    );
    magMesh.material = mats.polymer;
    meshes.push(magMesh);

    addTacticalGlovedHands(scene, animPivot, mats, meshes, cfg.twoHanded);
  }

  // Runtime CoD procedural animation state
  let recoilAmount = 0;
  let meleeTimer = 0;
  let bobPhase = 0;
  let adsBlend = 0;
  let sprintBlend = 0;
  let strafeRoll = 0;
  let landingOffset = 0;
  let aseTime = 0;
  let swayOffsetX = 0;
  let swayOffsetY = 0;
  let visible = true;

  const setVisible = (v: boolean) => {
    visible = v;
    root.setEnabled(v);
    for (const m of meshes) {
      m.isVisible = v;
    }
  };

  const triggerRecoil = (strength = 1.0) => {
    recoilAmount = Math.min(1.65, recoilAmount + strength);
  };

  const triggerMelee = () => {
    meleeTimer = 0.34;
  };

  const update = (dt: number, state: WeaponAnimationState) => {
    if (!visible) return;

    // 1. Smooth CoD ADS blend (driven directly by Player/WeaponManager adsProgress if provided)
    const isReloading = state.reloadProgress > 0;
    const adsTarget = isReloading
      ? 0
      : state.adsProgress !== undefined
        ? Math.max(0, Math.min(1, state.adsProgress))
        : state.isAds
          ? 1
          : 0;
    adsBlend += (adsTarget - adsBlend) * Math.min(1, dt * 18);

    // 2. Smooth CoD tactical sprint blend
    const sprintTarget = isReloading || adsBlend > 0.25
      ? 0
      : state.sprintProgress !== undefined
        ? Math.max(0, Math.min(1, state.sprintProgress))
        : state.isSprinting
          ? 1
          : 0;
    sprintBlend += (sprintTarget - sprintBlend) * Math.min(1, dt * 13);

    // 3. Mouse-turn inertia sway (minimal during ADS for razor-sharp sight alignment)
    const swayScale = 0.028 * (1 - adsBlend * 0.85);
    swayOffsetX += (Math.max(-1, Math.min(1, state.swayX)) * swayScale - swayOffsetX) * Math.min(1, dt * 11);
    swayOffsetY += (Math.max(-1, Math.min(1, state.swayY)) * swayScale - swayOffsetY) * Math.min(1, dt * 11);

    // 4. Lateral strafe banking & landing impact dip
    const targetStrafe = (state.strafeTilt ?? 0) * (1 - adsBlend * 0.72) * 0.065;
    strafeRoll += (targetStrafe - strafeRoll) * Math.min(1, dt * 10);

    const targetLanding = (state.landingJolt ?? 0) * (1 - adsBlend * 0.5) * 0.045;
    landingOffset += (targetLanding - landingOffset) * Math.min(1, dt * 16);

    // 5. Figure-8 idle breathing & rhythmic walk/sprint bob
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

    // 6. Snappy CoD recoil recovery
    recoilAmount = Math.max(0, recoilAmount - dt * 8.5);
    const adsRecoilDamp = 1 - adsBlend * 0.35;

    // 7. Melee bash lunge
    let meleeX = 0;
    let meleeZ = 0;
    let meleeRotY = 0;
    if (meleeTimer > 0) {
      meleeTimer = Math.max(0, meleeTimer - dt);
      const t = 1 - meleeTimer / 0.34;
      const arc = Math.sin(t * Math.PI);
      meleeX = -arc * 0.16;
      meleeZ = arc * 0.22;
      meleeRotY = -arc * 0.72;
    }

    // 8. Multi-stage CoD Reload Choreography (mag_out -> mag_in -> bolt_rack)
    let reloadPitch = 0;
    let reloadYaw = 0;
    let reloadRoll = 0;
    let reloadDropY = 0;
    let reloadBoltPull = 0;
    let magDropDist = 0;

    if (isReloading) {
      const p = Math.max(0, Math.min(1, state.reloadProgress));
      const phase: ReloadPhase =
        state.reloadPhase && state.reloadPhase !== 'none'
          ? state.reloadPhase
          : p < 0.35
            ? 'mag_out'
            : p < 0.72
              ? 'mag_in'
              : 'bolt_rack';

      if (phase === 'mag_out') {
        const t = Math.min(1, p / 0.35);
        const ease = Math.sin(t * Math.PI * 0.5);
        reloadRoll = 0.58 * ease;
        reloadPitch = -0.22 * ease;
        reloadYaw = -0.2 * ease;
        reloadDropY = -0.04 * ease;
        magDropDist = ease * 0.19;
      } else if (phase === 'mag_in') {
        const t = Math.max(0, Math.min(1, (p - 0.35) / 0.37));
        const seatSnap = t > 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.025 : 0;
        reloadRoll = 0.58;
        reloadPitch = -0.22 + seatSnap * 2.4;
        reloadYaw = -0.2;
        reloadDropY = -0.04 + seatSnap;
        magDropDist = (1 - t) * 0.19;
      } else {
        // bolt_rack: rack slide/bolt briskly back & forward and snap back to ready
        const t = Math.max(0, Math.min(1, (p - 0.72) / 0.28));
        const returnEase = 1 - t;
        const rackPulse = Math.sin(t * Math.PI);
        reloadRoll = 0.58 * returnEase - rackPulse * 0.14;
        reloadPitch = -0.22 * returnEase + rackPulse * 0.12;
        reloadYaw = -0.2 * returnEase;
        reloadDropY = -0.04 * returnEase;
        reloadBoltPull = rackPulse;
        magDropDist = 0;
      }
    }

    if (magNode) {
      magNode.position.set(magRestPos.x, magRestPos.y - magDropDist, magRestPos.z);
    }

    // 9. Reciprocating Slide / Bolt blowback (shots + reload bolt rack)
    if (slideNode) {
      const kick = Math.max(recoilAmount * cfg.slideKickZ, reloadBoltPull * cfg.slideKickZ * 1.15);
      slideNode.position.set(slideRestPos.x, slideRestPos.y, slideRestPos.z + slideKickDir * kick);
    }

    // 10. Combine Hip -> ADS -> Sprint -> Recoil -> Reload transforms
    const basePos = Vector3.Lerp(cfg.hipPosition, cfg.adsPosition, adsBlend);
    root.position.set(
      basePos.x + cfg.sprintPositionOffset.x * sprintBlend + bobX - swayOffsetX + meleeX,
      basePos.y + cfg.sprintPositionOffset.y * sprintBlend - bobY - swayOffsetY - landingOffset + reloadDropY,
      basePos.z + cfg.sprintPositionOffset.z * sprintBlend - recoilAmount * cfg.recoilKickZ * adsRecoilDamp + meleeZ
    );

    const restRotFactor = 1 - adsBlend;
    animPivot.rotation.set(
      cfg.hipRotation.x * restRotFactor +
        cfg.sprintRotation.x * sprintBlend -
        recoilAmount * cfg.recoilPitch * adsRecoilDamp +
        reloadPitch,
      cfg.hipRotation.y * restRotFactor +
        cfg.sprintRotation.y * sprintBlend +
        reloadYaw +
        meleeRotY,
      cfg.sprintRotation.z * sprintBlend + reloadRoll - strafeRoll
    );

    // 11. ASE Orb continuous spin, hover & holographic beam cone
    if (weaponId === 'ase') {
      const scan = Math.max(0, Math.min(1, state.aseScanIntensity ?? 0));
      aseTime += dt * (1.0 + scan * 3.8);
      if (aseCoreNode) {
        const pulse = 1.0 + Math.sin(aseTime * 6.0) * (0.06 + scan * 0.12);
        aseCoreNode.scaling.setAll(pulse);
      }
      if (aseRings[0]) {
        aseRings[0].rotation.x += dt * (1.2 + scan * 4.0);
        aseRings[0].rotation.y += dt * (0.9 + scan * 3.2);
      }
      if (aseRings[1]) {
        aseRings[1].rotation.y -= dt * (1.5 + scan * 4.8);
        aseRings[1].rotation.z += dt * (1.1 + scan * 2.5);
      }
      if (aseRings[2]) {
        aseRings[2].rotation.x -= dt * (0.8 + scan * 3.5);
        aseRings[2].rotation.z -= dt * (1.3 + scan * 4.2);
      }
      asePetals.forEach((petalPivot, idx) => {
        const baseA = (idx * Math.PI) / 2 + aseTime * 0.5;
        petalPivot.rotation.z = baseA;
        petalPivot.rotation.x = -0.15 - scan * 0.55;
      });
      if (aseBeamMesh) {
        const beamVis = 0.12 + scan * 0.65 + Math.sin(aseTime * 9) * 0.04;
        aseBeamMesh.visibility = Math.max(0.08, Math.min(0.85, beamVis));
        const beamLen = 0.7 + scan * 0.9;
        aseBeamMesh.scaling.set(0.85 + scan * 0.6, beamLen, 0.85 + scan * 0.6);
        aseBeamMesh.position.z = 0.1 + beamLen * 0.44;
      }
    }
  };

  const dispose = () => {
    for (const m of meshes) {
      m.dispose(false, false);
    }
    instantiatedRoot?.dispose(false, true);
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
