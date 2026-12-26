import {
  AbstractMesh,
  Color3,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';
import { MeshMetadata, SurfaceType } from '../core/types';
import { ProceduralTextureLibrary } from './ProceduralTextures';

export interface PropHandle {
  readonly root: TransformNode;
  readonly meshes: AbstractMesh[];
  readonly collisionMeshes: AbstractMesh[];
  dispose(): void;
}

export interface MetalDetectorHandle extends PropHandle {
  setAlarm(active: boolean): void;
}

export interface ExplosiveCanisterHandle extends PropHandle {
  readonly canisterId: string;
  readonly hitMesh: AbstractMesh;
}

export interface MetroTrainHandle extends PropHandle {
  readonly doorMeshes: AbstractMesh[];
  setDoorsOpen(open: boolean): void;
  update(dt: number): void;
}

export interface AnimatedPickupHandle extends PropHandle {
  readonly primaryMesh: AbstractMesh;
  setAseRevealed?(revealed: boolean): void;
  update(dt: number): void;
}

function tagWorldProp(
  mesh: AbstractMesh,
  surfaceType: SurfaceType,
  extra?: Partial<MeshMetadata>
): void {
  const meta: MeshMetadata = {
    surfaceType,
    hitboxZone: 'world',
    ...extra,
  };
  mesh.metadata = meta;
}

function makePropDispose(root: TransformNode, meshes: AbstractMesh[]): () => void {
  return () => {
    for (const m of meshes) {
      if (!m.isDisposed()) {
        m.dispose(false, false);
      }
    }
    root.dispose(false, true);
  };
}

function attachGlbProp(
  assets: AssetRegistry,
  modelKey: string,
  namePrefix: string,
  parent: TransformNode,
  meshesOut: AbstractMesh[],
  options?: {
    scaleMultiplier?: number;
    offset?: Vector3;
    rotationY?: number;
    cloneMaterials?: boolean;
    tintColor?: Color3;
  }
): TransformNode | null {
  if (!assets.hasModelContainer(modelKey)) return null;
  const entries = assets.instantiateModel(modelKey, namePrefix, {
    doNotInstantiate: true,
    cloneMaterials: options?.cloneMaterials ?? false,
  });
  if (!entries || entries.rootNodes.length === 0) return null;

  const manifestEntry = assets.getManifestModel(modelKey);
  const wrap = new TransformNode(`${namePrefix}_glb`, parent.getScene());
  wrap.parent = parent;
  const s = (manifestEntry?.scale ?? 1.0) * (options?.scaleMultiplier ?? 1.0);
  wrap.scaling.setAll(s);
  wrap.position.set(
    options?.offset?.x ?? 0,
    (manifestEntry?.groundOffsetY ?? 0) * s + (options?.offset?.y ?? 0),
    options?.offset?.z ?? 0
  );
  wrap.rotation.y = (manifestEntry?.forwardYawRad ?? 0) + (options?.rotationY ?? 0);

  for (const rn of entries.rootNodes) {
    rn.parent = wrap;
  }

  for (const m of wrap.getChildMeshes(false)) {
    m.isPickable = false;
    m.checkCollisions = false;
    if (m.material instanceof PBRMaterial) {
      m.material.environmentIntensity = 1.05;
      if (options?.tintColor) {
        m.material.albedoColor = options.tintColor.clone();
      }
    }
    meshesOut.push(m);
  }
  return wrap;
}

// ============================================================================
// 1. Metal Detector Arch (Walk-through security gate with working alarm LED)
// ============================================================================

export function createMetalDetectorArch(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0
): MetalDetectorHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const metalMat = lib.getMaterial('brushed_metal');
  const darkMat = lib.getMaterial('dark_gunmetal');

  const ledMat = new PBRMaterial(`${name}_ledMat`, scene);
  ledMat.albedoColor = new Color3(0.1, 0.85, 0.35);
  ledMat.emissiveColor = new Color3(0.1, 0.95, 0.4);
  ledMat.emissiveIntensity = 1.6;
  ledMat.metallic = 0.2;
  ledMat.roughness = 0.2;

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  for (const side of [-1, 1]) {
    const pillar = MeshBuilder.CreateBox(
      `${name}_pillar_${side > 0 ? 'r' : 'l'}`,
      { width: 0.22, height: 2.35, depth: 0.68 },
      scene
    );
    pillar.parent = root;
    pillar.position = new Vector3(side * 0.82, 1.175, 0);
    pillar.material = metalMat;
    pillar.checkCollisions = true;
    tagWorldProp(pillar, 'metal');
    meshes.push(pillar);
    collisionMeshes.push(pillar);

    const basePlate = MeshBuilder.CreateBox(
      `${name}_base_${side > 0 ? 'r' : 'l'}`,
      { width: 0.3, height: 0.08, depth: 0.78 },
      scene
    );
    basePlate.parent = root;
    basePlate.position = new Vector3(side * 0.82, 0.04, 0);
    basePlate.material = darkMat;
    tagWorldProp(basePlate, 'metal');
    meshes.push(basePlate);
  }

  const header = MeshBuilder.CreateBox(
    `${name}_header`,
    { width: 1.9, height: 0.32, depth: 0.72 },
    scene
  );
  header.parent = root;
  header.position = new Vector3(0, 2.48, 0);
  header.material = darkMat;
  header.checkCollisions = true;
  tagWorldProp(header, 'metal');
  meshes.push(header);
  collisionMeshes.push(header);

  for (const zSign of [-1, 1]) {
    const ledBar = MeshBuilder.CreateBox(
      `${name}_led_${zSign > 0 ? 'f' : 'b'}`,
      { width: 1.35, height: 0.1, depth: 0.04 },
      scene
    );
    ledBar.parent = root;
    ledBar.position = new Vector3(0, 2.48, zSign * 0.365);
    ledBar.material = ledMat;
    meshes.push(ledBar);
  }

  const setAlarm = (active: boolean) => {
    if (active) {
      ledMat.albedoColor = new Color3(1.0, 0.12, 0.12);
      ledMat.emissiveColor = new Color3(1.0, 0.14, 0.12);
      ledMat.emissiveIntensity = 3.0;
    } else {
      ledMat.albedoColor = new Color3(0.1, 0.85, 0.35);
      ledMat.emissiveColor = new Color3(0.1, 0.95, 0.4);
      ledMat.emissiveIntensity = 1.6;
    }
  };

  return {
    root,
    meshes,
    collisionMeshes,
    setAlarm,
    dispose: () => {
      ledMat.dispose(false, false);
      makePropDispose(root, meshes)();
    },
  };
}

