import {
  AbstractMesh,
  Color3,
  DynamicTexture,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  Texture,
  TransformNode,
  Vector3,
  VertexBuffer,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';
import {
  DoorDef,
  ExplosiveBarrelDef,
  MeshMetadata,
  SurfaceType,
  Vec3,
} from '../core/types';
import {
  createExplosiveCanister,
  ProceduralMaterialId,
  ProceduralTextureLibrary,
} from '../assets';

export interface LevelBuildContext {
  scene: Scene;
  assets: AssetRegistry;
  materials: ProceduralTextureLibrary;
  rootNode: TransformNode;
  collisionMeshes: AbstractMesh[];
  doors: DoorDef[];
  explosiveBarrels: ExplosiveBarrelDef[];
  shadowCasters: AbstractMesh[];
  reflectiveTargets: AbstractMesh[];
  disposables: Array<() => void>;
}

/**
 * Tags a static world geometry mesh with proper SurfaceType & MeshMetadata
 * for ballistics impact decals, sparks, and audio cues.
 */
export function tagWorldMesh(
  mesh: AbstractMesh,
  surfaceType: SurfaceType,
  extra?: Partial<MeshMetadata>
): void {
  mesh.metadata = {
    tag: 'world',
    hitboxZone: 'world',
    surfaceType,
    ...extra,
  } as MeshMetadata;
}

/**
 * Scales box vertex UVs to real-world metric tiling so shared PBR materials
 * stay sharp and distortion-free on walls, floors, and ceilings of any dimension.
 */
export function applyBoxMetricUVs(
  mesh: Mesh,
  width: number,
  height: number,
  depth: number,
  tileSizeMeters = 3.0
): void {
  const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
  if (!uvs || uvs.length < 48) return;

  const inv = 1 / Math.max(0.25, tileSizeMeters);
  const faceScales: Array<[number, number]> = [
    [width * inv, height * inv],
    [width * inv, height * inv],
    [depth * inv, height * inv],
    [depth * inv, height * inv],
    [width * inv, depth * inv],
    [width * inv, depth * inv],
  ];

  const scaled = new Float32Array(uvs.length);
  for (let face = 0; face < 6; face++) {
    const [su, sv] = faceScales[face];
    for (let v = 0; v < 4; v++) {
      const idx = (face * 4 + v) * 2;
      scaled[idx] = uvs[idx] * su;
      scaled[idx + 1] = uvs[idx + 1] * sv;
    }
  }
  mesh.setVerticesData(VertexBuffer.UVKind, scaled, false);
}

/**
 * Retrieves or creates the rich photographic American Walnut wood panel PBR material
 * using Poly Haven's preloaded `pbr:wood_panel:*` textures (with warm walnut fallback).
 */
export function getWoodPanelMaterial(ctx: LevelBuildContext): PBRMaterial {
  const existing = ctx.assets.getMaterial<PBRMaterial>('wood_panel');
  if (existing) return existing;

  return ctx.assets.getOrCreatePBR('level_wood_panel', (mat) => {
    const albedo = ctx.assets.getTexture<Texture>('pbr:wood_panel:albedo');
    const normal = ctx.assets.getTexture<Texture>('pbr:wood_panel:normal');
    const arm = ctx.assets.getTexture<Texture>('pbr:wood_panel:arm');

    if (albedo) {
      mat.albedoTexture = albedo;
      mat.albedoColor = new Color3(0.92, 0.88, 0.84);
    } else {
      mat.albedoColor = new Color3(0.32, 0.2, 0.13);
    }
    if (normal) {
      mat.bumpTexture = normal;
      mat.bumpTexture.level = 0.85;
    }
    if (arm) {
      mat.metallicTexture = arm;
      mat.useAmbientOcclusionFromMetallicTextureRed = true;
      mat.useRoughnessFromMetallicTextureGreen = true;
      mat.useMetallnessFromMetallicTextureBlue = true;
      mat.useRoughnessFromMetallicTextureAlpha = false;
      mat.roughness = 1.0;
      mat.metallic = 1.0;
    } else {
      mat.metallic = 0.06;
      mat.roughness = 0.42;
    }
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.25;
    mat.clearCoat.roughness = 0.28;
  });
}

export interface BoxOpts {
  name: string;
  width: number;
  height: number;
  depth: number;
  position: Vec3;
  materialId?: ProceduralMaterialId;
  material?: Material;
  surfaceType?: SurfaceType;
  tileSize?: number;
  collision?: boolean;
  pickable?: boolean;
  castShadow?: boolean;
  receiveShadows?: boolean;
  reflectInMirror?: boolean;
  rotation?: Vec3;
  parent?: TransformNode;
}

/**
 * Creates a metric-UV-tiled solid architectural box (floor slab, wall, column, trim, beam).
 */
export function createArchBox(ctx: LevelBuildContext, opts: BoxOpts): Mesh {
  const mesh = MeshBuilder.CreateBox(
    opts.name,
    { width: opts.width, height: opts.height, depth: opts.depth },
    ctx.scene
  );
  mesh.parent = opts.parent ?? ctx.rootNode;
  mesh.position.set(opts.position.x, opts.position.y, opts.position.z);
  if (opts.rotation) {
    mesh.rotation.set(opts.rotation.x, opts.rotation.y, opts.rotation.z);
  }

  if (opts.material) {
    mesh.material = opts.material;
  } else if (opts.materialId) {
    mesh.material = ctx.materials.getMaterial(opts.materialId);
  }

  if (opts.tileSize !== undefined && opts.tileSize > 0) {
    applyBoxMetricUVs(mesh, opts.width, opts.height, opts.depth, opts.tileSize);
  }

  const collidable = opts.collision !== false;
  mesh.checkCollisions = collidable;
  mesh.isPickable = opts.pickable !== false;
  mesh.receiveShadows = opts.receiveShadows !== false;

  tagWorldMesh(mesh, opts.surfaceType ?? 'concrete');

  if (collidable) {
    ctx.collisionMeshes.push(mesh);
  }
  if (opts.castShadow) {
    ctx.shadowCasters.push(mesh);
  }
  if (opts.reflectInMirror) {
    ctx.reflectiveTargets.push(mesh);
  }
  return mesh;
}

/**
 * Instantiates a real preloaded CC0/MIT `.glb` prop from `AssetRegistry` (e.g.
 * `'luggage_suitcase'`, `'tactical_crate'`, `'airport_chair'`, `'fire_extinguisher'`)
 * using manifest scale/groundOffsetY/forwardYawRad, with an optional clean collider box.
 */
export function placeManifestProp(
  ctx: LevelBuildContext,
  opts: {
    modelKey: string;
    name: string;
    position: Vec3;
    rotationY?: number;
    scaleMultiplier?: number;
    surfaceType?: SurfaceType;
    colliderSize?: Vec3;
    castShadow?: boolean;
    reflectInMirror?: boolean;
    parent?: TransformNode;
  }
): TransformNode | null {
  const holder = new TransformNode(opts.name, ctx.scene);
  holder.parent = opts.parent ?? ctx.rootNode;
  holder.position.set(opts.position.x, opts.position.y, opts.position.z);
  holder.rotation.y = opts.rotationY ?? 0;

  const entry = ctx.assets.getManifestModel(opts.modelKey);
  const instantiated = ctx.assets.instantiateModel(opts.modelKey, opts.name, {
    doNotInstantiate: true,
    cloneMaterials: false,
  });

  if (!instantiated || instantiated.rootNodes.length === 0) {
    holder.dispose();
    return null;
  }

  const baseScale = (entry?.scale ?? 1.0) * (opts.scaleMultiplier ?? 1.0);
  const groundOffsetY = (entry?.groundOffsetY ?? 0) * baseScale;
  const forwardYaw = entry?.forwardYawRad ?? 0;

  const subPivot = new TransformNode(`${opts.name}_pivot`, ctx.scene);
  subPivot.parent = holder;
  subPivot.position.y = groundOffsetY;
  subPivot.rotation.y = forwardYaw;
  subPivot.scaling.setAll(baseScale);

  const surface = opts.surfaceType ?? 'metal';

  for (const node of instantiated.rootNodes) {
    node.parent = subPivot;
    const childMeshes =
      node instanceof AbstractMesh
        ? [node, ...node.getChildMeshes(false)]
        : node.getChildMeshes(false);

    for (const m of childMeshes) {
      m.checkCollisions = false; // Use clean unified collider below to prevent snagging
      m.isPickable = true;
      m.receiveShadows = true;
      tagWorldMesh(m, surface);
      if (opts.castShadow) {
        ctx.shadowCasters.push(m);
      }
      if (opts.reflectInMirror) {
        ctx.reflectiveTargets.push(m);
      }
    }
  }

  if (opts.colliderSize) {
    const col = MeshBuilder.CreateBox(
      `${opts.name}_col`,
      {
        width: opts.colliderSize.x,
        height: opts.colliderSize.y,
        depth: opts.colliderSize.z,
      },
      ctx.scene
    );
    col.parent = holder;
    col.position.set(0, opts.colliderSize.y * 0.5, 0);
    col.isVisible = false;
    col.isPickable = false;
    col.checkCollisions = true;
    ctx.collisionMeshes.push(col);
  }

  ctx.disposables.push(() => {
    instantiated.dispose();
    holder.dispose(false, true);
  });

  return holder;
}

/**
 * Adds architectural depth along a straight wall run: beveled dark steel baseboard,
 * mid-wall walnut/metal chair rail & wainscoting dado, upper crown reveal molding,
 * and optional ceiling-height metallic cable conduit tray.
 */
export function addWallTrimRun(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    axis: 'z' | 'x';
    wallFaceCoord: number;
    inwardSign: 1 | -1;
    spanStart: number;
    spanEnd: number;
    floorY: number;
    ceilingY: number;
    useWoodWainscot?: boolean;
    includeCableTray?: boolean;
    parent?: TransformNode;
  }
): void {
  const length = Math.abs(opts.spanEnd - opts.spanStart);
  if (length < 0.3) return;
  const spanMid = (opts.spanStart + opts.spanEnd) * 0.5;

  const makeStrip = (
    suffix: string,
    protrusion: number,
    height: number,
    yCenter: number,
    mat: Material | undefined,
    matId: ProceduralMaterialId | undefined,
    tileSize = 2.0
  ) => {
    const pos: Vec3 =
      opts.axis === 'z'
        ? { x: opts.wallFaceCoord + opts.inwardSign * (protrusion * 0.5), y: yCenter, z: spanMid }
        : { x: spanMid, y: yCenter, z: opts.wallFaceCoord + opts.inwardSign * (protrusion * 0.5) };
    const width = opts.axis === 'z' ? protrusion : length;
    const depth = opts.axis === 'z' ? length : protrusion;
    createArchBox(ctx, {
      name: `${opts.name}_${suffix}`,
      width,
      height,
      depth,
      position: pos,
      material: mat,
      materialId: matId,
      surfaceType: 'metal',
      tileSize,
      collision: false,
      pickable: false,
      parent: opts.parent,
    });
  };

  // 1. Dark gunmetal beveled baseboard skirting
  makeStrip('baseboard', 0.08, 0.2, opts.floorY + 0.1, undefined, 'dark_gunmetal', 1.6);

  // 2. Lower wainscoting dado + mid-wall brushed steel chair rail bumper
  if (opts.useWoodWainscot) {
    makeStrip(
      'wainscot',
      0.04,
      0.92,
      opts.floorY + 0.66,
      getWoodPanelMaterial(ctx),
      undefined,
      2.0
    );
  }
  makeStrip('chair_rail', 0.1, 0.1, opts.floorY + 1.15, undefined, 'brushed_metal', 1.6);

  // 3. Upper architectural crown fascia reveal
  if (opts.ceilingY - opts.floorY > 3.2) {
    makeStrip('crown_fascia', 0.12, 0.22, opts.ceilingY - 0.16, undefined, 'dark_gunmetal', 2.0);
  }

  // 4. Industrial wall cable tray / conduit near upper third
  if (opts.includeCableTray && opts.ceilingY - opts.floorY > 3.0) {
    makeStrip('cable_tray', 0.14, 0.09, opts.ceilingY - 0.58, undefined, 'chrome_steel', 1.4);
  }
}

