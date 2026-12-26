import { Color3, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  createConcourseBench,
  createMetroTrainCar,
  MetroTrainHandle,
} from '../assets';
import { MetroExitDef } from '../core/types';
import {
  addWallTrimRun,
  createArchBox,
  createBacklitAdKiosk,
  createConcreteBollard,
  createOverheadSign,
  createTrashReceptacle,
  getOrCreateCustomSignMaterial,
  LevelBuildContext,
  placeExplosiveCanister,
  placeManifestProp,
} from './LevelHelpers';
import { getAirportCustomSignMaterials } from './TerminalHall';

export interface MetroStationResult {
  root: TransformNode;
  trainHandle: MetroTrainHandle;
  metroExit: MetroExitDef;
}

/**
 * Builds Zone 6 (`metro_station`: Underground D.C. Metro Station & Train Car Finale,
 * Z: 156 to 204, X: -11 to +11.5, platform floor Y = -7.0):
 * - Signature Harry Weese brutalist waffle-coffered arched concrete barrel vault (longitudinal + transverse ribs!)
 * - Terracotta/brown platform floor (X: -10.5..+3.7) with granite safety curb & glowing flush amber edge lights
 * - Wall trim, industrial cable conduits, glowing subway tunnel signal lights & stainless trash bins
 * - Iconic black rectangular D.C. Metro Pylons (`Red Line / Reagan National Airport`)
 * - Real Poly Haven GLB tactical crates, suitcase & fire extinguisher props grounding platform cover
 * - Interactive walk-in D.C. Metro Train Car (`createMetroTrainCar`) flush with platform edge at `(5.35, -7.2, 182.0)`!
 */
