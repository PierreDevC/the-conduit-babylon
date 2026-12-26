import { Color3, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  createConcourseBench,
  createFlightBoardSign,
  createLuggageCart,
  createTicketKiosk,
} from '../assets';
import {
  addWallTrimRun,
  createArchBox,
  createArchitecturalColumn,
  createArchitecturalPlanter,
  createBacklitAdKiosk,
  createConcreteBollard,
  createDoorwayBulkhead,
  createHvacCeilingVent,
  createOverheadSign,
  createRecessedLightFixture,
  createSlidingSecurityDoor,
  createTrashReceptacle,
  createVelvetStanchionLine,
  getOrCreateCustomSignMaterial,
  getWoodPanelMaterial,
  LevelBuildContext,
  placeExplosiveCanister,
  placeManifestProp,
  tagWorldMesh,
} from './LevelHelpers';

/**
 * Shared bespoke Reagan National Airport ad kiosk & DHS materials
 * matching the video frames (zero em-dashes, high-res clearcoat sheen).
 */
export function getAirportCustomSignMaterials(ctx: LevelBuildContext) {
  const lincolnAd = getOrCreateCustomSignMaterial(
    ctx,
    'sign_ad_berconi',
    512,
    768,
    (c, w, h) => {
      c.fillStyle = '#e7edf2';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#182433';
      c.fillRect(0, 0, w, 130);
      c.fillStyle = '#4ad2ff';
      c.font = 'bold 34px sans-serif';
      c.textAlign = 'center';
      c.fillText('BERCONI & ESCHER', w / 2, 76);

      c.fillStyle = '#29394d';
      c.fillRect(48, 175, w - 96, 300);
      c.strokeStyle = '#6ec8f0';
      c.lineWidth = 4;
      c.strokeRect(58, 185, w - 116, 280);
      c.fillStyle = '#d9e7f2';
      c.beginPath();
      c.arc(w / 2, 295, 58, 0, Math.PI * 2);
      c.fill();
      c.fillRect(w / 2 - 75, 360, 150, 95);

      c.fillStyle = '#1b2633';
      c.font = 'bold 30px sans-serif';
      c.fillText('WHO IS MANAGING', w / 2, 545);
      c.fillText('YOUR HEDGE FUNDS?', w / 2, 588);
      c.fillStyle = '#c83428';
      c.font = 'bold 34px sans-serif';
      c.fillText('DO YOU TRUST THEM?', w / 2, 668);
    },
    0.85
  );

  const boulevardAd = getOrCreateCustomSignMaterial(
    ctx,
    'sign_ad_boulevard7',
    512,
    768,
    (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#09244f');
      grad.addColorStop(0.55, '#195aa8');
      grad.addColorStop(1, '#081b38');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);

      c.fillStyle = '#cfe8ff';
      c.beginPath();
      c.moveTo(w / 2, 130);
      c.lineTo(w / 2 + 24, 185);
      c.lineTo(w / 2 + 34, 520);
      c.lineTo(w / 2 - 34, 520);
      c.lineTo(w / 2 - 24, 185);
      c.closePath();
      c.fill();

      c.fillStyle = '#ffffff';
      c.font = 'bold 44px sans-serif';
      c.textAlign = 'center';
      c.fillText('BOULEVARD 7', w / 2, 92);
      c.fillStyle = '#8ad6ff';
      c.font = 'bold 28px sans-serif';
      c.fillText('WARNER THEATRE', w / 2, 600);
      c.fillStyle = '#ffe17a';
      c.font = 'bold 26px sans-serif';
      c.fillText('WASHINGTON, D.C.', w / 2, 648);
    },
    1.1
  );

  const dhsThreatMat = getOrCreateCustomSignMaterial(
    ctx,
    'sign_dhs_threat_advisory',
    768,
    512,
    (c, w, h) => {
      c.fillStyle = '#141920';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#60748a';
      c.lineWidth = 8;
      c.strokeRect(10, 10, w - 20, h - 20);

      c.fillStyle = '#eef4fa';
      c.font = 'bold 34px sans-serif';
      c.textAlign = 'center';
      c.fillText('HOMELAND SECURITY ADVISORY SYSTEM', w / 2, 66);
      c.fillStyle = '#b4c6d8';
      c.font = '22px sans-serif';
      c.fillText('UNDERSTAND THE THREAT. YOUR LIFE DEPENDS ON IT.', w / 2, 104);

      const tiers: Array<[string, string]> = [
        ['SEVERE: CRITICAL RISK OF ATTACK', '#d92121'],
        ['HIGH: SIGNIFICANT RISK OF ATTACK', '#e87a1c'],
        ['ELEVATED: GENERAL RISK OF ATTACK', '#e6c822'],
        ['GUARDED: GENERAL RISK', '#2678d9'],
        ['LOW: LOW RISK', '#22a848'],
      ];
      tiers.forEach(([label, hex], i) => {
        const y = 136 + i * 68;
        c.fillStyle = hex;
        c.fillRect(46, y, w - 92, 54);
        c.fillStyle = '#0e1217';
        c.font = 'bold 24px sans-serif';
        c.textAlign = 'left';
        c.fillText(label, 68, y + 36);
      });
    },
    1.0
  );

  const checkInMat = getOrCreateCustomSignMaterial(
    ctx,
    'sign_checkin_header',
    512,
    128,
    (c, w, h) => {
      c.fillStyle = '#2d221c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2ede4';
      c.font = 'bold 42px sans-serif';
      c.textAlign = 'center';
      c.fillText('CHECK-IN  |  DEPARTURES', w / 2, 78);
      c.fillStyle = '#ff9d2e';
      c.fillRect(0, h - 10, w, 10);
    },
    0.95
  );

  return { lincolnAd, boulevardAd, dhsThreatMat, checkInMat };
}