/**
 * Builds a multi-tiered architectural structural column (chamfered steel plinth base,
 * fluted shaft, brushed metal band collar, and upper capital bracket) instead of a plain box.
 */
export function createArchitecturalColumn(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    x: number;
    z: number;
    floorY: number;
    height: number;
    radius?: number;
    shaftMatId?: ProceduralMaterialId;
    reflectInMirror?: boolean;
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.x, opts.floorY, opts.z);

  const r = opts.radius ?? 0.44;
  const w = r * 2;
  const h = opts.height;

  // Heavy dark gunmetal plinth base
  createArchBox(ctx, {
    name: `${opts.name}_plinth`,
    width: w + 0.24,
    height: 0.42,
    depth: w + 0.24,
    position: { x: 0, y: 0.21, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    tileSize: 1.5,
    castShadow: true,
    reflectInMirror: opts.reflectInMirror,
    parent: root,
  });

  // Main structural column shaft
  createArchBox(ctx, {
    name: `${opts.name}_shaft`,
    width: w,
    height: h,
    depth: w,
    position: { x: 0, y: h * 0.5, z: 0 },
    materialId: opts.shaftMatId ?? 'brushed_metal',
    surfaceType: 'metal',
    tileSize: 1.8,
    castShadow: true,
    reflectInMirror: opts.reflectInMirror,
    parent: root,
  });

  // Vertical recessed corner reveal flanges for realistic structural I-beam profile
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      createArchBox(ctx, {
        name: `${opts.name}_flange_${sx}_${sz}`,
        width: 0.12,
        height: h - 0.6,
        depth: 0.12,
        position: { x: sx * (r + 0.02), y: h * 0.5, z: sz * (r + 0.02) },
        materialId: 'dark_gunmetal',
        surfaceType: 'metal',
        collision: false,
        pickable: false,
        parent: root,
      });
    }
  }

  // Mid-height brushed chrome accent collar
  createArchBox(ctx, {
    name: `${opts.name}_collar`,
    width: w + 0.14,
    height: 0.14,
    depth: w + 0.14,
    position: { x: 0, y: Math.min(2.6, h * 0.55), z: 0 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // Stepped upper capital bracket
  createArchBox(ctx, {
    name: `${opts.name}_capital`,
    width: w + 0.3,
    height: 0.32,
    depth: w + 0.3,
    position: { x: 0, y: h - 0.16, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    reflectInMirror: opts.reflectInMirror,
    parent: root,
  });

  return root;
}

/**
 * Recessed architectural ceiling light fixture with dark louver baffle frame
 * so ceiling lighting looks physically recessed into a mechanical plenum.
 */
export function createRecessedLightFixture(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    x: number;
    y: number;
    z: number;
    width: number;
    depth: number;
    rotation?: Vec3;
    parent?: TransformNode;
  }
): void {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.x, opts.y, opts.z);
  if (opts.rotation) {
    root.rotation.set(opts.rotation.x, opts.rotation.y, opts.rotation.z);
  }

  // Dark anodized housing frame
  createArchBox(ctx, {
    name: `${opts.name}_frame`,
    width: opts.width + 0.24,
    height: 0.14,
    depth: opts.depth + 0.24,
    position: { x: 0, y: 0.02, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    pickable: false,
    parent: root,
  });

  // Glowing acrylic diffuser panel inset inside frame
  createArchBox(ctx, {
    name: `${opts.name}_lens`,
    width: opts.width,
    height: 0.06,
    depth: opts.depth,
    position: { x: 0, y: -0.04, z: 0 },
    materialId: 'ceiling_light',
    surfaceType: 'glass',
    collision: false,
    pickable: false,
    parent: root,
  });

  // Cross baffle louver bars
  const baffleCount = Math.max(2, Math.floor(opts.width / 2.2));
  for (let i = 1; i < baffleCount; i++) {
    const bx = -opts.width * 0.5 + (opts.width * i) / baffleCount;
    createArchBox(ctx, {
      name: `${opts.name}_baffle_${i}`,
      width: 0.05,
      height: 0.09,
      depth: opts.depth + 0.04,
      position: { x: bx, y: -0.055, z: 0 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      pickable: false,
      parent: root,
    });
  }
}

/**
 * Louvered industrial HVAC ceiling supply duct / plenum vent.
 */
export function createHvacCeilingVent(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    x: number;
    y: number;
    z: number;
    width?: number;
    depth?: number;
    parent?: TransformNode;
  }
): void {
  const w = opts.width ?? 1.4;
  const d = opts.depth ?? 0.9;
  createArchBox(ctx, {
    name: `${opts.name}_duct`,
    width: w,
    height: 0.18,
    depth: d,
    position: { x: opts.x, y: opts.y - 0.09, z: opts.z },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    pickable: false,
    parent: opts.parent,
  });
  createArchBox(ctx, {
    name: `${opts.name}_grille`,
    width: w - 0.14,
    height: 0.04,
    depth: d - 0.14,
    position: { x: opts.x, y: opts.y - 0.19, z: opts.z },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: false,
    pickable: false,
    parent: opts.parent,
  });
}

/**
 * Retractable belt / velvet-rope security stanchion queue posts (non-snagging decorative guides).
 */
export function createVelvetStanchionLine(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    start: Vec3;
    end: Vec3;
    posts?: number;
    beltColorHex?: string;
    parent?: TransformNode;
  }
): void {
  const count = Math.max(2, opts.posts ?? 3);
  const chromeMat = ctx.materials.getMaterial('chrome_steel');
  const darkMat = ctx.materials.getMaterial('dark_gunmetal');
  const beltHex = opts.beltColorHex ?? '#8b1e24';
  const beltMat = ctx.assets.getOrCreatePBR(`stanchion_belt_${beltHex}`, (m) => {
    m.albedoColor = Color3.FromHexString(beltHex);
    m.metallic = 0.04;
    m.roughness = 0.85;
  });

  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const px = opts.start.x + (opts.end.x - opts.start.x) * t;
    const py = opts.start.y + (opts.end.y - opts.start.y) * t;
    const pz = opts.start.z + (opts.end.z - opts.start.z) * t;

    const base = MeshBuilder.CreateCylinder(
      `${opts.name}_base_${i}`,
      { diameter: 0.34, height: 0.06, tessellation: 14 },
      ctx.scene
    );
    base.parent = root;
    base.position.set(px, py + 0.03, pz);
    base.material = darkMat;
    base.isPickable = false;

    const pole = MeshBuilder.CreateCylinder(
      `${opts.name}_pole_${i}`,
      { diameter: 0.065, height: 0.92, tessellation: 12 },
      ctx.scene
    );
    pole.parent = root;
    pole.position.set(px, py + 0.49, pz);
    pole.material = chromeMat;
    pole.isPickable = false;

    const cap = MeshBuilder.CreateSphere(
      `${opts.name}_cap_${i}`,
      { diameter: 0.09, segments: 8 },
      ctx.scene
    );
    cap.parent = root;
    cap.position.set(px, py + 0.96, pz);
    cap.material = chromeMat;
    cap.isPickable = false;
  }

  // Continuous taut belt strip between start and end
  const dx = opts.end.x - opts.start.x;
  const dz = opts.end.z - opts.start.z;
  const len = Math.hypot(dx, dz);
  if (len > 0.2) {
    const belt = MeshBuilder.CreateBox(
      `${opts.name}_belt`,
      { width: 0.025, height: 0.07, depth: len },
      ctx.scene
    );
    belt.parent = root;
    belt.position.set(
      (opts.start.x + opts.end.x) * 0.5,
      opts.start.y + 0.84,
      (opts.start.z + opts.end.z) * 0.5
    );
    belt.rotation.y = Math.atan2(dx, dz);
    belt.material = beltMat;
    belt.isPickable = false;
  }
}

