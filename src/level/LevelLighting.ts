import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  ShadowGenerator,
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
 * Sets up the Quantum3-inspired Reagan National Airport golden-hour dusk +
 * underground D.C. Metro atmospheric lighting rig, exterior sunset sky/tarmac vista,
 * and soft PCF shadows.
 *
 * Ensures every PBR material permits up to 6 simultaneous lights so no corridor
 * or concourse surface ever suffers black light-limit falloff.
 */
export function buildLevelLighting(ctx: LevelBuildContext): LevelLightingRig {
  const { scene } = ctx;
  const root = new TransformNode('levelLightingRoot', scene);
  root.parent = ctx.rootNode;

  // Raise maxSimultaneousLights on all registered PBR materials for crisp multi-zone illumination
  for (const mat of scene.materials) {
    if (mat instanceof PBRMaterial) {
      mat.maxSimultaneousLights = 6;
    }
  }

  // Tune Quantum3 exponential depth fog & ambient tint
  scene.clearColor = new Color4(0.05, 0.07, 0.11, 1);
  scene.ambientColor = new Color3(0.14, 0.18, 0.24);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0055;
  scene.fogColor = new Color3(0.07, 0.095, 0.14);

  // 1. Global Warm/Cool Hemispheric Fill (cool steel-blue shadows + warm airport ceiling bounce)
  const hemiLight = new HemisphericLight('airportHemi', new Vector3(0.1, 1.0, -0.15), scene);
  hemiLight.parent = root;
  hemiLight.intensity = 0.72;
  hemiLight.diffuse = new Color3(0.84, 0.89, 0.96);
  hemiLight.specular = new Color3(0.75, 0.82, 0.9);
  hemiLight.groundColor = new Color3(0.24, 0.28, 0.36);

  // 2. Golden-Hour Sunset Directional Light streaming through the East panoramic glass curtain walls
  const sunLight = new DirectionalLight(
    'airportSunsetDir',
    new Vector3(-0.78, -0.42, -0.26).normalize(),
    scene
  );
  sunLight.parent = root;
  sunLight.position = new Vector3(42, 26, 86);
  sunLight.diffuse = new Color3(1.0, 0.8, 0.52);
  sunLight.specular = new Color3(1.0, 0.84, 0.6);
  sunLight.intensity = 1.45;

  const shadowGenerator = new ShadowGenerator(1024, sunLight);
  shadowGenerator.usePercentageCloserFiltering = true;
  shadowGenerator.filteringQuality = ShadowGenerator.QUALITY_LOW;
  shadowGenerator.bias = 0.0008;
  shadowGenerator.normalBias = 0.015;
  shadowGenerator.darkness = 0.35;

  for (const caster of ctx.shadowCasters) {
    shadowGenerator.addShadowCaster(caster, false);
  }

  // 3. Curated Zone Point Lights (balanced warm skylight, cool security fluorescent, amber Metro uplight)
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
      color: new Color3(0.95, 0.91, 0.82),
      intensity: 24,
      range: 24,
    },
    // Zone 2: Missing Persons Hallway & Security Checkpoint
    {
      name: 'lt_hallway_cool',
      pos: new Vector3(0, 3.1, 19),
      color: new Color3(0.72, 0.84, 0.96),
      intensity: 12,
      range: 16,
    },
    {
      name: 'lt_security_center',
      pos: new Vector3(0, 4.7, 31.5),
      color: new Color3(0.84, 0.92, 1.0),
      intensity: 24,
      range: 22,
    },
    // Zone 3: Checkerboard Panoramic Concourse & Ticket Hall
    {
      name: 'lt_ticket_sunset',
      pos: new Vector3(3.5, 5.6, 51),
      color: new Color3(1.0, 0.84, 0.58),
      intensity: 28,
      range: 26,
    },
    // Zone 4: Main Grand Concourse (National Hall)
    {
      name: 'lt_concourse_south',
      pos: new Vector3(-2, 10.5, 78),
      color: new Color3(0.92, 0.88, 0.78),
      intensity: 45,
      range: 34,
    },
    {
      name: 'lt_concourse_center',
      pos: new Vector3(4, 11.5, 95),
      color: new Color3(1.0, 0.85, 0.62),
      intensity: 50,
      range: 38,
    },
    {
      name: 'lt_concourse_north',
      pos: new Vector3(-2, 10.0, 112),
      color: new Color3(0.82, 0.9, 1.0),
      intensity: 40,
      range: 32,
    },
    // Zone 5: Escalator Descent Corridor
    {
      name: 'lt_escalator_mid',
      pos: new Vector3(0, -1.2, 138),
      color: new Color3(0.68, 0.86, 1.0),
      intensity: 24,
      range: 26,
    },
    {
      name: 'lt_escalator_bottom',
      pos: new Vector3(0, -3.5, 152),
      color: new Color3(0.85, 0.78, 0.64),
      intensity: 18,
      range: 18,
    },
    // Zone 6: Underground DC Metro Station (Warm Union Station vault uplighting)
    {
      name: 'lt_metro_south',
      pos: new Vector3(-2.5, -1.0, 168),
      color: new Color3(1.0, 0.82, 0.56),
      intensity: 34,
      range: 28,
    },
    {
      name: 'lt_metro_train',
      pos: new Vector3(-1.0, -1.2, 184),
      color: new Color3(1.0, 0.86, 0.62),
      intensity: 36,
      range: 30,
    },
    {
      name: 'lt_metro_north',
      pos: new Vector3(-2.5, -1.5, 196),
      color: new Color3(0.75, 0.86, 1.0),
      intensity: 24,
      range: 24,
    },
  ];

  const pointLights: PointLight[] = [];
  for (const cfg of pointConfigs) {
    const light = new PointLight(cfg.name, cfg.pos, scene);
    light.parent = root;
    light.diffuse = cfg.color;
    light.specular = cfg.color.scale(0.85);
    light.intensity = cfg.intensity;
    light.range = cfg.range;
    pointLights.push(light);
  }

  // 4. Exterior Golden-Hour Dusk Sky Backdrop + Airport Tarmac + Parked Airliner outside East windows
  buildSunsetAirportExterior(ctx, root);

  return {
    root,
    hemiLight,
    sunLight,
    shadowGenerator,
    pointLights,
    dispose: () => {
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
 * Builds the atmospheric exterior vista visible through the East panoramic glass curtain walls
 * in Ticket Hall (Z: 38..64) and Main Concourse (Z: 64..122): golden-hour overcast sunset sky,
 * lit tarmac apron, distant D.C. skyline / control tower, and a parked white-and-turquoise airliner.
 */
function buildSunsetAirportExterior(ctx: LevelBuildContext, parent: TransformNode): void {
  const { scene, assets } = ctx;
  const extRoot = new TransformNode('airportExteriorVista', scene);
  extRoot.parent = parent;

  // Sunset gradient sky wall facing -X (visible through East panoramic windows)
  const skyMat = assets.getOrCreatePBR('airport_sunset_sky_mat', (mat, sc) => {
    const tex = new DynamicTexture('tex_sunset_sky', { width: 512, height: 512 }, sc, true);
    const c = tex.getContext() as unknown as CanvasRenderingContext2D;
    const grad = c.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#132033');
    grad.addColorStop(0.32, '#2d455e');
    grad.addColorStop(0.58, '#8a6852');
    grad.addColorStop(0.76, '#e8a852');
    grad.addColorStop(0.9, '#ffd88a');
    grad.addColorStop(1.0, '#5a4a42');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 512);

    // Subtle dramatic dusk cloud bands
    c.fillStyle = 'rgba(28, 36, 50, 0.35)';
    for (let i = 0; i < 9; i++) {
      c.fillRect(0, 40 + i * 32, 512, 10 + (i % 3) * 6);
    }
    // Glowing low sun disc
    const sunGrad = c.createRadialGradient(280, 390, 8, 280, 390, 110);
    sunGrad.addColorStop(0, 'rgba(255, 246, 210, 0.95)');
    sunGrad.addColorStop(0.35, 'rgba(255, 198, 104, 0.55)');
    sunGrad.addColorStop(1, 'rgba(255, 160, 70, 0)');
    c.fillStyle = sunGrad;
    c.fillRect(0, 260, 512, 252);

    tex.update(true);
    mat.albedoTexture = tex;
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(1.0, 0.96, 0.9);
    mat.emissiveIntensity = 1.0;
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

  // Exterior tarmac ground plane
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

  // Parked white-and-turquoise airliner outside Main Concourse windows (matching frame 47!)
  const hullMat = assets.getOrCreatePBR('airliner_hull_mat', (mat) => {
    mat.albedoColor = new Color3(0.86, 0.89, 0.92);
    mat.metallic = 0.32;
    mat.roughness = 0.28;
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