// ============================================================================
// 2. Ticket / Check-In Kiosk (Poly Haven walnut veneer + brushed steel + backlit screen)
// ============================================================================

export function createTicketKiosk(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0
): PropHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const metalMat = lib.getMaterial('brushed_metal');
  const woodMat = lib.getMaterial('wood_panel');
  const darkMat = lib.getMaterial('dark_gunmetal');
  const screenMat = lib.getMaterial('departure_board');
  const cyanMat = lib.getMaterial('visor_cyan');

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  const body = MeshBuilder.CreateBox(`${name}_body`, { width: 0.96, height: 1.56, depth: 0.66 }, scene);
  body.parent = root;
  body.position = new Vector3(0, 0.78, 0);
  body.material = darkMat;
  body.checkCollisions = true;
  tagWorldProp(body, 'metal');
  meshes.push(body);
  collisionMeshes.push(body);

  // Architectural walnut veneer side/front trim panels
  const woodFront = MeshBuilder.CreateBox(`${name}_woodFront`, { width: 0.84, height: 0.92, depth: 0.04 }, scene);
  woodFront.parent = root;
  woodFront.position = new Vector3(0, 0.48, 0.33);
  woodFront.material = woodMat;
  meshes.push(woodFront);

  const counterTrim = MeshBuilder.CreateBox(`${name}_trim`, { width: 1.06, height: 0.08, depth: 0.76 }, scene);
  counterTrim.parent = root;
  counterTrim.position = new Vector3(0, 1.0, 0.05);
  counterTrim.material = metalMat;
  meshes.push(counterTrim);

  const screen = MeshBuilder.CreatePlane(`${name}_screen`, { width: 0.76, height: 0.44 }, scene);
  screen.parent = root;
  screen.position = new Vector3(0, 1.32, 0.34);
  screen.rotation.x = -0.22;
  screen.material = screenMat;
  tagWorldProp(screen, 'glass');
  meshes.push(screen);

  const headerGlow = MeshBuilder.CreateBox(`${name}_glow`, { width: 0.85, height: 0.045, depth: 0.04 }, scene);
  headerGlow.parent = root;
  headerGlow.position = new Vector3(0, 1.58, 0.31);
  headerGlow.material = cyanMat;
  meshes.push(headerGlow);

  return {
    root,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 3. Concourse Seating Bench (Row of airport seats, solid waist-high cover)
// ============================================================================

export function createConcourseBench(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0,
  seatCount = 4
): PropHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const chromeMat = lib.getMaterial('chrome_steel');
  const leatherMat = lib.getMaterial('bench_leather');

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  const seatW = 0.64;
  const totalW = seatCount * seatW + 0.16;

  const beam = MeshBuilder.CreateBox(`${name}_beam`, { width: totalW, height: 0.08, depth: 0.12 }, scene);
  beam.parent = root;
  beam.position = new Vector3(0, 0.38, 0);
  beam.material = chromeMat;
  meshes.push(beam);

  for (const side of [-1, 1]) {
    const leg = MeshBuilder.CreateBox(`${name}_leg_${side}`, { width: 0.08, height: 0.42, depth: 0.56 }, scene);
    leg.parent = root;
    leg.position = new Vector3(side * (totalW / 2 - 0.18), 0.21, 0);
    leg.material = chromeMat;
    meshes.push(leg);
  }

  for (let i = 0; i < seatCount; i++) {
    const x = -((seatCount - 1) * seatW) / 2 + i * seatW;

    const cushion = MeshBuilder.CreateBox(`${name}_seat_${i}`, { width: seatW - 0.06, height: 0.09, depth: 0.52 }, scene);
    cushion.parent = root;
    cushion.position = new Vector3(x, 0.46, 0.04);
    cushion.material = leatherMat;
    tagWorldProp(cushion, 'metal');
    meshes.push(cushion);

    const backrest = MeshBuilder.CreateBox(`${name}_back_${i}`, { width: seatW - 0.06, height: 0.54, depth: 0.09 }, scene);
    backrest.parent = root;
    backrest.position = new Vector3(x, 0.76, -0.2);
    backrest.rotation.x = -0.14;
    backrest.material = leatherMat;
    tagWorldProp(backrest, 'metal');
    meshes.push(backrest);
  }

  for (let i = 0; i <= seatCount; i++) {
    const x = -(seatCount * seatW) / 2 + i * seatW;
    const arm = MeshBuilder.CreateBox(`${name}_arm_${i}`, { width: 0.04, height: 0.24, depth: 0.42 }, scene);
    arm.parent = root;
    arm.position = new Vector3(x, 0.58, 0.02);
    arm.material = chromeMat;
    meshes.push(arm);
  }

  const collider = MeshBuilder.CreateBox(
    `${name}_collider`,
    { width: totalW + 0.05, height: 1.02, depth: 0.68 },
    scene
  );
  collider.parent = root;
  collider.position = new Vector3(0, 0.51, 0);
  collider.isVisible = false;
  collider.isPickable = false;
  collider.checkCollisions = true;
  meshes.push(collider);
  collisionMeshes.push(collider);

  return {
    root,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 4. Luggage Cart (Airport baggage tug & trolley with real Poly Haven GLB suitcases!)
// ============================================================================

export function createLuggageCart(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0,
  variant: 'tug' | 'trolley' = 'tug'
): PropHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const metalMat = lib.getMaterial('brushed_metal');
  const darkMat = lib.getMaterial('dark_gunmetal');
  const cautionMat = lib.getMaterial('caution_stripes');
  const chromeMat = lib.getMaterial('chrome_steel');

  const tealMat = assets.getOrCreatePBR('airport_tug_teal', (m) => {
    m.albedoColor = new Color3(0.24, 0.48, 0.56);
    m.metallic = 0.48;
    m.roughness = 0.32;
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 0.4;
  });

  const luggageMat = assets.getOrCreatePBR('airport_luggage_dark', (m) => {
    m.albedoColor = new Color3(0.18, 0.16, 0.15);
    m.metallic = 0.1;
    m.roughness = 0.72;
  });

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  if (variant === 'tug') {
    const chassis = MeshBuilder.CreateBox(`${name}_chassis`, { width: 1.35, height: 0.48, depth: 2.8 }, scene);
    chassis.parent = root;
    chassis.position = new Vector3(0, 0.44, 0);
    chassis.material = tealMat;
    chassis.checkCollisions = true;
    tagWorldProp(chassis, 'metal');
    meshes.push(chassis);
    collisionMeshes.push(chassis);

    const bumper = MeshBuilder.CreateBox(`${name}_bumper`, { width: 1.38, height: 0.14, depth: 2.86 }, scene);
    bumper.parent = root;
    bumper.position = new Vector3(0, 0.26, 0);
    bumper.material = cautionMat;
    meshes.push(bumper);

    const hood = MeshBuilder.CreateBox(`${name}_hood`, { width: 1.24, height: 0.42, depth: 0.85 }, scene);
    hood.parent = root;
    hood.position = new Vector3(0, 0.85, 0.92);
    hood.material = metalMat;
    hood.checkCollisions = true;
    tagWorldProp(hood, 'metal');
    meshes.push(hood);
    collisionMeshes.push(hood);

    const cargoBox = MeshBuilder.CreateBox(`${name}_cargo`, { width: 1.15, height: 0.62, depth: 1.5 }, scene);
    cargoBox.parent = root;
    cargoBox.position = new Vector3(0, 0.98, -0.5);
    cargoBox.material = metalMat;
    cargoBox.checkCollisions = true;
    tagWorldProp(cargoBox, 'metal');
    meshes.push(cargoBox);
    collisionMeshes.push(cargoBox);

    // Top luggage suitcase GLB perched on flatbed if loaded
    attachGlbProp(assets, 'luggage_suitcase', `${name}_suit1`, root, meshes, {
      scaleMultiplier: 0.85,
      offset: new Vector3(0, 1.3, -0.45),
      rotationY: 0.2,
    });

    for (const wx of [-0.64, 0.64]) {
      for (const wz of [-0.95, 0.95]) {
        const wheel = MeshBuilder.CreateCylinder(
          `${name}_w_${wx}_${wz}`,
          { diameter: 0.42, height: 0.18, tessellation: 12 },
          scene
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.parent = root;
        wheel.position = new Vector3(wx, 0.21, wz);
        wheel.material = darkMat;
        meshes.push(wheel);
      }
    }
  } else {
    const deck = MeshBuilder.CreateBox(`${name}_deck`, { width: 0.72, height: 0.08, depth: 1.1 }, scene);
    deck.parent = root;
    deck.position = new Vector3(0, 0.18, 0);
    deck.material = chromeMat;
    deck.checkCollisions = true;
    tagWorldProp(deck, 'metal');
    meshes.push(deck);
    collisionMeshes.push(deck);

    const handleFrame = MeshBuilder.CreateBox(`${name}_handle`, { width: 0.68, height: 0.92, depth: 0.06 }, scene);
    handleFrame.parent = root;
    handleFrame.position = new Vector3(0, 0.64, -0.5);
    handleFrame.material = chromeMat;
    meshes.push(handleFrame);

    const glbBag = attachGlbProp(assets, 'luggage_suitcase', `${name}_glbBag`, root, meshes, {
      scaleMultiplier: 0.72,
      offset: new Vector3(0, 0.22, 0.08),
      rotationY: Math.PI / 2,
    });

    if (!glbBag) {
      const bag1 = MeshBuilder.CreateBox(`${name}_bag1`, { width: 0.56, height: 0.34, depth: 0.72 }, scene);
      bag1.parent = root;
      bag1.position = new Vector3(0, 0.4, 0.08);
      bag1.material = luggageMat;
      bag1.checkCollisions = true;
      tagWorldProp(bag1, 'carpet');
      meshes.push(bag1);
      collisionMeshes.push(bag1);
    } else {
      const bagCol = MeshBuilder.CreateBox(`${name}_bagCol`, { width: 0.62, height: 0.56, depth: 0.8 }, scene);
      bagCol.parent = root;
      bagCol.position = new Vector3(0, 0.48, 0.08);
      bagCol.isVisible = false;
      bagCol.isPickable = false;
      bagCol.checkCollisions = true;
      meshes.push(bagCol);
      collisionMeshes.push(bagCol);
    }
  }

  return {
    root,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 5. Explosive Red Canister (Poly Haven GLB propane tank + crimson hazard finish)
// ============================================================================

export function createExplosiveCanister(
  scene: Scene,
  assets: AssetRegistry,
  canisterId: string,
  position = Vector3.Zero()
): ExplosiveCanisterHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const canisterMat = lib.getMaterial('canister_red');
  const darkMat = lib.getMaterial('dark_gunmetal');
  const hazardGlow = lib.getMaterial('visor_amber');

  const root = new TransformNode(`canister_${canisterId}`, scene);
  root.position.copyFrom(position);

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  // Primary pickable & collidable hitMesh (parent for visual GLB so disabling hitMesh hides canister cleanly)
  const hitMesh = MeshBuilder.CreateCylinder(
    `canister_${canisterId}_body`,
    { diameter: 0.56, height: 1.02, tessellation: 16 },
    scene
  );
  hitMesh.parent = root;
  hitMesh.position = new Vector3(0, 0.51, 0);
  hitMesh.checkCollisions = true;
  hitMesh.isPickable = true;
  hitMesh.metadata = {
    tag: 'canister',
    canisterId,
    hitboxZone: 'canister',
    destructible: true,
    surfaceType: 'metal',
  } as MeshMetadata;
  meshes.push(hitMesh);
  collisionMeshes.push(hitMesh);

  const glbWrap = attachGlbProp(assets, 'gas_canister', `canister_${canisterId}`, hitMesh, meshes, {
    scaleMultiplier: 1.3,
    offset: new Vector3(0, -0.51, 0),
    cloneMaterials: true,
    tintColor: new Color3(0.88, 0.14, 0.12),
  });

  if (glbWrap) {
    hitMesh.isVisible = false;
    // Glowing pressure beacon on top valve so players immediately spot explosive canisters in combat!
    const beacon = MeshBuilder.CreateSphere(
      `canister_${canisterId}_beacon`,
      { diameter: 0.09, segments: 8 },
      scene
    );
    beacon.parent = hitMesh;
    beacon.position = new Vector3(0, 0.48, 0);
    beacon.material = hazardGlow;
    beacon.isPickable = false;
    meshes.push(beacon);
  } else {
    hitMesh.material = canisterMat;
    for (const y of [-0.45, 0.48]) {
      const rim = MeshBuilder.CreateTorus(
        `canister_${canisterId}_rim_${y}`,
        { diameter: 0.56, thickness: 0.04, tessellation: 16 },
        scene
      );
      rim.parent = hitMesh;
      rim.position = new Vector3(0, y, 0);
      rim.material = darkMat;
      rim.isPickable = false;
      meshes.push(rim);
    }
  }

  return {
    canisterId,
    root,
    hitMesh,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 6. Pickups: Health Pack (GLB), Ammo Box (GLB), Trust Data Disk, ASE Glyph Node
// ============================================================================

export function createHealthPack(
  scene: Scene,
  assets: AssetRegistry,
  pickupId: string,
  position = Vector3.Zero()
): AnimatedPickupHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const bodyMat = lib.getMaterial('health_pack_body');

  const root = new TransformNode(`pickup_health_${pickupId}`, scene);
  root.position.copyFrom(position);

  const meshes: AbstractMesh[] = [];

  const pack = MeshBuilder.CreateBox(`health_${pickupId}_box`, { width: 0.44, height: 0.18, depth: 0.34 }, scene);
  pack.parent = root;
  pack.position = new Vector3(0, 0.28, 0);
  pack.metadata = { tag: 'pickup', pickupId, surfaceType: 'metal' } as MeshMetadata;
  meshes.push(pack);

  const glbWrap = attachGlbProp(assets, 'health_pack', `health_${pickupId}`, pack, meshes, {
    scaleMultiplier: 1.0,
    offset: new Vector3(0, -0.08, 0),
  });
  if (glbWrap) {
    pack.isVisible = false;
  } else {
    pack.material = bodyMat;
  }

  let phase = Math.random() * Math.PI * 2;
  return {
    root,
    primaryMesh: pack,
    meshes,
    collisionMeshes: [],
    update: (dt: number) => {
      phase += dt * 2.2;
      pack.rotation.y += dt * 1.1;
      pack.position.y = 0.28 + Math.sin(phase) * 0.05;
    },
    dispose: makePropDispose(root, meshes),
  };
}

export function createAmmoBox(
  scene: Scene,
  assets: AssetRegistry,
  pickupId: string,
  position = Vector3.Zero()
): AnimatedPickupHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const bodyMat = lib.getMaterial('ammo_crate_body');
  const glowMat = lib.getMaterial('ammo_crate_glow');

  const root = new TransformNode(`pickup_ammo_${pickupId}`, scene);
  root.position.copyFrom(position);

  const meshes: AbstractMesh[] = [];

  const crate = MeshBuilder.CreateBox(`ammo_${pickupId}_crate`, { width: 0.62, height: 0.32, depth: 0.38 }, scene);
  crate.parent = root;
  crate.position = new Vector3(0, 0.18, 0);
  crate.metadata = { tag: 'pickup', pickupId, surfaceType: 'metal' } as MeshMetadata;
  meshes.push(crate);

  const glbWrap = attachGlbProp(assets, 'tactical_crate', `ammo_${pickupId}`, crate, meshes, {
    scaleMultiplier: 1.05,
    offset: new Vector3(0, -0.18, 0),
    rotationY: Math.PI / 2,
  });

  if (glbWrap) {
    crate.isVisible = false;
  } else {
    crate.material = bodyMat;
  }

  // Iconic Conduit amber tactical status beacon strip
  const glowTop = MeshBuilder.CreateBox(`ammo_${pickupId}_glow`, { width: 0.44, height: 0.025, depth: 0.09 }, scene);
  glowTop.parent = crate;
  glowTop.position = new Vector3(0, 0.22, 0);
  glowTop.material = glowMat;
  meshes.push(glowTop);

  let phase = Math.random() * Math.PI * 2;
  return {
    root,
    primaryMesh: crate,
    meshes,
    collisionMeshes: [],
    update: (dt: number) => {
      phase += dt * 3.0;
      const pulse = 1.0 + Math.sin(phase) * 0.04;
      glowTop.scaling.set(pulse, 1, pulse);
    },
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 7. New Grounded Airport Dressing Props (Poly Haven GLBs for Level Builder!)
// ============================================================================

export function createAirportChair(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0
): PropHandle {
  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;
  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  const glb = attachGlbProp(assets, 'airport_chair', name, root, meshes);
  if (!glb) {
    return createConcourseBench(scene, assets, name, position, rotationY, 1);
  }

  const col = MeshBuilder.CreateBox(`${name}_col`, { width: 0.7, height: 1.05, depth: 0.68 }, scene);
  col.parent = root;
  col.position = new Vector3(0, 0.525, 0);
  col.isVisible = false;
  col.isPickable = false;
  col.checkCollisions = true;
  meshes.push(col);
  collisionMeshes.push(col);

  return {
    root,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

export function createFireExtinguisher(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0
): PropHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;
  const meshes: AbstractMesh[] = [];

  const glb = attachGlbProp(assets, 'fire_extinguisher', name, root, meshes);
  if (!glb) {
    const cyl = MeshBuilder.CreateCylinder(`${name}_cyl`, { diameter: 0.18, height: 0.6, tessellation: 12 }, scene);
    cyl.parent = root;
    cyl.position.y = 0.3;
    cyl.material = lib.getMaterial('canister_red');
    meshes.push(cyl);
  }

  return {
    root,
    meshes,
    collisionMeshes: [],
    dispose: makePropDispose(root, meshes),
  };
}

export function createSuitcaseProp(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0,
  scaleMultiplier = 1.0
): PropHandle {
  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;
  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];

  const glb = attachGlbProp(assets, 'luggage_suitcase', name, root, meshes, { scaleMultiplier });
  if (!glb) {
    const box = MeshBuilder.CreateBox(`${name}_fb`, { width: 0.8, height: 0.35, depth: 0.25 }, scene);
    box.parent = root;
    box.position.y = 0.175;
    meshes.push(box);
  }

  const col = MeshBuilder.CreateBox(
    `${name}_col`,
    { width: 0.9 * scaleMultiplier, height: 0.4 * scaleMultiplier, depth: 0.3 * scaleMultiplier },
    scene
  );
  col.parent = root;
  col.position.y = 0.2 * scaleMultiplier;
  col.isVisible = false;
  col.isPickable = false;
  col.checkCollisions = true;
  meshes.push(col);
  collisionMeshes.push(col);

  return {
    root,
    meshes,
    collisionMeshes,
    dispose: makePropDispose(root, meshes),
  };
}

// ============================================================================
// 8. Trust Data Disk, ASE Glyph Node, Flight Board & Metro Train Car
// ============================================================================

export function createTrustDataDisk(
  scene: Scene,
  assets: AssetRegistry,
  diskId: string,
  position = Vector3.Zero(),
  hiddenUntilAse = true
): AnimatedPickupHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const coreMat = lib.getMaterial('ase_energy_core');
  const glyphMat = lib.getMaterial('ase_glyph_glow');
  const chromeMat = lib.getMaterial('chrome_steel');

  const root = new TransformNode(`trust_disk_${diskId}`, scene);
  root.position.copyFrom(position);

  const meshes: AbstractMesh[] = [];

  const diskPivot = new TransformNode(`trust_disk_${diskId}_pivot`, scene);
  diskPivot.parent = root;
  diskPivot.position = new Vector3(0, 0.85, 0);

  const disc = MeshBuilder.CreateCylinder(
    `trust_disk_${diskId}_disc`,
    { diameter: 0.42, height: 0.06, tessellation: 8 },
    scene
  );
  disc.parent = diskPivot;
  disc.rotation.x = Math.PI / 2;
  disc.material = chromeMat;
  disc.metadata = {
    tag: 'ase_target',
    scannableId: diskId,
    pickupId: diskId,
    surfaceType: 'energy',
  } as MeshMetadata;
  meshes.push(disc);

  const innerCore = MeshBuilder.CreateCylinder(
    `trust_disk_${diskId}_core`,
    { diameter: 0.22, height: 0.08, tessellation: 12 },
    scene
  );
  innerCore.parent = diskPivot;
  innerCore.rotation.x = Math.PI / 2;
  innerCore.material = coreMat;
  meshes.push(innerCore);

  const outerRing = MeshBuilder.CreateTorus(
    `trust_disk_${diskId}_ring`,
    { diameter: 0.56, thickness: 0.025, tessellation: 24 },
    scene
  );
  outerRing.parent = diskPivot;
  outerRing.material = coreMat;
  meshes.push(outerRing);

  const glyphHalo = MeshBuilder.CreatePlane(`trust_disk_${diskId}_halo`, { size: 0.72 }, scene);
  glyphHalo.parent = diskPivot;
  glyphHalo.material = glyphMat;
  meshes.push(glyphHalo);

  let aseRevealed = !hiddenUntilAse;
  const applyVisibility = () => {
    const vis = aseRevealed ? 1.0 : 0.16;
    for (const m of meshes) {
      m.visibility = vis;
    }
  };
  applyVisibility();

  let phase = Math.random() * Math.PI * 2;
  return {
    root,
    primaryMesh: disc,
    meshes,
    collisionMeshes: [],
    setAseRevealed: (revealed: boolean) => {
      aseRevealed = revealed;
      applyVisibility();
    },
    update: (dt: number) => {
      phase += dt * 2.4;
      diskPivot.rotation.y += dt * 1.4;
      outerRing.rotation.x += dt * 2.1;
      diskPivot.position.y = 0.85 + Math.sin(phase) * 0.08;
    },
    dispose: makePropDispose(root, meshes),
  };
}

export function createAseGlyphNode(
  scene: Scene,
  assets: AssetRegistry,
  targetId: string,
  position = Vector3.Zero(),
  rotationY = 0
): AnimatedPickupHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const glyphMat = lib.getMaterial('ase_glyph_glow');
  const coreMat = lib.getMaterial('ase_energy_core');

  const root = new TransformNode(`ase_glyph_${targetId}`, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];

  const plane = MeshBuilder.CreatePlane(`ase_glyph_${targetId}_plane`, { size: 1.15 }, scene);
  plane.parent = root;
  plane.material = glyphMat;
  plane.metadata = {
    tag: 'ase_target',
    scannableId: targetId,
    surfaceType: 'energy',
  } as MeshMetadata;
  meshes.push(plane);

  const ring = MeshBuilder.CreateTorus(
    `ase_glyph_${targetId}_ring`,
    { diameter: 0.7, thickness: 0.03, tessellation: 24 },
    scene
  );
  ring.parent = root;
  ring.rotation.x = Math.PI / 2;
  ring.material = coreMat;
  meshes.push(ring);

  let phase = 0;
  return {
    root,
    primaryMesh: plane,
    meshes,
    collisionMeshes: [],
    setAseRevealed: (revealed: boolean) => {
      const vis = revealed ? 1.0 : 0.22;
      plane.visibility = vis;
      ring.visibility = vis;
    },
    update: (dt: number) => {
      phase += dt * 1.8;
      plane.rotation.z += dt * 0.45;
      ring.rotation.z -= dt * 1.1;
      const s = 1.0 + Math.sin(phase * 2) * 0.06;
      plane.scaling.setAll(s);
    },
    dispose: makePropDispose(root, meshes),
  };
}

export function createFlightBoardSign(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0,
  width = 3.2,
  height = 1.5
): PropHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const darkMat = lib.getMaterial('dark_gunmetal');
  const boardMat = lib.getMaterial('departure_board');

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];

  const housing = MeshBuilder.CreateBox(`${name}_housing`, { width: width + 0.14, height: height + 0.14, depth: 0.18 }, scene);
  housing.parent = root;
  housing.material = darkMat;
  tagWorldProp(housing, 'metal');
  meshes.push(housing);

  for (const zSign of [-1, 1]) {
    const face = MeshBuilder.CreatePlane(`${name}_face_${zSign}`, { width, height }, scene);
    face.parent = root;
    face.position.z = zSign * 0.096;
    if (zSign < 0) face.rotation.y = Math.PI;
    face.material = boardMat;
    tagWorldProp(face, 'glass');
    meshes.push(face);
  }

  for (const sx of [-width * 0.38, width * 0.38]) {
    const strut = MeshBuilder.CreateCylinder(`${name}_strut_${sx}`, { diameter: 0.06, height: 1.4, tessellation: 8 }, scene);
    strut.parent = root;
    strut.position = new Vector3(sx, height / 2 + 0.7, 0);
    strut.material = darkMat;
    meshes.push(strut);
  }

  return {
    root,
    meshes,
    collisionMeshes: [],
    dispose: makePropDispose(root, meshes),
  };
}

export function createMetroTrainCar(
  scene: Scene,
  assets: AssetRegistry,
  name: string,
  position = Vector3.Zero(),
  rotationY = 0
): MetroTrainHandle {
  const lib = new ProceduralTextureLibrary(scene, assets);
  const liveryMat = lib.getMaterial('metro_train_livery');
  const chromeMat = lib.getMaterial('chrome_steel');
  const darkMat = lib.getMaterial('dark_gunmetal');
  const glassMat = lib.getMaterial('glass_window');
  const lightMat = lib.getMaterial('ceiling_light');

  const seatRedMat = assets.getOrCreatePBR('metro_seat_red', (m) => {
    m.albedoColor = new Color3(0.62, 0.12, 0.14);
    m.metallic = 0.08;
    m.roughness = 0.5;
  });

  const interiorWallMat = assets.getOrCreatePBR('metro_interior_cream', (m) => {
    m.albedoColor = new Color3(0.76, 0.73, 0.66);
    m.metallic = 0.12;
    m.roughness = 0.45;
  });

  const root = new TransformNode(name, scene);
  root.position.copyFrom(position);
  root.rotation.y = rotationY;

  const meshes: AbstractMesh[] = [];
  const collisionMeshes: AbstractMesh[] = [];
  const doorMeshes: AbstractMesh[] = [];

  const carLen = 18.0;
  const carW = 3.2;
  const carH = 3.2;

  const floor = MeshBuilder.CreateBox(`${name}_floor`, { width: carW, height: 0.2, depth: carLen }, scene);
  floor.parent = root;
  floor.position = new Vector3(0, 0.1, 0);
  floor.material = darkMat;
  floor.checkCollisions = true;
  tagWorldProp(floor, 'metal');
  meshes.push(floor);
  collisionMeshes.push(floor);

  const roof = MeshBuilder.CreateBox(`${name}_roof`, { width: carW, height: 0.24, depth: carLen }, scene);
  roof.parent = root;
  roof.position = new Vector3(0, carH, 0);
  roof.material = chromeMat;
  roof.checkCollisions = true;
  tagWorldProp(roof, 'metal');
  meshes.push(roof);
  collisionMeshes.push(roof);

  const interiorLightStrip = MeshBuilder.CreateBox(
    `${name}_lightStrip`,
    { width: 0.55, height: 0.06, depth: carLen - 1.5 },
    scene
  );
  interiorLightStrip.parent = root;
  interiorLightStrip.position = new Vector3(0, carH - 0.15, 0);
  interiorLightStrip.material = lightMat;
  meshes.push(interiorLightStrip);

  const cabinLight = new PointLight(`${name}_cabinLight`, new Vector3(0, carH - 0.4, 0), scene);
  cabinLight.parent = root;
  cabinLight.diffuse = new Color3(1.0, 0.94, 0.8);
  cabinLight.intensity = 10;
  cabinLight.range = 16;

  for (const zSign of [-1, 1]) {
    const endWall = MeshBuilder.CreateBox(`${name}_end_${zSign}`, { width: carW, height: carH, depth: 0.22 }, scene);
    endWall.parent = root;
    endWall.position = new Vector3(0, carH / 2, zSign * (carLen / 2));
    endWall.material = darkMat;
    endWall.checkCollisions = true;
    tagWorldProp(endWall, 'metal');
    meshes.push(endWall);
    collisionMeshes.push(endWall);
  }

  const farWall = MeshBuilder.CreateBox(`${name}_farWall`, { width: 0.18, height: carH, depth: carLen }, scene);
  farWall.parent = root;
  farWall.position = new Vector3(carW / 2 - 0.09, carH / 2, 0);
  farWall.material = liveryMat;
  farWall.checkCollisions = true;
  tagWorldProp(farWall, 'metal');
  meshes.push(farWall);
  collisionMeshes.push(farWall);

  for (const zCenter of [-5.1, 5.1]) {
    const seg = MeshBuilder.CreateBox(`${name}_nearWall_${zCenter}`, { width: 0.18, height: carH, depth: 7.8 }, scene);
    seg.parent = root;
    seg.position = new Vector3(-(carW / 2 - 0.09), carH / 2, zCenter);
    seg.material = liveryMat;
    seg.checkCollisions = true;
    tagWorldProp(seg, 'metal');
    meshes.push(seg);
    collisionMeshes.push(seg);

    const win = MeshBuilder.CreateBox(`${name}_win_${zCenter}`, { width: 0.22, height: 1.05, depth: 4.8 }, scene);
    win.parent = root;
    win.position = new Vector3(-(carW / 2 - 0.09), 2.0, zCenter);
    win.material = glassMat;
    meshes.push(win);
  }

  const doorHeader = MeshBuilder.CreateBox(`${name}_doorHeader`, { width: 0.22, height: 0.65, depth: 2.5 }, scene);
  doorHeader.parent = root;
  doorHeader.position = new Vector3(-(carW / 2 - 0.09), carH - 0.325, 0);
  doorHeader.material = liveryMat;
  meshes.push(doorHeader);

  const leftDoor = MeshBuilder.CreateBox(`${name}_doorLeft`, { width: 0.1, height: 2.35, depth: 1.2 }, scene);
  leftDoor.parent = root;
  leftDoor.position = new Vector3(-(carW / 2 - 0.04), 1.35, -0.6);
  leftDoor.material = chromeMat;
  leftDoor.checkCollisions = true;
  tagWorldProp(leftDoor, 'metal');
  meshes.push(leftDoor);
  collisionMeshes.push(leftDoor);
  doorMeshes.push(leftDoor);

  const rightDoor = MeshBuilder.CreateBox(`${name}_doorRight`, { width: 0.1, height: 2.35, depth: 1.2 }, scene);
  rightDoor.parent = root;
  rightDoor.position = new Vector3(-(carW / 2 - 0.04), 1.35, 0.6);
  rightDoor.material = chromeMat;
  rightDoor.checkCollisions = true;
  tagWorldProp(rightDoor, 'metal');
  meshes.push(rightDoor);
  collisionMeshes.push(rightDoor);
  doorMeshes.push(rightDoor);

  for (const zPos of [-6.8, -4.6, -2.6, 2.6, 4.6, 6.8]) {
    const seat = MeshBuilder.CreateBox(`${name}_seat_${zPos}`, { width: 0.85, height: 0.85, depth: 0.55 }, scene);
    seat.parent = root;
    seat.position = new Vector3(carW / 2 - 0.65, 0.55, zPos);
    seat.material = seatRedMat;
    meshes.push(seat);

    const pole = MeshBuilder.CreateCylinder(`${name}_pole_${zPos}`, { diameter: 0.05, height: carH - 0.2, tessellation: 8 }, scene);
    pole.parent = root;
    pole.position = new Vector3(0.25, carH / 2, zPos);
    pole.material = chromeMat;
    meshes.push(pole);
  }

  const liner = MeshBuilder.CreateBox(`${name}_liner`, { width: 0.04, height: 2.6, depth: carLen - 0.4 }, scene);
  liner.parent = root;
  liner.position = new Vector3(carW / 2 - 0.2, 1.5, 0);
  liner.material = interiorWallMat;
  meshes.push(liner);

  let doorsOpen = true;
  let doorSlide = 1;

  const applyDoorPositions = () => {
    const offset = 0.6 + doorSlide * 1.15;
    leftDoor.position.z = -offset;
    rightDoor.position.z = offset;
    leftDoor.checkCollisions = doorSlide < 0.7;
    rightDoor.checkCollisions = doorSlide < 0.7;
  };
  applyDoorPositions();

  return {
    root,
    meshes,
    collisionMeshes,
    doorMeshes,
    setDoorsOpen: (open: boolean) => {
      doorsOpen = open;
    },
    update: (dt: number) => {
      const target = doorsOpen ? 1 : 0;
      if (Math.abs(doorSlide - target) > 0.002) {
        doorSlide += (target - doorSlide) * Math.min(1, dt * 4.5);
        applyDoorPositions();
      }
    },
    dispose: () => {
      cabinLight.dispose();
      makePropDispose(root, meshes)();
    },
  };
}

export function registerPropFactories(assets: AssetRegistry): void {
  assets.registerMeshFactory('prop_metal_detector', (scene, name) =>
    createMetalDetectorArch(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_ticket_kiosk', (scene, name) =>
    createTicketKiosk(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_concourse_bench', (scene, name) =>
    createConcourseBench(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_luggage_cart', (scene, name) =>
    createLuggageCart(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_explosive_canister', (scene, name) =>
    createExplosiveCanister(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_health_pack', (scene, name) =>
    createHealthPack(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_ammo_box', (scene, name) =>
    createAmmoBox(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_trust_disk', (scene, name) =>
    createTrustDataDisk(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_metro_train', (scene, name) =>
    createMetroTrainCar(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_airport_chair', (scene, name) =>
    createAirportChair(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_fire_extinguisher', (scene, name) =>
    createFireExtinguisher(scene, assets, name).root
  );
  assets.registerMeshFactory('prop_suitcase', (scene, name) =>
    createSuitcaseProp(scene, assets, name).root
  );
}