/**
 * Brushed stainless cylindrical airport trash / recycling receptacle.
 */
export function createTrashReceptacle(
  ctx: LevelBuildContext,
  name: string,
  position: Vec3,
  parent?: TransformNode
): void {
  const root = new TransformNode(name, ctx.scene);
  root.parent = parent ?? ctx.rootNode;
  root.position.set(position.x, position.y, position.z);

  const body = MeshBuilder.CreateCylinder(
    `${name}_body`,
    { diameter: 0.54, height: 0.88, tessellation: 16 },
    ctx.scene
  );
  body.parent = root;
  body.position.y = 0.44;
  body.material = ctx.materials.getMaterial('chrome_steel');
  body.checkCollisions = true;
  body.isPickable = true;
  tagWorldMesh(body, 'metal');
  ctx.collisionMeshes.push(body);
  ctx.shadowCasters.push(body);

  const rim = MeshBuilder.CreateTorus(
    `${name}_rim`,
    { diameter: 0.52, thickness: 0.06, tessellation: 16 },
    ctx.scene
  );
  rim.parent = root;
  rim.position.y = 0.88;
  rim.material = ctx.materials.getMaterial('dark_gunmetal');
  rim.isPickable = false;

  const chute = MeshBuilder.CreateCylinder(
    `${name}_chute`,
    { diameter: 0.36, height: 0.04, tessellation: 12 },
    ctx.scene
  );
  chute.parent = root;
  chute.position.y = 0.89;
  chute.material = ctx.materials.getMaterial('dark_gunmetal');
  chute.isPickable = false;
}

