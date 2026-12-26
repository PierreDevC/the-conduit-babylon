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

/**
 * Shared bespoke Reagan National Airport ad kiosk & DHS materials
 * matching the video frames (`berconi&escher`, `BOULEVARD 7`, `DHS Threat Advisory`).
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

      // Stylized Lincoln memorial / financial graphic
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

      // Washington Monument obelisk silhouette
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
        ['SEVERE — CRITICAL RISK OF ATTACK', '#d92121'],
        ['HIGH — SIGNIFICANT RISK OF ATTACK', '#e87a1c'],
        ['ELEVATED — GENERAL RISK OF ATTACK', '#e6c822'],
        ['GUARDED — GENERAL RISK', '#2678d9'],
        ['LOW — LOW RISK', '#22a848'],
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
      c.fillStyle = '#332820';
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
 * and Zone 3 (`ticket_hall`: Curved-feel Checkerboard Panoramic Concourse & Ticket Hall, Z: 38..64).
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

  // Polished terrazzo floor
  createArchBox(ctx, {
    name: 'lobby_floor',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: -0.2, z: zMid },
    materialId: 'airport_terrazzo',
    surfaceType: 'tile',
    tileSize: 3.0,
    parent: lobby,
  });

  // Subtle center airport carpet runner leading from spawn toward security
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

  // Ceiling slab + recessed skylight ribs
  createArchBox(ctx, {
    name: 'lobby_ceiling',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: ceilingY + 0.2, z: zMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.5,
    parent: lobby,
  });

  for (const zBeam of [-4, 1, 6, 11]) {
    createArchBox(ctx, {
      name: `lobby_rib_${zBeam}`,
      width: width - 0.6,
      height: 0.45,
      depth: 0.42,
      position: { x: 0, y: ceilingY - 0.22, z: zBeam },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: lobby,
    });
    createArchBox(ctx, {
      name: `lobby_light_${zBeam}`,
      width: 11.0,
      height: 0.08,
      depth: 1.1,
      position: { x: 0, y: ceilingY - 0.04, z: zBeam + 2.2 },
      materialId: 'ceiling_light',
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: lobby,
    });
  }

  // South rear wall (behind player spawn at Z = -8)
  createArchBox(ctx, {
    name: 'lobby_wall_south',
    width: width + 0.8,
    height: ceilingY,
    depth: 0.6,
    position: { x: 0, y: ceilingY * 0.5, z: -8.3 },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: lobby,
  });

  // West & East perimeter walls
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `lobby_wall_${side > 0 ? 'east' : 'west'}`,
      width: 0.6,
      height: ceilingY,
      depth: depth + 0.8,
      position: { x: side * 10.3, y: ceilingY * 0.5, z: zMid },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.2,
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

  // Symmetrical Check-In / Departures (West) & Arrivals (East) ticket counters
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `lobby_counter_${side}`,
      width: 1.5,
      height: 1.08,
      depth: 11.5,
      position: { x: side * 8.6, y: 0.54, z: 3.0 },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      tileSize: 2.5,
      castShadow: true,
      parent: lobby,
    });
    createArchBox(ctx, {
      name: `lobby_counter_top_${side}`,
      width: 1.72,
      height: 0.1,
      depth: 11.7,
      position: { x: side * 8.5, y: 1.12, z: 3.0 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      collision: false,
      parent: lobby,
    });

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

  // Hanging Aero-Evac & 276th MP Battalion banners (signature video landmarks!)
  const aeroBanner = MeshBuilder.CreatePlane('lobby_banner_aero', { width: 3.2, height: 1.75 }, ctx.scene);
  aeroBanner.parent = lobby;
  aeroBanner.position.set(-5.6, 5.2, 6.2);
  aeroBanner.material = ctx.materials.getMaterial('banner_aero_evac');
  aeroBanner.isPickable = false;

  const ngBanner = MeshBuilder.CreatePlane('lobby_banner_ng', { width: 3.2, height: 1.75 }, ctx.scene);
  ngBanner.parent = lobby;
  ngBanner.position.set(5.6, 5.2, 6.2);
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

  // Waiting bench & luggage trolley near East side
  const bench = createConcourseBench(
    ctx.scene,
    ctx.assets,
    'lobby_bench_1',
    new Vector3(5.8, 0, -2.2),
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
    new Vector3(-5.2, 0, 10.6),
    0.45,
    'trolley'
  );
  trolley.root.parent = lobby;
  ctx.collisionMeshes.push(...trolley.collisionMeshes);
  ctx.disposables.push(() => trolley.dispose());

  // Glowing red GATE 1 / SECURITY beacon over north portal
  const beaconMat = ctx.assets.getOrCreatePBR('lobby_red_beacon_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.16, 0.12);
    m.emissiveColor = new Color3(1.0, 0.18, 0.12);
    m.emissiveIntensity = 2.6;
  });
  const beacon = MeshBuilder.CreateBox('lobby_exit_beacon', { width: 1.6, height: 0.22, depth: 0.2 }, ctx.scene);
  beacon.parent = lobby;
  beacon.position.set(0, 3.62, 13.6);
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

  // Signature glossy black-and-white checkered terrazzo floor (Room M2-3 from video!)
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

  // Vaulted ceiling with arched structural ribs & skylight strips
  createArchBox(ctx, {
    name: 'ticket_ceiling',
    width,
    height: 0.4,
    depth,
    position: { x: 0, y: ceilingY + 0.2, z: zMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.5,
    parent: hall,
  });

  for (let z = 41; z <= 61; z += 5) {
    createArchBox(ctx, {
      name: `ticket_truss_${z}`,
      width: width - 0.4,
      height: 0.42,
      depth: 0.36,
      position: { x: 0, y: ceilingY - 0.2, z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      parent: hall,
    });
    createArchBox(ctx, {
      name: `ticket_skylight_${z}`,
      width: 12.0,
      height: 0.08,
      depth: 1.0,
      position: { x: 1.5, y: ceilingY - 0.04, z: z + 2.2 },
      materialId: 'ceiling_light',
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: hall,
    });
  }

  // Hermetic South closure at Z = 38 sealing wider/taller Ticket Hall against Security Hall
  createArchBox(ctx, {
    name: 'ticket_south_upper_seal',
    width: width + 0.6,
    height: ceilingY - 5.4,
    depth: 0.55,
    position: { x: 0, y: 5.4 + (ceilingY - 5.4) * 0.5, z: 38.0 },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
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
      tileSize: 3.2,
      parent: hall,
    });
  }

  // West solid wall (X = -11) with recessed structural columns
  createArchBox(ctx, {
    name: 'ticket_wall_west',
    width: 0.6,
    height: ceilingY,
    depth: depth + 0.6,
    position: { x: -11.3, y: ceilingY * 0.5, z: zMid },
    materialId: 'airport_concrete_wall',
    surfaceType: 'concrete',
    tileSize: 3.2,
    parent: hall,
  });

  for (const zCol of [43, 51, 59]) {
    createArchBox(ctx, {
      name: `ticket_west_col_${zCol}`,
      width: 0.8,
      height: ceilingY,
      depth: 0.8,
      position: { x: -10.6, y: ceilingY * 0.5, z: zCol },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      castShadow: true,
      parent: hall,
    });
  }

  // East Floor-to-Ceiling Panoramic Sunset Curtain Wall (X = +11)
  // Solid low knee wall + HVAC units along window base (crouch cover, matching frame 35b!)
  createArchBox(ctx, {
    name: 'ticket_east_knee_wall',
    width: 0.7,
    height: 0.88,
    depth,
    position: { x: 10.65, y: 0.44, z: zMid },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    tileSize: 2.5,
    parent: hall,
  });

  // Full-height transparent glass curtain wall (solid collision so player cannot fall onto tarmac!)
  createArchBox(ctx, {
    name: 'ticket_east_glass',
    width: 0.14,
    height: ceilingY - 0.88,
    depth,
    position: { x: 10.95, y: 0.88 + (ceilingY - 0.88) * 0.5, z: zMid },
    materialId: 'glass_window',
    surfaceType: 'glass',
    collision: true,
    pickable: true,
    receiveShadows: false,
    parent: hall,
  });

  // Dark steel vertical mullions & horizontal transom bars along the glass curtain wall
  for (let z = 39; z <= 63; z += 4) {
    createArchBox(ctx, {
      name: `ticket_mullion_${z}`,
      width: 0.24,
      height: ceilingY,
      depth: 0.22,
      position: { x: 10.88, y: ceilingY * 0.5, z },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      castShadow: true,
      parent: hall,
    });
  }
  createArchBox(ctx, {
    name: 'ticket_transom_mid',
    width: 0.22,
    height: 0.18,
    depth,
    position: { x: 10.88, y: 3.6, z: zMid },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: false,
    parent: hall,
  });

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

  // Homeland Security 5-Tier Threat Advisory Chart mounted on North-West bulkhead wall (frame 38b!)
  const dhsBoard = MeshBuilder.CreatePlane('ticket_dhs_chart', { width: 3.6, height: 2.4 }, ctx.scene);
  dhsBoard.parent = hall;
  dhsBoard.position.set(-5.8, 2.35, 63.62);
  dhsBoard.rotation.y = Math.PI;
  dhsBoard.material = customSigns.dhsThreatMat;
  tagWorldMesh(dhsBoard, 'metal');

  // Flight Information Monitor Bank on North-East bulkhead wall (frame 35_10m18s!)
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

  // Overhead Terminal Concourse directional sign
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

  // Tactical Cover: Ad Kiosks, Luggage Trolleys, and Stacked Shipping Crates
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

  // Low waist-high cargo crate cluster on East side near explosive canister
  createArchBox(ctx, {
    name: 'ticket_crate_cover',
    width: 1.6,
    height: 1.05,
    depth: 1.3,
    position: { x: 6.8, y: 0.525, z: 51.6 },
    materialId: 'ammo_crate_body',
    surfaceType: 'metal',
    castShadow: true,
    parent: hall,
  });

  // Explosive Red Canister #2 beside the East cargo cover
  placeExplosiveCanister(ctx, 'canister_ticket_1', 'ticket_hall', { x: 4.9, y: 0, z: 51.2 });

  // Aero-Evac overhead hanging banner along the panoramic concourse
  const banner = MeshBuilder.CreatePlane('ticket_banner_aero', { width: 4.2, height: 1.8 }, ctx.scene);
  banner.parent = hall;
  banner.position.set(0, 5.1, 49.0);
  banner.material = ctx.materials.getMaterial('banner_aero_evac');
  banner.isPickable = false;
}
