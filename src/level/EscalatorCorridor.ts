import { Color3, TransformNode } from '@babylonjs/core';
import {
  addWallTrimRun,
  createArchBox,
  createConcreteBollard,
  createHvacCeilingVent,
  createOverheadSign,
  createRecessedLightFixture,
  createTrashReceptacle,
  LevelBuildContext,
  placeExplosiveCanister,
  placeManifestProp,
} from './LevelHelpers';

/**
 * Builds Zone 5 (`escalator_corridor`, Z: 122 to 156, X: -6.5 to +6.5, Y: 0.0 down to -7.0):
 * - Top Metro Vestibule Landing (Z: 122..128, Y = 0) with architectural trim, bollards & recessed ceiling baffles
 * - Smooth Continuous 19.3° Sloped Collision Ramp (Z: 128..148, Y: 0..-7.0) with ZERO snagging
 * - Dual Detailed Metallic Escalator Banks (glass balustrades, rubber handrails, glowing cyan step guides,
 *   34 non-colliding stepped metallic treads over a recessed structural underdeck)
 * - Sloped Escalator Tunnel Ceiling with dark-framed recessed fluorescent channels, cable trays & amber emergency sconces
 * - Bottom Underground Metro Faregate Hall (Z: 148..156, Y = -7.0) with security bollards, trash bin & GLB fire extinguisher!
 */