/**
 * Architectural stone/walnut planter box with sculpted tropical foliage
 * to break up geometric edges in airport lobbies and concourses.
 */
export function createArchitecturalPlanter(
  ctx: LevelBuildContext,
  name: string,
  position: Vec3,
  parent?: TransformNode
): void {
  const root = new TransformNode(name, ctx.scene);
  root.parent = parent ?? ctx.rootNode;
  root.position.set(position.x, position.y, position.z);

  const soilMat = ctx.assets.getOrCreatePBR('planter_soil_mat', (m) => {
    m.albedoColor = new Color3(0.14, 0.11, 0.09);
    m.metallic = 0.0;
    m.roughness = 0.95;
  });
  const leafMat = ctx.assets.getOrCreatePBR('planter_foliage_mat', (m) => {
    m.albedoColor = new Color3(0.14, 0.34, 0.18);
    m.metallic = 0.04;
    m.roughness = 0.55;
    m.backFaceCulling = false;
  });

  // Walnut/concrete planter box with chrome base reveal
  createArchBox(ctx, {
    name: `${name}_base`,
    width: 1.24,
    height: 0.14,
    depth: 1.24,
    position: { x: 0, y: 0.07, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: `${name}_box`,
    width: 1.38,
    height: 0.68,
    depth: 1.38,
    position: { x: 0, y: 0.48, z: 0 },
    material: getWoodPanelMaterial(ctx),
    surfaceType: 'concrete',
    tileSize: 1.4,
    castShadow: true,
    parent: root,
  });
  createArchBox(ctx, {
    name: `${name}_rim`,
    width: 1.46,
    height: 0.08,
    depth: 1.46,
    position: { x: 0, y: 0.84, z: 0 },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: `${name}_soil`,
    width: 1.26,
    height: 0.06,
    depth: 1.26,
    position: { x: 0, y: 0.8, z: 0 },
    material: soilMat,
    surfaceType: 'concrete',
    collision: false,
    pickable: false,
    parent: root,
  });

  // Layered angled architectural palm / dracaena foliage blades
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const isInner = i % 2 === 0;
    const frond = MeshBuilder.CreateBox(
      `${name}_frond_${i}`,
      { width: 0.18, height: isInner ? 1.1 : 0.85, depth: 0.04 },
      ctx.scene
    );
    frond.parent = root;
    frond.position.set(
      Math.cos(angle) * (isInner ? 0.18 : 0.34),
      0.84 + (isInner ? 0.48 : 0.32),
      Math.sin(angle) * (isInner ? 0.18 : 0.34)
    );
    frond.rotation.y = -angle + Math.PI * 0.5;
    frond.rotation.x = isInner ? 0.28 : 0.62;
    frond.material = leafMat;
    frond.isPickable = false;
  }
}

