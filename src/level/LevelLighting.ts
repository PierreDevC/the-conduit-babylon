import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  HemisphericLight,
  MeshBuilder,
  MirrorTexture,
  ParticleSystem,
  PBRMaterial,
  Plane,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { LevelBuildContext } from './LevelHelpers';

export interface LevelLightingRig {
  root: TransformNode;
  hemiLight: HemisphericLight;
  sunLight: DirectionalLight;
  shadowGenerator: ShadowGenerator;
  pointLights: PointLight[];
  dispose: () => void;
}

/**
 * Sets up the Phase 2 AAA Reagan National Airport golden-hour dusk +
 * underground D.C. Metro atmospheric lighting rig:
 * - Warm golden sunset directional sun streaming diagonally through East curtain walls
 *   contrasted against cool steel-blue interior terminal shadows
 * - Soft additive volumetric sunset god-ray shafts + floating golden dust motes
 * - Polished PBR clearcoat reflections + real-time planar MirrorTexture sheen on Main Concourse floor
 * - Exterior dusk sky vista, tarmac apron, parked white/turquoise airliner & ATC tower
 * - Soft PCF shadows & maxSimultaneousLights = 6 across all PBR materials
 */
export function buildLevelLighting(ctx: LevelBuildContext): LevelLightingRig {
  const { scene } = ctx;
  const root = new TransformNode('levelLightingRoot', scene);
  root.parent = ctx.rootNode;

  const extraDisposables: Array<() => void> = [];

  // 1. Upgrade all registered PBR materials for multi-light crispness & polished floor sheen
  for (const mat of scene.materials) {
    if (mat instanceof PBRMaterial) {
      mat.maxSimultaneousLights = 6;
      if (mat.name === 'airport_terrazzo' || mat.name === 'airport_checker_tile') {
        mat.clearCoat.isEnabled = true;
        mat.clearCoat.intensity = 0.55;
        mat.clearCoat.roughness = 0.14;
        mat.environmentIntensity = 1.15;
      } else if (mat.name === 'brushed_metal' || mat.name === 'chrome_steel') {
        mat.environmentIntensity = 1.1;
      }
    }
  }

  // Tune Quantum3 atmospheric exponential depth fog & cool dusk ambient base
  scene.clearColor = new Color4(0.04, 0.06, 0.1, 1);
  scene.ambientColor = new Color3(0.11, 0.15, 0.22);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0048;
  scene.fogColor = new Color3(0.065, 0.09, 0.14);

  // 2. Cool Steel-Blue Terminal Shadow Hemispheric Fill (creates strong warm/cool contrast!)
  const hemiLight = new HemisphericLight('airportHemi', new Vector3(0.12, 1.0, -0.15), scene);
  hemiLight.parent = root;
  hemiLight.intensity = 0.54;
  hemiLight.diffuse = new Color3(0.74, 0.84, 0.98);
  hemiLight.specular = new Color3(0.68, 0.78, 0.94);
  hemiLight.groundColor = new Color3(0.16, 0.21, 0.3);

  // 3. Dramatic Golden-Hour Sunset Directional Sun pouring through East glass curtain walls
  const sunLight = new DirectionalLight(
    'airportSunsetDir',
    new Vector3(-0.78, -0.44, -0.24).normalize(),
    scene
  );
  sunLight.parent = root;
  sunLight.position = new Vector3(44, 28, 86);
  sunLight.diffuse = new Color3(1.0, 0.76, 0.44);
  sunLight.specular = new Color3(1.0, 0.82, 0.54);
  sunLight.intensity = 2.05;

  const shadowGenerator = new ShadowGenerator(1024, sunLight);
  shadowGenerator.usePercentageCloserFiltering = true;
  shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_LOW;
  shadowGenerator.bias = 0.0007;
  shadowGenerator.normalBias = 0.015;
  shadowGenerator.darkness = 0.32;

  for (const caster of ctx.shadowCasters) {
    shadowGenerator.addShadowCaster(caster, false);
  }

  // 4. Curated Zone Point Lights (warm sunset rim vs cool fluorescent airport vs amber Metro vault)
  const pointConfigs: Array<{
    name: string;
    pos: Vector3;
    color: Color3;
    intensity: number;
    range: number;
  }> = [
    // Zone 1: Arrival / Check-In Lobby
    {
      name: 'lt_lobby_center',
      pos: new Vector3(0, 6.2, 3),
      color: new Color3(0.95, 0.9, 0.78),
      intensity: 26,
      range: 24,
    },
    // Zone 2: Missing Persons Hallway & Security Checkpoint
    {
      name: 'lt_hallway_cool',
      pos: new Vector3(0, 3.1, 19),
      color: new Color3(0.65, 0.82, 1.0),
      intensity: 13,
      range: 16,
    },
    {
      name: 'lt_security_center',
      pos: new Vector3(0, 4.7, 31.5),
      color: new Color3(0.78, 0.9, 1.0),
      intensity: 25,
      range: 22,
    },
    // Zone 3: Checkerboard Panoramic Concourse (golden-hour sunset spill from East glass!)
    {
      name: 'lt_ticket_sunset',
      pos: new Vector3(5.0, 5.4, 51),
      color: new Color3(1.0, 0.78, 0.46),
      intensity: 32,
      range: 28,
    },
    // Zone 4: Main Grand Concourse (National Hall: warm sunset East + cool West gate alcoves)
    {
      name: 'lt_concourse_south',
      pos: new Vector3(-4, 10.2, 77),
      color: new Color3(0.84, 0.88, 0.98),
      intensity: 44,
      range: 34,
    },
    {
      name: 'lt_concourse_sunset_center',
      pos: new Vector3(7.5, 10.8, 93),
      color: new Color3(1.0, 0.78, 0.46),
      intensity: 56,
      range: 40,
    },
    {
      name: 'lt_concourse_north',
      pos: new Vector3(-3, 9.8, 112),
      color: new Color3(0.76, 0.88, 1.0),
      intensity: 40,
      range: 34,
    },
    // Zone 5: Escalator Descent Corridor
    {
      name: 'lt_escalator_mid',
      pos: new Vector3(0, -1.2, 138),
      color: new Color3(0.62, 0.84, 1.0),
      intensity: 24,
      range: 26,
    },
    {
      name: 'lt_escalator_bottom',
      pos: new Vector3(0, -3.5, 152),
      color: new Color3(0.95, 0.78, 0.56),
      intensity: 20,
      range: 18,
    },
    // Zone 6: Underground DC Metro Station (Warm Union Station vault uplighting + cool North end)
    {
      name: 'lt_metro_south',
      pos: new Vector3(-2.5, -1.0, 168),
      color: new Color3(1.0, 0.78, 0.48),
      intensity: 36,
      range: 28,
    },
    {
      name: 'lt_metro_train',
      pos: new Vector3(-0.8, -1.2, 184),
      color: new Color3(1.0, 0.84, 0.54),
      intensity: 38,
      range: 30,
    },
    {
      name: 'lt_metro_north',
      pos: new Vector3(-2.5, -1.5, 196),
      color: new Color3(0.72, 0.84, 1.0),
      intensity: 24,
      range: 24,
    },
  ];

  const pointLights: PointLight[] = [];
  for (const cfg of pointConfigs) {
    const light = new PointLight(cfg.name, cfg.pos, scene);
    light.parent = root;
    light.diffuse = cfg.color;
    light.specular = cfg.color.scale(0.9);
    light.intensity = cfg.intensity;
    light.range = cfg.range;
    pointLights.push(light);
  }

  // 5. Exterior Golden-Hour Dusk Sky Backdrop + Airport Tarmac + Parked Airliner
  buildSunsetAirportExterior(ctx, root);

  // 6. Soft Additive Volumetric Sunset God-Ray Shafts & Floating Sunlit Dust Motes
  const disposeVolumetrics = buildSunsetVolumetricShafts(ctx, root);
  extraDisposables.push(disposeVolumetrics);

  // 7. Subtle Real-Time Planar Floor Reflection on Main Grand Concourse polished terrazzo
  const disposeMirror = buildConcourseFloorReflection(ctx, root);
  extraDisposables.push(disposeMirror);

  return {
    root,
    hemiLight,
    sunLight,
    shadowGenerator,
    pointLights,
    dispose: () => {
      for (const fn of extraDisposables) {
        fn();
      }
      shadowGenerator.dispose();
      for (const pl of pointLights) {
        pl.dispose();
      }
      sunLight.dispose();
      hemiLight.dispose();
      root.dispose(false, true);
    },
  };
}

