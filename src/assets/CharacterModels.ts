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
import { EnemyArchetype, HitboxZone, MeshMetadata } from '../core/types';
import { ProceduralTextureLibrary } from './ProceduralTextures';

export type CharacterPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'aim'
  | 'crouch'
  | 'stagger'
  | 'rappel'
  | 'dead';

export interface CharacterModelOptions {
  entityId: string;
  archetype: EnemyArchetype;
  headshotMultiplier?: number;
  armorColorHex?: string;
  visorColorHex?: string;
}

export interface CharacterModelHandle {
  readonly entityId: string;
  readonly archetype: EnemyArchetype;
  readonly root: TransformNode;
  readonly headMesh: AbstractMesh;
  readonly torsoMesh: AbstractMesh;
  readonly muzzleNode: TransformNode;
  readonly hitboxMeshes: AbstractMesh[];
  readonly allMeshes: AbstractMesh[];
  updateAnimation(dt: number, pose: CharacterPose, moveSpeed?: number): void;
  triggerHitFlash(): void;
  triggerDeath(knockbackDir?: Vector3): void;
  setLaserSight(enabled: boolean, length?: number): void;
  getMuzzleWorldPosition(): Vector3;
  getHeadWorldPosition(): Vector3;
  setVisible(visible: boolean): void;
  dispose(): void;
}

function tagHitbox(
  mesh: AbstractMesh,
  entityId: string,
  hitboxZone: HitboxZone,
  damageMultiplier: number
): void {
  const meta: MeshMetadata = {
    tag: 'enemy',
    entityId,
    hitboxZone,
    damageMultiplier,
    surfaceType: 'flesh',
  };
  mesh.metadata = meta;
  mesh.isPickable = true;
  mesh.checkCollisions = false;
}