/**
 * Airline Gate Check-In Podium (walnut veneer front, brushed steel top ledge,
 * angled boarding pass reader, dual flight status displays (solid crouch cover!).
 */
export function createGatePodium(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    position: Vec3;
    rotationY?: number;
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.position.x, opts.position.y, opts.position.z);
  root.rotation.y = opts.rotationY ?? 0;

  // Walnut main desk body
  createArchBox(ctx, {
    name: `${opts.name}_body`,
    width: 2.3,
    height: 1.06,
    depth: 0.92,
    position: { x: 0, y: 0.53, z: 0 },
    material: getWoodPanelMaterial(ctx),
    surfaceType: 'concrete',
    tileSize: 1.8,
    castShadow: true,
    parent: root,
  });

  // Recessed steel toe-kick + granite/metal counter overhang
  createArchBox(ctx, {
    name: `${opts.name}_toekick`,
    width: 2.22,
    height: 0.14,
    depth: 0.98,
    position: { x: 0, y: 0.07, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: `${opts.name}_countertop`,
    width: 2.44,
    height: 0.08,
    depth: 1.04,
    position: { x: 0, y: 1.1, z: 0.03 },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // Raised passenger privacy transom + cyan accent strip
  createArchBox(ctx, {
    name: `${opts.name}_transom`,
    width: 1.45,
    height: 0.24,
    depth: 0.18,
    position: { x: 0, y: 1.24, z: 0.36 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: `${opts.name}_accent`,
    width: 2.15,
    height: 0.05,
    depth: 0.04,
    position: { x: 0, y: 0.94, z: 0.47 },
    materialId: 'visor_cyan',
    surfaceType: 'energy',
    collision: false,
    pickable: false,
    parent: root,
  });

  // Dual angled workstation LCD monitors on the podium
  for (const mx of [-0.55, 0.55]) {
    createArchBox(ctx, {
      name: `${opts.name}_mon_${mx}`,
      width: 0.48,
      height: 0.32,
      depth: 0.05,
      position: { x: mx, y: 1.32, z: -0.1 },
      rotation: { x: -0.18, y: mx > 0 ? -0.15 : 0.15, z: 0 },
      materialId: 'departure_board',
      surfaceType: 'glass',
      collision: false,
      parent: root,
    });
  }

  return root;
}

/**
 * Heavy security concrete & yellow-stripe bollard flanking doorways or faregates.
 */
export function createConcreteBollard(
  ctx: LevelBuildContext,
  name: string,
  position: Vec3,
  parent?: TransformNode
): void {
  const root = new TransformNode(name, ctx.scene);
  root.parent = parent ?? ctx.rootNode;
  root.position.set(position.x, position.y, position.z);

  const post = MeshBuilder.CreateCylinder(
    `${name}_post`,
    { diameter: 0.32, height: 0.96, tessellation: 14 },
    ctx.scene
  );
  post.parent = root;
  post.position.y = 0.48;
  post.material = ctx.materials.getMaterial('dark_gunmetal');
  post.checkCollisions = true;
  post.isPickable = true;
  tagWorldMesh(post, 'metal');
  ctx.collisionMeshes.push(post);
  ctx.shadowCasters.push(post);

  const collar = MeshBuilder.CreateCylinder(
    `${name}_collar`,
    { diameter: 0.335, height: 0.16, tessellation: 14 },
    ctx.scene
  );
  collar.parent = root;
  collar.position.y = 0.78;
  collar.material = ctx.materials.getMaterial('caution_stripes');
  collar.isPickable = false;

  const dome = MeshBuilder.CreateSphere(
    `${name}_dome`,
    { diameter: 0.32, segments: 10 },
    ctx.scene
  );
  dome.parent = root;
  dome.position.y = 0.96;
  dome.material = ctx.materials.getMaterial('chrome_steel');
  dome.isPickable = false;
}

/**
 * Builds a structural bulkhead wall spanning X in [-halfWidth, +halfWidth] at `z`,
 * with a clean central doorway opening (`doorWidth` wide x `doorHeight` tall) and frame trim.
 */
export function createDoorwayBulkhead(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    z: number;
    floorY: number;
    ceilingY: number;
    halfWidth: number;
    doorWidth: number;
    doorHeight: number;
    thickness?: number;
    doorCenterX?: number;
    wallMatId?: ProceduralMaterialId;
    trimMatId?: ProceduralMaterialId;
    parent?: TransformNode;
  }
): void {
  const thickness = opts.thickness ?? 0.55;
  const cx = opts.doorCenterX ?? 0;
  const wallMatId = opts.wallMatId ?? 'airport_concrete_wall';
  const trimMatId = opts.trimMatId ?? 'brushed_metal';
  const totalH = opts.ceilingY - opts.floorY;

  const leftEdge = -opts.halfWidth;
  const rightEdge = opts.halfWidth;
  const doorLeft = cx - opts.doorWidth * 0.5;
  const doorRight = cx + opts.doorWidth * 0.5;

  const leftW = doorLeft - leftEdge;
  if (leftW > 0.05) {
    createArchBox(ctx, {
      name: `${opts.name}_left`,
      width: leftW,
      height: totalH,
      depth: thickness,
      position: { x: leftEdge + leftW * 0.5, y: opts.floorY + totalH * 0.5, z: opts.z },
      materialId: wallMatId,
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: opts.parent,
    });
  }

  const rightW = rightEdge - doorRight;
  if (rightW > 0.05) {
    createArchBox(ctx, {
      name: `${opts.name}_right`,
      width: rightW,
      height: totalH,
      depth: thickness,
      position: { x: doorRight + rightW * 0.5, y: opts.floorY + totalH * 0.5, z: opts.z },
      materialId: wallMatId,
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: opts.parent,
    });
  }

  const lintelH = opts.ceilingY - (opts.floorY + opts.doorHeight);
  if (lintelH > 0.05) {
    createArchBox(ctx, {
      name: `${opts.name}_lintel`,
      width: opts.doorWidth + 0.1,
      height: lintelH,
      depth: thickness,
      position: {
        x: cx,
        y: opts.floorY + opts.doorHeight + lintelH * 0.5,
        z: opts.z,
      },
      materialId: wallMatId,
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: opts.parent,
    });
  }

  // Deep recessed architectural steel portal surround
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `${opts.name}_jamb_${side}`,
      width: 0.2,
      height: opts.doorHeight,
      depth: thickness + 0.18,
      position: {
        x: cx + side * (opts.doorWidth * 0.5 + 0.08),
        y: opts.floorY + opts.doorHeight * 0.5,
        z: opts.z,
      },
      materialId: trimMatId,
      surfaceType: 'metal',
      collision: false,
      parent: opts.parent,
    });
  }
  createArchBox(ctx, {
    name: `${opts.name}_headerTrim`,
    width: opts.doorWidth + 0.38,
    height: 0.22,
    depth: thickness + 0.2,
    position: { x: cx, y: opts.floorY + opts.doorHeight + 0.09, z: opts.z },
    materialId: trimMatId,
    surfaceType: 'metal',
    collision: false,
    parent: opts.parent,
  });
}

