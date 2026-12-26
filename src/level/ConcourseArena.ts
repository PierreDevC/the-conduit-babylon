import { Color3, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  createConcourseBench,
  createFlightBoardSign,
  createLuggageCart,
  createTicketKiosk,
} from '../assets';
import {
  createArchBox,
  createBacklitAdKiosk,
  createDoorwayBulkhead,
  createOverheadSign,
  createSlidingSecurityDoor,
  getOrCreateCustomSignMaterial,
  LevelBuildContext,
  placeExplosiveCanister,
  tagWorldMesh,
} from './LevelHelpers';
import { getAirportCustomSignMaterials } from './TerminalHall';

/**
 * Builds Zone 4 (`main_concourse`: Reagan National Airport "National Hall" Grand Concourse,
 * X: -19..+19, Z: 64..122, Y: 0..15.0):
 * - Monumental vaulted ceiling with 7 arched dark-steel lattice trusses & skylight bays
 * - Two giant vertical American Flags suspended inside North & South arched clerestories
 * - Central inlaid red/white/blue spoked airport floor emblem + WTI Airlines electric baggage tug
 * - West Gate wing (GATE 16 / GATE 2 / GATE 3 LED headers, check-in desks, concourse benches, Courtesy Phones)
 * - East full-height panoramic glass curtain wall facing golden-hour sunset tarmac & parked airliner
 * - West & North elevated sniper mezzanine balconies (Y = 5.2m) with steel safety railings
 * - Double-sided Flight Information Monitor islands, backlit ad kiosks, 4 explosive canisters,
 *   and North `[M] Metro Station` sliding security gate.
 */
