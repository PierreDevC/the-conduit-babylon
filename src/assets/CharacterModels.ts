import {
  AbstractMesh,
  AnimationGroup,
  Color3,
  MeshBuilder,
  Node,
  PBRMaterial,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';
import { EnemyArchetype, HitboxZone, MeshMetadata, WeaponId } from '../core/types';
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

function findBoneTransform(rootNodes: Node[], boneSuffix: string): TransformNode | null {
  const target = boneSuffix.toLowerCase();
  for (const rn of rootNodes) {
    const desc = rn.getDescendants(false);
    for (const node of desc) {
      if (node instanceof TransformNode && node.name.toLowerCase().includes(target)) {
        return node;
      }
    }
  }
  return null;
}

function findAnimClip(groups: AnimationGroup[], candidates: string[]): AnimationGroup | null {
  for (const cand of candidates) {
    const lower = cand.toLowerCase();
    const match = groups.find((g) => g.name.toLowerCase().includes(lower));
    if (match) return match;
  }
  return null;
}

function archetypeWeaponId(archetype: EnemyArchetype): WeaponId {
  switch (archetype) {
    case 'balcony_sniper':
      return 'sniper';
    case 'trust_heavy':
      return 'scar';
    case 'trust_smg':
    case 'rappel_commando':
      return 'mp5';
    default:
      return 'mp5';
  }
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

  // Use the real Vanguard armored soldier GLB (diffuse + normal armor plates + real death clips)
  // across all Trust archetypes with distinct military armor & glowing visor styling for a cohesive
  // AAA military look (falling back to trust_operative only if trust_trooper is unavailable).
  const preferredModelKey = assets.hasModelContainer('trust_trooper')
    ? 'trust_trooper'
    : 'trust_operative';

  const hasRiggedGlb = assets.hasModelContainer(preferredModelKey);

  const visorColor = options.visorColorHex
    ? Color3.FromHexString(options.visorColorHex)
    : isSniper
      ? new Color3(1.0, 0.12, 0.16)
      : isHeavy
        ? new Color3(1.0, 0.56, 0.1)
        : isSuited
          ? new Color3(0.24, 0.58, 1.0)
          : isCommando
            ? new Color3(0.26, 0.96, 1.0)
            : new Color3(0.16, 0.84, 1.0);

  const armorTint = options.armorColorHex
    ? Color3.FromHexString(options.armorColorHex)
    : isHeavy
      ? new Color3(0.24, 0.26, 0.3)
      : isSniper
        ? new Color3(0.18, 0.22, 0.2)
        : isSuited
          ? new Color3(0.18, 0.24, 0.36)
          : isCommando
            ? new Color3(0.26, 0.33, 0.38)
            : new Color3(0.42, 0.47, 0.5);

  const scale = isHeavy ? 1.1 : isSniper ? 0.98 : isSuited ? 0.97 : 1.0;

  const root = new TransformNode(`enemy_${entityId}_root`, scene);
  const bodyPivot = new TransformNode(`enemy_${entityId}_bodyPivot`, scene);
  bodyPivot.parent = root;
  bodyPivot.scaling.setAll(scale);

  const hitboxMeshes: AbstractMesh[] = [];
  const allMeshes: AbstractMesh[] = [];
  const clonedMaterials: PBRMaterial[] = [];
  const animationGroups: AnimationGroup[] = [];

  // Invisible precision hitboxes aligned to real ~1.82m human skeleton
  const headMesh = MeshBuilder.CreateSphere(
    `enemy_${entityId}_hb_head`,
    { diameter: 0.3, segments: 10 },
    scene
  );
  headMesh.parent = bodyPivot;
  headMesh.position = new Vector3(0, 1.62, 0.02);
  headMesh.isVisible = false;
  tagHitbox(headMesh, entityId, 'head', headshotMult);
  hitboxMeshes.push(headMesh);
  allMeshes.push(headMesh);

  const torsoMesh = MeshBuilder.CreateBox(
    `enemy_${entityId}_hb_torso`,
    { width: isHeavy ? 0.54 : 0.46, height: 0.66, depth: 0.34 },
    scene
  );
  torsoMesh.parent = bodyPivot;
  torsoMesh.position = new Vector3(0, 1.15, 0);
  torsoMesh.isVisible = false;
  tagHitbox(torsoMesh, entityId, 'torso', 1.0);
  hitboxMeshes.push(torsoMesh);
  allMeshes.push(torsoMesh);

  const legsMesh = MeshBuilder.CreateBox(
    `enemy_${entityId}_hb_legs`,
    { width: 0.44, height: 0.82, depth: 0.32 },
    scene
  );
  legsMesh.parent = bodyPivot;
  legsMesh.position = new Vector3(0, 0.42, 0);
  legsMesh.isVisible = false;
  tagHitbox(legsMesh, entityId, 'limb', 0.75);
  hitboxMeshes.push(legsMesh);
  allMeshes.push(legsMesh);

  // Weapon anchor & muzzle node (stays at crisp 1.0m world scale, tracks character aiming/stance)
  const weaponAnchor = new TransformNode(`enemy_${entityId}_weaponAnchor`, scene);
  weaponAnchor.parent = bodyPivot;
  weaponAnchor.position = new Vector3(0.22, 1.28, 0.24);

  const muzzleNode = new TransformNode(`enemy_${entityId}_muzzle`, scene);
  muzzleNode.parent = weaponAnchor;
  muzzleNode.position = new Vector3(0, 0.03, isSniper ? 0.72 : 0.48);

  // Instantiate real GLB weapon in the enemy's hands if preloaded
  const heldWeaponKey = archetypeWeaponId(archetype);
  let weaponInstRoot: TransformNode | null = null;
  if (assets.hasModelContainer(heldWeaponKey)) {
    const wEntries = assets.instantiateModel(heldWeaponKey, `enemy_${entityId}_wpn`, {
      doNotInstantiate: true,
      cloneMaterials: false,
    });
    if (wEntries && wEntries.rootNodes.length > 0) {
      const wWrap = new TransformNode(`enemy_${entityId}_wpnWrap`, scene);
      wWrap.parent = weaponAnchor;
      const manifestWpn = assets.getManifestModel(heldWeaponKey);
      wWrap.rotation.y = manifestWpn?.forwardYawRad ?? (heldWeaponKey === 'mp5' || heldWeaponKey === 'sniper' ? Math.PI : 0);
      wWrap.scaling.setAll(heldWeaponKey === 'scar' ? 0.82 : 0.95);
      for (const rn of wEntries.rootNodes) {
        rn.parent = wWrap;
      }
      for (const m of wWrap.getChildMeshes(false)) {
        m.isPickable = false;
        m.checkCollisions = false;
        allMeshes.push(m);
      }
      weaponInstRoot = wWrap;
    }
  } else {
    const gunFallback = MeshBuilder.CreateBox(
      `enemy_${entityId}_gunFb`,
      { width: 0.06, height: 0.1, depth: isSniper ? 0.82 : 0.54 },
      scene
    );
    gunFallback.parent = weaponAnchor;
    gunFallback.position = new Vector3(0, 0, 0.22);
    gunFallback.material = lib.getMaterial('weapon_polymer');
    gunFallback.isPickable = false;
    allMeshes.push(gunFallback);
  }

  // Sniper crimson laser sight beam
  const laserMat = assets.getOrCreatePBR('sniper_laser_beam', (m) => {
    m.albedoColor = new Color3(1.0, 0.05, 0.08);
    m.emissiveColor = new Color3(1.0, 0.08, 0.12);
    m.emissiveIntensity = 3.0;
    m.alpha = 0.72;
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

  // Rigged skeletal animation clips & bone trackers
  let headBoneNode: TransformNode | null = null;
  let rightHandBoneNode: TransformNode | null = null;
  let clipIdle: AnimationGroup | null = null;
  let clipWalk: AnimationGroup | null = null;
  let clipRun: AnimationGroup | null = null;
  let clipCrouch: AnimationGroup | null = null;
  let clipDeath: AnimationGroup | null = null;
  let activeClip: AnimationGroup | null = null;
  let hasRealDeathClip = false;
  let glbModelRoot: TransformNode | null = null;

  if (hasRiggedGlb) {
    const entries = assets.instantiateModel(preferredModelKey, `char_${entityId}`, {
      doNotInstantiate: true,
      cloneMaterials: true,
    });

    if (entries && entries.rootNodes.length > 0) {
      const modelWrap = new TransformNode(`enemy_${entityId}_glbWrap`, scene);
      modelWrap.parent = bodyPivot;
      const manifestEntry = assets.getManifestModel(preferredModelKey);
      modelWrap.position.y = manifestEntry?.groundOffsetY ?? 0;
      modelWrap.rotation.y = manifestEntry?.forwardYawRad ?? 0;
      modelWrap.scaling.setAll(manifestEntry?.scale ?? 1.0);
      glbModelRoot = modelWrap;

      for (const rn of entries.rootNodes) {
        rn.parent = modelWrap;
      }

      // Style cloned PBR materials for Conduit Trust archetype identity + glowing visors
      const visualMeshes = modelWrap.getChildMeshes(false);
      for (const m of visualMeshes) {
        m.isPickable = false;
        m.checkCollisions = false;
        allMeshes.push(m);

        if (m.material instanceof PBRMaterial) {
          const mat = m.material;
          if (!clonedMaterials.includes(mat)) {
            clonedMaterials.push(mat);
          }
          const lowerName = mat.name.toLowerCase();
          mat.environmentIntensity = 1.05;

          if (lowerName.includes('visor')) {
            // Glowing Trust helmet visor
            mat.albedoColor = visorColor.scale(0.45);
            mat.emissiveColor = visorColor.clone();
            mat.emissiveIntensity = 2.4;
            mat.metallic = 0.88;
            mat.roughness = 0.12;
          } else if (lowerName.includes('joint')) {
            // Dark charcoal tactical joint undersuit (never bright glowing robot rings)
            mat.albedoColor = new Color3(0.11, 0.13, 0.17);
            mat.emissiveColor = Color3.Black();
            mat.metallic = 0.35;
            mat.roughness = 0.62;
          } else {
            // Armored body tinting while preserving original diffuse + normal maps
            mat.albedoColor = armorTint.clone();
            mat.metallic = isHeavy ? 0.55 : isSniper ? 0.36 : 0.44;
            mat.roughness = isHeavy ? 0.38 : 0.45;
          }
        }
      }

      // Locate Mixamo bones for dynamic hitbox & hand tracking
      headBoneNode = findBoneTransform(entries.rootNodes, 'head');
      rightHandBoneNode = findBoneTransform(entries.rootNodes, 'righthand');

      // Register & configure smooth skeletal AnimationGroups
      for (const ag of entries.animationGroups) {
        ag.stop();
        ag.enableBlending = true;
        ag.blendingSpeed = 0.14;
        animationGroups.push(ag);
      }

      clipIdle = findAnimClip(animationGroups, ['soldier_idle', 'idle']);
      clipWalk = findAnimClip(animationGroups, ['soldier_forward', 'walk']);
      clipRun = findAnimClip(animationGroups, ['soldier_forward', 'run', 'walk']);
      clipCrouch = findAnimClip(animationGroups, ['sneak_pose', 'soldier_idle', 'idle']);
      const deathCandidates =
        Math.random() > 0.5
          ? ['soldier_death1', 'soldier_death2']
          : ['soldier_death2', 'soldier_death1'];
      clipDeath = findAnimClip(animationGroups, deathCandidates);
      hasRealDeathClip = clipDeath !== null;

      if (clipIdle) {
        clipIdle.start(true, 1.0);
        activeClip = clipIdle;
      }
    }
  } else {
    // Graceful visual fallback only if GLB containers weren't preloaded
    const fallbackMat = lib.getMaterial('trust_armor_dark').clone(`fb_${entityId}`) as PBRMaterial;
    clonedMaterials.push(fallbackMat);
    const body = MeshBuilder.CreateCylinder(
      `enemy_${entityId}_fbBody`,
      { diameterTop: 0.44, diameterBottom: 0.38, height: 1.45, tessellation: 14 },
      scene
    );
    body.parent = bodyPivot;
    body.position.y = 0.75;
    body.material = fallbackMat;
    body.isPickable = false;
    allMeshes.push(body);

    const helm = MeshBuilder.CreateSphere(`enemy_${entityId}_fbHelm`, { diameter: 0.28, segments: 12 }, scene);
    helm.parent = bodyPivot;
    helm.position.y = 1.62;
    helm.material = fallbackMat;
    helm.isPickable = false;
    allMeshes.push(helm);
  }

  // Runtime state
  let hitFlashTimer = 0;
  let deathProgress = 0;
  let isDead = false;
  let idleTime = Math.random() * Math.PI * 2;
  const savedEmissives = new Map<PBRMaterial, Color3>();
  for (const m of clonedMaterials) {
    savedEmissives.set(m, m.emissiveColor.clone());
  }

  const switchClip = (target: AnimationGroup | null, loop = true, speedRatio = 1.0) => {
    if (!target || target === activeClip) {
      if (target && Math.abs(target.speedRatio - speedRatio) > 0.05) {
        target.speedRatio = speedRatio;
      }
      return;
    }
    if (activeClip) {
      activeClip.stop();
    }
    target.start(loop, speedRatio);
    activeClip = target;
  };

  const syncTrackersFromSkeleton = () => {
    if (!headBoneNode && !rightHandBoneNode) return;
    root.computeWorldMatrix(true);
    const invRoot = root.getWorldMatrix().clone().invert();

    if (headBoneNode && !isDead) {
      headBoneNode.computeWorldMatrix(true);
      const localHead = Vector3.TransformCoordinates(headBoneNode.getAbsolutePosition(), invRoot);
      if (Number.isFinite(localHead.y) && localHead.y > 0.4 && localHead.y < 2.2) {
        headMesh.position.set(localHead.x / scale, (localHead.y + 0.06) / scale, localHead.z / scale);
      }
    }

    if (rightHandBoneNode && !isDead) {
      rightHandBoneNode.computeWorldMatrix(true);
      const localHand = Vector3.TransformCoordinates(rightHandBoneNode.getAbsolutePosition(), invRoot);
      if (Number.isFinite(localHand.y) && localHand.y > 0.3 && localHand.y < 2.0) {
        weaponAnchor.position.set(
          localHand.x / scale,
          localHand.y / scale,
          Math.max(0.18, localHand.z / scale + 0.14)
        );
      }
    }
  };

  const updateAnimation = (dt: number, pose: CharacterPose, moveSpeed = 3.2) => {
    idleTime += dt;

    // Hit flash emissive pulse on body armor materials
    if (hitFlashTimer > 0) {
      hitFlashTimer = Math.max(0, hitFlashTimer - dt);
      const t = hitFlashTimer / 0.14;
      for (const mat of clonedMaterials) {
        if (!mat.name.toLowerCase().includes('visor')) {
          const base = savedEmissives.get(mat) ?? Color3.Black();
          mat.emissiveColor.set(
            base.r + 0.95 * t,
            base.g + 0.18 * t,
            base.b + 0.1 * t
          );
        }
      }
    } else {
      for (const mat of clonedMaterials) {
        const base = savedEmissives.get(mat);
        if (base && !mat.emissiveColor.equalsWithEpsilon(base, 0.002)) {
          mat.emissiveColor.copyFrom(base);
        }
      }
    }

    if (pose === 'dead' || isDead) {
      isDead = true;
      laserBeam.isVisible = false;
      deathProgress = Math.min(1, deathProgress + dt * 2.8);

      if (hasRealDeathClip && clipDeath) {
        switchClip(clipDeath, false, 1.15);
        // Drop weapon neatly to ground during death clip
        weaponAnchor.position.y = Math.max(0.1, weaponAnchor.position.y - dt * 2.2);
        weaponAnchor.rotation.z = Math.min(Math.PI / 2, weaponAnchor.rotation.z + dt * 3.0);
      } else {
        // Clean grounded collapse for models without dedicated death clip (trust_operative)
        const ease = 1 - Math.pow(1 - deathProgress, 3);
        bodyPivot.rotation.x = -(Math.PI / 2 - 0.05) * ease;
        bodyPivot.position.y = 0.14 * ease;
        weaponAnchor.position.y = 1.28 * (1 - ease * 0.85);
      }
      return;
    }

    // Pose-driven skeletal AnimationGroup selection
    if (pose === 'run') {
      switchClip(clipRun ?? clipWalk ?? clipIdle, true, Math.max(0.85, moveSpeed / 3.4));
      bodyPivot.position.y = 0;
      weaponAnchor.rotation.x = 0.08;
    } else if (pose === 'walk') {
      switchClip(clipWalk ?? clipIdle, true, Math.max(0.75, moveSpeed / 3.0));
      bodyPivot.position.y = 0;
      weaponAnchor.rotation.x = 0.04;
    } else if (pose === 'crouch') {
      switchClip(clipCrouch ?? clipIdle, true, 0.85);
      bodyPivot.position.y = clipCrouch === clipIdle ? -0.32 : 0;
      weaponAnchor.rotation.x = 0;
    } else if (pose === 'aim') {
      switchClip(clipIdle, true, 0.9);
      bodyPivot.position.y = 0;
      weaponAnchor.rotation.x = Math.sin(idleTime * 2.0) * 0.015;
    } else if (pose === 'stagger') {
      switchClip(clipIdle, true, 0.5);
      bodyPivot.rotation.x = -0.18 * Math.sin(idleTime * 14);
    } else if (pose === 'rappel') {
      switchClip(clipCrouch ?? clipIdle, true, 0.7);
      bodyPivot.position.y = 0;
    } else {
      switchClip(clipIdle, true, 1.0);
      bodyPivot.position.y = 0;
      bodyPivot.rotation.x *= Math.max(0, 1 - dt * 10);
      weaponAnchor.rotation.x = 0.12;
    }

    syncTrackersFromSkeleton();
  };

  const triggerHitFlash = () => {
    hitFlashTimer = 0.14;
  };

  const triggerDeath = (_knockbackDir?: Vector3) => {
    isDead = true;
    deathProgress = 0;
    for (const m of hitboxMeshes) {
      m.isPickable = false;
    }
    laserBeam.isVisible = false;
    if (hasRealDeathClip && clipDeath) {
      switchClip(clipDeath, false, 1.15);
    } else {
      for (const ag of animationGroups) {
        ag.stop();
      }
    }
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
      if (hitboxMeshes.includes(m)) {
        m.isVisible = false; // Hitboxes stay invisible
      } else if (m === laserBeam) {
        m.isVisible = visible && laserBeam.isVisible;
      } else {
        m.isVisible = visible;
      }
    }
  };

  const dispose = () => {
    for (const ag of animationGroups) {
      ag.stop();
      ag.dispose();
    }
    animationGroups.length = 0;

    // Dispose meshes & transform hierarchies BEFORE cloned materials to avoid WebGL dangling shader/program warnings
    for (const m of allMeshes) {
      if (!m.isDisposed()) {
        m.material = null;
        m.dispose(false, false);
      }
    }
    weaponInstRoot?.dispose(false, true);
    glbModelRoot?.dispose(false, true);
    root.dispose(false, true);

    for (const mat of clonedMaterials) {
      mat.dispose(false, false);
    }
    clonedMaterials.length = 0;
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