/**
 * Creates a functional sliding security door compatible with MissionDirector's
 * DoorDef contract (unlocks on wave clear OR ASE security node scan, slides smoothly aside).
 */
export function createSlidingSecurityDoor(
  ctx: LevelBuildContext,
  opts: {
    id: string;
    zoneId: string;
    x: number;
    floorY: number;
    z: number;
    width: number;
    height: number;
    locked: boolean;
    requiresAseId?: string;
    parent?: TransformNode;
  }
): DoorDef {
  const doorMesh = MeshBuilder.CreateBox(
    `door_${opts.id}`,
    { width: opts.width, height: opts.height, depth: 0.18 },
    ctx.scene
  );
  doorMesh.parent = opts.parent ?? ctx.rootNode;
  doorMesh.position.set(opts.x, opts.floorY + opts.height * 0.5, opts.z);
  doorMesh.material = ctx.materials.getMaterial('dark_gunmetal');
  doorMesh.checkCollisions = true;
  doorMesh.isPickable = true;
  tagWorldMesh(doorMesh, 'metal', { doorId: opts.id });
  ctx.collisionMeshes.push(doorMesh);

  const stripe = MeshBuilder.CreateBox(
    `door_${opts.id}_stripe`,
    { width: opts.width - 0.12, height: 0.26, depth: 0.21 },
    ctx.scene
  );
  stripe.parent = doorMesh;
  stripe.position.set(0, -0.25, 0);
  stripe.material = ctx.materials.getMaterial('caution_stripes');
  stripe.isPickable = false;

  const windowStrip = MeshBuilder.CreateBox(
    `door_${opts.id}_glass`,
    { width: opts.width - 0.4, height: 0.65, depth: 0.2 },
    ctx.scene
  );
  windowStrip.parent = doorMesh;
  windowStrip.position.set(0, 0.55, 0);
  windowStrip.material = ctx.materials.getMaterial('glass_frosted');
  windowStrip.isPickable = false;

  const statusMat = new PBRMaterial(`door_${opts.id}_statusMat`, ctx.scene);
  statusMat.albedoColor = opts.locked
    ? new Color3(0.95, 0.18, 0.14)
    : new Color3(0.15, 0.92, 0.55);
  statusMat.emissiveColor = statusMat.albedoColor.clone();
  statusMat.emissiveIntensity = 2.0;
  statusMat.metallic = 0.2;
  statusMat.roughness = 0.2;
  ctx.disposables.push(() => statusMat.dispose(false, false));

  const statusBar = MeshBuilder.CreateBox(
    `door_${opts.id}_status`,
    { width: opts.width * 0.5, height: 0.08, depth: 0.22 },
    ctx.scene
  );
  statusBar.parent = doorMesh;
  statusBar.position.set(0, opts.height * 0.5 - 0.16, 0);
  statusBar.material = statusMat;
  statusBar.isPickable = false;

  const doorDef: DoorDef = {
    id: opts.id,
    zoneId: opts.zoneId,
    position: { x: opts.x, y: opts.floorY + opts.height * 0.5, z: opts.z },
    locked: opts.locked,
    isOpen: false,
    requiresAseId: opts.requiresAseId,
    openOffset: { x: opts.width + 0.35, y: 0, z: 0 },
    mesh: doorMesh,
    open: () => {
      doorMesh.checkCollisions = false;
      statusMat.albedoColor = new Color3(0.16, 0.95, 0.6);
      statusMat.emissiveColor = new Color3(0.18, 1.0, 0.68);
    },
    close: () => {
      doorMesh.checkCollisions = true;
      statusMat.albedoColor = new Color3(0.95, 0.18, 0.14);
      statusMat.emissiveColor = new Color3(1.0, 0.2, 0.15);
    },
  };

  ctx.doors.push(doorDef);
  return doorDef;
}