/**
 * Builds diagonal golden-hour volumetric light shafts streaming through the East
 * panoramic glass curtain walls in both Ticket Hall and Main Concourse, plus subtle
 * sunlit floating dust motes for authentic 2009 AAA console atmosphere.
 */
function buildSunsetVolumetricShafts(
  ctx: LevelBuildContext,
  parent: TransformNode
): () => void {
  const { scene } = ctx;
  const shaftRoot = new TransformNode('sunsetVolumetricRoot', scene);
  shaftRoot.parent = parent;

  // Soft radial/axial feathered beam texture (zero hard edges!)
  const beamTex = new DynamicTexture('tex_sunset_godray', { width: 256, height: 256 }, scene, true);
  const c = beamTex.getContext() as unknown as CanvasRenderingContext2D;
  c.clearRect(0, 0, 256, 256);

  // Vertical fade (bright at window top, soft taper toward floor) x Horizontal Gaussian fade
  const img = c.createImageData(256, 256);
  const d = img.data;
  for (let y = 0; y < 256; y++) {
    const v = y / 255; // 0 = top near window, 1 = bottom near floor
    const vertFade = Math.sin(Math.min(1, v * 1.15) * Math.PI) * Math.pow(1 - v, 0.72);
    for (let x = 0; x < 256; x++) {
      const u = (x / 255) * 2 - 1; // -1..1
      const horizFade = Math.exp(-u * u * 3.8) * Math.max(0, 1 - Math.abs(u));
      const alpha = Math.max(0, Math.min(1, vertFade * horizFade * 0.22));
      const idx = (y * 256 + x) * 4;
      d[idx] = 255;
      d[idx + 1] = Math.round(196 - v * 36);
      d[idx + 2] = Math.round(112 - v * 32);
      d[idx + 3] = Math.round(alpha * 255);
    }
  }
  c.putImageData(img, 0, 0);
  beamTex.hasAlpha = true;
  beamTex.update(true);

  const beamMat = new StandardMaterial('sunsetGodRayMat', scene);
  beamMat.diffuseTexture = beamTex;
  beamMat.emissiveTexture = beamTex;
  beamMat.emissiveColor = new Color3(1.0, 0.78, 0.44);
  beamMat.disableLighting = true;
  beamMat.useAlphaFromDiffuseTexture = true;
  beamMat.alphaMode = Engine.ALPHA_ADD;
  beamMat.needDepthPrePass = false;
  beamMat.backFaceCulling = false;
  beamMat.zOffset = 0;

  // Ticket Hall East window shafts (X = +10.8 streaming down-west toward X = +4)
  for (const zShaft of [44.5, 52.5, 59.5]) {
    const plane = MeshBuilder.CreatePlane(
      `godray_ticket_${zShaft}`,
      { width: 4.8, height: 11.5 },
      scene
    );
    plane.parent = shaftRoot;
    plane.position.set(7.4, 3.4, zShaft);
    plane.rotation.set(0, 0.14, 0.68);
    plane.material = beamMat;
    plane.isPickable = false;
    plane.checkCollisions = false;
  }

  // Main Grand Concourse East panoramic shafts (X = +18.8 streaming dramatically across the hall!)
  for (const zShaft of [72.0, 82.0, 92.5, 103.0, 113.0]) {
    const plane = MeshBuilder.CreatePlane(
      `godray_concourse_${zShaft}`,
      { width: 6.4, height: 18.5 },
      scene
    );
    plane.parent = shaftRoot;
    plane.position.set(12.2, 5.4, zShaft);
    plane.rotation.set(0, 0.18, 0.74);
    plane.material = beamMat;
    plane.isPickable = false;
    plane.checkCollisions = false;
  }

  // Floating golden dust motes drifting lazily through Main Concourse sunbeams
  const moteTex = new DynamicTexture('tex_dust_mote', { width: 32, height: 32 }, scene, true);
  const mc = moteTex.getContext() as unknown as CanvasRenderingContext2D;
  const mGrad = mc.createRadialGradient(16, 16, 1, 16, 16, 15);
  mGrad.addColorStop(0, 'rgba(255, 224, 156, 1.0)');
  mGrad.addColorStop(0.5, 'rgba(255, 198, 110, 0.45)');
  mGrad.addColorStop(1, 'rgba(255, 180, 80, 0.0)');
  mc.fillStyle = mGrad;
  mc.fillRect(0, 0, 32, 32);
  moteTex.hasAlpha = true;
  moteTex.update(true);

  const motes = new ParticleSystem('sunsetDustMotes', 140, scene);
  motes.particleTexture = moteTex;
  motes.emitter = new Vector3(7.5, 4.5, 92.0);
  motes.minEmitBox = new Vector3(-11, -3.5, -24);
  motes.maxEmitBox = new Vector3(10, 5.5, 24);
  motes.color1 = new Color4(1.0, 0.86, 0.56, 0.24);
  motes.color2 = new Color4(0.95, 0.74, 0.42, 0.14);
  motes.colorDead = new Color4(1.0, 0.8, 0.5, 0.0);
  motes.minSize = 0.035;
  motes.maxSize = 0.09;
  motes.minLifeTime = 6.0;
  motes.maxLifeTime = 12.0;
  motes.emitRate = 18;
  motes.blendMode = ParticleSystem.BLENDMODE_ADD;
  motes.gravity = new Vector3(-0.04, -0.02, 0.02);
  motes.direction1 = new Vector3(-0.18, -0.08, -0.1);
  motes.direction2 = new Vector3(0.08, 0.1, 0.14);
  motes.minEmitPower = 0.06;
  motes.maxEmitPower = 0.18;
  motes.start();

  return () => {
    motes.stop();
    motes.dispose();
    moteTex.dispose();
    beamMat.dispose(false, false);
    beamTex.dispose();
    shaftRoot.dispose(false, true);
  };
}