export function buildMetroStation(ctx: LevelBuildContext): MetroStationResult {
  const root = new TransformNode('zone_metro_station', ctx.scene);
  root.parent = ctx.rootNode;

  const floorY = -7.0;
  const zStart = 156.0;
  const zEnd = 204.0;
  const depth = zEnd - zStart; // 48.0m
  const zMid = (zStart + zEnd) * 0.5; // 180.0
  const customSigns = getAirportCustomSignMaterials(ctx);

  // --------------------------------------------------------------------------
  // 1. Platform Floor (X: -10.5..+3.7, Y = -7.0) + Granite Edge + Flush Lights
  // --------------------------------------------------------------------------
  const platWidth = 14.2; // -10.5 to +3.7
  const platCenterX = -3.4;

  createArchBox(ctx, {
    name: 'metro_platform_slab',
    width: platWidth,
    height: 1.2,
    depth,
    position: { x: platCenterX, y: floorY - 0.6, z: zMid },
    materialId: 'metro_platform_floor',
    surfaceType: 'tile',
    tileSize: 2.2,
    parent: root,
  });

  // Granite platform safety curb + yellow tactile caution strip along X = +3.35
  createArchBox(ctx, {
    name: 'metro_granite_curb',
    width: 0.72,
    height: 0.04,
    depth,
    position: { x: 3.34, y: floorY + 0.01, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 2.0,
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_tactile_strip',
    width: 0.22,
    height: 0.045,
    depth,
    position: { x: 2.86, y: floorY + 0.012, z: zMid },
    materialId: 'caution_stripes',
    surfaceType: 'tile',
    tileSize: 1.5,
    collision: false,
    pickable: false,
    parent: root,
  });

  // Flush-mounted glowing circular amber warning lights along platform edge
  const edgeLightMat = ctx.assets.getOrCreatePBR('metro_edge_amber_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.84, 0.45);
    m.emissiveColor = new Color3(1.0, 0.78, 0.35);
    m.emissiveIntensity = 2.6;
  });
  for (let z = 158; z <= 202; z += 3.0) {
    const ring = MeshBuilder.CreateCylinder(
      `metro_edge_bezel_${z}`,
      { diameter: 0.34, height: 0.03, tessellation: 12 },
      ctx.scene
    );
    ring.parent = root;
    ring.position.set(3.25, floorY + 0.02, z);
    ring.material = ctx.materials.getMaterial('dark_gunmetal');
    ring.isPickable = false;

    const disc = MeshBuilder.CreateDisc(`metro_edge_light_${z}`, { radius: 0.13, tessellation: 10 }, ctx.scene);
    disc.parent = root;
    disc.position.set(3.25, floorY + 0.038, z);
    disc.rotation.x = Math.PI / 2;
    disc.material = edgeLightMat;
    disc.isPickable = false;
  }

  // --------------------------------------------------------------------------
  // 2. Recessed Twin-Rail Track Bed (X: +3.7..+11.5, Y = -8.2)
  // --------------------------------------------------------------------------
  createArchBox(ctx, {
    name: 'metro_track_bed',
    width: 8.4,
    height: 0.4,
    depth: depth + 24.0,
    position: { x: 7.8, y: floorY - 1.4, z: zMid },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: root,
  });

  // Concrete railroad crossties along track bed for realistic subway detail
  for (let zTie = 156; zTie <= 206; zTie += 1.6) {
    createArchBox(ctx, {
      name: `metro_tie_${zTie}`,
      width: 2.2,
      height: 0.08,
      depth: 0.24,
      position: { x: 5.35, y: floorY - 1.18, z: zTie },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  for (const rx of [4.65, 6.05, 8.4, 9.8]) {
    createArchBox(ctx, {
      name: `metro_rail_${rx}`,
      width: 0.1,
      height: 0.14,
      depth: depth + 20.0,
      position: { x: rx, y: floorY - 1.13, z: zMid },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  // Invisible safety rail along exposed platform edge north & south of the train boarding doorway
  for (const [label, zCenter, zLen] of [
    ['south', 168.3, 24.6],
    ['north', 193.7, 20.6],
  ] as const) {
    const guard = MeshBuilder.CreateBox(
      `metro_track_guard_${label}`,
      { width: 0.25, height: 1.8, depth: zLen },
      ctx.scene
    );
    guard.parent = root;
    guard.position.set(3.78, floorY + 0.9, zCenter);
    guard.isVisible = false;
    guard.isPickable = false;
    guard.checkCollisions = true;
    ctx.collisionMeshes.push(guard);
  }

  // --------------------------------------------------------------------------
  // 3. Brutalist Waffle-Coffered Concrete Arched Barrel Vault (Iconic D.C. Metro!)
  // --------------------------------------------------------------------------
  createArchBox(ctx, {
    name: 'metro_wall_west',
    width: 0.8,
    height: 10.5,
    depth: depth + 1.0,
    position: { x: -10.9, y: floorY + 4.8, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: root,
  });
  addWallTrimRun(ctx, {
    name: 'metro_west_trim',
    axis: 'z',
    wallFaceCoord: -10.5,
    inwardSign: 1,
    spanStart: 156.5,
    spanEnd: 203.5,
    floorY,
    ceilingY: floorY + 3.4,
    useWoodWainscot: false,
    includeCableTray: true,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'metro_wall_east',
    width: 0.8,
    height: 10.5,
    depth: depth + 1.0,
    position: { x: 11.8, y: floorY + 4.8, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: root,
  });

  // Parapet indirect warm uplighting coves along West & East walls
  const coveMat = ctx.assets.getOrCreatePBR('metro_cove_uplight_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.88, 0.68);
    m.emissiveColor = new Color3(1.0, 0.78, 0.45);
    m.emissiveIntensity = 2.2;
  });
  for (const xCove of [-10.1, 11.0]) {
    createArchBox(ctx, {
      name: `metro_parapet_cove_${xCove}`,
      width: 0.88,
      height: 0.42,
      depth,
      position: { x: xCove, y: floorY + 3.4, z: zMid },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      collision: false,
      parent: root,
    });
    createArchBox(ctx, {
      name: `metro_cove_glow_${xCove}`,
      width: 0.46,
      height: 0.08,
      depth: depth - 2.0,
      position: { x: xCove, y: floorY + 3.65, z: zMid },
      material: coveMat,
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Faceted Arched Concrete Barrel Vault Panels + Intersecting Longitudinal & Transverse Coffer Ribs!
  const archSegments = [
    { x: -7.8, y: floorY + 7.6, rotZ: -0.58, w: 6.2 },
    { x: -3.2, y: floorY + 9.4, rotZ: -0.22, w: 6.2 },
    { x: 1.8, y: floorY + 9.6, rotZ: 0.14, w: 6.2 },
    { x: 6.8, y: floorY + 8.3, rotZ: 0.48, w: 6.8 },
  ];
  archSegments.forEach((seg, idx) => {
    createArchBox(ctx, {
      name: `metro_vault_panel_${idx}`,
      width: seg.w,
      height: 0.55,
      depth: depth + 1.0,
      position: { x: seg.x, y: seg.y, z: zMid },
      rotation: { x: 0, y: 0, z: seg.rotZ },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.4,
      collision: false,
      parent: root,
    });
    // Longitudinal coffer spine beam dividing each vault segment into true deep waffle coffers
    createArchBox(ctx, {
      name: `metro_vault_spine_${idx}`,
      width: 0.56,
      height: 0.7,
      depth: depth + 0.6,
      position: { x: seg.x, y: seg.y - 0.36, z: zMid },
      rotation: { x: 0, y: 0, z: seg.rotZ },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      collision: false,
      pickable: false,
      parent: root,
    });
  });

  // Transverse brutalist coffer concrete ribs every 5m along the barrel vault
  for (let z = 158; z <= 203; z += 5) {
    archSegments.forEach((seg, idx) => {
      createArchBox(ctx, {
        name: `metro_coffer_rib_${z}_${idx}`,
        width: seg.w,
        height: 0.72,
        depth: 0.56,
        position: { x: seg.x, y: seg.y - 0.38, z },
        rotation: { x: 0, y: 0, z: seg.rotZ },
        materialId: 'airport_concrete_dark',
        surfaceType: 'concrete',
        collision: false,
        parent: root,
      });
    });
  }

  // South End Bulkhead at Z = 156: funnels players cleanly onto platform while sealing track pit
  createArchBox(ctx, {
    name: 'metro_south_wing_west',
    width: 4.5,
    height: 10.5,
    depth: 0.7,
    position: { x: -8.75, y: floorY + 5.0, z: zStart },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_south_track_barrier',
    width: 3.5,
    height: 5.4,
    depth: 0.65,
    position: { x: 5.15, y: floorY + 2.7, z: zStart },
    materialId: 'glass_frosted',
    surfaceType: 'glass',
    collision: true,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_south_track_curb',
    width: 3.5,
    height: 1.1,
    depth: 0.72,
    position: { x: 5.15, y: floorY + 0.55, z: zStart },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    collision: true,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_south_upper',
    width: 23.0,
    height: 5.5,
    depth: 0.7,
    position: { x: 0.5, y: 0.75, z: zStart },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: root,
  });

  // North End Bulkhead at Z = 204 + recessed dark subway bore with glowing red track signal light
  createArchBox(ctx, {
    name: 'metro_north_platform_wall',
    width: 15.0,
    height: 11.0,
    depth: 0.8,
    position: { x: -3.5, y: floorY + 5.2, z: zEnd },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.4,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_north_tunnel_end',
    width: 9.0,
    height: 9.0,
    depth: 0.8,
    position: { x: 7.8, y: floorY + 3.4, z: zEnd + 8.0 },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    parent: root,
  });
  createArchBox(ctx, {
    name: 'metro_north_tunnel_lintel',
    width: 9.0,
    height: 4.4,
    depth: 0.8,
    position: { x: 7.8, y: floorY + 8.0, z: zEnd },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    parent: root,
  });
  const signalRedMat = ctx.assets.getOrCreatePBR('metro_signal_red_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.14, 0.1);
    m.emissiveColor = new Color3(1.0, 0.12, 0.1);
    m.emissiveIntensity = 3.5;
  });
  const tunnelSignal = MeshBuilder.CreateSphere('metro_tunnel_signal', { diameter: 0.36, segments: 10 }, ctx.scene);
  tunnelSignal.parent = root;
  tunnelSignal.position.set(10.8, floorY + 3.2, zEnd + 3.2);
  tunnelSignal.material = signalRedMat;
  tunnelSignal.isPickable = false;

  // --------------------------------------------------------------------------
  // 4. Iconic Black D.C. Metro Pylons, Ad Kiosks, Benches, GLB Props & Canisters
  // --------------------------------------------------------------------------
  const pylonSignMat = getOrCreateCustomSignMaterial(
    ctx,
    'metro_pylon_red_line_mat',
    256,
    512,
    (c, w, h) => {
      c.fillStyle = '#121518';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2f4f7';
      c.font = 'bold 92px sans-serif';
      c.textAlign = 'center';
      c.fillText('M', w / 2, 108);
      c.beginPath();
      c.arc(w / 2, 182, 34, 0, Math.PI * 2);
      c.fillStyle = '#d92020';
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = 'bold 28px sans-serif';
      c.fillText('RED LINE', w / 2, 266);
      c.fillStyle = '#cdd6e0';
      c.font = 'bold 22px sans-serif';
      c.fillText('REAGAN', w / 2, 332);
      c.fillText('NATIONAL', w / 2, 366);
      c.fillText('AIRPORT', w / 2, 400);
    },
    0.85
  );

  for (const [idx, zPylon] of [174.0, 193.0].entries()) {
    const pylonX = -3.0;
    createArchBox(ctx, {
      name: `metro_pylon_plinth_${idx}`,
      width: 1.32,
      height: 0.24,
      depth: 1.02,
      position: { x: pylonX, y: floorY + 0.12, z: zPylon },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
    createArchBox(ctx, {
      name: `metro_pylon_${idx}`,
      width: 1.15,
      height: 3.6,
      depth: 0.85,
      position: { x: pylonX, y: floorY + 1.8, z: zPylon },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
    for (const zSide of [-1, 1]) {
      const sign = MeshBuilder.CreatePlane(
        `metro_pylon_face_${idx}_${zSide}`,
        { width: 0.96, height: 2.2 },
        ctx.scene
      );
      sign.parent = root;
      sign.position.set(pylonX, floorY + 2.1, zPylon + zSide * 0.435);
      if (zSide < 0) sign.rotation.y = Math.PI;
      sign.material = pylonSignMat;
      sign.isPickable = false;
    }
    createArchBox(ctx, {
      name: `metro_pylon_cap_${idx}`,
      width: 1.05,
      height: 0.22,
      depth: 0.78,
      position: { x: pylonX, y: floorY + 3.72, z: zPylon },
      material: edgeLightMat,
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Platform Ad Kiosks & Seating Benches
  createBacklitAdKiosk(ctx, {
    name: 'metro_kiosk_1',
    position: { x: -6.6, y: floorY, z: 182.5 },
    rotationY: 0.25,
    signMat: customSigns.boulevardAd,
    parent: root,
  });
  createBacklitAdKiosk(ctx, {
    name: 'metro_kiosk_2',
    position: { x: -2.4, y: floorY, z: 188.5 },
    rotationY: -0.18,
    signMat: customSigns.lincolnAd,
    parent: root,
  });

  // Low concrete utility cover box + Poly Haven GLB tactical crate & luggage dressing
  createArchBox(ctx, {
    name: 'metro_cover_box_1',
    width: 1.8,
    height: 1.05,
    depth: 1.1,
    position: { x: 0.4, y: floorY + 0.525, z: 176.6 },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    castShadow: true,
    parent: root,
  });
  placeManifestProp(ctx, {
    modelKey: 'tactical_crate',
    name: 'metro_glb_crate_1',
    position: { x: 0.3, y: floorY + 1.05, z: 176.6 },
    rotationY: 0.25,
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'metro_glb_suitcase_1',
    position: { x: -4.2, y: floorY, z: 168.8 },
    rotationY: 0.55,
    surfaceType: 'carpet',
    colliderSize: { x: 0.9, y: 0.55, z: 0.4 },
    castShadow: true,
    parent: root,
  });
  placeManifestProp(ctx, {
    modelKey: 'fire_extinguisher',
    name: 'metro_glb_extinguisher_1',
    position: { x: -3.85, y: floorY, z: 174.0 },
    rotationY: -Math.PI / 2,
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });

  createTrashReceptacle(ctx, 'metro_trash_1', { x: -9.6, y: floorY, z: 172.5 }, root);
  createTrashReceptacle(ctx, 'metro_trash_2', { x: -9.6, y: floorY, z: 189.0 }, root);
  createConcreteBollard(ctx, 'metro_bollard_1', { x: 2.2, y: floorY, z: 163.5 }, root);

  for (const [idx, zBench] of [167.0, 179.0, 195.0].entries()) {
    const bench = createConcourseBench(
      ctx.scene,
      ctx.assets,
      `metro_bench_${idx}`,
      new Vector3(-9.2, floorY, zBench),
      Math.PI / 2,
      4
    );
    bench.root.parent = root;
    ctx.collisionMeshes.push(...bench.collisionMeshes);
    ctx.disposables.push(() => bench.dispose());
  }

  createOverheadSign(ctx, {
    name: 'metro_platform_sign',
    position: { x: -2.5, y: floorY + 4.2, z: 162.0 },
    width: 5.4,
    height: 0.9,
    ceilingY: floorY + 8.5,
    material: ctx.materials.getMaterial('sign_metro'),
    parent: root,
  });

  // 2 Explosive Red Canisters on the platform for final firefight fireworks!
  placeExplosiveCanister(ctx, 'canister_metro_1', 'metro_station', { x: -0.9, y: floorY, z: 179.5 });
  placeExplosiveCanister(ctx, 'canister_metro_2', 'metro_station', { x: -5.6, y: floorY, z: 186.5 });

  // --------------------------------------------------------------------------
  // 5. Waiting Walk-In D.C. Metro Train Car (Finale Objective!)
  // --------------------------------------------------------------------------
  const trainHandle = createMetroTrainCar(
    ctx.scene,
    ctx.assets,
    'metro_finale_train',
    new Vector3(5.35, floorY - 0.2, 182.0),
    0
  );
  trainHandle.root.parent = root;
  trainHandle.setDoorsOpen(true);
  ctx.collisionMeshes.push(...trainHandle.collisionMeshes);
  ctx.disposables.push(() => trainHandle.dispose());

  createArchBox(ctx, {
    name: 'metro_train_threshold_plate',
    width: 0.6,
    height: 0.08,
    depth: 2.6,
    position: { x: 3.72, y: floorY - 0.03, z: 182.0 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: true,
    parent: root,
  });

  const leadCar = createMetroTrainCar(
    ctx.scene,
    ctx.assets,
    'metro_lead_car',
    new Vector3(5.35, floorY - 0.2, 201.0),
    0
  );
  leadCar.root.parent = root;
  leadCar.setDoorsOpen(false);
  ctx.collisionMeshes.push(...leadCar.collisionMeshes);
  ctx.disposables.push(() => leadCar.dispose());

  const metroExit: MetroExitDef = {
    triggerCenter: { x: 5.35, y: floorY + 1.2, z: 182.0 },
    triggerSize: { x: 3.0, y: 3.0, z: 14.0 },
    boardingPoint: { x: 5.35, y: floorY, z: 182.0 },
    trainRoot: trainHandle.root,
    doorMesh: trainHandle.doorMeshes[0],
  };

  return {
    root,
    trainHandle,
    metroExit,
  };
}