export function buildConcourseArena(ctx: LevelBuildContext): TransformNode {
  const root = new TransformNode('zone_main_concourse', ctx.scene);
  root.parent = ctx.rootNode;

  const width = 38.0; // X: -19 to +19
  const depth = 58.0; // Z: 64 to 122
  const zMid = 93.0;
  const wallH = 11.2;
  const vaultPeakY = 15.0;

  const customSigns = getAirportCustomSignMaterials(ctx);

  // --------------------------------------------------------------------------
  // 1. Floor & Iconic Central Spoked Airport Emblem
  // --------------------------------------------------------------------------
  createArchBox(ctx, {
    name: 'concourse_floor',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: -0.2, z: zMid },
    materialId: 'airport_terrazzo',
    surfaceType: 'tile',
    tileSize: 3.2,
    parent: root,
  });

  // Inlaid circular red/white/blue airport emblem (matching frames 42 & 48b!)
  const emblemMat = getOrCreateCustomSignMaterial(
    ctx,
    'concourse_floor_emblem_mat',
    512,
    512,
    (c, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      c.fillStyle = '#25303c';
      c.fillRect(0, 0, w, h);

      c.beginPath();
      c.arc(cx, cy, 236, 0, Math.PI * 2);
      c.fillStyle = '#1b3d73';
      c.fill();

      c.lineWidth = 22;
      c.strokeStyle = '#c92a2a';
      c.stroke();

      // Compass spokes
      c.strokeStyle = '#dce6f0';
      c.lineWidth = 10;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
        c.lineTo(cx + Math.cos(a) * 212, cy + Math.sin(a) * 212);
        c.stroke();
      }

      c.beginPath();
      c.arc(cx, cy, 66, 0, Math.PI * 2);
      c.fillStyle = '#d9e3ec';
      c.fill();
      c.beginPath();
      c.arc(cx, cy, 42, 0, Math.PI * 2);
      c.fillStyle = '#b92626';
      c.fill();
    },
    0.18
  );

  const emblemDisc = MeshBuilder.CreateDisc('concourse_floor_emblem', { radius: 5.4, tessellation: 36 }, ctx.scene);
  emblemDisc.parent = root;
  emblemDisc.position.set(0, 0.015, 93.0);
  emblemDisc.rotation.x = Math.PI / 2;
  emblemDisc.material = emblemMat;
  emblemDisc.isPickable = false;

  // --------------------------------------------------------------------------
  // 2. Perimeter Walls, East Panoramic Sunset Glass Wall & Arched Steel Roof Trusses
  // --------------------------------------------------------------------------

  // West main structural wall (X = -19)
  createArchBox(ctx, {
    name: 'concourse_wall_west',
    width: 0.7,
    height: wallH,
    depth: depth + 0.8,
    position: { x: -19.35, y: wallH * 0.5, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.6,
    parent: root,
  });

  // East panoramic floor-to-ceiling glass curtain wall (X = +19)
  createArchBox(ctx, {
    name: 'concourse_east_knee',
    width: 0.75,
    height: 0.92,
    depth,
    position: { x: 18.65, y: 0.46, z: zMid },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    tileSize: 2.8,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'concourse_east_glass',
    width: 0.16,
    height: wallH - 0.92,
    depth,
    position: { x: 18.95, y: 0.92 + (wallH - 0.92) * 0.5, z: zMid },
    materialId: 'glass_window',
    surfaceType: 'glass',
    collision: true,
    pickable: true,
    receiveShadows: false,
    parent: root,
  });

  // East glass curtain steel columns & horizontal transoms
  for (let z = 67; z <= 119; z += 6.5) {
    createArchBox(ctx, {
      name: `concourse_east_mullion_${z}`,
      width: 0.42,
      height: wallH,
      depth: 0.36,
      position: { x: 18.78, y: wallH * 0.5, z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      castShadow: true,
      parent: root,
    });
  }
  for (const yBar of [4.2, 7.8]) {
    createArchBox(ctx, {
      name: `concourse_east_transom_${yBar}`,
      width: 0.3,
      height: 0.24,
      depth,
      position: { x: 18.82, y: yBar, z: zMid },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  // South End Wall (above Z = 64 entrance from Ticket Hall)
  createArchBox(ctx, {
    name: 'concourse_south_upper_wall',
    width,
    height: vaultPeakY - 6.8,
    depth: 0.65,
    position: { x: 0, y: 6.8 + (vaultPeakY - 6.8) * 0.5, z: 64.0 },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.6,
    parent: root,
  });
  // Wing filler walls on South end outside Ticket Hall's X[-11..11]
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `concourse_south_wing_${side}`,
      width: 8.2,
      height: 6.8,
      depth: 0.65,
      position: { x: side * 15.1, y: 3.4, z: 64.0 },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.6,
      parent: root,
    });
  }

  // North End Bulkhead at Z = 122 into Metro Escalator Corridor (4.8m wide x 3.5m tall sliding door)
  createDoorwayBulkhead(ctx, {
    name: 'concourse_north_bulkhead',
    z: 122.0,
    floorY: 0,
    ceilingY: vaultPeakY,
    halfWidth: 19.0,
    doorWidth: 4.8,
    doorHeight: 3.5,
    parent: root,
  });

  createSlidingSecurityDoor(ctx, {
    id: 'door_concourse_exit',
    zoneId: 'main_concourse',
    x: 0,
    floorY: 0,
    z: 122.0,
    width: 4.8,
    height: 3.5,
    locked: true,
    requiresAseId: 'ase_sec_node_2',
    parent: root,
  });

  // Vaulted Roof Slopes & 7 Arched Dark-Steel Lattice Trusses (Reagan National signature!)
  const slopeAngle = 0.2;
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `concourse_roof_slope_${side}`,
      width: 20.4,
      height: 0.45,
      depth: depth + 1.0,
      position: { x: side * 9.6, y: 13.1, z: zMid },
      rotation: { x: 0, y: 0, z: -side * slopeAngle },
      materialId: 'ceiling_panel',
      surfaceType: 'metal',
      tileSize: 4.0,
      collision: false,
      parent: root,
    });
  }

  // Central vaulted skylight spine
  createArchBox(ctx, {
    name: 'concourse_central_skylight',
    width: 6.2,
    height: 0.14,
    depth: depth - 4.0,
    position: { x: 0, y: vaultPeakY - 0.15, z: zMid },
    materialId: 'ceiling_light',
    surfaceType: 'glass',
    collision: false,
    pickable: false,
    parent: root,
  });

  // 7 monumental steel roof trusses spanning X[-19..+19]
  for (let z = 69; z <= 117; z += 8) {
    for (const side of [-1, 1]) {
      createArchBox(ctx, {
        name: `concourse_truss_arm_${z}_${side}`,
        width: 19.8,
        height: 0.55,
        depth: 0.48,
        position: { x: side * 9.5, y: 12.6, z },
        rotation: { x: 0, y: 0, z: -side * slopeAngle },
        materialId: 'dark_gunmetal',
        surfaceType: 'metal',
        collision: false,
        parent: root,
      });
    }
    // Horizontal steel tie-rod across the vault (anchors for Rappel Commandos!)
    createArchBox(ctx, {
      name: `concourse_tie_beam_${z}`,
      width: 28.0,
      height: 0.24,
      depth: 0.24,
      position: { x: 0, y: 13.4, z },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  // Two Giant Suspended Vertical American Flags at North & South Ends (frames 36, 39, 54!)
  const flagMat = getOrCreateCustomSignMaterial(
    ctx,
    'concourse_american_flag_mat',
    512,
    768,
    (c, w, h) => {
      const stripes = 13;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? '#a82228' : '#e6e2d8';
        c.fillRect(i * sw, 0, sw + 1, h);
      }
      // Canton (top-left vertical hang)
      c.fillStyle = '#183264';
      c.fillRect(0, 0, sw * 7, h * 0.42);
      c.fillStyle = '#eef2f6';
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 5; col++) {
          c.beginPath();
          c.arc(28 + col * 54, 28 + r * 52, 7, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
    0.28
  );

  for (const [label, zPos] of [
    ['south', 65.4],
    ['north', 120.4],
  ] as const) {
    const flag = MeshBuilder.CreatePlane(`concourse_flag_${label}`, { width: 4.8, height: 7.2 }, ctx.scene);
    flag.parent = root;
    flag.position.set(0, 10.6, zPos);
    flag.material = flagMat;
    flag.isPickable = false;
  }

  // --------------------------------------------------------------------------
  // 3. Elevated Sniper Mezzanine Balconies (Y = 5.2m) — West & North Overlooks
  // --------------------------------------------------------------------------

  // West Mezzanine Balcony (X: -19..-13.5, Z: 74..112, deck top Y = 5.2)
  createArchBox(ctx, {
    name: 'mezzanine_west_deck',
    width: 5.5,
    height: 0.5,
    depth: 38.0,
    position: { x: -16.25, y: 4.95, z: 93.0 },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    tileSize: 3.0,
    castShadow: true,
    parent: root,
  });
  // West Mezzanine safety railing (X = -13.65, Y: 5.2..6.22)
  createArchBox(ctx, {
    name: 'mezzanine_west_rail_glass',
    width: 0.1,
    height: 0.92,
    depth: 38.0,
    position: { x: -13.65, y: 5.66, z: 93.0 },
    materialId: 'glass_frosted',
    surfaceType: 'glass',
    parent: root,
  });
  createArchBox(ctx, {
    name: 'mezzanine_west_rail_top',
    width: 0.18,
    height: 0.1,
    depth: 38.0,
    position: { x: -13.65, y: 6.18, z: 93.0 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // Structural columns supporting West Mezzanine + red GATE LED signs!
  const gateLabels = ['GATE 16', 'GATE 2', 'GATE 3'];
  [76, 93, 110].forEach((zCol, idx) => {
    createArchBox(ctx, {
      name: `concourse_west_col_${zCol}`,
      width: 0.85,
      height: 5.0,
      depth: 0.85,
      position: { x: -13.9, y: 2.5, z: zCol },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });

    const gateMat = getOrCreateCustomSignMaterial(
      ctx,
      `sign_gate_led_${idx}`,
      256,
      96,
      (c, w, h) => {
        c.fillStyle = '#180c0c';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#661a1a';
        c.lineWidth = 6;
        c.strokeRect(4, 4, w - 8, h - 8);
        c.fillStyle = '#ff2828';
        c.font = 'bold 46px monospace';
        c.textAlign = 'center';
        c.fillText(gateLabels[idx], w / 2, 64);
      },
      2.0
    );
    const gateSign = MeshBuilder.CreatePlane(`concourse_gate_sign_${idx}`, { width: 1.9, height: 0.62 }, ctx.scene);
    gateSign.parent = root;
    gateSign.position.set(-13.42, 4.45, zCol);
    gateSign.rotation.y = -Math.PI / 2;
    gateSign.material = gateMat;
    gateSign.isPickable = false;
  });

  // North Mezzanine Overlook (X: -12..+12, Z: 112.5..121.5, deck top Y = 5.2)
  createArchBox(ctx, {
    name: 'mezzanine_north_deck',
    width: 24.0,
    height: 0.5,
    depth: 9.0,
    position: { x: 0, y: 4.95, z: 117.0 },
    materialId: 'airport_concrete_dark',
    surfaceType: 'concrete',
    tileSize: 3.0,
    castShadow: true,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'mezzanine_north_rail_glass',
    width: 24.0,
    height: 0.92,
    depth: 0.1,
    position: { x: 0, y: 5.66, z: 112.62 },
    materialId: 'glass_frosted',
    surfaceType: 'glass',
    parent: root,
  });
  createArchBox(ctx, {
    name: 'mezzanine_north_rail_top',
    width: 24.0,
    height: 0.1,
    depth: 0.18,
    position: { x: 0, y: 6.18, z: 112.62 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // Support columns for North Mezzanine (keeping center path X[-5.5..+5.5] completely open!)
  for (const xCol of [-10.5, -5.8, 5.8, 10.5]) {
    createArchBox(ctx, {
      name: `mezzanine_north_col_${xCol}`,
      width: 0.85,
      height: 5.0,
      depth: 0.85,
      position: { x: xCol, y: 2.5, z: 113.0 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
  }

  // Hanging National Guard & Aero-Evac Banners on Mezzanine Fascia
  const ngFascia = MeshBuilder.CreatePlane('concourse_banner_ng_west', { width: 5.4, height: 2.2 }, ctx.scene);
  ngFascia.parent = root;
  ngFascia.position.set(-13.45, 7.6, 86.0);
  ngFascia.rotation.y = -Math.PI / 2;
  ngFascia.material = ctx.materials.getMaterial('banner_national_guard');
  ngFascia.isPickable = false;

  const aeroFascia = MeshBuilder.CreatePlane('concourse_banner_aero_north', { width: 6.2, height: 2.4 }, ctx.scene);
  aeroFascia.parent = root;
  aeroFascia.position.set(0, 7.8, 112.4);
  aeroFascia.rotation.y = Math.PI;
  aeroFascia.material = ctx.materials.getMaterial('banner_aero_evac');
  aeroFascia.isPickable = false;

  // Overhead Metro Station Exit Sign above North Escalator Gate (matching frame 53 & 54!)
  createOverheadSign(ctx, {
    name: 'concourse_sign_metro_exit',
    position: { x: 0, y: 4.15, z: 120.2 },
    width: 6.2,
    height: 1.05,
    ceilingY: 4.7,
    material: ctx.materials.getMaterial('sign_metro'),
    parent: root,
  });

  // --------------------------------------------------------------------------
  // 4. Tactical Ground Arena Cover, Baggage Tug, Flight Monitor Islands, Benches & Canisters
  // --------------------------------------------------------------------------

  // Centerpiece WTI Airlines electric baggage tug right over the airport emblem (frame 42 & 53!)
  const centralTug = createLuggageCart(
    ctx.scene,
    ctx.assets,
    'concourse_wti_tug',
    new Vector3(0.0, 0, 93.0),
    0.28,
    'tug'
  );
  centralTug.root.parent = root;
  ctx.collisionMeshes.push(...centralTug.collisionMeshes);
  ctx.disposables.push(() => centralTug.dispose());

  // Double-sided Flight Information Monitor Islands (solid full-height flanking cover, frame 44!)
  for (const [idx, pos] of [
    new Vector3(-7.5, 0, 79.0),
    new Vector3(7.5, 0, 102.0),
  ].entries()) {
    // Solid pedestal base
    createArchBox(ctx, {
      name: `concourse_monitor_island_${idx}`,
      width: 3.4,
      height: 2.25,
      depth: 0.72,
      position: { x: pos.x, y: 1.125, z: pos.z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
    const board = createFlightBoardSign(
      ctx.scene,
      ctx.assets,
      `concourse_island_screen_${idx}`,
      new Vector3(pos.x, 1.45, pos.z),
      0,
      3.1,
      1.35
    );
    board.root.parent = root;
    ctx.disposables.push(() => board.dispose());
  }

  // Freestanding Backlit Ad Kiosks (full-height sniper cover across the hall)
  createBacklitAdKiosk(ctx, {
    name: 'concourse_kiosk_1',
    position: { x: -5.0, y: 0, z: 107.0 },
    rotationY: 0.14,
    signMat: customSigns.boulevardAd,
    parent: root,
  });
  createBacklitAdKiosk(ctx, {
    name: 'concourse_kiosk_2',
    position: { x: 5.5, y: 0, z: 108.5 },
    rotationY: -0.18,
    signMat: customSigns.lincolnAd,
    parent: root,
  });
  createBacklitAdKiosk(ctx, {
    name: 'concourse_kiosk_3',
    position: { x: 8.8, y: 0, z: 79.5 },
    rotationY: -0.35,
    signMat: customSigns.lincolnAd,
    parent: root,
  });

  // Concourse Seating Bench Rows (West Gate wing + East Window lounge)
  const benchSpecs: Array<{ pos: Vector3; rotY: number; seats: number }> = [
    { pos: new Vector3(-11.2, 0, 75.5), rotY: 0, seats: 4 },
    { pos: new Vector3(-10.2, 0, 96.5), rotY: 0.15, seats: 4 },
    { pos: new Vector3(-11.2, 0, 102.0), rotY: 0, seats: 4 },
    { pos: new Vector3(11.6, 0, 84.5), rotY: Math.PI, seats: 4 },
    { pos: new Vector3(11.6, 0, 93.5), rotY: Math.PI, seats: 4 },
    { pos: new Vector3(11.6, 0, 105.5), rotY: Math.PI, seats: 4 },
  ];
  benchSpecs.forEach((b, idx) => {
    const bench = createConcourseBench(
      ctx.scene,
      ctx.assets,
      `concourse_bench_${idx}`,
      b.pos,
      b.rotY,
      b.seats
    );
    bench.root.parent = root;
    ctx.collisionMeshes.push(...bench.collisionMeshes);
    ctx.disposables.push(() => bench.dispose());
  });

  // West Gate Check-In Kiosks & Courtesy Telephones Alcove (where ASE Disk #2 hides!)
  for (const [idx, zKiosk] of [80.0, 107.0].entries()) {
    const kiosk = createTicketKiosk(
      ctx.scene,
      ctx.assets,
      `concourse_gate_kiosk_${idx}`,
      new Vector3(-16.8, 0, zKiosk),
      Math.PI / 2
    );
    kiosk.root.parent = root;
    ctx.collisionMeshes.push(...kiosk.collisionMeshes);
    ctx.disposables.push(() => kiosk.dispose());
  }

  // Courtesy Telephones stainless alcove on West wall (Z = 93..97, matching frame 38 & 39!)
  createArchBox(ctx, {
    name: 'concourse_courtesy_phones_hood',
    width: 0.75,
    height: 2.1,
    depth: 4.4,
    position: { x: -18.55, y: 1.5, z: 95.0 },
    materialId: 'chrome_steel',
    surfaceType: 'metal',
    parent: root,
  });

  // Additional luggage trolley cover near East flank
  const eastTrolley = createLuggageCart(
    ctx.scene,
    ctx.assets,
    'concourse_trolley_east',
    new Vector3(6.8, 0, 91.0),
    -0.5,
    'trolley'
  );
  eastTrolley.root.parent = root;
  ctx.collisionMeshes.push(...eastTrolley.collisionMeshes);
  ctx.disposables.push(() => eastTrolley.dispose());

  // 4 Explosive Red Canisters positioned tactically (including twin canisters flanking WTI tug, frame 53!)
  placeExplosiveCanister(ctx, 'canister_conc_1', 'main_concourse', { x: -2.8, y: 0, z: 91.5 });
  placeExplosiveCanister(ctx, 'canister_conc_2', 'main_concourse', { x: 2.9, y: 0, z: 94.2 });
  placeExplosiveCanister(ctx, 'canister_conc_3', 'main_concourse', { x: -5.4, y: 0, z: 82.8 });
  placeExplosiveCanister(ctx, 'canister_conc_4', 'main_concourse', { x: 4.6, y: 0, z: 105.0 });

  // Subtle decorative glowing ceiling downlight discs under the West & North mezzanines
  const downlightMat = ctx.assets.getOrCreatePBR('mezzanine_downlight_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.94, 0.8);
    m.emissiveColor = new Color3(1.0, 0.9, 0.72);
    m.emissiveIntensity = 1.8;
  });
  for (const zDl of [78, 88, 98, 108]) {
    const disc = MeshBuilder.CreateDisc(`mezz_west_dl_${zDl}`, { radius: 0.32, tessellation: 12 }, ctx.scene);
    disc.parent = root;
    disc.position.set(-16.2, 4.68, zDl);
    disc.rotation.x = -Math.PI / 2;
    disc.material = downlightMat;
    disc.isPickable = false;
  }
  for (const xDl of [-8, -2.5, 2.5, 8]) {
    const disc = MeshBuilder.CreateDisc(`mezz_north_dl_${xDl}`, { radius: 0.32, tessellation: 12 }, ctx.scene);
    disc.parent = root;
    disc.position.set(xDl, 4.68, 117.0);
    disc.rotation.x = -Math.PI / 2;
    disc.material = downlightMat;
    disc.isPickable = false;
  }
  tagWorldMesh(emblemDisc, 'tile');

  return root;
}
