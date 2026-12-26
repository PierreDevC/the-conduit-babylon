import { Color3, TransformNode } from '@babylonjs/core';
import {
  createArchBox,
  createOverheadSign,
  LevelBuildContext,
  placeExplosiveCanister,
} from './LevelHelpers';

/**
 * Builds Zone 5 (`escalator_corridor`, Z: 122 to 156, X: -6.5 to +6.5, Y: 0.0 down to -7.0):
 * - Top Metro Vestibule Landing (Z: 122..128, Y = 0)
 * - Smooth Continuous 19.3° Sloped Collision Ramp (Z: 128..148, Y: 0..-7.0) with ZERO snagging
 * - Dual Detailed Metallic Escalator Banks (glass balustrades, dark rubber handrails, glowing cyan step guides,
 *   and non-colliding stepped visual treads sitting flush along the smooth ramp)
 * - Sloped Escalator Tunnel Ceiling with cool fluorescent + amber emergency light bars
 * - Bottom Underground Metro Faregate Hall (Z: 148..156, Y = -7.0) opening directly into Zone 6!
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

  for (const side of [-1, 1]) {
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

  // Sloped fluorescent ceiling strips + glowing cyan escalator guide rails
  for (const xStrip of [-2.4, 2.4]) {
    createArchBox(ctx, {
      name: `esc_ceil_light_${xStrip}`,
      width: 0.48,
      height: 0.08,
      depth: slopeLen - 1.5,
      position: { x: xStrip, y: rampMidY + ceilClearance - 0.24, z: rampMidZ },
      rotation: { x: slopeAngle, y: 0, z: 0 },
      materialId: 'ceiling_light',
      surfaceType: 'glass',
      collision: false,
      pickable: false,
      parent: root,
    });
  }

  // Tall continuous side walls along the entire descent (X = -6.5 and X = +6.5)
  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `esc_shaft_wall_${side}`,
      width: 0.6,
      height: 12.6,
      depth: runZ + 1.6,
      position: { x: side * (halfW + 0.3), y: -1.1, z: rampMidZ },
      materialId: 'metro_tile_wall',
      surfaceType: 'tile',
      tileSize: 2.5,
      parent: root,
    });
  }

  // Dual Escalator Banks: Left Lane (X: -4.2..-0.7) & Right Lane (X: +0.7..+4.2)
  // Balustrade dividers at X = -4.6, 0.0, +4.6 (leaving 3.5m wide unobstructed walkways on each bank!)
  const handrailMat = ctx.assets.getOrCreatePBR('esc_rubber_handrail', (m) => {
    m.albedoColor = new Color3(0.08, 0.09, 0.11);
    m.metallic = 0.12;
    m.roughness = 0.38;
  });

  for (const xBal of [-4.6, 0.0, 4.6]) {
    const balW = xBal === 0 ? 0.56 : 0.42;
    // Lower brushed steel skirt (solid guide collider so player stays neatly in lanes)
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
    // Tempered glass upper guard panel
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
    // Black rubber moving handrail cap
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
    // Subtle glowing cyan safety skirt accent line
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

  // Caution stripes at top and bottom escalator threshold plates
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
    tileSize: 2.5,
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

  createArchBox(ctx, {
    name: 'esc_bottom_light',
    width: 8.0,
    height: 0.08,
    depth: 1.0,
    position: { x: 0, y: -2.22, z: 152.0 },
    materialId: 'ceiling_light',
    surfaceType: 'glass',
    collision: false,
    pickable: false,
    parent: root,
  });

  for (const side of [-1, 1]) {
    createArchBox(ctx, {
      name: `esc_bottom_wall_${side}`,
      width: 0.6,
      height: 5.4,
      depth: 8.4,
      position: { x: side * (halfW + 0.3), y: -4.5, z: 152.0 },
      materialId: 'metro_tile_wall',
      surfaceType: 'tile',
      tileSize: 2.5,
      parent: root,
    });
  }

  // Metro Faregate Turnstile Cabinets (waist-high crouch cover on left & right, wide 4.4m center gap!)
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
  }

  // Explosive Red Canister beside the right faregate barricade (tactical counter to Wave 4!)
  placeExplosiveCanister(ctx, 'canister_esc_1', 'escalator_corridor', { x: 2.0, y: -7.0, z: 150.2 });

  return root;
}