export function createCharacterModel(
  scene: Scene,
  assets: AssetRegistry,
  options: CharacterModelOptions
): CharacterModelHandle {
  const { entityId, archetype } = options;
  const headshotMult = options.headshotMultiplier ?? 2.5;
  const lib = new ProceduralTextureLibrary(scene, assets);

  const isHeavy = archetype === 'trust_heavy';
  const isSniper = archetype === 'balcony_sniper';
  const isSuited = archetype === 'trust_smg';
  const isCommando = archetype === 'rappel_commando';

  const baseArmorMat = isHeavy
    ? lib.getMaterial('trust_armor_heavy')
    : isSuited
      ? lib.getMaterial('trust_suit_navy')
      : lib.getMaterial('trust_armor_dark');

  // Clone a lightweight per-instance accent material only if custom color or hit-flash is needed
  const torsoMat = baseArmorMat.clone(`char_${entityId}_armor`) as PBRMaterial;
  if (options.armorColorHex) {
    torsoMat.albedoColor = Color3.FromHexString(options.armorColorHex);
  }
  const darkMetal = lib.getMaterial('dark_gunmetal');
  const steelMat = lib.getMaterial('weapon_steel');
  const polymerMat = lib.getMaterial('weapon_polymer');

  const visorMat = options.visorColorHex
    ? (() => {
        const m = new PBRMaterial(`char_${entityId}_visor`, scene);
        const c = Color3.FromHexString(options.visorColorHex);
        m.albedoColor = c.scale(0.5);
        m.emissiveColor = c;
        m.emissiveIntensity = 2.4;
        m.metallic = 0.85;
        m.roughness = 0.1;
        return m;
      })()
    : isSniper
      ? lib.getMaterial('visor_crimson')
      : isHeavy
        ? lib.getMaterial('visor_amber')
        : lib.getMaterial('visor_cyan');

  const shirtMat = assets.getOrCreatePBR('trust_agent_shirt', (m) => {
    m.albedoColor = new Color3(0.86, 0.88, 0.92);
    m.metallic = 0.02;
    m.roughness = 0.78;
  });

  const skinMat = assets.getOrCreatePBR('trust_agent_skin', (m) => {
    m.albedoColor = new Color3(0.68, 0.5, 0.4);
    m.metallic = 0.02;
    m.roughness = 0.72;
  });

  const scale = isHeavy ? 1.12 : isSniper ? 0.97 : 1.0;

  const root = new TransformNode(`enemy_${entityId}_root`, scene);
  const bodyPivot = new TransformNode(`enemy_${entityId}_bodyPivot`, scene);
  bodyPivot.parent = root;
  bodyPivot.scaling.setAll(scale);

  const pelvis = new TransformNode(`enemy_${entityId}_pelvis`, scene);
  pelvis.parent = bodyPivot;
  pelvis.position = new Vector3(0, 0.92, 0);

  const hitboxMeshes: AbstractMesh[] = [];
  const allMeshes: AbstractMesh[] = [];

  const reg = (m: AbstractMesh, zone?: HitboxZone, mult = 1.0): AbstractMesh => {
    allMeshes.push(m);
    if (zone) {
      tagHitbox(m, entityId, zone, mult);
      hitboxMeshes.push(m);
    } else {
      m.isPickable = false;
      m.checkCollisions = false;
    }
    return m;
  };

  // --- Pelvis / Tactical Belt ---
  const hipMesh = reg(
    MeshBuilder.CreateBox(`enemy_${entityId}_hips`, { width: 0.36, height: 0.16, depth: 0.22 }, scene),
    'torso',
    1.0
  );
  hipMesh.parent = pelvis;
  hipMesh.material = darkMetal;

  // --- Spine & Armored Torso ---
  const spine = new TransformNode(`enemy_${entityId}_spine`, scene);
  spine.parent = pelvis;
  spine.position = new Vector3(0, 0.08, 0);

  const torsoW = isHeavy ? 0.48 : 0.4;
  const torsoD = isHeavy ? 0.28 : 0.23;
  const torsoMesh = reg(
    MeshBuilder.CreateBox(`enemy_${entityId}_torso`, { width: torsoW, height: 0.52, depth: torsoD }, scene),
    'torso',
    1.0
  );
  torsoMesh.parent = spine;
  torsoMesh.position = new Vector3(0, 0.28, 0);
  torsoMesh.material = torsoMat;

  // Chest plate / tie detail
  if (isSuited) {
    const shirtV = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_shirt`, { width: 0.14, height: 0.26, depth: 0.02 }, scene)
    );
    shirtV.parent = torsoMesh;
    shirtV.position = new Vector3(0, 0.1, torsoD / 2 + 0.006);
    shirtV.material = shirtMat;

    const tie = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_tie`, { width: 0.04, height: 0.24, depth: 0.024 }, scene)
    );
    tie.parent = torsoMesh;
    tie.position = new Vector3(0, 0.08, torsoD / 2 + 0.01);
    tie.material = darkMetal;
  } else {
    const chestPlate = reg(
      MeshBuilder.CreateBox(
        `enemy_${entityId}_chestPlate`,
        { width: torsoW * 0.88, height: 0.34, depth: torsoD + 0.05 },
        scene
      )
    );
    chestPlate.parent = torsoMesh;
    chestPlate.position = new Vector3(0, 0.05, 0.01);
    chestPlate.material = darkMetal;

    // Glowing Trust tactical chest core bar
    const chestLed = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_chestLed`, { width: 0.12, height: 0.024, depth: 0.02 }, scene)
    );
    chestLed.parent = chestPlate;
    chestLed.position = new Vector3(0, 0.06, (torsoD + 0.05) / 2 + 0.005);
    chestLed.material = visorMat;

    // Back power pack
    const backpack = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_pack`, { width: 0.28, height: 0.36, depth: 0.12 }, scene)
    );
    backpack.parent = torsoMesh;
    backpack.position = new Vector3(0, 0.04, -(torsoD / 2 + 0.06));
    backpack.material = darkMetal;
  }

  // --- Head / Helmet + Glowing Visor (Headshot Hitbox!) ---
  const headPivot = new TransformNode(`enemy_${entityId}_headPivot`, scene);
  headPivot.parent = spine;
  headPivot.position = new Vector3(0, 0.58, 0);

  const headMesh = reg(
    MeshBuilder.CreateSphere(`enemy_${entityId}_head`, { diameter: 0.27, segments: 14 }, scene),
    'head',
    headshotMult
  );
  headMesh.parent = headPivot;
  headMesh.position = new Vector3(0, 0.13, 0);
  headMesh.material = isSuited ? skinMat : torsoMat;

  if (isSuited) {
    // Tactical shades + dark hair cap for suited Trust Agent
    const hair = reg(
      MeshBuilder.CreateSphere(`enemy_${entityId}_hair`, { diameter: 0.275, segments: 10 }, scene)
    );
    hair.parent = headMesh;
    hair.position = new Vector3(0, 0.03, -0.01);
    hair.scaling = new Vector3(1, 0.65, 1);
    hair.material = polymerMat;

    const shades = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_shades`, { width: 0.2, height: 0.052, depth: 0.08 }, scene),
      'head',
      headshotMult
    );
    shades.parent = headMesh;
    shades.position = new Vector3(0, 0.02, 0.11);
    shades.material = visorMat;
  } else {
    // Armored Trust Trooper helmet crest + glowing visor strip
    const helmetShell = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_helmet`, { width: 0.27, height: 0.24, depth: 0.29 }, scene),
      'head',
      headshotMult
    );
    helmetShell.parent = headMesh;
    helmetShell.position = new Vector3(0, 0.02, -0.01);
    helmetShell.material = darkMetal;

    const visor = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_visor`, { width: 0.22, height: 0.075, depth: 0.06 }, scene),
      'head',
      headshotMult
    );
    visor.parent = headMesh;
    visor.position = new Vector3(0, 0.015, 0.13);
    visor.material = visorMat;

    if (isSniper) {
      // Mono-lens crimson sniper rangefinder optic
      const optic = reg(
        MeshBuilder.CreateCylinder(`enemy_${entityId}_optic`, { diameter: 0.055, height: 0.08, tessellation: 10 }, scene)
      );
      optic.rotation.x = Math.PI / 2;
      optic.parent = headMesh;
      optic.position = new Vector3(0.06, 0.02, 0.155);
      optic.material = visorMat;
    }
  }

  // --- Articulated Arms + Weapon Grip ---
  const leftShoulder = new TransformNode(`enemy_${entityId}_lShoulder`, scene);
  leftShoulder.parent = spine;
  leftShoulder.position = new Vector3(-(torsoW / 2 + 0.08), 0.48, 0);

  const rightShoulder = new TransformNode(`enemy_${entityId}_rShoulder`, scene);
  rightShoulder.parent = spine;
  rightShoulder.position = new Vector3(torsoW / 2 + 0.08, 0.48, 0);

  const buildArm = (side: 'l' | 'r', shoulder: TransformNode): TransformNode => {
    if (!isSuited) {
      const pauldron = reg(
        MeshBuilder.CreateBox(
          `enemy_${entityId}_${side}Pauldron`,
          { width: isHeavy ? 0.2 : 0.15, height: 0.15, depth: 0.18 },
          scene
        ),
        'limb',
        0.75
      );
      pauldron.parent = shoulder;
      pauldron.material = torsoMat;
    }

    const upperArm = reg(
      MeshBuilder.CreateCylinder(`enemy_${entityId}_${side}UpperArm`, { diameter: 0.11, height: 0.3, tessellation: 10 }, scene),
      'limb',
      0.75
    );
    upperArm.parent = shoulder;
    upperArm.position = new Vector3(0, -0.15, 0);
    upperArm.material = torsoMat;

    const elbow = new TransformNode(`enemy_${entityId}_${side}Elbow`, scene);
    elbow.parent = shoulder;
    elbow.position = new Vector3(0, -0.3, 0);

    const forearm = reg(
      MeshBuilder.CreateCylinder(`enemy_${entityId}_${side}Forearm`, { diameter: 0.095, height: 0.28, tessellation: 10 }, scene),
      'limb',
      0.75
    );
    forearm.parent = elbow;
    forearm.position = new Vector3(0, -0.14, 0);
    forearm.material = isSuited ? torsoMat : darkMetal;

    const hand = new TransformNode(`enemy_${entityId}_${side}Hand`, scene);
    hand.parent = elbow;
    hand.position = new Vector3(0, -0.29, 0);

    const glove = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_${side}Glove`, { width: 0.08, height: 0.09, depth: 0.08 }, scene)
    );
    glove.parent = hand;
    glove.material = isSuited ? skinMat : polymerMat;

    return hand;
  };

  buildArm('l', leftShoulder);
  const rightHand = buildArm('r', rightShoulder);

  // --- Enemy Held Weapon + Muzzle Anchor + Optional Sniper Laser ---
  const weaponRoot = new TransformNode(`enemy_${entityId}_weapon`, scene);
  weaponRoot.parent = rightHand;
  weaponRoot.position = new Vector3(0, -0.02, 0.16);
  weaponRoot.rotation = new Vector3(Math.PI / 2, 0, 0);

  const wLen = isSniper ? 0.85 : isHeavy ? 0.65 : isSuited ? 0.42 : 0.56;
  const gunBody = reg(
    MeshBuilder.CreateBox(`enemy_${entityId}_gunBody`, { width: 0.06, height: 0.1, depth: wLen }, scene)
  );
  gunBody.parent = weaponRoot;
  gunBody.position = new Vector3(0, 0, wLen * 0.28);
  gunBody.material = polymerMat;

  const gunBarrel = reg(
    MeshBuilder.CreateCylinder(`enemy_${entityId}_gunBarrel`, { diameter: 0.032, height: wLen * 0.55, tessellation: 8 }, scene)
  );
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.parent = weaponRoot;
  gunBarrel.position = new Vector3(0, 0.02, wLen * 0.65);
  gunBarrel.material = steelMat;

  const muzzleNode = new TransformNode(`enemy_${entityId}_muzzle`, scene);
  muzzleNode.parent = weaponRoot;
  muzzleNode.position = new Vector3(0, 0.02, wLen * 0.95);

  // Sniper crimson laser sight beam
  const laserMat = assets.getOrCreatePBR('sniper_laser_beam', (m) => {
    m.albedoColor = new Color3(1.0, 0.05, 0.08);
    m.emissiveColor = new Color3(1.0, 0.08, 0.12);
    m.emissiveIntensity = 3.0;
    m.alpha = 0.68;
    m.metallic = 0;
    m.roughness = 0.2;
  });

  const laserBeam = MeshBuilder.CreateCylinder(
    `enemy_${entityId}_laser`,
    { diameter: 0.014, height: 1.0, tessellation: 6 },
    scene
  );
  laserBeam.parent = muzzleNode;
  laserBeam.rotation.x = Math.PI / 2;
  laserBeam.position = new Vector3(0, 0, 0.5);
  laserBeam.material = laserMat;
  laserBeam.isPickable = false;
  laserBeam.checkCollisions = false;
  laserBeam.isVisible = false;
  allMeshes.push(laserBeam);

  // --- Articulated Legs ---
  const leftHip = new TransformNode(`enemy_${entityId}_lHip`, scene);
  leftHip.parent = pelvis;
  leftHip.position = new Vector3(-0.11, -0.04, 0);

  const rightHip = new TransformNode(`enemy_${entityId}_rHip`, scene);
  rightHip.parent = pelvis;
  rightHip.position = new Vector3(0.11, -0.04, 0);

  const buildLeg = (side: 'l' | 'r', hip: TransformNode): TransformNode => {
    const thigh = reg(
      MeshBuilder.CreateCylinder(`enemy_${entityId}_${side}Thigh`, { diameter: 0.145, height: 0.44, tessellation: 10 }, scene),
      'limb',
      0.75
    );
    thigh.parent = hip;
    thigh.position = new Vector3(0, -0.22, 0);
    thigh.material = torsoMat;

    const knee = new TransformNode(`enemy_${entityId}_${side}Knee`, scene);
    knee.parent = hip;
    knee.position = new Vector3(0, -0.44, 0);

    const shin = reg(
      MeshBuilder.CreateCylinder(`enemy_${entityId}_${side}Shin`, { diameter: 0.12, height: 0.42, tessellation: 10 }, scene),
      'limb',
      0.75
    );
    shin.parent = knee;
    shin.position = new Vector3(0, -0.21, 0);
    shin.material = darkMetal;

    const boot = reg(
      MeshBuilder.CreateBox(`enemy_${entityId}_${side}Boot`, { width: 0.12, height: 0.1, depth: 0.24 }, scene)
    );
    boot.parent = knee;
    boot.position = new Vector3(0, -0.42, 0.05);
    boot.material = polymerMat;

    return knee;
  };

  const leftKnee = buildLeg('l', leftHip);
  const rightKnee = buildLeg('r', rightHip);

  // Animation state
  let walkCycle = Math.random() * Math.PI * 2;
  let hitFlashTimer = 0;
  let deathProgress = 0;
  let isDead = false;
  let deathFallAxis = -1; // falls backward by default

  const updateAnimation = (dt: number, pose: CharacterPose, moveSpeed = 3.2) => {
    // Hit emissive flash decay
    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - dt);
      const t = hitFlashTimer / 0.14;
      torsoMat.emissiveColor = new Color3(0.95 * t, 0.18 * t, 0.1 * t);
    } else if (torsoMat.emissiveColor.r > 0.001) {
      torsoMat.emissiveColor = Color3.Black();
    }

    if (pose === 'dead' || isDead) {
      isDead = true;
      laserBeam.isVisible = false;
      deathProgress = Math.min(1, deathProgress + dt * 3.4);
      const ease = 1 - Math.pow(1 - deathProgress, 3);
      bodyPivot.rotation.x = deathFallAxis * (Math.PI / 2 - 0.06) * ease;
      bodyPivot.position.y = -0.14 * ease;
      leftShoulder.rotation.x = -0.5 * ease;
      rightShoulder.rotation.x = -0.4 * ease;
      return;
    }

    const lerpRate = Math.min(1, dt * 12);

    if (pose === 'walk' || pose === 'run') {
      const rate = pose === 'run' ? moveSpeed * 2.4 : moveSpeed * 1.8;
      walkCycle += dt * rate;
      const swing = Math.sin(walkCycle) * (pose === 'run' ? 0.65 : 0.42);
      leftHip.rotation.x = swing;
      rightHip.rotation.x = -swing;
      leftKnee.rotation.x = Math.max(0, -swing) * 0.75;
      rightKnee.rotation.x = Math.max(0, swing) * 0.75;
      pelvis.position.y = 0.92 + Math.abs(Math.cos(walkCycle)) * 0.04;
      spine.rotation.x += ((pose === 'run' ? 0.14 : 0.06) - spine.rotation.x) * lerpRate;
      rightShoulder.rotation.x += (-1.25 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-0.95 - leftShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.z += (0.22 - leftShoulder.rotation.z) * lerpRate;
    } else if (pose === 'aim') {
      walkCycle += dt * 1.5;
      pelvis.position.y += (0.9 - pelvis.position.y) * lerpRate;
      leftHip.rotation.x += (-0.12 - leftHip.rotation.x) * lerpRate;
      rightHip.rotation.x += (0.14 - rightHip.rotation.x) * lerpRate;
      leftKnee.rotation.x += (0.12 - leftKnee.rotation.x) * lerpRate;
      rightKnee.rotation.x += (0.05 - rightKnee.rotation.x) * lerpRate;
      spine.rotation.x += (0.08 - spine.rotation.x) * lerpRate;
      // Raise weapon forward towards target
      rightShoulder.rotation.x += (-Math.PI / 2 + 0.06 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-Math.PI / 2 + 0.25 - leftShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.z += (0.35 - leftShoulder.rotation.z) * lerpRate;
    } else if (pose === 'crouch') {
      pelvis.position.y += (0.58 - pelvis.position.y) * lerpRate;
      leftHip.rotation.x += (-0.9 - leftHip.rotation.x) * lerpRate;
      rightHip.rotation.x += (-0.75 - rightHip.rotation.x) * lerpRate;
      leftKnee.rotation.x += (1.25 - leftKnee.rotation.x) * lerpRate;
      rightKnee.rotation.x += (1.1 - rightKnee.rotation.x) * lerpRate;
      spine.rotation.x += (0.24 - spine.rotation.x) * lerpRate;
      rightShoulder.rotation.x += (-1.3 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-1.1 - leftShoulder.rotation.x) * lerpRate;
    } else if (pose === 'stagger') {
      spine.rotation.x += (-0.38 - spine.rotation.x) * lerpRate;
      rightShoulder.rotation.x += (-0.4 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-0.5 - leftShoulder.rotation.x) * lerpRate;
    } else if (pose === 'rappel') {
      pelvis.position.y += (0.86 - pelvis.position.y) * lerpRate;
      leftHip.rotation.x += (-0.55 - leftHip.rotation.x) * lerpRate;
      rightHip.rotation.x += (-0.35 - rightHip.rotation.x) * lerpRate;
      leftKnee.rotation.x += (0.85 - leftKnee.rotation.x) * lerpRate;
      rightKnee.rotation.x += (0.65 - rightKnee.rotation.x) * lerpRate;
      rightShoulder.rotation.x += (-1.45 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-2.2 - leftShoulder.rotation.x) * lerpRate;
    } else {
      // Idle breathing
      walkCycle += dt * 1.8;
      pelvis.position.y += (0.92 + Math.sin(walkCycle) * 0.012 - pelvis.position.y) * lerpRate;
      leftHip.rotation.x *= 1 - lerpRate;
      rightHip.rotation.x *= 1 - lerpRate;
      leftKnee.rotation.x *= 1 - lerpRate;
      rightKnee.rotation.x *= 1 - lerpRate;
      spine.rotation.x *= 1 - lerpRate;
      rightShoulder.rotation.x += (-1.05 - rightShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.x += (-0.85 - leftShoulder.rotation.x) * lerpRate;
      leftShoulder.rotation.z += (0.2 - leftShoulder.rotation.z) * lerpRate;
    }
  };

  const triggerHitFlash = () => {
    hitFlashTimer = 0.14;
  };

  const triggerDeath = (knockbackDir?: Vector3) => {
    isDead = true;
    deathProgress = 0;
    if (knockbackDir && knockbackDir.z < 0) {
      deathFallAxis = -1;
    } else {
      deathFallAxis = -1;
    }
    // Disable hitboxes on death so dead bodies don't block player bullets
    for (const m of hitboxMeshes) {
      m.isPickable = false;
    }
    laserBeam.isVisible = false;
  };

  const setLaserSight = (enabled: boolean, length = 32) => {
    laserBeam.isVisible = enabled && !isDead;
    if (enabled) {
      laserBeam.scaling.y = length;
      laserBeam.position.z = length * 0.5;
    }
  };

  const getMuzzleWorldPosition = (): Vector3 => {
    muzzleNode.computeWorldMatrix(true);
    return muzzleNode.getAbsolutePosition().clone();
  };

  const getHeadWorldPosition = (): Vector3 => {
    headMesh.computeWorldMatrix(true);
    return headMesh.getAbsolutePosition().clone();
  };

  const setVisible = (visible: boolean) => {
    root.setEnabled(visible);
    for (const m of allMeshes) {
      m.isVisible = visible && (m !== laserBeam ? true : laserBeam.isVisible);
    }
  };

  const dispose = () => {
    torsoMat.dispose(false, false);
    if (options.visorColorHex) {
      visorMat.dispose(false, false);
    }
    for (const m of allMeshes) {
      m.dispose(false, false);
    }
    root.dispose(false, true);
  };

  return {
    entityId,
    archetype,
    root,
    headMesh,
    torsoMesh,
    muzzleNode,
    hitboxMeshes,
    allMeshes,
    updateAnimation,
    triggerHitFlash,
    triggerDeath,
    setLaserSight,
    getMuzzleWorldPosition,
    getHeadWorldPosition,
    setVisible,
    dispose,
  };
}
