import {
  AbstractMesh,
  Color3,
  MeshBuilder,
  PBRMaterial,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';
import { WeaponId } from '../core/types';
import { ProceduralTextureLibrary } from './ProceduralTextures';

export interface WeaponAnimationState {
  isMoving: boolean;
  isSprinting: boolean;
  isAds: boolean;
  moveSpeedRatio: number;
  swayX: number;
  swayY: number;
  reloadProgress: number; // 0 when not reloading, 0..1 while reloading
  aseScanIntensity?: number; // 0..1 when ASE scanning
}

export interface WeaponViewmodelHandle {
  readonly weaponId: WeaponId;
  readonly root: TransformNode;
  readonly muzzleNode: TransformNode;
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
  recoilKickZ: number;
  recoilPitch: number;
  slideKickZ: number;
}

const RIG_CONFIGS: Record<WeaponId, ViewmodelRigConfig> = {
  usp45: {
    hipPosition: new Vector3(0.22, -0.22, 0.48),
    adsPosition: new Vector3(0.0, -0.135, 0.36),
    hipRotation: new Vector3(0.02, -0.04, 0),
    recoilKickZ: 0.055,
    recoilPitch: 0.22,
    slideKickZ: 0.045,
  },
  mp5: {
    hipPosition: new Vector3(0.22, -0.22, 0.52),
    adsPosition: new Vector3(0.0, -0.155, 0.38),
    hipRotation: new Vector3(0.015, -0.03, 0),
    recoilKickZ: 0.04,
    recoilPitch: 0.11,
    slideKickZ: 0.03,
  },
  scar: {
    hipPosition: new Vector3(0.24, -0.23, 0.56),
    adsPosition: new Vector3(0.0, -0.16, 0.38),
    hipRotation: new Vector3(0.015, -0.03, 0),
    recoilKickZ: 0.06,
    recoilPitch: 0.14,
    slideKickZ: 0.035,
  },
  shotgun: {
    hipPosition: new Vector3(0.25, -0.24, 0.56),
    adsPosition: new Vector3(0.0, -0.165, 0.4),
    hipRotation: new Vector3(0.02, -0.03, 0),
    recoilKickZ: 0.11,
    recoilPitch: 0.26,
    slideKickZ: 0.075,
  },
  sniper: {
    hipPosition: new Vector3(0.24, -0.23, 0.6),
    adsPosition: new Vector3(0.0, -0.145, 0.32),
    hipRotation: new Vector3(0.01, -0.02, 0),
    recoilKickZ: 0.1,
    recoilPitch: 0.24,
    slideKickZ: 0.05,
  },
  deatomizer: {
    hipPosition: new Vector3(0.24, -0.22, 0.54),
    adsPosition: new Vector3(0.0, -0.15, 0.4),
    hipRotation: new Vector3(0.015, -0.03, 0),
    recoilKickZ: 0.05,
    recoilPitch: 0.12,
    slideKickZ: 0.02,
  },
  ase: {
    hipPosition: new Vector3(0.24, -0.19, 0.48),
    adsPosition: new Vector3(0.04, -0.14, 0.44),
    hipRotation: new Vector3(0, 0, 0),
    recoilKickZ: 0.02,
    recoilPitch: 0.05,
    slideKickZ: 0,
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

  const skinMat = assets.getOrCreatePBR('viewmodel_skin', (m) => {
    m.albedoColor = new Color3(0.72, 0.53, 0.43);
    m.metallic = 0.02;
    m.roughness = 0.72;
  });

  const sleeveMat = assets.getOrCreatePBR('viewmodel_suit_sleeve', (m) => {
    m.albedoColor = new Color3(0.09, 0.1, 0.12);
    m.metallic = 0.05;
    m.roughness = 0.82;
  });

  const cuffMat = assets.getOrCreatePBR('viewmodel_shirt_cuff', (m) => {
    m.albedoColor = new Color3(0.9, 0.92, 0.95);
    m.metallic = 0.02;
    matRoughness(m, 0.76);
  });

  const bronzeMat = assets.getOrCreatePBR('ase_bronze_shell', (m) => {
    m.albedoColor = new Color3(0.46, 0.39, 0.28);
    m.metallic = 0.88;
    m.roughness = 0.26;
  });

  const ironSightGlow = assets.getOrCreatePBR('weapon_tritium_sight', (m) => {
    m.albedoColor = new Color3(0.2, 1.0, 0.45);
    m.emissiveColor = new Color3(0.25, 1.0, 0.48);
    m.emissiveIntensity = 1.8;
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
    skinMat,
    sleeveMat,
    cuffMat,
    bronzeMat,
    ironSightGlow,
  };
}

function matRoughness(m: PBRMaterial, r: number): void {
  m.roughness = r;
}

function configureViewmodelMesh(mesh: AbstractMesh, parent: TransformNode): AbstractMesh {
  mesh.parent = parent;
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  mesh.renderingGroupId = 1; // Render on top of world geometry so viewmodels never clip into walls
  return mesh;
}

function addMichaelFordHands(
  scene: Scene,
  parent: TransformNode,
  mats: ReturnType<typeof ensureWeaponMaterials>,
  meshes: AbstractMesh[],
  twoHanded: boolean
): void {
  // Right hand + crisp Agent Michael Ford white shirt cuff & dark suit sleeve
  const rightGrip = configureViewmodelMesh(
    MeshBuilder.CreateBox('vm_rhand', { width: 0.065, height: 0.07, depth: 0.08 }, scene),
    parent
  );
  rightGrip.position = new Vector3(0.0, -0.09, -0.05);
  rightGrip.material = mats.skinMat;
  meshes.push(rightGrip);

  const rightCuff = configureViewmodelMesh(
    MeshBuilder.CreateCylinder('vm_rcuff', { diameter: 0.072, height: 0.045, tessellation: 12 }, scene),
    parent
  );
  rightCuff.rotation.x = Math.PI / 2 - 0.18;
  rightCuff.position = new Vector3(0.015, -0.115, -0.115);
  rightCuff.material = mats.cuffMat;
  meshes.push(rightCuff);

  const rightSleeve = configureViewmodelMesh(
    MeshBuilder.CreateCylinder('vm_rsleeve', { diameterTop: 0.082, diameterBottom: 0.095, height: 0.22, tessellation: 12 }, scene),
    parent
  );
  rightSleeve.rotation.x = Math.PI / 2 - 0.2;
  rightSleeve.position = new Vector3(0.04, -0.15, -0.23);
  rightSleeve.material = mats.sleeveMat;
  meshes.push(rightSleeve);

  if (twoHanded) {
    const leftHand = configureViewmodelMesh(
      MeshBuilder.CreateBox('vm_lhand', { width: 0.062, height: 0.06, depth: 0.085 }, scene),
      parent
    );
    leftHand.position = new Vector3(-0.04, -0.055, 0.16);
    leftHand.material = mats.skinMat;
    meshes.push(leftHand);

    const leftSleeve = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('vm_lsleeve', { diameterTop: 0.078, diameterBottom: 0.092, height: 0.24, tessellation: 12 }, scene),
      parent
    );
    leftSleeve.rotation = new Vector3(Math.PI / 2 - 0.1, 0.45, 0);
    leftSleeve.position = new Vector3(-0.14, -0.11, 0.02);
    leftSleeve.material = mats.sleeveMat;
    meshes.push(leftSleeve);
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

  const muzzleNode = new TransformNode(`vm_muzzle_${weaponId}`, scene);
  muzzleNode.parent = animPivot;

  const meshes: AbstractMesh[] = [];
  let slideNode: TransformNode | null = null;
  let slideRestZ = 0;
  let magNode: TransformNode | null = null;
  let magRestY = 0;

  // ASE specific animated parts
  let aseCoreNode: AbstractMesh | null = null;
  let aseBeamMesh: AbstractMesh | null = null;
  const aseRings: TransformNode[] = [];
  const asePetals: TransformNode[] = [];

  if (weaponId === 'usp45') {
    // Classic Conduit USP45: brushed stainless steel slide + dark polymer lower frame
    const lowerFrame = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_frame', { width: 0.036, height: 0.032, depth: 0.21 }, scene),
      animPivot
    );
    lowerFrame.position = new Vector3(0, -0.015, 0.04);
    lowerFrame.material = mats.polymer;
    meshes.push(lowerFrame);

    const grip = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_grip', { width: 0.034, height: 0.11, depth: 0.056 }, scene),
      animPivot
    );
    grip.position = new Vector3(0, -0.075, -0.045);
    grip.rotation.x = 0.22;
    grip.material = mats.polymer;
    meshes.push(grip);

    const triggerGuard = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_tguard', { width: 0.018, height: 0.035, depth: 0.055 }, scene),
      animPivot
    );
    triggerGuard.position = new Vector3(0, -0.045, 0.015);
    triggerGuard.material = mats.polymer;
    meshes.push(triggerGuard);

    slideNode = new TransformNode('usp_slide_node', scene);
    slideNode.parent = animPivot;
    slideRestZ = 0.045;
    slideNode.position = new Vector3(0, 0.015, slideRestZ);

    const slide = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_slide', { width: 0.038, height: 0.034, depth: 0.22 }, scene),
      slideNode
    );
    slide.material = mats.steel;
    meshes.push(slide);

    const ejectionPort = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_ejection', { width: 0.04, height: 0.016, depth: 0.048 }, scene),
      slideNode
    );
    ejectionPort.position = new Vector3(0.002, 0.008, 0.01);
    ejectionPort.material = mats.gunmetal;
    meshes.push(ejectionPort);

    // 3-dot glowing tritium iron sights
    for (const sx of [-0.011, 0.011]) {
      const rearDot = configureViewmodelMesh(
        MeshBuilder.CreateBox('usp_rear_sight', { width: 0.006, height: 0.01, depth: 0.012 }, scene),
        slideNode
      );
      rearDot.position = new Vector3(sx, 0.021, -0.095);
      rearDot.material = mats.ironSightGlow;
      meshes.push(rearDot);
    }
    const frontSight = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_front_sight', { width: 0.005, height: 0.011, depth: 0.014 }, scene),
      slideNode
    );
    frontSight.position = new Vector3(0, 0.022, 0.098);
    frontSight.material = mats.ironSightGlow;
    meshes.push(frontSight);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('usp_barrel', { diameter: 0.018, height: 0.04, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.012, 0.165);
    barrel.material = mats.gunmetal;
    meshes.push(barrel);

    magNode = new TransformNode('usp_mag_node', scene);
    magNode.parent = animPivot;
    magRestY = -0.09;
    magNode.position = new Vector3(0, magRestY, -0.048);
    const mag = configureViewmodelMesh(
      MeshBuilder.CreateBox('usp_mag', { width: 0.028, height: 0.09, depth: 0.042 }, scene),
      magNode
    );
    mag.rotation.x = 0.22;
    mag.material = mats.gunmetal;
    meshes.push(mag);

    muzzleNode.position = new Vector3(0, 0.015, 0.21);
    addMichaelFordHands(scene, animPivot, mats, meshes, false);
  } else if (weaponId === 'mp5') {
    // Iconic MP5KA4 / MP5 matching video frames 36 & 40 (hooded circular front sight + drum rear sight)
    const receiver = configureViewmodelMesh(
      MeshBuilder.CreateBox('mp5_receiver', { width: 0.048, height: 0.068, depth: 0.34 }, scene),
      animPivot
    );
    receiver.position = new Vector3(0, 0.0, 0.07);
    receiver.material = mats.gunmetal;
    meshes.push(receiver);

    const upperTube = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('mp5_tube', { diameter: 0.036, height: 0.36, tessellation: 14 }, scene),
      animPivot
    );
    upperTube.rotation.x = Math.PI / 2;
    upperTube.position = new Vector3(0, 0.032, 0.09);
    upperTube.material = mats.steel;
    meshes.push(upperTube);

    const foregrip = configureViewmodelMesh(
      MeshBuilder.CreateBox('mp5_foregrip', { width: 0.046, height: 0.052, depth: 0.14 }, scene),
      animPivot
    );
    foregrip.position = new Vector3(0, -0.02, 0.22);
    foregrip.material = mats.polymer;
    meshes.push(foregrip);

    const pistolGrip = configureViewmodelMesh(
      MeshBuilder.CreateBox('mp5_grip', { width: 0.036, height: 0.11, depth: 0.056 }, scene),
      animPivot
    );
    pistolGrip.position = new Vector3(0, -0.075, -0.045);
    pistolGrip.rotation.x = 0.24;
    pistolGrip.material = mats.polymer;
    meshes.push(pistolGrip);

    // Drum rear sight & iconic circular hooded front sight
    const rearDrum = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('mp5_rear_drum', { diameter: 0.032, height: 0.024, tessellation: 12 }, scene),
      animPivot
    );
    rearDrum.position = new Vector3(0, 0.056, -0.05);
    rearDrum.material = mats.gunmetal;
    meshes.push(rearDrum);

    const frontHood = configureViewmodelMesh(
      MeshBuilder.CreateTorus('mp5_front_hood', { diameter: 0.028, thickness: 0.004, tessellation: 16 }, scene),
      animPivot
    );
    frontHood.position = new Vector3(0, 0.058, 0.27);
    frontHood.material = mats.gunmetal;
    meshes.push(frontHood);

    const frontPost = configureViewmodelMesh(
      MeshBuilder.CreateBox('mp5_front_post', { width: 0.003, height: 0.015, depth: 0.004 }, scene),
      animPivot
    );
    frontPost.position = new Vector3(0, 0.054, 0.27);
    frontPost.material = mats.ironSightGlow;
    meshes.push(frontPost);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('mp5_barrel', { diameter: 0.02, height: 0.1, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.01, 0.3);
    barrel.material = mats.gunmetal;
    meshes.push(barrel);

    // Charging handle / bolt
    slideNode = new TransformNode('mp5_bolt_node', scene);
    slideNode.parent = animPivot;
    slideRestZ = 0.18;
    slideNode.position = new Vector3(-0.028, 0.032, slideRestZ);
    const handle = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('mp5_handle', { diameter: 0.012, height: 0.03, tessellation: 8 }, scene),
      slideNode
    );
    handle.rotation.z = Math.PI / 2;
    handle.material = mats.steel;
    meshes.push(handle);

    // Curved magazine
    magNode = new TransformNode('mp5_mag_node', scene);
    magNode.parent = animPivot;
    magRestY = -0.105;
    magNode.position = new Vector3(0, magRestY, 0.11);
    const mag = configureViewmodelMesh(
      MeshBuilder.CreateBox('mp5_mag', { width: 0.026, height: 0.15, depth: 0.044 }, scene),
      magNode
    );
    mag.rotation.x = -0.18;
    mag.material = mats.gunmetal;
    meshes.push(mag);

    muzzleNode.position = new Vector3(0, 0.015, 0.37);
    addMichaelFordHands(scene, animPivot, mats, meshes, true);
  } else if (weaponId === 'scar') {
    // SCAR Assault Rifle: tan upper receiver + dark lower + holographic optic rail
    const upper = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_upper', { width: 0.054, height: 0.058, depth: 0.44 }, scene),
      animPivot
    );
    upper.position = new Vector3(0, 0.018, 0.12);
    upper.material = mats.tan;
    meshes.push(upper);

    const lower = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_lower', { width: 0.048, height: 0.042, depth: 0.24 }, scene),
      animPivot
    );
    lower.position = new Vector3(0, -0.024, 0.04);
    lower.material = mats.polymer;
    meshes.push(lower);

    const rail = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_rail', { width: 0.028, height: 0.012, depth: 0.42 }, scene),
      animPivot
    );
    rail.position = new Vector3(0, 0.052, 0.12);
    rail.material = mats.gunmetal;
    meshes.push(rail);

    // Reflex optic housing + glowing cyan reticle glass
    const opticBody = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_optic', { width: 0.042, height: 0.036, depth: 0.09 }, scene),
      animPivot
    );
    opticBody.position = new Vector3(0, 0.072, 0.03);
    opticBody.material = mats.gunmetal;
    meshes.push(opticBody);

    const opticLens = configureViewmodelMesh(
      MeshBuilder.CreatePlane('scar_optic_lens', { width: 0.03, height: 0.024 }, scene),
      animPivot
    );
    opticLens.position = new Vector3(0, 0.072, -0.016);
    opticLens.material = mats.visorCyan;
    meshes.push(opticLens);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('scar_barrel', { diameter: 0.022, height: 0.18, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.014, 0.42);
    barrel.material = mats.gunmetal;
    meshes.push(barrel);

    const muzzleBrake = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('scar_brake', { diameter: 0.03, height: 0.045, tessellation: 10 }, scene),
      animPivot
    );
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position = new Vector3(0, 0.014, 0.51);
    muzzleBrake.material = mats.steel;
    meshes.push(muzzleBrake);

    slideNode = new TransformNode('scar_bolt', scene);
    slideNode.parent = animPivot;
    slideRestZ = 0.12;
    slideNode.position = new Vector3(0.03, 0.02, slideRestZ);
    const bolt = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_bolt_handle', { width: 0.022, height: 0.01, depth: 0.014 }, scene),
      slideNode
    );
    bolt.material = mats.steel;
    meshes.push(bolt);

    magNode = new TransformNode('scar_mag_node', scene);
    magNode.parent = animPivot;
    magRestY = -0.105;
    magNode.position = new Vector3(0, magRestY, 0.1);
    const mag = configureViewmodelMesh(
      MeshBuilder.CreateBox('scar_mag', { width: 0.032, height: 0.14, depth: 0.064 }, scene),
      magNode
    );
    mag.rotation.x = -0.12;
    mag.material = mats.tan;
    meshes.push(mag);

    muzzleNode.position = new Vector3(0, 0.016, 0.55);
    addMichaelFordHands(scene, animPivot, mats, meshes, true);
  } else if (weaponId === 'shotgun') {
    // SPAS-12 Combat Shotgun with perforated heat shield & pump action
    const receiver = configureViewmodelMesh(
      MeshBuilder.CreateBox('sg_receiver', { width: 0.052, height: 0.072, depth: 0.28 }, scene),
      animPivot
    );
    receiver.position = new Vector3(0, 0.0, 0.04);
    receiver.material = mats.gunmetal;
    meshes.push(receiver);

    const heatShield = configureViewmodelMesh(
      MeshBuilder.CreateBox('sg_heatshield', { width: 0.048, height: 0.04, depth: 0.34 }, scene),
      animPivot
    );
    heatShield.position = new Vector3(0, 0.022, 0.32);
    heatShield.material = mats.polymer;
    meshes.push(heatShield);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('sg_barrel', { diameter: 0.028, height: 0.44, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.022, 0.35);
    barrel.material = mats.steel;
    meshes.push(barrel);

    const magTube = configureViewmodelMesh(
      MeshBuilder.CreateCylinder('sg_magtube', { diameter: 0.024, height: 0.38, tessellation: 12 }, scene),
      animPivot
    );
    magTube.rotation.x = Math.PI / 2;
    magTube.position = new Vector3(0, -0.012, 0.32);
    magTube.material = mats.gunmetal;
    meshes.push(magTube);

    slideNode = new TransformNode('sg_pump_node', scene);
    slideNode.parent = animPivot;
    slideRestZ = 0.28;
    slideNode.position = new Vector3(0, -0.015, slideRestZ);
    const pump = configureViewmodelMesh(
      MeshBuilder.CreateBox('sg_pump', { width: 0.052, height: 0.048, depth: 0.16 }, scene),
      slideNode
    );
    pump.material = mats.polymer;
    meshes.push(pump);

    const frontBead = configureViewmodelMesh(
      MeshBuilder.CreateSphere('sg_bead', { diameter: 0.01 }, scene),
      animPivot
    );
    frontBead.position = new Vector3(0, 0.045, 0.54);
    frontBead.material = mats.visorAmber;
    meshes.push(frontBead);

    muzzleNode.position = new Vector3(0, 0.022, 0.58);
    addMichaelFordHands(scene, animPivot, mats, meshes, true);
  } else if (weaponId === 'sniper' || weaponId === 'deatomizer') {
    const isAlien = weaponId === 'deatomizer';
    const body = configureViewmodelMesh(
      MeshBuilder.CreateBox(`${weaponId}_body`, { width: 0.056, height: 0.07, depth: 0.48 }, scene),
      animPivot
    );
    body.position = new Vector3(0, 0.0, 0.14);
    body.material = isAlien ? mats.bronzeMat : mats.gunmetal;
    meshes.push(body);

    const scope = configureViewmodelMesh(
      MeshBuilder.CreateCylinder(`${weaponId}_scope`, { diameter: 0.042, height: 0.24, tessellation: 14 }, scene),
      animPivot
    );
    scope.rotation.x = Math.PI / 2;
    scope.position = new Vector3(0, 0.068, 0.08);
    scope.material = isAlien ? mats.aseCore : mats.polymer;
    meshes.push(scope);

    const barrel = configureViewmodelMesh(
      MeshBuilder.CreateCylinder(`${weaponId}_barrel`, { diameter: 0.024, height: 0.34, tessellation: 12 }, scene),
      animPivot
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position = new Vector3(0, 0.015, 0.48);
    barrel.material = isAlien ? mats.visorCyan : mats.steel;
    meshes.push(barrel);

    muzzleNode.position = new Vector3(0, 0.015, 0.66);
    addMichaelFordHands(scene, animPivot, mats, meshes, true);
  } else {
    // ALL-SEEING EYE (ASE) — iconic floating metallic alien orb with articulated gyro rings & glowing core
    aseCoreNode = configureViewmodelMesh(
      MeshBuilder.CreateSphere('ase_core', { diameter: 0.11, segments: 20 }, scene),
      animPivot
    );
    aseCoreNode.material = mats.aseCore;
    meshes.push(aseCoreNode);

    // Three concentric articulated bronze/gunmetal rings
    const ringConfigs = [
      { diameter: 0.16, thickness: 0.014, rot: new Vector3(0.4, 0.2, 0) },
      { diameter: 0.195, thickness: 0.012, rot: new Vector3(-0.6, 0.5, 0.3) },
      { diameter: 0.225, thickness: 0.01, rot: new Vector3(0.2, -0.7, 0.8) },
    ];
    ringConfigs.forEach((rc, idx) => {
      const ringPivot = new TransformNode(`ase_ring_pivot_${idx}`, scene);
      ringPivot.parent = animPivot;
      ringPivot.rotation.copyFrom(rc.rot);
      const torus = configureViewmodelMesh(
        MeshBuilder.CreateTorus(
          `ase_ring_${idx}`,
          { diameter: rc.diameter, thickness: rc.thickness, tessellation: 24 },
          scene
        ),
        ringPivot
      );
      torus.material = idx === 1 ? mats.steel : mats.bronzeMat;
      meshes.push(torus);
      aseRings.push(ringPivot);
    });

    // 4 articulated outer metallic petals that open wider during ASE scanning
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const petalPivot = new TransformNode(`ase_petal_pivot_${i}`, scene);
      petalPivot.parent = animPivot;
      petalPivot.rotation.z = angle;

      const petal = configureViewmodelMesh(
        MeshBuilder.CreateBox(`ase_petal_${i}`, { width: 0.032, height: 0.07, depth: 0.022 }, scene),
        petalPivot
      );
      petal.position = new Vector3(0, 0.11, 0.02);
      petal.material = mats.bronzeMat;
      meshes.push(petal);

      const runeTip = configureViewmodelMesh(
        MeshBuilder.CreateBox(`ase_petal_tip_${i}`, { width: 0.014, height: 0.024, depth: 0.024 }, scene),
        petalPivot
      );
      runeTip.position = new Vector3(0, 0.135, 0.022);
      runeTip.material = mats.visorCyan;
      meshes.push(runeTip);

      asePetals.push(petalPivot);
    }

    // Subtle open palm beneath the floating ASE
    const palm = configureViewmodelMesh(
      MeshBuilder.CreateBox('ase_palm', { width: 0.08, height: 0.03, depth: 0.095 }, scene),
      animPivot
    );
    palm.position = new Vector3(0, -0.145, -0.02);
    palm.rotation.x = 0.25;
    palm.material = mats.skinMat;
    meshes.push(palm);

    // Volumetric conical holographic ASE scan beam (scales in when scanning)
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

    muzzleNode.position = new Vector3(0, 0, 0.14);
  }

  // Runtime animation state
  let recoilAmount = 0;
  let meleeTimer = 0;
  let bobPhase = 0;
  let adsBlend = 0;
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
    recoilAmount = Math.min(1.6, recoilAmount + strength);
  };

  const triggerMelee = () => {
    meleeTimer = 0.34;
  };

  const update = (dt: number, state: WeaponAnimationState) => {
    if (!visible) return;

    // Smooth ADS interpolation
    const adsTarget = state.isAds && state.reloadProgress <= 0 ? 1 : 0;
    adsBlend += (adsTarget - adsBlend) * Math.min(1, dt * 14);

    // Smooth mouse-look weapon sway
    const swayScale = state.isAds ? 0.008 : 0.026;
    swayOffsetX += (Math.max(-1, Math.min(1, state.swayX)) * swayScale - swayOffsetX) * Math.min(1, dt * 12);
    swayOffsetY += (Math.max(-1, Math.min(1, state.swayY)) * swayScale - swayOffsetY) * Math.min(1, dt * 12);

    // Procedural walk / sprint bob
    if (state.isMoving) {
      const freq = state.isSprinting ? 12.5 : 8.5;
      bobPhase += dt * freq * Math.max(0.35, state.moveSpeedRatio);
    } else {
      bobPhase += dt * 1.4; // Subtle breathing idle
    }
    const bobAmp = state.isMoving
      ? (state.isAds ? 0.003 : state.isSprinting ? 0.018 : 0.009)
      : 0.002;
    const bobX = Math.cos(bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(bobPhase)) * bobAmp * 1.15;

    // Recoil decay
    recoilAmount = Math.max(0, recoilAmount - dt * 7.5);

    // Melee lunge arc
    let meleeX = 0;
    let meleeZ = 0;
    let meleeRotY = 0;
    if (meleeTimer > 0) {
      meleeTimer = Math.max(0, meleeTimer - dt);
      const t = 1 - meleeTimer / 0.34;
      const arc = Math.sin(t * Math.PI);
      meleeX = -arc * 0.16;
      meleeZ = arc * 0.22;
      meleeRotY = -arc * 0.7;
    }

    // Reload tilt & magazine drop animation
    let reloadPitch = 0;
    let reloadRoll = 0;
    let reloadDropY = 0;
    if (state.reloadProgress > 0) {
      const p = state.reloadProgress;
      const env = Math.sin(p * Math.PI);
      reloadPitch = -0.35 * env;
      reloadRoll = 0.45 * env;
      reloadDropY = -0.055 * env;
      if (magNode) {
        const magOut = p > 0.15 && p < 0.78 ? Math.sin(((p - 0.15) / 0.63) * Math.PI) : 0;
        magNode.position.y = magRestY - magOut * 0.16;
      }
    } else if (magNode) {
      magNode.position.y = magRestY;
    }

    // Slide / bolt blowback kick
    if (slideNode) {
      slideNode.position.z = slideRestZ - recoilAmount * cfg.slideKickZ;
    }

    // Sprint tilt
    const sprintRoll = state.isSprinting && !state.isAds ? 0.22 : 0;
    const sprintYaw = state.isSprinting && !state.isAds ? -0.25 : 0;

    // Combine base hip/ADS position + offsets
    const basePos = Vector3.Lerp(cfg.hipPosition, cfg.adsPosition, adsBlend);
    root.position.set(
      basePos.x + bobX - swayOffsetX + meleeX,
      basePos.y - bobY - swayOffsetY + reloadDropY,
      basePos.z - recoilAmount * cfg.recoilKickZ + meleeZ
    );

    animPivot.rotation.set(
      cfg.hipRotation.x * (1 - adsBlend) - recoilAmount * cfg.recoilPitch + reloadPitch,
      cfg.hipRotation.y * (1 - adsBlend) + sprintYaw + meleeRotY,
      reloadRoll + sprintRoll
    );

    // ASE Orb continuous spin, hover & scan pulse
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
    root.dispose(false, true);
  };

  return {
    weaponId,
    root,
    muzzleNode,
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