/**
 * Places an explosive red pressurized canister and reparents its visual trim meshes
 * under `hitMesh` so Ballistics's `mesh.setEnabled(false)` hides/resets the entire canister cleanly.
 */
export function placeExplosiveCanister(
  ctx: LevelBuildContext,
  id: string,
  zoneId: string,
  position: Vec3,
  radius = 6.5,
  damage = 140,
  hp = 35
): ExplosiveBarrelDef {
  const handle = createExplosiveCanister(
    ctx.scene,
    ctx.assets,
    id,
    new Vector3(position.x, position.y, position.z)
  );
  handle.root.parent = ctx.rootNode;

  const hitMesh = handle.hitMesh;
  const hitLocalY = hitMesh.position.y;
  for (const m of handle.meshes) {
    if (m === hitMesh) continue;
    // Only adjust direct siblings of hitMesh (preserve nested glTF hierarchy if present)
    if (m.parent === handle.root) {
      m.parent = hitMesh;
      m.position.y -= hitLocalY;
    }
  }

  for (const cm of handle.collisionMeshes) {
    ctx.collisionMeshes.push(cm);
  }
  ctx.disposables.push(() => handle.dispose());

  const def: ExplosiveBarrelDef = {
    id,
    zoneId,
    position: { ...position },
    radius,
    damage,
    hp,
    detonated: false,
    mesh: hitMesh,
  };
  ctx.explosiveBarrels.push(def);
  return def;
}