/**
 * Builds Zone 1 (`briefing_room`: Arrival & Check-In Concourse Lobby, Z: -8..14)
 * and Zone 3 (`ticket_hall`: Checkerboard Panoramic Concourse & Ticket Hall, Z: 38..64).
 */
export function buildTerminalAndTicketHalls(ctx: LevelBuildContext): TransformNode {
  const root = new TransformNode('terminalAndTicketRoot', ctx.scene);
  root.parent = ctx.rootNode;

  const customSigns = getAirportCustomSignMaterials(ctx);

  buildArrivalLobby(ctx, root, customSigns);
  buildCheckerboardTicketHall(ctx, root, customSigns);

  return root;
}

// ============================================================================
// ZONE 1: Arrival / Check-In Lobby (Z: -8 to 14, X: -10 to 10, Y: 0 to 7.2)
// ============================================================================

function buildArrivalLobby(
  ctx: LevelBuildContext,
  parent: TransformNode,
  customSigns: ReturnType<typeof getAirportCustomSignMaterials>
): void {
  const lobby = new TransformNode('zone_briefing_room', ctx.scene);
  lobby.parent = parent;

  const width = 20;
  const depth = 22; // Z: -8 to +14
  const zMid = 3;
  const ceilingY = 7.2;
  const woodMat = getWoodPanelMaterial(ctx);

  // Polished photographic terrazzo floor
  createArchBox(ctx, {
    name: 'lobby_floor',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: -0.2, z: zMid },
    materialId: 'airport_terrazzo',
    surfaceType: 'tile',
    tileSize: 2.6,
    parent: lobby,
  });

  // Recessed center carpet runner with brushed chrome edging strips
  createArchBox(ctx, {
    name: 'lobby_carpet_runner',
    width: 4.8,
    height: 0.02,
    depth: 18.5,
    position: { x: 0, y: 0.01, z: 3.2 },
    materialId: 'airport_carpet',
    surfaceType: 'carpet',
    tileSize: 2.0,
    collision: false,
    parent: lobby,
  });
  for (const sx of [-2.44, 2.44]) {
    createArchBox(ctx, {
      name: `lobby_carpet_trim_${sx}`,
      width: 0.08,
      height: 0.025,
      depth: 18.5,
      position: { x: sx, y: 0.012, z: 3.2 },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      pickable: false,
      parent: lobby,
    });
  }

  // Ceiling slab + recessed coffer beams + louvered light fixtures + HVAC plenum vents
  createArchBox(ctx, {
    name: 'lobby_ceiling',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: ceilingY + 0.2, z: zMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: lobby,
  });

  // Perimeter dropped mechanical ceiling soffit over Check-In wings
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `lobby_soffit_${side}`,
      width: 3.6,
      height: 0.85,
      depth: depth - 0.6,
      position: { x: side * 8.2, y: ceilingY - 0.425, z: zMid },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      tileSize: 3.0,
      collision: false,
      parent: lobby,
    });
  }

  for (const zBeam of [-4, 1, 6, 11]) {
    createArchBox(ctx, {
      name: `lobby_rib_${zBeam}`,
      width: 12.8,
      height: 0.48,
      depth: 0.44,
      position: { x: 0, y: ceilingY - 0.24, z: zBeam },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: lobby,
    });
    createRecessedLightFixture(ctx, {
      name: `lobby_light_${zBeam}`,
      x: 0,
      y: ceilingY - 0.05,
      z: zBeam + 2.2,
      width: 9.8,
      depth: 1.0,
      parent: lobby,
    });
  }

  for (const zVent of [-1.5, 8.5]) {
    createHvacCeilingVent(ctx, { name: `lobby_hvac_w_${zVent}`, x: -8.1, y: ceilingY - 0.85, z: zVent, parent: lobby });
    createHvacCeilingVent(ctx, { name: `lobby_hvac_e_${zVent}`, x: 8.1, y: ceilingY - 0.85, z: zVent, parent: lobby });
  }

  // South rear wall (behind player spawn at Z = -8) + walnut wainscoting trim
  createArchBox(ctx, {
    name: 'lobby_wall_south',
    width: width + 0.8,
    height: ceilingY,
    depth: 0.6,
    position: { x: 0, y: ceilingY * 0.5, z: -8.3 },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: lobby,
  });
  addWallTrimRun(ctx, {
    name: 'lobby_trim_south',
    axis: 'x',
    wallFaceCoord: -8.0,
    inwardSign: 1,
    spanStart: -9.8,
    spanEnd: 9.8,
    floorY: 0,
    ceilingY,
    useWoodWainscot: true,
    parent: lobby,
  });

  // West & East perimeter walls + architectural trim + cable conduits
  for (const side of [-1, 1] as const) {
    createArchBox(ctx, {
      name: `lobby_wall_${side > 0 ? 'east' : 'west'}`,
      width: 0.6,
      height: ceilingY,
      depth: depth + 0.8,
      position: { x: side * 10.3, y: ceilingY * 0.5, z: zMid },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: lobby,
    });
    addWallTrimRun(ctx, {
      name: `lobby_trim_${side > 0 ? 'east' : 'west'}`,
      axis: 'z',
      wallFaceCoord: side * 10.0,
      inwardSign: side > 0 ? -1 : 1,
      spanStart: -7.8,
      spanEnd: 13.6,
      floorY: 0,
      ceilingY: ceilingY - 0.85,
      useWoodWainscot: true,
      includeCableTray: true,
      parent: lobby,
    });
  }

  // North exit bulkhead at Z = 14 into Missing Persons Hallway (doorway 4.6m wide x 3.4m tall)
  createDoorwayBulkhead(ctx, {
    name: 'lobby_north_bulkhead',
    z: 14.0,
    floorY: 0,
    ceilingY,
    halfWidth: 10.0,
    doorWidth: 4.6,
    doorHeight: 3.4,
    parent: lobby,
  });

  // Architectural structural columns framing the Arrival Lobby
  for (const sx of [-6.4, 6.4]) {
    createArchitecturalColumn(ctx, {
      name: `lobby_col_${sx}_s`,
      x: sx,
      z: -4.2,
      floorY: 0,
      height: ceilingY,
      radius: 0.42,
      parent: lobby,
    });
    createArchitecturalColumn(ctx, {
      name: `lobby_col_${sx}_n`,
      x: sx,
      z: 11.2,
      floorY: 0,
      height: ceilingY,
      radius: 0.42,
      parent: lobby,
    });
  }

  // Symmetrical Walnut & Brushed Steel Check-In / Departures (West) & Arrivals (East) counters
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `lobby_counter_${side}`,
      width: 1.5,
      height: 1.06,
      depth: 11.5,
      position: { x: side * 8.6, y: 0.53, z: 3.0 },
      material: woodMat,
      surfaceType: 'concrete',
      tileSize: 2.0,
      castShadow: true,
      parent: lobby,
    });
    createArchBox(ctx, {
      name: `lobby_counter_toekick_${side}`,
      width: 1.58,
      height: 0.14,
      depth: 11.6,
      position: { x: side * 8.55, y: 0.07, z: 3.0 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: lobby,
    });
    createArchBox(ctx, {
      name: `lobby_counter_top_${side}`,
      width: 1.78,
      height: 0.1,
      depth: 11.75,
      position: { x: side * 8.48, y: 1.11, z: 3.0 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      collision: false,
      parent: lobby,
    });

    // Agent terminal computer monitors along each check-in counter
    for (const zMon of [-0.5, 3.0, 6.5]) {
      createArchBox(ctx, {
        name: `lobby_desk_mon_${side}_${zMon}`,
        width: 0.08,
        height: 0.36,
        depth: 0.54,
        position: { x: side * 8.3, y: 1.38, z: zMon },
        materialId: 'departure_board',
        surfaceType: 'glass',
        collision: false,
        parent: lobby,
      });
    }

    // Illuminated Check-In header above each counter
    const signPanel = MeshBuilder.CreatePlane(
      `lobby_checkin_sign_${side}`,
      { width: 6.4, height: 1.05 },
      ctx.scene
    );
    signPanel.parent = lobby;
    signPanel.position.set(side * 9.85, 3.85, 3.0);
    signPanel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    signPanel.material = customSigns.checkInMat;
    signPanel.isPickable = false;
  }

  // Retractable velvet-rope queue stanchions in front of Check-In desks
  createVelvetStanchionLine(ctx, {
    name: 'lobby_stanchion_west',
    start: { x: -6.4, y: 0, z: -0.6 },
    end: { x: -6.4, y: 0, z: 6.2 },
    posts: 4,
    beltColorHex: '#1c3b6b',
    parent: lobby,
  });
  createVelvetStanchionLine(ctx, {
    name: 'lobby_stanchion_east',
    start: { x: 6.4, y: 0, z: -0.6 },
    end: { x: 6.4, y: 0, z: 6.2 },
    posts: 4,
    beltColorHex: '#1c3b6b',
    parent: lobby,
  });

  // Overhead central Flight Information Monitor cluster + directional sign
  const flightBoard = createFlightBoardSign(
    ctx.scene,
    ctx.assets,
    'lobby_flight_board',
    new Vector3(0, 4.9, 1.5),
    0,
    4.6,
    1.55
  );
  flightBoard.root.parent = lobby;
  ctx.disposables.push(() => flightBoard.dispose());

  createOverheadSign(ctx, {
    name: 'lobby_sign_security',
    position: { x: 0, y: 4.4, z: 12.6 },
    width: 4.8,
    height: 0.95,
    ceilingY,
    material: ctx.materials.getMaterial('sign_security'),
    parent: lobby,
  });

  // Hanging Aero-Evac & 276th MP Battalion banners with suspension rods
  const aeroBanner = MeshBuilder.CreatePlane('lobby_banner_aero', { width: 3.2, height: 1.75 }, ctx.scene);
  aeroBanner.parent = lobby;
  aeroBanner.position.set(-5.2, 5.2, 6.2);
  aeroBanner.material = ctx.materials.getMaterial('banner_aero_evac');
  aeroBanner.isPickable = false;

  const ngBanner = MeshBuilder.CreatePlane('lobby_banner_ng', { width: 3.2, height: 1.75 }, ctx.scene);
  ngBanner.parent = lobby;
  ngBanner.position.set(5.2, 5.2, 6.2);
  ngBanner.material = ctx.materials.getMaterial('banner_national_guard');
  ngBanner.isPickable = false;

  // Freestanding backlit ad kiosks (full-height cover, keeping center lane open)
  createBacklitAdKiosk(ctx, {
    name: 'lobby_kiosk_lincoln',
    position: { x: -3.8, y: 0, z: 3.2 },
    rotationY: 0.16,
    signMat: customSigns.lincolnAd,
    parent: lobby,
  });
  createBacklitAdKiosk(ctx, {
    name: 'lobby_kiosk_boulevard',
    position: { x: 3.8, y: 0, z: 7.4 },
    rotationY: -0.18,
    signMat: customSigns.boulevardAd,
    parent: lobby,
  });

  // Architectural Planters & Stainless Trash Receptacles flanking North security portal
  createArchitecturalPlanter(ctx, 'lobby_planter_nw', { x: -3.6, y: 0, z: 12.6 }, lobby);
  createArchitecturalPlanter(ctx, 'lobby_planter_ne', { x: 3.6, y: 0, z: 12.6 }, lobby);
  createTrashReceptacle(ctx, 'lobby_trash_e', { x: 4.9, y: 0, z: 11.2 }, lobby);
  createTrashReceptacle(ctx, 'lobby_trash_w', { x: -4.9, y: 0, z: -2.0 }, lobby);

  // Waiting bench & luggage trolley
  const bench = createConcourseBench(
    ctx.scene,
    ctx.assets,
    'lobby_bench_1',
    new Vector3(5.6, 0, -2.2),
    -Math.PI / 2,
    4
  );
  bench.root.parent = lobby;
  ctx.collisionMeshes.push(...bench.collisionMeshes);
  ctx.disposables.push(() => bench.dispose());

  const trolley = createLuggageCart(
    ctx.scene,
    ctx.assets,
    'lobby_trolley_1',
    new Vector3(-5.2, 0, 9.8),
    0.45,
    'trolley'
  );
  trolley.root.parent = lobby;
  ctx.collisionMeshes.push(...trolley.collisionMeshes);
  ctx.disposables.push(() => trolley.dispose());

  // Real Poly Haven CC0 GLB airport props: leather suitcases, lounge armchair, fire extinguisher!
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'lobby_glb_suitcase_1',
    position: { x: -3.1, y: 0, z: 0.8 },
    rotationY: 0.65,
    surfaceType: 'carpet',
    colliderSize: { x: 0.9, y: 0.55, z: 0.4 },
    castShadow: true,
    parent: lobby,
  });
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'lobby_glb_suitcase_2',
    position: { x: 4.2, y: 0, z: 5.2 },
    rotationY: -0.9,
    surfaceType: 'carpet',
    colliderSize: { x: 0.9, y: 0.55, z: 0.4 },
    castShadow: true,
    parent: lobby,
  });
  placeManifestProp(ctx, {
    modelKey: 'airport_chair',
    name: 'lobby_glb_chair_1',
    position: { x: -7.4, y: 0, z: -6.2 },
    rotationY: 0.5,
    surfaceType: 'carpet',
    colliderSize: { x: 0.72, y: 1.0, z: 0.72 },
    castShadow: true,
    parent: lobby,
  });
  placeManifestProp(ctx, {
    modelKey: 'fire_extinguisher',
    name: 'lobby_glb_extinguisher',
    position: { x: 2.75, y: 0, z: 13.45 },
    rotationY: Math.PI,
    surfaceType: 'metal',
    castShadow: true,
    parent: lobby,
  });

  // Glowing red GATE 1 / SECURITY beacon over north portal
  const beaconMat = ctx.assets.getOrCreatePBR('lobby_red_beacon_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.16, 0.12);
    m.emissiveColor = new Color3(1.0, 0.18, 0.12);
    m.emissiveIntensity = 2.6;
  });
  const beacon = MeshBuilder.CreateBox('lobby_exit_beacon', { width: 1.6, height: 0.22, depth: 0.2 }, ctx.scene);
  beacon.parent = lobby;
  beacon.position.set(0, 3.66, 13.6);
  beacon.material = beaconMat;
  beacon.isPickable = false;
}