/**
 * Adds a subtle, high-craft real-time planar MirrorTexture reflection sheen across the
 * Main Grand Concourse polished terrazzo floor so hanging American flags, columns,
 * kiosks, and sunset windows gleam gently on the waxed airport stone.
 */
function buildConcourseFloorReflection(
  ctx: LevelBuildContext,
  parent: TransformNode
): () => void {
  const { scene, reflectiveTargets } = ctx;
  if (reflectiveTargets.length === 0) {
    return () => {};
  }

  const mirrorTex = new MirrorTexture('concourseFloorMirror', 512, scene, true);
  mirrorTex.mirrorPlane = new Plane(0, -1, 0, 0.01);
  mirrorTex.level = 0.26;
  mirrorTex.adaptiveBlurKernel = 16;
  mirrorTex.renderList = [...reflectiveTargets];

  const sheenMat = new StandardMaterial('concourseFloorSheenMat', scene);
  sheenMat.diffuseColor = Color3.Black();
  sheenMat.specularColor = Color3.Black();
  sheenMat.reflectionTexture = mirrorTex;
  sheenMat.alpha = 0.22;
  sheenMat.disableLighting = true;
  sheenMat.needDepthPrePass = false;

  const sheenPlane = MeshBuilder.CreateGround(
    'concourse_floor_reflection_overlay',
    { width: 37.6, height: 57.6 },
    scene
  );
  sheenPlane.parent = parent;
  sheenPlane.position.set(0, 0.008, 93.0);
  sheenPlane.material = sheenMat;
  sheenPlane.isPickable = false;
  sheenPlane.checkCollisions = false;

  return () => {
    sheenPlane.dispose();
    sheenMat.dispose(false, false);
    mirrorTex.dispose();
  };
}