/**
 * Creates a crisp custom canvas-drawn backlit sign / poster / ad board material
 * cached in AssetRegistry with clearcoat glass reflection sheen.
 */
export function getOrCreateCustomSignMaterial(
  ctx: LevelBuildContext,
  id: string,
  widthPx: number,
  heightPx: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  emissiveIntensity = 1.05
): PBRMaterial {
  return ctx.assets.getOrCreatePBR(id, (mat, scene) => {
    const tex = new DynamicTexture(`tex_${id}`, { width: widthPx, height: heightPx }, scene, true);
    const c = tex.getContext() as unknown as CanvasRenderingContext2D;
    draw(c, widthPx, heightPx);
    tex.update(true);
    tex.anisotropicFilteringLevel = 8;

    mat.albedoTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.92, 0.96, 1.0);
    mat.emissiveIntensity = emissiveIntensity;
    mat.metallic = 0.08;
    mat.roughness = 0.22;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.4;
    mat.clearCoat.roughness = 0.14;
    mat.backFaceCulling = false;
    ctx.assets.registerTexture(`tex_${id}`, tex);
  });
}

/**
 * Freestanding double-sided backlit airport ad kiosk with beveled steel trim & plinth
 * (full-height tactical cover matching video!).
 */
export function createBacklitAdKiosk(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    position: Vec3;
    rotationY?: number;
    signMat: Material;
    reflectInMirror?: boolean;
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.position.x, opts.position.y, opts.position.z);
  root.rotation.y = opts.rotationY ?? 0;

  createArchBox(ctx, {
    name: `${opts.name}_frame`,
    width: 1.55,
    height: 2.35,
    depth: 0.4,
    position: { x: 0, y: 1.175, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    castShadow: true,
    reflectInMirror: opts.reflectInMirror,
    parent: root,
  });

  createArchBox(ctx, {
    name: `${opts.name}_base`,
    width: 1.76,
    height: 0.16,
    depth: 0.58,
    position: { x: 0, y: 0.08, z: 0 },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  createArchBox(ctx, {
    name: `${opts.name}_crown`,
    width: 1.66,
    height: 0.12,
    depth: 0.48,
    position: { x: 0, y: 2.38, z: 0 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  for (const side of [-1, 1]) {
    const panel = MeshBuilder.CreatePlane(
      `${opts.name}_panel_${side}`,
      { width: 1.32, height: 1.92 },
      ctx.scene
    );
    panel.parent = root;
    panel.position.set(0, 1.24, side * 0.208);
    if (side < 0) panel.rotation.y = Math.PI;
    panel.material = opts.signMat;
    panel.isPickable = true;
    tagWorldMesh(panel, 'glass');
    if (opts.reflectInMirror) {
      ctx.reflectiveTargets.push(panel);
    }
  }

  return root;
}

/**
 * Overhead suspended airport directional signboard hanging from twin chrome suspension rods.
 */
export function createOverheadSign(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    position: Vec3;
    width: number;
    height: number;
    ceilingY: number;
    material: Material;
    rotationY?: number;
    reflectInMirror?: boolean;
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.position.x, opts.position.y, opts.position.z);
  root.rotation.y = opts.rotationY ?? 0;

  createArchBox(ctx, {
    name: `${opts.name}_box`,
    width: opts.width + 0.18,
    height: opts.height + 0.18,
    depth: 0.2,
    position: { x: 0, y: 0, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    reflectInMirror: opts.reflectInMirror,
    parent: root,
  });

  for (const side of [-1, 1]) {
    const face = MeshBuilder.CreatePlane(
      `${opts.name}_face_${side}`,
      { width: opts.width, height: opts.height },
      ctx.scene
    );
    face.parent = root;
    face.position.z = side * 0.106;
    if (side < 0) face.rotation.y = Math.PI;
    face.material = opts.material;
    face.isPickable = false;
    if (opts.reflectInMirror) {
      ctx.reflectiveTargets.push(face);
    }
  }

  const rodLen = Math.max(0.4, opts.ceilingY - (opts.position.y + opts.height * 0.5));
  for (const sx of [-opts.width * 0.36, opts.width * 0.36]) {
    const rod = MeshBuilder.CreateCylinder(
      `${opts.name}_rod_${sx}`,
      { diameter: 0.06, height: rodLen, tessellation: 8 },
      ctx.scene
    );
    rod.parent = root;
    rod.position.set(sx, opts.height * 0.5 + rodLen * 0.5, 0);
    rod.material = ctx.materials.getMaterial('chrome_steel');
    rod.isPickable = false;

    const bracket = MeshBuilder.CreateCylinder(
      `${opts.name}_bracket_${sx}`,
      { diameter: 0.16, height: 0.08, tessellation: 10 },
      ctx.scene
    );
    bracket.parent = root;
    bracket.position.set(sx, opts.height * 0.5 + rodLen - 0.04, 0);
    bracket.material = ctx.materials.getMaterial('dark_gunmetal');
    bracket.isPickable = false;
  }

  return root;
}