// ============================================================================
// ZONE 3: Checkerboard Panoramic Concourse & Ticket Hall (Z: 38..64, X: -11..11)
// ============================================================================

function buildCheckerboardTicketHall(
  ctx: LevelBuildContext,
  parent: TransformNode,
  customSigns: ReturnType<typeof getAirportCustomSignMaterials>
): void {
  const hall = new TransformNode('zone_ticket_hall', ctx.scene);
  hall.parent = parent;

  const width = 22; // X: -11 to +11
  const depth = 26; // Z: 38 to 64
  const zMid = 51;
  const ceilingY = 6.8;

  // Glossy black-and-white checkered terrazzo floor with clearcoat reflections
  createArchBox(ctx, {
    name: 'ticket_floor_checker',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: -0.2, z: zMid },
    materialId: 'airport_checker_tile',
    surfaceType: 'tile',
    tileSize: 2.6,
    parent: hall,
  });

  // Vaulted ceiling with arched structural ribs, recessed baffles & HVAC vents
  createArchBox(ctx, {
    name: 'ticket_ceiling',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: ceilingY + 0.2, z: zMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.4,
    parent: hall,
  });

  for (let z = 41; z <= 61; z += 5) {
    createArchBox(ctx, {
      name: `ticket_truss_${z}`,
      width: width - 0.4,
      height: 0.46,
      depth: 0.38,
      position: { x: 0, y: ceilingY - 0.22, z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: hall,
    });
    createRecessedLightFixture(ctx, {
      name: `ticket_skylight_${z}`,
      x: 1.2,
      y: ceilingY - 0.05,
      z: z + 2.2,
      width: 11.4,
      depth: 0.95,
      parent: hall,
    });
  }
  createHvacCeilingVent(ctx, { name: 'ticket_hvac_1', x: -7.5, y: ceilingY, z: 46, parent: hall });
  createHvacCeilingVent(ctx, { name: 'ticket_hvac_2', x: -7.5, y: ceilingY, z: 56, parent: hall });

  // Hermetic South closure at Z = 38 sealing wider/taller Ticket Hall against Security Hall
  createArchBox(ctx, {
    name: 'ticket_south_upper_seal',
    width: width + 0.6,
    height: ceilingY - 5.4,
    depth: 0.55,
    position: { x: 0, y: 5.4 + (ceilingY - 5.4) * 0.5, z: 38.0 },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: hall,
  });
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `ticket_south_wing_seal_${side}`,
      width: 1.8,
      height: 5.5,
      depth: 0.55,
      position: { x: side * 10.3, y: 2.75, z: 38.0 },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: hall,
    });
  }

  // West solid wall (X = -11) + walnut wainscoting trim + architectural columns with capitals
  createArchBox(ctx, {
    name: 'ticket_wall_west',
    width: 0.6,
    height: ceilingY,
    depth: depth + 0.6,
    position: { x: -11.3, y: ceilingY * 0.5, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: hall,
  });
  addWallTrimRun(ctx, {
    name: 'ticket_trim_west',
    axis: 'z',
    wallFaceCoord: -11.0,
    inwardSign: 1,
    spanStart: 38.4,
    spanEnd: 63.6,
    floorY: 0,
    ceilingY,
    useWoodWainscot: true,
    includeCableTray: true,
    parent: hall,
  });

  for (const zCol of [43, 51, 59]) {
    createArchitecturalColumn(ctx, {
      name: `ticket_west_col_${zCol}`,
      x: -10.45,
      z: zCol,
      floorY: 0,
      height: ceilingY,
      radius: 0.44,
      shaftMatId: 'airport_concrete_dark',
      parent: hall,
    });
  }

  // East Floor-to-Ceiling Panoramic Sunset Curtain Wall (X = +11) with recessed mullions & HVAC sill
  createArchBox(ctx, {
    name: 'ticket_east_knee_wall',
    width: 0.85,
    height: 0.86,
    depth,
    position: { x: 10.58, y: 0.43, z: zMid },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    tileSize: 2.4,
    parent: hall,
  });
  // Slotted aluminum HVAC convector sill cap along the panoramic glass base
  createArchBox(ctx, {
    name: 'ticket_east_sill_cap',
    width: 0.94,
    height: 0.08,
    depth,
    position: { x: 10.55, y: 0.9, z: zMid },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: hall,
  });

  createArchBox(ctx, {
    name: 'ticket_east_glass',
    width: 0.14,
    height: ceilingY - 0.9,
    depth,
    position: { x: 10.95, y: 0.9 + (ceilingY - 0.9) * 0.5, z: zMid },
    materialId: 'glass_window',
    surfaceType: 'glass',
    collision: true,
    pickable: true,
    receiveShadows: false,
    parent: hall,
  });

  for (let z = 39; z <= 63; z += 4) {
    createArchBox(ctx, {
      name: `ticket_mullion_${z}`,
      width: 0.3,
      height: ceilingY,
      depth: 0.24,
      position: { x: 10.85, y: ceilingY * 0.5, z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      castShadow: true,
      parent: hall,
    });
  }
  for (const yBar of [2.5, 4.6]) {
    createArchBox(ctx, {
      name: `ticket_transom_${yBar}`,
      width: 0.26,
      height: 0.18,
      depth,
      position: { x: 10.86, y: yBar, z: zMid },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: hall,
    });
  }

  // North exit bulkhead at Z = 64 into Main Concourse (4.8m wide x 3.5m tall sliding door)
  createDoorwayBulkhead(ctx, {
    name: 'ticket_north_bulkhead',
    z: 64.0,
    floorY: 0,
    ceilingY,
    halfWidth: 11.0,
    doorWidth: 4.8,
    doorHeight: 3.5,
    parent: hall,
  });

  createSlidingSecurityDoor(ctx, {
    id: 'door_ticket_exit',
    zoneId: 'ticket_hall',
    x: 0,
    floorY: 0,
    z: 64.0,
    width: 4.8,
    height: 3.5,
    locked: true,
    parent: hall,
  });

  // Concrete bollards flanking exit security door
  createConcreteBollard(ctx, 'ticket_bollard_l', { x: -3.1, y: 0, z: 62.9 }, hall);
  createConcreteBollard(ctx, 'ticket_bollard_r', { x: 3.1, y: 0, z: 62.9 }, hall);

  // Homeland Security 5-Tier Threat Advisory Chart mounted on North-West bulkhead wall
  const dhsBoard = MeshBuilder.CreatePlane('ticket_dhs_chart', { width: 3.6, height: 2.4 }, ctx.scene);
  dhsBoard.parent = hall;
  dhsBoard.position.set(-5.8, 2.35, 63.62);
  dhsBoard.rotation.y = Math.PI;
  dhsBoard.material = customSigns.dhsThreatMat;
  tagWorldMesh(dhsBoard, 'metal');

  const northFlightBank = createFlightBoardSign(
    ctx.scene,
    ctx.assets,
    'ticket_flight_bank',
    new Vector3(5.8, 2.6, 63.35),
    0,
    3.8,
    1.8
  );
  northFlightBank.root.parent = hall;
  ctx.disposables.push(() => northFlightBank.dispose());

  createOverheadSign(ctx, {
    name: 'ticket_sign_terminal',
    position: { x: 0, y: 4.85, z: 61.5 },
    width: 5.0,
    height: 0.95,
    ceilingY,
    material: ctx.materials.getMaterial('sign_terminal'),
    parent: hall,
  });

  // West Wall Ticket Kiosks (3 self-check-in kiosks)
  for (const [idx, zPos] of [44.0, 51.0, 57.5].entries()) {
    const kiosk = createTicketKiosk(
      ctx.scene,
      ctx.assets,
      `ticket_kiosk_${idx}`,
      new Vector3(-9.3, 0, zPos),
      Math.PI / 2
    );
    kiosk.root.parent = hall;
    ctx.collisionMeshes.push(...kiosk.collisionMeshes);
    ctx.disposables.push(() => kiosk.dispose());
  }

  // Tactical Cover: Ad Kiosks, Luggage Trolleys, Planters & Real Poly Haven GLB Props
  createBacklitAdKiosk(ctx, {
    name: 'ticket_ad_kiosk_1',
    position: { x: -4.8, y: 0, z: 47.0 },
    rotationY: 0.22,
    signMat: customSigns.boulevardAd,
    parent: hall,
  });
  createBacklitAdKiosk(ctx, {
    name: 'ticket_ad_kiosk_2',
    position: { x: 3.6, y: 0, z: 56.0 },
    rotationY: -0.25,
    signMat: customSigns.lincolnAd,
    parent: hall,
  });

  createArchitecturalPlanter(ctx, 'ticket_planter_1', { x: 8.6, y: 0, z: 42.2 }, hall);
  createArchitecturalPlanter(ctx, 'ticket_planter_2', { x: -8.6, y: 0, z: 61.8 }, hall);
  createTrashReceptacle(ctx, 'ticket_trash_1', { x: 8.8, y: 0, z: 55.2 }, hall);

  const cart1 = createLuggageCart(
    ctx.scene,
    ctx.assets,
    'ticket_cart_1',
    new Vector3(5.4, 0, 48.2),
    -0.55,
    'trolley'
  );
  cart1.root.parent = hall;
  ctx.collisionMeshes.push(...cart1.collisionMeshes);
  ctx.disposables.push(() => cart1.dispose());

  // Tactical cover cluster with Poly Haven GLB military crates & suitcases
  createArchBox(ctx, {
    name: 'ticket_crate_cover',
    width: 1.5,
    height: 1.0,
    depth: 1.2,
    position: { x: 6.8, y: 0.5, z: 51.6 },
    materialId: 'ammo_crate_body',
    surfaceType: 'metal',
    castShadow: true,
    parent: hall,
  });
  placeManifestProp(ctx, {
    modelKey: 'tactical_crate',
    name: 'ticket_glb_crate_1',
    position: { x: 6.8, y: 1.0, z: 51.6 },
    rotationY: 0.35,
    surfaceType: 'metal',
    castShadow: true,
    parent: hall,
  });
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'ticket_glb_suitcase_1',
    position: { x: -3.2, y: 0, z: 54.4 },
    rotationY: 0.42,
    surfaceType: 'carpet',
    colliderSize: { x: 0.9, y: 0.55, z: 0.4 },
    castShadow: true,
    parent: hall,
  });
  placeManifestProp(ctx, {
    modelKey: 'fire_extinguisher',
    name: 'ticket_glb_extinguisher',
    position: { x: -9.8, y: 0, z: 39.2 },
    rotationY: 0.4,
    surfaceType: 'metal',
    castShadow: true,
    parent: hall,
  });

  // Explosive Red Canister #2 beside the East cargo cover
  placeExplosiveCanister(ctx, 'canister_ticket_1', 'ticket_hall', { x: 4.9, y: 0, z: 51.2 });

  const banner = MeshBuilder.CreatePlane('ticket_banner_aero', { width: 4.2, height: 1.8 }, ctx.scene);
  banner.parent = hall;
  banner.position.set(0, 5.1, 49.0);
  banner.material = ctx.materials.getMaterial('banner_aero_evac');
  banner.isPickable = false;
}
