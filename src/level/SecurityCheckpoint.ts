import { Color3, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import {
  createLuggageCart,
  createMetalDetectorArch,
  MetalDetectorHandle,
} from '../assets';
import {
  addWallTrimRun,
  createArchBox,
  createConcreteBollard,
  createDoorwayBulkhead,
  createHvacCeilingVent,
  createOverheadSign,
  createRecessedLightFixture,
  createSlidingSecurityDoor,
  createTrashReceptacle,
  createVelvetStanchionLine,
  getOrCreateCustomSignMaterial,
  LevelBuildContext,
  placeExplosiveCanister,
  placeManifestProp,
} from './LevelHelpers';

export interface SecurityCheckpointResult {
  root: TransformNode;
  metalDetectors: MetalDetectorHandle[];
  setAlarmActive: (active: boolean) => void;
}

/**
 * Builds Zone 2 (`security_checkpoint`, Z: 14 to 38, Y: 0):
 * - Sub-section 2A (Z: 14..24): Missing Persons Memorial Hallway with baseboards, cable conduits & recessed baffles
 * - Sub-section 2B (Z: 24..38): Airport Security Checkpoint with 3 walk-through Metal Detector Arches,
 *   retractable stanchion queues, X-ray baggage conveyor tunnels with rubber curtains & GLB luggage,
 *   security bollards, explosive canister, and sliding exit security door.
 */
export function buildSecurityCheckpoint(ctx: LevelBuildContext): SecurityCheckpointResult {
  const root = new TransformNode('zone_security_checkpoint', ctx.scene);
  root.parent = ctx.rootNode;

  // --------------------------------------------------------------------------
  // Sub-section 2A: Missing Persons Memorial Hallway (Z: 14..24, X: -3.2..3.2)
  // --------------------------------------------------------------------------
  const hallW = 6.4;
  const hallD = 10.0;
  const hallZMid = 19.0;
  const hallCeilY = 3.6;

  createArchBox(ctx, {
    name: 'sec_hall_floor',
    width: hallW,
    height: 0.4,
    depth: hallD,
    position: { x: 0, y: -0.2, z: hallZMid },
    materialId: 'airport_carpet',
    surfaceType: 'carpet',
    tileSize: 2.0,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'sec_hall_ceiling',
    width: hallW,
    height: 0.36,
    depth: hallD,
    position: { x: 0, y: hallCeilY + 0.18, z: hallZMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 2.4,
    parent: root,
  });

  // Recessed dark-baffle fluorescent ceiling light fixtures
  for (const zL of [16.2, 19.0, 21.8]) {
    createRecessedLightFixture(ctx, {
      name: `sec_hall_light_${zL}`,
      x: 0,
      y: hallCeilY - 0.04,
      z: zL,
      width: 2.1,
      depth: 0.4,
      parent: root,
    });
  }

  const missingPersonsMat = getOrCreateCustomSignMaterial(
    ctx,
    'sign_missing_persons_wall',
    512,
    256,
    (c, w, h) => {
      c.fillStyle = '#25292e';
      c.fillRect(0, 0, w, h);
      const cols = 4;
      const rows = 2;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw + 12;
          const y = r * ch + 10;
          const fw = cw - 24;
          const fh = ch - 20;
          c.fillStyle = '#e6e2d8';
          c.fillRect(x, y, fw, fh);
          c.fillStyle = '#bf1f1f';
          c.fillRect(x, y, fw, 20);
          c.fillStyle = '#ffffff';
          c.font = 'bold 11px sans-serif';
          c.textAlign = 'center';
          c.fillText('MISSING PERSON', x + fw / 2, y + 14);
          c.fillStyle = '#5c6670';
          c.fillRect(x + 12, y + 26, fw - 24, 52);
          c.fillStyle = '#2a3036';
          c.beginPath();
          c.arc(x + fw / 2, y + 46, 13, 0, Math.PI * 2);
          c.fill();
          c.fillRect(x + fw / 2 - 18, y + 60, 36, 18);
          c.fillStyle = '#222222';
          c.fillRect(x + 12, y + 84, fw - 24, 5);
          c.fillRect(x + 16, y + 93, fw - 32, 4);
        }
      }
    },
    0.35
  );

  for (const side of [-1, 1] as const) {
    createArchBox(ctx, {
      name: `sec_hall_wall_${side}`,
      width: 0.55,
      height: hallCeilY,
      depth: hallD + 0.4,
      position: { x: side * (hallW * 0.5 + 0.275), y: hallCeilY * 0.5, z: hallZMid },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      tileSize: 2.5,
      parent: root,
    });

    addWallTrimRun(ctx, {
      name: `sec_hall_trim_${side}`,
      axis: 'z',
      wallFaceCoord: side * (hallW * 0.5),
      inwardSign: side > 0 ? -1 : 1,
      spanStart: 14.3,
      spanEnd: 23.7,
      floorY: 0,
      ceilingY: hallCeilY,
      useWoodWainscot: false,
      includeCableTray: true,
      parent: root,
    });

    for (const zPoster of [16.8, 21.2]) {
      // Metallic frame backing behind Missing Persons notice board
      createArchBox(ctx, {
        name: `sec_missing_frame_${side}_${zPoster}`,
        width: 0.08,
        height: 1.92,
        depth: 3.72,
        position: { x: side * (hallW * 0.5 - 0.04), y: 1.92, z: zPoster },
        materialId: 'dark_gunmetal',
        surfaceType: 'metal',
        collision: false,
        pickable: false,
        parent: root,
      });
      const board = MeshBuilder.CreatePlane(
        `sec_missing_board_${side}_${zPoster}`,
        { width: 3.58, height: 1.78 },
        ctx.scene
      );
      board.parent = root;
      board.position.set(side * (hallW * 0.5 - 0.09), 1.92, zPoster);
      board.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      board.material = missingPersonsMat;
      board.isPickable = false;
    }
  }

  // Abandoned Poly Haven suitcase tucked neatly beside hallway right wall
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'sec_hall_glb_suitcase',
    position: { x: 2.55, y: 0, z: 22.0 },
    rotationY: -0.3,
    surfaceType: 'carpet',
    castShadow: true,
    parent: root,
  });

  // --------------------------------------------------------------------------
  // Sub-section 2B: Security Checkpoint Hall (Z: 24..38, X: -9.5..9.5, Y: 0..5.5)
  // --------------------------------------------------------------------------
  const roomW = 19.0;
  const roomD = 14.0;
  const roomZMid = 31.0;
  const roomCeilY = 5.5;

  createArchBox(ctx, {
    name: 'sec_room_floor',
    width: roomW,
    height: 0.4,
    depth: roomD,
    position: { x: 0, y: -0.2, z: roomZMid },
    materialId: 'airport_terrazzo',
    surfaceType: 'tile',
    tileSize: 2.6,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'sec_room_ceiling',
    width: roomW,
    height: 0.4,
    depth: roomD,
    position: { x: 0, y: roomCeilY + 0.2, z: roomZMid },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: root,
  });

  for (const zLight of [27.5, 31.5, 35.0]) {
    createRecessedLightFixture(ctx, {
      name: `sec_room_light_${zLight}`,
      x: 0,
      y: roomCeilY - 0.05,
      z: zLight,
      width: 11.5,
      depth: 0.85,
      parent: root,
    });
  }
  createHvacCeilingVent(ctx, { name: 'sec_hvac_w', x: -6.8, y: roomCeilY, z: 31.0, parent: root });
  createHvacCeilingVent(ctx, { name: 'sec_hvac_e', x: 6.8, y: roomCeilY, z: 31.0, parent: root });

  createDoorwayBulkhead(ctx, {
    name: 'sec_south_transition',
    z: 24.0,
    floorY: 0,
    ceilingY: roomCeilY,
    halfWidth: 9.5,
    doorWidth: 6.2,
    doorHeight: 3.55,
    parent: root,
  });

  for (const side of [-1, 1] as const) {
    createArchBox(ctx, {
      name: `sec_room_wall_${side}`,
      width: 0.6,
      height: roomCeilY,
      depth: roomD + 0.6,
      position: { x: side * 9.8, y: roomCeilY * 0.5, z: roomZMid },
      materialId: 'airport_concrete_wall',
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: root,
    });
    addWallTrimRun(ctx, {
      name: `sec_room_trim_${side}`,
      axis: 'z',
      wallFaceCoord: side * 9.5,
      inwardSign: side > 0 ? -1 : 1,
      spanStart: 24.4,
      spanEnd: 37.6,
      floorY: 0,
      ceilingY: roomCeilY,
      useWoodWainscot: false,
      includeCableTray: true,
      parent: root,
    });
  }

  createDoorwayBulkhead(ctx, {
    name: 'sec_north_bulkhead',
    z: 38.0,
    floorY: 0,
    ceilingY: roomCeilY,
    halfWidth: 9.5,
    doorWidth: 4.2,
    doorHeight: 3.2,
    parent: root,
  });

  createSlidingSecurityDoor(ctx, {
    id: 'door_security_exit',
    zoneId: 'security_checkpoint',
    x: 0,
    floorY: 0,
    z: 38.0,
    width: 4.2,
    height: 3.2,
    locked: true,
    requiresAseId: 'ase_sec_node_1',
    parent: root,
  });

  // Retractable velvet/belt queue stanchions guiding passengers into the metal detectors
  createVelvetStanchionLine(ctx, {
    name: 'sec_queue_west',
    start: { x: -5.6, y: 0, z: 25.0 },
    end: { x: -5.6, y: 0, z: 26.8 },
    posts: 2,
    beltColorHex: '#9c2222',
    parent: root,
  });
  createVelvetStanchionLine(ctx, {
    name: 'sec_queue_east',
    start: { x: 5.6, y: 0, z: 25.0 },
    end: { x: 5.6, y: 0, z: 26.8 },
    posts: 2,
    beltColorHex: '#9c2222',
    parent: root,
  });

  // --------------------------------------------------------------------------
  // 3 Walk-Through Metal Detector Arches + Detailed X-Ray Baggage Tunnels
  // --------------------------------------------------------------------------
  const metalDetectors: MetalDetectorHandle[] = [];
  for (const [idx, xPos] of [-4.0, 0.0, 4.0].entries()) {
    const arch = createMetalDetectorArch(
      ctx.scene,
      ctx.assets,
      `sec_metal_detector_${idx}`,
      new Vector3(xPos, 0, 27.5),
      0
    );
    arch.root.parent = root;
    ctx.collisionMeshes.push(...arch.collisionMeshes);
    ctx.disposables.push(() => arch.dispose());
    metalDetectors.push(arch);
  }

  const rubberCurtainMat = ctx.assets.getOrCreatePBR('sec_xray_curtain_mat', (m) => {
    m.albedoColor = new Color3(0.08, 0.09, 0.11);
    m.metallic = 0.05;
    m.roughness = 0.72;
  });

  for (const xBelt of [-2.0, 2.0]) {
    // Conveyor base (waist-high crouch cover)
    createArchBox(ctx, {
      name: `sec_xray_belt_${xBelt}`,
      width: 1.05,
      height: 0.9,
      depth: 4.1,
      position: { x: xBelt, y: 0.45, z: 27.5 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
    // Brushed steel roller rails on belt surface
    createArchBox(ctx, {
      name: `sec_xray_rollers_${xBelt}`,
      width: 0.86,
      height: 0.04,
      depth: 4.05,
      position: { x: xBelt, y: 0.92, z: 27.5 },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
    // X-ray scanner lead-shielded hood + warning stripe
    createArchBox(ctx, {
      name: `sec_xray_hood_${xBelt}`,
      width: 1.14,
      height: 0.84,
      depth: 1.7,
      position: { x: xBelt, y: 1.34, z: 27.5 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
    createArchBox(ctx, {
      name: `sec_xray_stripe_${xBelt}`,
      width: 1.16,
      height: 0.1,
      depth: 1.72,
      position: { x: xBelt, y: 1.66, z: 27.5 },
      materialId: 'caution_stripes',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
    // Lead-rubber x-ray tunnel entrance/exit flaps
    for (const zFlap of [26.64, 28.36]) {
      createArchBox(ctx, {
        name: `sec_xray_curtain_${xBelt}_${zFlap}`,
        width: 0.86,
        height: 0.68,
        depth: 0.04,
        position: { x: xBelt, y: 1.26, z: zFlap },
        material: rubberCurtainMat,
        surfaceType: 'metal',
        collision: false,
        pickable: false,
        parent: root,
      });
    }
    // TSA X-Ray monitor perched on top of hood
    createArchBox(ctx, {
      name: `sec_xray_mon_${xBelt}`,
      width: 0.56,
      height: 0.38,
      depth: 0.08,
      position: { x: xBelt, y: 1.98, z: 27.75 },
      rotation: { x: -0.15, y: 0, z: 0 },
      materialId: 'departure_board',
      surfaceType: 'glass',
      collision: false,
      parent: root,
    });
  }

  // Real Poly Haven suitcase sitting right on the left X-ray conveyor rollers!
  placeManifestProp(ctx, {
    modelKey: 'luggage_suitcase',
    name: 'sec_xray_glb_suitcase',
    position: { x: -2.0, y: 0.94, z: 25.95 },
    rotationY: Math.PI / 2,
    scaleMultiplier: 0.75,
    surfaceType: 'carpet',
    castShadow: true,
    parent: root,
  });

  // Outer frosted glass screening lane partitions with chrome frames
  for (const xDiv of [-7.2, 7.2]) {
    createArchBox(ctx, {
      name: `sec_glass_divider_${xDiv}`,
      width: 4.3,
      height: 1.35,
      depth: 0.14,
      position: { x: xDiv, y: 0.675, z: 27.5 },
      materialId: 'glass_frosted',
      surfaceType: 'glass',
      parent: root,
    });
    createArchBox(ctx, {
      name: `sec_glass_rail_${xDiv}`,
      width: 4.34,
      height: 0.08,
      depth: 0.2,
      position: { x: xDiv, y: 1.36, z: 27.5 },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  // Security inspection desks behind checkpoint (tactical crouch cover for Wave 1 defenders!)
  for (const xDesk of [-5.2, 5.2]) {
    createArchBox(ctx, {
      name: `sec_cover_desk_${xDesk}`,
      width: 3.0,
      height: 1.06,
      depth: 0.85,
      position: { x: xDesk, y: 0.53, z: 32.1 },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      castShadow: true,
      parent: root,
    });
    createArchBox(ctx, {
      name: `sec_cover_desk_top_${xDesk}`,
      width: 3.12,
      height: 0.08,
      depth: 0.94,
      position: { x: xDesk, y: 1.08, z: 32.1 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  createArchBox(ctx, {
    name: 'sec_center_table',
    width: 2.2,
    height: 0.96,
    depth: 0.9,
    position: { x: -0.4, y: 0.48, z: 33.9 },
    materialId: 'brushed_metal',
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });

  // Security bollards, trash receptacle, luggage cart & GLB fire extinguisher
  createConcreteBollard(ctx, 'sec_bollard_l', { x: -2.6, y: 0, z: 36.8 }, root);
  createConcreteBollard(ctx, 'sec_bollard_r', { x: 2.6, y: 0, z: 36.8 }, root);
  createTrashReceptacle(ctx, 'sec_trash_1', { x: 8.6, y: 0, z: 26.2 }, root);
  placeManifestProp(ctx, {
    modelKey: 'fire_extinguisher',
    name: 'sec_glb_extinguisher',
    position: { x: -3.2, y: 0, z: 37.45 },
    rotationY: Math.PI,
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });

  const cart = createLuggageCart(
    ctx.scene,
    ctx.assets,
    'sec_trolley_1',
    new Vector3(-6.2, 0, 29.8),
    0.35,
    'trolley'
  );
  cart.root.parent = root;
  ctx.collisionMeshes.push(...cart.collisionMeshes);
  ctx.disposables.push(() => cart.dispose());

  // Explosive Red Canister #1 right near left security desk
  placeExplosiveCanister(ctx, 'canister_sec_1', 'security_checkpoint', { x: -3.2, y: 0, z: 32.8 });

  createOverheadSign(ctx, {
    name: 'sec_overhead_sign',
    position: { x: 0, y: 4.2, z: 26.2 },
    width: 4.8,
    height: 0.85,
    ceilingY: roomCeilY,
    material: ctx.materials.getMaterial('sign_security'),
    parent: root,
  });

  const strobeMat = ctx.assets.getOrCreatePBR('sec_strobe_mat', (m) => {
    m.albedoColor = new Color3(0.4, 0.12, 0.12);
    m.emissiveColor = new Color3(0.5, 0.1, 0.1);
    m.emissiveIntensity = 1.0;
  });
  const strobeBulb = MeshBuilder.CreateSphere('sec_alarm_strobe', { diameter: 0.34, segments: 10 }, ctx.scene);
  strobeBulb.parent = root;
  strobeBulb.position.set(0, 3.55, 27.5);
  strobeBulb.material = strobeMat;
  strobeBulb.isPickable = false;

  const setAlarmActive = (active: boolean) => {
    for (const detector of metalDetectors) {
      detector.setAlarm(active);
    }
    if (active) {
      strobeMat.albedoColor = new Color3(1.0, 0.15, 0.1);
      strobeMat.emissiveColor = new Color3(1.0, 0.14, 0.1);
      strobeMat.emissiveIntensity = 4.2;
    } else {
      strobeMat.albedoColor = new Color3(0.16, 0.85, 0.42);
      strobeMat.emissiveColor = new Color3(0.16, 0.9, 0.45);
      strobeMat.emissiveIntensity = 1.4;
    }
  };

  return {
    root,
    metalDetectors,
    setAlarmActive,
  };
}