export function buildEscalatorCorridor(ctx: LevelBuildContext): TransformNode {
  const root = new TransformNode('zone_escalator_corridor', ctx.scene);
  root.parent = ctx.rootNode;

  const halfW = 6.5;
  const fullW = halfW * 2; // 13.0m

  // --------------------------------------------------------------------------
  // 1. Top Landing Vestibule (Z: 122..128, Y: 0..4.8)
  // --------------------------------------------------------------------------
  createArchBox(ctx, {
    name: 'esc_top_floor',
    width: fullW,
    height: 0.4,
    depth: 6.0,
    position: { x: 0, y: -0.2, z: 125.0 },
    materialId: 'airport_terrazzo',
    surfaceType: 'tile',
    tileSize: 2.6,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'esc_top_ceiling',
    width: fullW,
    height: 0.4,
    depth: 6.4,
    position: { x: 0, y: 4.8, z: 125.0 },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: root,
  });

  createRecessedLightFixture(ctx, {
    name: 'esc_top_light',
    x: 0,
    y: 4.58,
    z: 125.0,
    width: 7.4,
    depth: 0.85,
    parent: root,
  });
  createHvacCeilingVent(ctx, { name: 'esc_top_hvac', x: -4.8, y: 4.6, z: 124.5, parent: root });

  for (const side of [-1, 1] as const) {
    createArchBox(ctx, {
      name: `esc_top_wall_${side}`,
      width: 0.6,
      height: 5.0,
      depth: 6.4,
      position: { x: side * (halfW + 0.3), y: 2.4, z: 125.0 },
      materialId: 'airport_concrete_dark',
      surfaceType: 'concrete',
      tileSize: 3.0,
      parent: root,
    });
    addWallTrimRun(ctx, {
      name: `esc_top_trim_${side}`,
      axis: 'z',
      wallFaceCoord: side * halfW,
      inwardSign: side > 0 ? -1 : 1,
      spanStart: 122.4,
      spanEnd: 127.8,
      floorY: 0,
      ceilingY: 4.6,
      useWoodWainscot: false,
      includeCableTray: true,
      parent: root,
    });
  }

  createOverheadSign(ctx, {
    name: 'esc_sign_metro_top',
    position: { x: 0, y: 3.65, z: 126.2 },
    width: 5.2,
    height: 0.85,
    ceilingY: 4.6,
    material: ctx.materials.getMaterial('sign_metro'),
    parent: root,
  });
  createTrashReceptacle(ctx, 'esc_top_trash', { x: -5.6, y: 0, z: 124.2 }, root);

  // --------------------------------------------------------------------------
  // 2. Smooth Continuous Sloped Escalator Ramp (Z: 128..148, Y: 0.0 -> -7.0)
  // --------------------------------------------------------------------------
  const runZ = 20.0;
  const dropY = 7.0;
  const slopeLen = Math.hypot(runZ, dropY); // ~21.19m
  const slopeAngle = Math.atan2(dropY, runZ); // ~0.3367 rad (19.3 deg)
  const cosA = Math.cos(slopeAngle);
  const sinA = Math.sin(slopeAngle);

  const rampThickness = 0.5;
  const rampMidY = -dropY * 0.5;
  const rampMidZ = 128.0 + runZ * 0.5; // 138.0

  // Invisible continuous rock-solid collision ramp whose top meets (Z=128, Y=0) & (Z=148, Y=-7.0) EXACTLY!
  const rampCollider = createArchBox(ctx, {
    name: 'esc_smooth_ramp_collider',
    width: fullW,
    height: rampThickness,
    depth: slopeLen + 0.12,
    position: {
      x: 0,
      y: rampMidY - (rampThickness * 0.5) * cosA,
      z: rampMidZ - (rampThickness * 0.5) * sinA,
    },
    rotation: { x: slopeAngle, y: 0, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    collision: true,
    pickable: false,
    parent: root,
  });
  rampCollider.isVisible = false;

  // Visible structural escalator deck recessed 12cm below the invisible glide ramp so 3D steps stand out crisply
  createArchBox(ctx, {
    name: 'esc_visual_underdeck',
    width: fullW,
    height: rampThickness,
    depth: slopeLen + 0.12,
    position: {
      x: 0,
      y: rampMidY - (rampThickness * 0.5 + 0.12) * cosA,
      z: rampMidZ - (rampThickness * 0.5 + 0.12) * sinA,
    },
    rotation: { x: slopeAngle, y: 0, z: 0 },
    materialId: 'dark_gunmetal',
    surfaceType: 'metal',
    tileSize: 2.0,
    collision: false,
    pickable: true,
    parent: root,
  });

  // Sloped tunnel ceiling parallel to escalator ramp (4.8m vertical clearance throughout!)
  const ceilClearance = 4.8;
  createArchBox(ctx, {
    name: 'esc_sloped_ceiling',
    width: fullW + 0.4,
    height: 0.45,
    depth: slopeLen + 1.2,
    position: {
      x: 0,
      y: rampMidY + ceilClearance,
      z: rampMidZ,
    },
    rotation: { x: slopeAngle, y: 0, z: 0 },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.0,
    collision: false,
    parent: root,
  });

  // Structural transverse ceiling ribs along the escalator descent shaft
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const zRib = 128.0 + t * runZ;
    const yRib = -t * dropY + ceilClearance - 0.3;
    createArchBox(ctx, {
      name: `esc_shaft_rib_${i}`,
      width: fullW - 0.2,
      height: 0.34,
      depth: 0.32,
      position: { x: 0, y: yRib, z: zRib },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Dark-framed sloped fluorescent ceiling channels
  for (const xStrip of [-2.4, 2.4]) {
    createArchBox(ctx, {
      name: `esc_ceil_housing_${xStrip}`,
      width: 0.68,
      height: 0.14,
      depth: slopeLen - 1.2,
      position: { x: xStrip, y: rampMidY + ceilClearance - 0.2, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      collision: false,
      pickable: false,
      parent: root,
    });
    createArchBox(ctx, {
      name: `esc_ceil_light_${xStrip}`,
      width: 0.46,
      height: 0.06,
      depth: slopeLen - 1.5,
      position: { x: xStrip, y: rampMidY + ceilClearance - 0.27, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'ceiling_light',
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Tall continuous side walls along the entire descent + sloped brushed aluminum conduit rails & emergency sconces
  const sconceMat = ctx.assets.getOrCreatePBR('esc_amber_sconce_mat', (m) => {
    m.albedoColor = new Color3(1.0, 0.62, 0.2);
    m.emissiveColor = new Color3(1.0, 0.56, 0.16);
    m.emissiveIntensity = 2.4;
  });

  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `esc_shaft_wall_${side}`,
      width: 0.6,
      height: 12.6,
      depth: runZ + 1.6,
      position: { x: side * (halfW + 0.3), y: -1.1, z: rampMidZ },
      materialId: 'metro_tile_wall',
      surfaceType: 'tile',
      tileSize: 2.2,
      parent: root,
    });
    // Sloped stainless cable tray conduit along shaft wall
    createArchBox(ctx, {
      name: `esc_shaft_conduit_${side}`,
      width: 0.16,
      height: 0.14,
      depth: slopeLen + 0.4,
      position: { x: side * (halfW - 0.08), y: rampMidY + 3.4, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      pickable: false,
      parent: root,
    });
    // Emergency amber wall sconces along descent
    for (const t of [0.22, 0.52, 0.82]) {
      const zS = 128.0 + t * runZ;
      const yS = -t * dropY + 2.3;
      createArchBox(ctx, {
        name: `esc_sconce_${side}_${t}`,
        width: 0.14,
        height: 0.42,
        depth: 0.22,
        position: { x: side * (halfW - 0.08), y: yS, z: zS },
        material: sconceMat,
        surfaceType: 'glass',
        collision: false,
        pickable: false,
        parent: root,
      });
    }
  }

  // Dual Escalator Banks: Left Lane (X: -4.2..-0.7) & Right Lane (X: +0.7..+4.2)
  const handrailMat = ctx.assets.getOrCreatePBR('esc_rubber_handrail', (m) => {
    m.albedoColor = new Color3(0.08, 0.09, 0.11);
    m.metallic = 0.12;
    m.roughness = 0.38;
  });

  for (const xBal of [-4.6, 0.0, 4.6]) {
    const balW = xBal === 0 ? 0.56 : 0.42;
    createArchBox(ctx, {
      name: `esc_balustrade_base_${xBal}`,
      width: balW,
      height: 0.72,
      depth: slopeLen,
      position: { x: xBal, y: rampMidY + 0.36, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'brushed_metal',
      surfaceType: 'metal',
      collision: true,
      parent: root,
    });
    createArchBox(ctx, {
      name: `esc_balustrade_glass_${xBal}`,
      width: 0.1,
      height: 0.55,
      depth: slopeLen,
      position: { x: xBal, y: rampMidY + 0.94, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'glass_frosted',
      surfaceType: 'glass',
      collision: false,
      parent: root,
    });
    createArchBox(ctx, {
      name: `esc_handrail_${xBal}`,
      width: balW + 0.06,
      height: 0.09,
      depth: slopeLen + 0.4,
      position: { x: xBal, y: rampMidY + 1.24, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      material: handrailMat,
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
    createArchBox(ctx, {
      name: `esc_cyan_strip_${xBal}`,
      width: balW + 0.04,
      height: 0.05,
      depth: slopeLen - 0.5,
      position: { x: xBal, y: rampMidY + 0.16, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'visor_cyan',
      surfaceType: 'energy',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Visual non-colliding 3D metallic escalator steps protruding cleanly above underdeck (ZERO snagging!)
  const stepCount = 34;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const zStep = 128.0 + t * runZ;
    const yStep = -t * dropY - 0.11;
    for (const laneX of [-2.3, 2.3]) {
      createArchBox(ctx, {
        name: `esc_step_${laneX}_${i}`,
        width: 3.7,
        height: 0.2,
        depth: 0.56,
        position: { x: laneX, y: yStep, z: zStep },
        materialId: i % 2 === 0 ? 'chrome_steel' : 'brushed_metal',
        surfaceType: 'metal',
        collision: false,
        pickable: false,
        receiveShadows: false,
        parent: root,
      });
    }
  }

  // Caution stripes at top and bottom escalator comb plates
  createArchBox(ctx, {
    name: 'esc_caution_top',
    width: 9.0,
    height: 0.02,
    depth: 0.65,
    position: { x: 0, y: 0.01, z: 127.65 },
    materialId: 'caution_stripes',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });
  createArchBox(ctx, {
    name: 'esc_caution_bottom',
    width: 9.0,
    height: 0.02,
    depth: 0.65,
    position: { x: 0, y: -6.99, z: 148.35 },
    materialId: 'caution_stripes',
    surfaceType: 'metal',
    collision: false,
    parent: root,
  });

  // --------------------------------------------------------------------------
  // 3. Bottom Metro Faregate Landing (Z: 148..156, Y: -7.0..-2.0)
  // --------------------------------------------------------------------------
  createArchBox(ctx, {
    name: 'esc_bottom_floor',
    width: fullW,
    height: 0.4,
    depth: 8.2,
    position: { x: 0, y: -7.2, z: 152.0 },
    materialId: 'metro_platform_floor',
    surfaceType: 'tile',
    tileSize: 2.2,
    parent: root,
  });

  createArchBox(ctx, {
    name: 'esc_bottom_ceiling',
    width: fullW,
    height: 0.4,
    depth: 8.4,
    position: { x: 0, y: -2.0, z: 152.0 },
    materialId: 'ceiling_panel',
    surfaceType: 'concrete',
    tileSize: 3.0,
    parent: root,
  });

  createRecessedLightFixture(ctx, {
    name: 'esc_bottom_light',
    x: 0,
    y: -2.22,
    z: 152.0,
    width: 8.0,
    depth: 0.95,
    parent: root,
  });

  for (const side of [-1, 1] as const) {
    createArchBox(ctx, {
      name: `esc_bottom_wall_${side}`,
      width: 0.6,
      height: 5.4,
      depth: 8.4,
      position: { x: side * (halfW + 0.3), y: -4.5, z: 152.0 },
      materialId: 'metro_tile_wall',
      surfaceType: 'tile',
      tileSize: 2.2,
      parent: root,
    });
    addWallTrimRun(ctx, {
      name: `esc_bottom_trim_${side}`,
      axis: 'z',
      wallFaceCoord: side * halfW,
      inwardSign: side > 0 ? -1 : 1,
      spanStart: 148.4,
      spanEnd: 155.6,
      floorY: -7.0,
      ceilingY: -2.2,
      useWoodWainscot: false,
      includeCableTray: true,
      parent: root,
    });
  }

  // Metro Faregate Turnstile Cabinets with chrome card readers (wide 4.4m center gap!)
  for (const xGate of [-4.6, -2.9, 2.9, 4.6]) {
    createArchBox(ctx, {
      name: `esc_faregate_${xGate}`,
      width: 0.52,
      height: 1.08,
      depth: 1.3,
      position: { x: xGate, y: -6.46, z: 149.8 },
      materialId: 'dark_gunmetal',
      surfaceType: 'metal',
      castShadow: true,
      parent: root,
    });
    createArchBox(ctx, {
      name: `esc_faregate_cap_${xGate}`,
      width: 0.56,
      height: 0.08,
      depth: 1.34,
      position: { x: xGate, y: -5.88, z: 149.8 },
      materialId: 'chrome_steel',
      surfaceType: 'metal',
      collision: false,
      parent: root,
    });
  }

  // Security bollards & GLB fire extinguisher on bottom faregate landing
  createConcreteBollard(ctx, 'esc_bollard_l', { x: -5.8, y: -7.0, z: 154.6 }, root);
  createConcreteBollard(ctx, 'esc_bollard_r', { x: 2.8, y: -7.0, z: 154.6 }, root);
  placeManifestProp(ctx, {
    modelKey: 'fire_extinguisher',
    name: 'esc_bottom_glb_extinguisher',
    position: { x: -5.9, y: -7.0, z: 151.4 },
    rotationY: Math.PI / 2,
    surfaceType: 'metal',
    castShadow: true,
    parent: root,
  });

  // Explosive Red Canister beside the right faregate barricade (tactical counter to Wave 4!)
  placeExplosiveCanister(ctx, 'canister_esc_1', 'escalator_corridor', { x: 2.0, y: -7.0, z: 150.2 });

  return root;
}
