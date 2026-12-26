import {
  AbstractMesh,
  Color3,
  DynamicTexture,
  Material,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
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
  // Babylon CreateBox face order (4 verts per face, 6 faces = 24 verts):
  // 0: front (+Z): width x height
  // 1: back  (-Z): width x height
  // 2: right (+X): depth x height
  // 3: left  (-X): depth x height
  // 4: top   (+Y): width x depth
  // 5: bottom(-Y): width x depth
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
  return mesh;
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

  // Left wall wing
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
      tileSize: 3.2,
      parent: opts.parent,
    });
  }

  // Right wall wing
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
      tileSize: 3.2,
      parent: opts.parent,
    });
  }

  // Lintel above doorway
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
      tileSize: 3.2,
      parent: opts.parent,
    });
  }

  // Brushed metal architectural portal frame
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `${opts.name}_jamb_${side}`,
      width: 0.16,
      height: opts.doorHeight,
      depth: thickness + 0.14,
      position: {
        x: cx + side * (opts.doorWidth * 0.5 + 0.06),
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
    width: opts.doorWidth + 0.28,
    height: 0.18,
    depth: thickness + 0.16,
    position: { x: cx, y: opts.floorY + opts.doorHeight + 0.07, z: opts.z },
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

  // Caution stripe band across door center
  const stripe = MeshBuilder.CreateBox(
    `door_${opts.id}_stripe`,
    { width: opts.width - 0.12, height: 0.26, depth: 0.21 },
    ctx.scene
  );
  stripe.parent = doorMesh;
  stripe.position.set(0, -0.25, 0);
  stripe.material = ctx.materials.getMaterial('caution_stripes');
  stripe.isPickable = false;

  // Frosted upper security window strip
  const windowStrip = MeshBuilder.CreateBox(
    `door_${opts.id}_glass`,
    { width: opts.width - 0.4, height: 0.65, depth: 0.2 },
    ctx.scene
  );
  windowStrip.parent = doorMesh;
  windowStrip.position.set(0, 0.55, 0);
  windowStrip.material = ctx.materials.getMaterial('glass_frosted');
  windowStrip.isPickable = false;

  // Glowing status indicator bar (red while locked, cyan-green when open)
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

  // Reparent decorative submeshes under hitMesh so Ballistics disabling hitMesh hides the whole barrel
  const hitMesh = handle.hitMesh;
  const hitLocalY = hitMesh.position.y;
  for (const m of handle.meshes) {
    if (m === hitMesh) continue;
    m.parent = hitMesh;
    m.position.y -= hitLocalY;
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
 * cached in AssetRegistry so bespoke Reagan National Airport landmarks look authentic.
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
    tex.anisotropicFilteringLevel = 4;

    mat.albedoTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.92, 0.96, 1.0);
    mat.emissiveIntensity = emissiveIntensity;
    mat.metallic = 0.08;
    mat.roughness = 0.25;
    mat.backFaceCulling = false;
    ctx.assets.registerTexture(`tex_${id}`, tex);
  });
}

/**
 * Freestanding double-sided backlit airport ad kiosk (full-height tactical cover matching video!).
 */
export function createBacklitAdKiosk(
  ctx: LevelBuildContext,
  opts: {
    name: string;
    position: Vec3;
    rotationY?: number;
    signMat: Material;
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.position.x, opts.position.y, opts.position.z);
  root.rotation.y = opts.rotationY ?? 0;

  // Solid metal frame (full-height sniper cover: 1.55m wide x 2.35m tall x 0.42m deep)
  createArchBox(ctx, {
    name: `${opts.name}_frame`,
    width: 1.55,
    height: 2.35,
    depth: 0.4,
    position: { x: 0, y: 1.175, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });

  // Top & bottom brushed steel caps
  createArchBox(ctx, {
    name: `${opts.name}_base`,
    width: 1.72,
    height: 0.14,
    depth: 0.56,
    position: { x: 0, y: 0.07, z: 0 },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // Backlit poster panels on front and back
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
  }

  return root;
}

/**
 * Overhead suspended airport directional signboard (e.g. "Terminal 1/2 | Security | [M] Metro Station").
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
    parent?: TransformNode;
  }
): TransformNode {
  const root = new TransformNode(opts.name, ctx.scene);
  root.parent = opts.parent ?? ctx.rootNode;
  root.position.set(opts.position.x, opts.position.y, opts.position.z);
  root.rotation.y = opts.rotationY ?? 0;

  createArchBox(ctx, {
    name: `${opts.name}_box`,
    width: opts.width + 0.14,
    height: opts.height + 0.14,
    depth: 0.18,
    position: { x: 0, y: 0, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  for (const side of [-1, 1]) {
    const face = MeshBuilder.CreatePlane(
      `${opts.name}_face_${side}`,
      { width: opts.width, height: opts.height },
      ctx.scene
    );
    face.parent = root;
    face.position.z = side * 0.098;
    if (side < 0) face.rotation.y = Math.PI;
    face.material = opts.material;
    face.isPickable = false;
  }

  const rodLen = Math.max(0.4, opts.ceilingY - (opts.position.y + opts.height * 0.5));
  for (const sx of [-opts.width * 0.36, opts.width * 0.36]) {
    const rod = MeshBuilder.CreateCylinder(
      `${opts.name}_rod_${sx}`,
      { diameter: 0.055, height: rodLen, tessellation: 8 },
      ctx.scene
    );
    rod.parent = root;
    rod.position.set(sx, opts.height * 0.5 + rodLen * 0.5, 0);
    rod.material = ctx.materials.getMaterial('chrome_steel');
    rod.isPickable = false;
  }

  return root;
}