/**
 * Builds the atmospheric exterior vista visible through the East panoramic glass curtain walls
 * in Ticket Hall (Z: 38..64) and Main Concourse (Z: 64..122): golden-hour overcast sunset sky,
 * lit tarmac apron, distant D.C. skyline / control tower, and a parked white-and-turquoise airliner.
 */
function buildSunsetAirportExterior(ctx: LevelBuildContext, parent: TransformNode): void {
  const { scene, assets } = ctx;
  const extRoot = new TransformNode('airportExteriorVista', scene);
  extRoot.parent = parent;

  const skyMat = assets.getOrCreatePBR('airport_sunset_sky_mat', (mat, sc) => {
    const tex = new DynamicTexture('tex_sunset_sky', { width: 512, height: 512 }, sc, true);
    const c = tex.getContext() as unknown as CanvasRenderingContext2D;
    const grad = c.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#101d30');
    grad.addColorStop(0.3, '#2b445e');
    grad.addColorStop(0.56, '#8f664b');
    grad.addColorStop(0.75, '#ec9f46');
    grad.addColorStop(0.89, '#ffd784');
    grad.addColorStop(1.0, '#5a4941');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 512);

    c.fillStyle = 'rgba(26, 34, 48, 0.36)';
    for (let i = 0; i < 9; i++) {
      c.fillRect(0, 40 + i * 32, 512, 10 + (i % 3) * 6);
    }
    const sunGrad = c.createRadialGradient(280, 390, 8, 280, 390, 120);
    sunGrad.addColorStop(0, 'rgba(255, 248, 214, 0.96)');
    sunGrad.addColorStop(0.35, 'rgba(255, 196, 98, 0.58)');
    sunGrad.addColorStop(1, 'rgba(255, 152, 62, 0)');
    c.fillStyle = sunGrad;
    c.fillRect(0, 250, 512, 262);

    tex.update(true);
    mat.albedoTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(1.0, 0.96, 0.9);
    mat.emissiveIntensity = 1.05;
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    assets.registerTexture('tex_sunset_sky', tex);
  });

  const skyBackdrop = MeshBuilder.CreatePlane('sunsetSkyWall', { width: 170, height: 65 }, scene);
  skyBackdrop.parent = extRoot;
  skyBackdrop.position.set(78, 22, 82);
  skyBackdrop.rotation.y = Math.PI / 2;
  skyBackdrop.material = skyMat;
  skyBackdrop.isPickable = false;
  ctx.reflectiveTargets.push(skyBackdrop);

  const tarmacMat = assets.getOrCreatePBR('airport_tarmac_mat', (mat) => {
    mat.albedoColor = new Color3(0.14, 0.16, 0.19);
    mat.metallic = 0.08;
    mat.roughness = 0.72;
  });
  const tarmac = MeshBuilder.CreateBox('exteriorTarmac', { width: 70, height: 0.4, depth: 150 }, scene);
  tarmac.parent = extRoot;
  tarmac.position.set(46, -1.6, 82);
  tarmac.material = tarmacMat;
  tarmac.isPickable = false;

  // Parked white-and-turquoise airliner outside Main Concourse windows
  const hullMat = assets.getOrCreatePBR('airliner_hull_mat', (mat) => {
    mat.albedoColor = new Color3(0.86, 0.89, 0.92);
    mat.metallic = 0.34;
    mat.roughness = 0.26;
  });
  const tailMat = assets.getOrCreatePBR('airliner_tail_mat', (mat) => {
    mat.albedoColor = new Color3(0.12, 0.56, 0.62);
    mat.metallic = 0.22;
    mat.roughness = 0.35;
  });
  const beaconMat = assets.getOrCreatePBR('airliner_beacon_mat', (mat) => {
    mat.albedoColor = new Color3(1.0, 0.25, 0.15);
    mat.emissiveColor = new Color3(1.0, 0.22, 0.12);
    mat.emissiveIntensity = 3.2;
  });

  const planeRoot = new TransformNode('parkedAirliner', scene);
  planeRoot.parent = extRoot;
  planeRoot.position.set(36, 1.1, 88);
  planeRoot.rotation.y = -0.35;

  const fuselage = MeshBuilder.CreateCylinder(
    'airlinerFuselage',
    { diameter: 3.6, height: 24, tessellation: 16 },
    scene
  );
  fuselage.parent = planeRoot;
  fuselage.rotation.x = Math.PI / 2;
  fuselage.material = hullMat;
  fuselage.isPickable = false;

  const nose = MeshBuilder.CreateSphere('airlinerNose', { diameter: 3.55, segments: 12 }, scene);
  nose.parent = planeRoot;
  nose.position.set(0, 0, -12);
  nose.scaling.set(1, 1, 1.5);
  nose.material = hullMat;
  nose.isPickable = false;

  const wings = MeshBuilder.CreateBox('airlinerWings', { width: 22, height: 0.35, depth: 3.4 }, scene);
  wings.parent = planeRoot;
  wings.position.set(0, -0.5, 0.5);
  wings.material = hullMat;
  wings.isPickable = false;

  const tailFin = MeshBuilder.CreateBox('airlinerTail', { width: 0.32, height: 5.2, depth: 3.6 }, scene);
  tailFin.parent = planeRoot;
  tailFin.position.set(0, 3.2, 10.2);
  tailFin.material = tailMat;
  tailFin.isPickable = false;

  const tailBeacon = MeshBuilder.CreateSphere('airlinerBeacon', { diameter: 0.45, segments: 8 }, scene);
  tailBeacon.parent = planeRoot;
  tailBeacon.position.set(0, 6.0, 10.2);
  tailBeacon.material = beaconMat;
  tailBeacon.isPickable = false;

  // Distant Airport Air Traffic Control Tower silhouette
  const towerMat = assets.getOrCreatePBR('atc_tower_mat', (mat) => {
    mat.albedoColor = new Color3(0.24, 0.28, 0.33);
    mat.metallic = 0.25;
    mat.roughness = 0.6;
  });
  const towerStem = MeshBuilder.CreateCylinder(
    'atcStem',
    { diameterTop: 3.2, diameterBottom: 4.5, height: 22, tessellation: 8 },
    scene
  );
  towerStem.parent = extRoot;
  towerStem.position.set(58, 9.5, 56);
  towerStem.material = towerMat;
  towerStem.isPickable = false;

  const towerCab = MeshBuilder.CreateCylinder(
    'atcCab',
    { diameterTop: 6.4, diameterBottom: 4.6, height: 3.4, tessellation: 8 },
    scene
  );
  towerCab.parent = extRoot;
  towerCab.position.set(58, 21.8, 56);
  towerCab.material = ctx.materials.getMaterial('glass_window');
  towerCab.isPickable = false;
}
