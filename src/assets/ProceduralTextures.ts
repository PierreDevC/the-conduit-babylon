import {
  Color3,
  DynamicTexture,
  Material,
  PBRMaterial,
  Scene,
  Texture,
} from '@babylonjs/core';
import { AssetRegistry } from '../core/AssetRegistry';

export type ProceduralMaterialId =
  | 'airport_terrazzo'
  | 'airport_checker_tile'
  | 'airport_concrete_wall'
  | 'airport_concrete_dark'
  | 'brushed_metal'
  | 'dark_gunmetal'
  | 'chrome_steel'
  | 'wood_panel'
  | 'glass_window'
  | 'glass_frosted'
  | 'departure_board'
  | 'sign_terminal'
  | 'sign_security'
  | 'sign_metro'
  | 'banner_national_guard'
  | 'banner_aero_evac'
  | 'caution_stripes'
  | 'canister_red'
  | 'ase_glyph_glow'
  | 'ase_energy_core'
  | 'metro_tile_wall'
  | 'metro_platform_floor'
  | 'metro_train_livery'
  | 'airport_carpet'
  | 'ceiling_panel'
  | 'ceiling_light'
  | 'bench_leather'
  | 'ammo_crate_body'
  | 'ammo_crate_glow'
  | 'health_pack_body'
  | 'trust_armor_dark'
  | 'trust_armor_heavy'
  | 'trust_suit_navy'
  | 'visor_amber'
  | 'visor_cyan'
  | 'visor_crimson'
  | 'weapon_polymer'
  | 'weapon_steel'
  | 'weapon_tan'
  | 'weapon_wood_grip';

export interface TextureMapSet {
  albedo: DynamicTexture;
  normal?: DynamicTexture;
  orm?: DynamicTexture; // R=AO, G=Roughness, B=Metallic
  emissive?: DynamicTexture;
}

export interface ProceduralTextureOptions {
  /**
   * Optional verified local URLs. Keys match ProceduralMaterialId.
   * Never blindly probed to prevent 404 console noise.
   */
  extractedOverrides?: Partial<Record<ProceduralMaterialId, string>>;
}

interface PhotographicPbrOptions {
  albedoTint?: Color3;
  uScale?: number;
  vScale?: number;
  bumpLevel?: number;
  roughness?: number;
  metallic?: number;
  envIntensity?: number;
  clearCoatIntensity?: number;
  clearCoatRoughness?: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createDynamicCanvas(
  name: string,
  width: number,
  height: number,
  scene: Scene,
  uScale = 1,
  vScale = 1
): { tex: DynamicTexture; ctx: CanvasRenderingContext2D } {
  const tex = new DynamicTexture(name, { width, height }, scene, true);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = uScale;
  tex.vScale = vScale;
  tex.anisotropicFilteringLevel = 8;
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  return { tex, ctx };
}

function buildNormalFromHeight(
  name: string,
  size: number,
  heightData: Float32Array,
  strength: number,
  scene: Scene,
  uScale = 1,
  vScale = 1
): DynamicTexture {
  const { tex, ctx } = createDynamicCanvas(name, size, size, scene, uScale, vScale);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightData[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;

      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = dz * invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  tex.update(true);
  return tex;
}

function buildOrmTexture(
  name: string,
  size: number,
  ao: Float32Array,
  roughness: Float32Array,
  metallic: Float32Array,
  scene: Scene,
  uScale = 1,
  vScale = 1
): DynamicTexture {
  const { tex, ctx } = createDynamicCanvas(name, size, size, scene, uScale, vScale);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    data[idx] = Math.max(0, Math.min(255, Math.round(ao[i] * 255)));
    data[idx + 1] = Math.max(0, Math.min(255, Math.round(roughness[i] * 255)));
    data[idx + 2] = Math.max(0, Math.min(255, Math.round(metallic[i] * 255)));
    data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  tex.update(true);
  return tex;
}

function configureOrmMaterial(mat: PBRMaterial, orm: Texture): void {
  mat.metallicTexture = orm;
  mat.useAmbientOcclusionFromMetallicTextureRed = true;
  mat.useRoughnessFromMetallicTextureAlpha = false;
  mat.useRoughnessFromMetallicTextureGreen = true;
  mat.useMetallnessFromMetallicTextureBlue = true;
  mat.metallic = 1.0;
  mat.roughness = 1.0;
}

function cloneTextureForTiling(source: Texture, uScale: number, vScale: number): Texture {
  if (uScale === 1 && vScale === 1) {
    source.anisotropicFilteringLevel = 8;
    source.wrapU = Texture.WRAP_ADDRESSMODE;
    source.wrapV = Texture.WRAP_ADDRESSMODE;
    return source;
  }
  const cloned = source.clone();
  if (!cloned) {
    source.anisotropicFilteringLevel = 8;
    return source;
  }
  cloned.uScale = uScale;
  cloned.vScale = vScale;
  cloned.anisotropicFilteringLevel = 8;
  cloned.wrapU = Texture.WRAP_ADDRESSMODE;
  cloned.wrapV = Texture.WRAP_ADDRESSMODE;
  return cloned;
}

export class ProceduralTextureLibrary {
  private readonly scene: Scene;
  private readonly assets: AssetRegistry;
  private readonly overrides: Partial<Record<ProceduralMaterialId, string>>;
  private readonly createdTextures: DynamicTexture[] = [];

  constructor(
    scene: Scene,
    assets: AssetRegistry,
    options: ProceduralTextureOptions = {}
  ) {
    this.scene = scene;
    this.assets = assets;
    this.overrides = options.extractedOverrides ?? {};
  }

  public registerAll(): Record<ProceduralMaterialId, PBRMaterial> {
    const ids: ProceduralMaterialId[] = [
      'airport_terrazzo',
      'airport_checker_tile',
      'airport_concrete_wall',
      'airport_concrete_dark',
      'brushed_metal',
      'dark_gunmetal',
      'chrome_steel',
      'wood_panel',
      'glass_window',
      'glass_frosted',
      'departure_board',
      'sign_terminal',
      'sign_security',
      'sign_metro',
      'banner_national_guard',
      'banner_aero_evac',
      'caution_stripes',
      'canister_red',
      'ase_glyph_glow',
      'ase_energy_core',
      'metro_tile_wall',
      'metro_platform_floor',
      'metro_train_livery',
      'airport_carpet',
      'ceiling_panel',
      'ceiling_light',
      'bench_leather',
      'ammo_crate_body',
      'ammo_crate_glow',
      'health_pack_body',
      'trust_armor_dark',
      'trust_armor_heavy',
      'trust_suit_navy',
      'visor_amber',
      'visor_cyan',
      'visor_crimson',
      'weapon_polymer',
      'weapon_steel',
      'weapon_tan',
      'weapon_wood_grip',
    ];

    const result = {} as Record<ProceduralMaterialId, PBRMaterial>;
    for (const id of ids) {
      result[id] = this.getMaterial(id);
    }
    return result;
  }

  public getMaterial(id: ProceduralMaterialId): PBRMaterial {
    const existing = this.assets.getMaterial<PBRMaterial>(id);
    if (existing) return existing;

    const mat = this.createMaterial(id);
    const overrideUrl = this.overrides[id];
    if (overrideUrl) {
      const overrideTex = new Texture(
        overrideUrl,
        this.scene,
        false,
        true,
        Texture.TRILINEAR_SAMPLINGMODE,
        undefined,
        () => {
          // Silently retain fallback albedo on load failure
        }
      );
      mat.albedoTexture = overrideTex;
    }

    this.assets.registerMaterial(id, mat);
    return mat;
  }

  private track(tex: DynamicTexture): DynamicTexture {
    this.createdTextures.push(tex);
    this.assets.registerTexture(tex.name, tex);
    return tex;
  }

  /**
   * Attempts to construct a photographic 1K PBR material from preloaded Poly Haven maps
   * (`pbr:<pbrKey>:albedo`, `pbr:<pbrKey>:normal`, `pbr:<pbrKey>:arm`).
   * Returns null if not preloaded so callers seamlessly fall back to procedural PBR.
   */
  private tryBuildPhotographicPbr(
    id: ProceduralMaterialId,
    pbrKey: string,
    opts: PhotographicPbrOptions = {}
  ): PBRMaterial | null {
    const albedoSrc = this.assets.getTexture<Texture>(`pbr:${pbrKey}:albedo`);
    if (!albedoSrc) return null;

    const normalSrc = this.assets.getTexture<Texture>(`pbr:${pbrKey}:normal`);
    const armSrc = this.assets.getTexture<Texture>(`pbr:${pbrKey}:arm`);

    const uScale = opts.uScale ?? 1;
    const vScale = opts.vScale ?? 1;

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = cloneTextureForTiling(albedoSrc, uScale, vScale);
    if (opts.albedoTint) {
      mat.albedoColor = opts.albedoTint;
    } else {
      mat.albedoColor = Color3.White();
    }

    if (normalSrc) {
      const nrm = cloneTextureForTiling(normalSrc, uScale, vScale);
      mat.bumpTexture = nrm;
      mat.bumpTexture.level = opts.bumpLevel ?? 0.9;
      mat.invertNormalMapX = false;
      mat.invertNormalMapY = false;
    }

    if (armSrc) {
      const arm = cloneTextureForTiling(armSrc, uScale, vScale);
      configureOrmMaterial(mat, arm);
      mat.metallic = opts.metallic ?? 1.0;
      mat.roughness = opts.roughness ?? 1.0;
    } else {
      mat.metallic = opts.metallic ?? 0.1;
      mat.roughness = opts.roughness ?? 0.55;
    }

    mat.environmentIntensity = opts.envIntensity ?? 1.0;

    if (opts.clearCoatIntensity && opts.clearCoatIntensity > 0) {
      mat.clearCoat.isEnabled = true;
      mat.clearCoat.intensity = opts.clearCoatIntensity;
      mat.clearCoat.roughness = opts.clearCoatRoughness ?? 0.14;
      mat.clearCoat.indexOfRefraction = 1.5;
    }

    return mat;
  }

  private createMaterial(id: ProceduralMaterialId): PBRMaterial {
    switch (id) {
      case 'airport_terrazzo':
        return (
          this.tryBuildPhotographicPbr(id, 'airport_terrazzo', {
            albedoTint: new Color3(0.68, 0.72, 0.76),
            bumpLevel: 0.75,
            roughness: 0.62,
            metallic: 0.18,
            envIntensity: 1.25,
            clearCoatIntensity: 0.75,
            clearCoatRoughness: 0.13,
          }) ?? this.buildAirportTerrazzo()
        );
      case 'airport_checker_tile':
        return this.buildAirportCheckerTile();
      case 'airport_concrete_wall':
        return (
          this.tryBuildPhotographicPbr(id, 'airport_concrete', {
            albedoTint: new Color3(0.84, 0.86, 0.89),
            bumpLevel: 0.95,
            roughness: 0.92,
            metallic: 0.12,
            envIntensity: 0.85,
          }) ?? this.buildConcreteWall(id, false)
        );
      case 'airport_concrete_dark':
        return (
          this.tryBuildPhotographicPbr(id, 'airport_concrete', {
            albedoTint: new Color3(0.44, 0.48, 0.54),
            bumpLevel: 1.05,
            roughness: 0.88,
            metallic: 0.18,
            envIntensity: 0.9,
          }) ?? this.buildConcreteWall(id, true)
        );
      case 'brushed_metal':
        return (
          this.tryBuildPhotographicPbr(id, 'brushed_metal', {
            albedoTint: new Color3(0.86, 0.9, 0.94),
            bumpLevel: 0.7,
            roughness: 0.72,
            metallic: 0.96,
            envIntensity: 1.2,
          }) ?? this.buildBrushedMetal(id, '#8e98a4', 0.85, 0.28)
        );
      case 'dark_gunmetal':
        return (
          this.tryBuildPhotographicPbr(id, 'dark_metal', {
            albedoTint: new Color3(0.45, 0.5, 0.58),
            bumpLevel: 0.85,
            roughness: 0.72,
            metallic: 0.92,
            envIntensity: 1.15,
          }) ?? this.buildBrushedMetal(id, '#2b323b', 0.88, 0.34)
        );
      case 'chrome_steel':
        return (
          this.tryBuildPhotographicPbr(id, 'brushed_metal', {
            albedoTint: new Color3(0.95, 0.97, 1.0),
            bumpLevel: 0.35,
            roughness: 0.28,
            metallic: 0.98,
            envIntensity: 1.4,
          }) ?? this.buildBrushedMetal(id, '#cfd7e0', 0.96, 0.14)
        );
      case 'wood_panel':
        return (
          this.tryBuildPhotographicPbr(id, 'wood_panel', {
            albedoTint: new Color3(0.88, 0.8, 0.72),
            bumpLevel: 0.75,
            roughness: 0.65,
            metallic: 0.08,
            envIntensity: 0.95,
            clearCoatIntensity: 0.35,
            clearCoatRoughness: 0.24,
          }) ?? this.buildWoodPanelFallback()
        );
      case 'glass_window':
        return this.buildGlass(id, false);
      case 'glass_frosted':
        return this.buildGlass(id, true);
      case 'departure_board':
        return this.buildDepartureBoard();
      case 'sign_terminal':
        return this.buildOverheadSign(
          id,
          'TERMINAL 2   |   GATES 10-22',
          'SECURITY CHECKPOINT  •  BAGGAGE  •  SHOPS',
          '#1d8ea8',
          '#d9483b'
        );
      case 'sign_security':
        return this.buildOverheadSign(
          id,
          'SECURITY CHECKPOINT',
          'ALL PASSENGERS MUST PASS SCREENING',
          '#e8a825',
          '#d9483b'
        );
      case 'sign_metro':
        return this.buildOverheadSign(
          id,
          'M  REAGAN AIRPORT METRO',
          'BLUE / YELLOW LINE  |  DOWNTOWN D.C.',
          '#1e6fd9',
          '#f2c12e'
        );
      case 'banner_national_guard':
        return this.buildBanner(
          id,
          'WASHINGTON D.C. WELCOMES THE',
          "NATIONAL GUARD'S 276TH MP BATTALION",
          '#1c2b44',
          '#8f242c'
        );
      case 'banner_aero_evac':
        return this.buildBanner(
          id,
          'NEED TO ESCAPE THE DISTRICT?',
          'AERO-EVAC CHARTER FLIGHTS  •  DCA',
          '#10344d',
          '#1d82a8'
        );
      case 'caution_stripes':
        return this.buildCautionStripes();
      case 'canister_red':
        return this.buildExplosiveCanisterMat();
      case 'ase_glyph_glow':
        return this.buildAseGlyphMat();
      case 'ase_energy_core':
        return this.buildAseCoreMat();
      case 'metro_tile_wall':
        return (
          this.tryBuildPhotographicPbr(id, 'metro_tile', {
            albedoTint: new Color3(0.82, 0.86, 0.88),
            bumpLevel: 0.9,
            roughness: 0.45,
            metallic: 0.08,
            envIntensity: 1.05,
            clearCoatIntensity: 0.42,
            clearCoatRoughness: 0.18,
          }) ?? this.buildMetroTileWall()
        );
      case 'metro_platform_floor':
        return (
          this.tryBuildPhotographicPbr(id, 'metro_tile', {
            albedoTint: new Color3(0.54, 0.39, 0.34),
            bumpLevel: 1.0,
            roughness: 0.72,
            metallic: 0.06,
            envIntensity: 0.85,
          }) ?? this.buildMetroPlatformFloor()
        );
      case 'metro_train_livery':
        return this.buildMetroTrainLivery();
      case 'airport_carpet':
        return (
          this.tryBuildPhotographicPbr(id, 'airport_carpet', {
            albedoTint: new Color3(0.42, 0.52, 0.64),
            bumpLevel: 0.9,
            roughness: 0.96,
            metallic: 0.02,
            envIntensity: 0.55,
          }) ?? this.buildAirportCarpet()
        );
      case 'ceiling_panel':
        return this.buildCeilingPanel();
      case 'ceiling_light':
        return this.buildCeilingLight();
      case 'bench_leather':
        return this.buildBenchLeather();
      case 'ammo_crate_body':
        return this.buildAmmoCrateBody();
      case 'ammo_crate_glow':
        return this.buildAmmoCrateGlow();
      case 'health_pack_body':
        return this.buildHealthPackBody();
      case 'trust_armor_dark':
        return this.buildArmorMaterial(id, '#2c3330', '#3f4842', 0.45, 0.36);
      case 'trust_armor_heavy':
        return this.buildArmorMaterial(id, '#20262b', '#4d5863', 0.65, 0.3);
      case 'trust_suit_navy':
        return this.buildSuitMaterial();
      case 'visor_amber':
        return this.buildVisorMaterial(id, new Color3(1.0, 0.62, 0.12));
      case 'visor_cyan':
        return this.buildVisorMaterial(id, new Color3(0.15, 0.85, 1.0));
      case 'visor_crimson':
        return this.buildVisorMaterial(id, new Color3(1.0, 0.16, 0.18));
      case 'weapon_polymer':
        return this.buildWeaponMaterial(id, '#1d2126', 0.18, 0.52);
      case 'weapon_steel':
        return this.buildWeaponMaterial(id, '#9aa4b0', 0.94, 0.2);
      case 'weapon_tan':
        return this.buildWeaponMaterial(id, '#8d7d63', 0.22, 0.46);
      case 'weapon_wood_grip':
        return (
          this.tryBuildPhotographicPbr(id, 'wood_panel', {
            albedoTint: new Color3(0.52, 0.4, 0.32),
            bumpLevel: 0.65,
            roughness: 0.72,
            metallic: 0.05,
          }) ?? this.buildWeaponMaterial(id, '#3a2c24', 0.1, 0.68)
        );
    }
  }

  // --------------------------------------------------------------------------
  // Airport Floors & Walls (High-craft procedural + ClearCoat reflections)
  // --------------------------------------------------------------------------

  private buildAirportTerrazzo(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(101);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_airport_terrazzo_albedo', size, size, this.scene, 1, 1);

    ctx.fillStyle = '#4a5058';
    ctx.fillRect(0, 0, size, size);

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size).fill(1);
    const rough = new Float32Array(size * size).fill(0.22);
    const metal = new Float32Array(size * size).fill(0.1);

    const fleckColors = ['#666e77', '#353a41', '#818994', '#2a2e33', '#969da6'];
    for (let i = 0; i < 1600; i++) {
      const fx = rng() * size;
      const fy = rng() * size;
      const fr = 0.8 + rng() * 2.6;
      ctx.fillStyle = fleckColors[Math.floor(rng() * fleckColors.length)];
      ctx.globalAlpha = 0.35 + rng() * 0.4;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const step = size / 2;
    ctx.strokeStyle = '#252a30';
    ctx.lineWidth = 3;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    for (let y = 0; y < size; y++) {
      const seamY = y % step < 3 || y % step > step - 2;
      for (let x = 0; x < size; x++) {
        const seamX = x % step < 3 || x % step > step - 2;
        const i = y * size + x;
        const grain = (rng() - 0.5) * 0.06;
        if (seamX || seamY) {
          height[i] = 0.15;
          ao[i] = 0.55;
          rough[i] = 0.72;
          metal[i] = 0.35;
        } else {
          height[i] = 0.85 + grain;
          ao[i] = 0.96 + grain * 0.4;
          rough[i] = 0.18 + Math.abs(grain) * 1.2;
          metal[i] = 0.12;
        }
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight('tex_airport_terrazzo_nrm', size, height, 2.2, this.scene);
    const orm = buildOrmTexture('tex_airport_terrazzo_orm', size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial('airport_terrazzo', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    mat.bumpTexture.level = 0.7;
    configureOrmMaterial(mat, this.track(orm));
    mat.environmentIntensity = 1.2;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.72;
    mat.clearCoat.roughness = 0.14;
    return mat;
  }

  private buildAirportCheckerTile(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(109);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_airport_checker_albedo', size, size, this.scene);
    const tile = size / 4;

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);

    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const light = (tx + ty) % 2 === 0;
        ctx.fillStyle = light ? '#7e848b' : '#2e333a';
        ctx.fillRect(tx * tile, ty * tile, tile, tile);
      }
    }

    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(rng() * size, rng() * size, 2 + rng() * 3, 2 + rng() * 3);
    }

    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 2;
    for (let p = 0; p <= size; p += tile) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const seam = x % tile < 2 || y % tile < 2;
        height[i] = seam ? 0.2 : 0.85 + (rng() - 0.5) * 0.04;
        ao[i] = seam ? 0.6 : 0.96;
        rough[i] = seam ? 0.78 : 0.16;
        metal[i] = 0.1;
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight('tex_airport_checker_nrm', size, height, 2.0, this.scene);
    const orm = buildOrmTexture('tex_airport_checker_orm', size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial('airport_checker_tile', this.scene);
    mat.albedoTexture = this.track(albedo);
    // Blend photographic terrazzo normal detail if available
    const photoNrm = this.assets.getTexture<Texture>('pbr:airport_terrazzo:normal');
    mat.bumpTexture = photoNrm ? cloneTextureForTiling(photoNrm, 2, 2) : this.track(normal);
    mat.bumpTexture.level = 0.55;
    configureOrmMaterial(mat, this.track(orm));
    mat.environmentIntensity = 1.25;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.8;
    mat.clearCoat.roughness = 0.12;
    return mat;
  }

  private buildWoodPanelFallback(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(777);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_wood_panel_fallback', size, size, this.scene);
    ctx.fillStyle = '#5a3d2b';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const shade = Math.floor((rng() - 0.5) * 26);
      ctx.fillStyle = `rgb(${88 + shade}, ${60 + Math.floor(shade * 0.7)}, ${42 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(0, y, size, 2);
    }
    albedo.update(true);
    const mat = new PBRMaterial('wood_panel', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.06;
    mat.roughness = 0.45;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.35;
    mat.clearCoat.roughness = 0.25;
    return mat;
  }

  private buildConcreteWall(id: ProceduralMaterialId, dark: boolean): PBRMaterial {
    const size = 256;
    const rng = mulberry32(dark ? 205 : 204);
    const { tex: albedo, ctx } = createDynamicCanvas(`tex_${id}_albedo`, size, size, this.scene);

    ctx.fillStyle = dark ? '#343b42' : '#6c7379';
    ctx.fillRect(0, 0, size, size);

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);

    for (let i = 0; i < 2400; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const r = 1 + rng() * 5;
      const v = dark ? 40 + Math.floor(rng() * 35) : 92 + Math.floor(rng() * 38);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.16)`;
      ctx.fillRect(px, py, r, r);
    }

    const pw = 128;
    const ph = 64;
    ctx.strokeStyle = dark ? '#1f2429' : '#4a5057';
    ctx.lineWidth = 2;
    for (let y = 0; y <= size; y += ph) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let x = 0; x <= size; x += pw) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const seam = x % pw < 2 || y % ph < 2;
        const n = (rng() - 0.5) * 0.18;
        height[i] = seam ? 0.15 : 0.72 + n;
        ao[i] = seam ? 0.55 : 0.92 + n * 0.25;
        rough[i] = seam ? 0.92 : 0.76 + Math.abs(n) * 0.35;
        metal[i] = 0.04;
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight(`tex_${id}_nrm`, size, height, 2.8, this.scene);
    const orm = buildOrmTexture(`tex_${id}_orm`, size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    mat.bumpTexture.level = 0.95;
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildBrushedMetal(
    id: ProceduralMaterialId,
    baseHex: string,
    metallicVal: number,
    roughVal: number
  ): PBRMaterial {
    const size = 256;
    const rng = mulberry32(id.length * 97);
    const { tex: albedo, ctx } = createDynamicCanvas(`tex_${id}_albedo`, size, size, this.scene);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const streak = (rng() - 0.5) * 24;
      ctx.fillStyle = streak > 0
        ? `rgba(255,255,255,${(streak / 255).toFixed(3)})`
        : `rgba(0,0,0,${(-streak / 255).toFixed(3)})`;
      ctx.fillRect(0, y, size, 1);

      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const fine = (rng() - 0.5) * 0.05;
        const seam = x < 2 || y % 128 < 2;
        height[i] = seam ? 0.25 : 0.7 + streak / 200 + fine;
        ao[i] = seam ? 0.65 : 0.96;
        rough[i] = Math.max(0.08, Math.min(0.85, roughVal + streak / 260 + (seam ? 0.25 : 0)));
        metal[i] = seam ? metallicVal * 0.6 : metallicVal;
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight(`tex_${id}_nrm`, size, height, 1.8, this.scene);
    const orm = buildOrmTexture(`tex_${id}_orm`, size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    mat.bumpTexture.level = 0.6;
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildGlass(id: ProceduralMaterialId, frosted: boolean): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas(`tex_${id}_albedo`, size, size, this.scene);

    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (frosted) {
      grad.addColorStop(0, '#8baec2');
      grad.addColorStop(0.5, '#a4c4d6');
      grad.addColorStop(1, '#7596ab');
    } else {
      grad.addColorStop(0, '#5a88a8');
      grad.addColorStop(0.45, '#89bcd6');
      grad.addColorStop(1, '#3d6380');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#222a33';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, size - 6, size - 6);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(-20, size * 0.7);
    ctx.lineTo(size * 0.7, -20);
    ctx.stroke();

    albedo.update(true);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.25;
    mat.roughness = frosted ? 0.3 : 0.05;
    mat.alpha = frosted ? 0.58 : 0.3;
    mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    mat.backFaceCulling = false;
    mat.environmentIntensity = 1.4;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.9;
    mat.clearCoat.roughness = 0.06;
    return mat;
  }

  // --------------------------------------------------------------------------
  // Backlit Airport Departure Boards, Signs & Banners (Zero Em-Dashes!)
  // --------------------------------------------------------------------------

  private buildDepartureBoard(): PBRMaterial {
    const w = 512;
    const h = 256;
    const { tex, ctx } = createDynamicCanvas('tex_departure_board', w, h, this.scene);

    ctx.fillStyle = '#070b11';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#113a66';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#f5c438';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('DCA  REAGAN NATIONAL  |  DEPARTURES', 14, 23);

    ctx.fillStyle = '#7bb8e0';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('FLIGHT   DESTINATION        GATE   TIME    STATUS', 14, 52);
    ctx.fillStyle = '#1f3652';
    ctx.fillRect(10, 58, w - 20, 2);

    const rows: Array<[string, string, string, string, string, string]> = [
      ['US 1420', 'NEW YORK JFK', 'C12', '18:10', 'BOARDING', '#f7d13b'],
      ['AA 0814', 'CHICAGO ORD', 'B07', '18:25', 'ON TIME', '#42e66a'],
      ['DL 2291', 'ATLANTA ATL', 'A04', '18:35', 'DELAYED', '#ff4747'],
      ['UA 0503', 'BOSTON BOS', 'C16', '18:40', 'SECURITY HOLD', '#ff4747'],
      ['EV 0099', 'AERO-EVAC VIP', 'B01', '18:45', 'BOARDING', '#f7d13b'],
      ['US 1902', 'MIAMI MIA', 'C08', '19:00', 'ON TIME', '#42e66a'],
      ['AA 1140', 'DALLAS DFW', 'B11', '19:15', 'CANCELLED', '#ff4747'],
      ['DL 0418', 'DETROIT DTW', 'A09', '19:30', 'ON TIME', '#42e66a'],
    ];

    ctx.font = 'bold 13px monospace';
    rows.forEach((r, idx) => {
      const y = 78 + idx * 21;
      if (idx % 2 === 0) {
        ctx.fillStyle = 'rgba(28, 56, 88, 0.28)';
        ctx.fillRect(10, y - 14, w - 20, 19);
      }
      ctx.fillStyle = '#e8f4ff';
      ctx.fillText(r[0], 14, y);
      ctx.fillText(r[1], 88, y);
      ctx.fillStyle = '#8ad4ff';
      ctx.fillText(r[2], 246, y);
      ctx.fillStyle = '#e8f4ff';
      ctx.fillText(r[3], 298, y);
      ctx.fillStyle = r[5];
      ctx.fillText(r[4], 362, y);
    });

    ctx.strokeStyle = '#3c4652';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    tex.update(true);

    const mat = new PBRMaterial('departure_board', this.scene);
    mat.albedoTexture = this.track(tex);
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.95, 0.97, 1.0);
    mat.emissiveIntensity = 1.15;
    mat.metallic = 0.12;
    mat.roughness = 0.14;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.65;
    mat.clearCoat.roughness = 0.08;
    return mat;
  }

  private buildOverheadSign(
    id: ProceduralMaterialId,
    title: string,
    subtitle: string,
    accentA: string,
    accentB: string
  ): PBRMaterial {
    const w = 512;
    const h = 128;
    const { tex, ctx } = createDynamicCanvas(`tex_${id}`, w, h, this.scene);

    ctx.fillStyle = '#181b21';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = accentA;
    ctx.fillRect(0, 0, w * 0.65, 10);
    ctx.fillStyle = accentB;
    ctx.fillRect(w * 0.65, 0, w * 0.35, 10);

    ctx.fillStyle = accentA;
    ctx.fillRect(18, 28, 56, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(id === 'sign_metro' ? 'M' : '>', 46, 78);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2f6fa';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(title, 92, 62);

    ctx.fillStyle = '#b4c4d4';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(subtitle, 92, 92);

    ctx.strokeStyle = '#4a535e';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    tex.update(true);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(tex);
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.85, 0.9, 0.95);
    mat.emissiveIntensity = 0.85;
    mat.metallic = 0.22;
    mat.roughness = 0.24;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.5;
    mat.clearCoat.roughness = 0.12;
    return mat;
  }

  private buildBanner(
    id: ProceduralMaterialId,
    topLine: string,
    mainLine: string,
    bgA: string,
    bgB: string
  ): PBRMaterial {
    const w = 512;
    const h = 128;
    const { tex, ctx } = createDynamicCanvas(`tex_${id}`, w, h, this.scene);

    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, bgA);
    grad.addColorStop(0.5, bgB);
    grad.addColorStop(1, bgA);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#d8e0ea';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#d2e2f2';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(topLine, w / 2, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(mainLine, w / 2, 86);

    tex.update(true);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(tex);
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.55, 0.6, 0.65);
    mat.emissiveIntensity = 0.38;
    mat.metallic = 0.05;
    mat.roughness = 0.72;
    mat.backFaceCulling = false;
    return mat;
  }

  // --------------------------------------------------------------------------
  // Caution Stripes, Explosive Canister, ASE Glyphs
  // --------------------------------------------------------------------------

  private buildCautionStripes(): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_caution_albedo', size, size, this.scene);

    ctx.fillStyle = '#e5b219';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#181a1d';
    const stripeW = 32;
    for (let i = -size; i < size * 2; i += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + stripeW, 0);
      ctx.lineTo(i + stripeW - size, size);
      ctx.lineTo(i - size, size);
      ctx.closePath();
      ctx.fill();
    }

    const rng = mulberry32(311);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(30,28,24,${(rng() * 0.22).toFixed(2)})`;
      ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 6, 2 + rng() * 4);
    }

    albedo.update(true);

    const mat = new PBRMaterial('caution_stripes', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.2;
    mat.roughness = 0.56;
    return mat;
  }

  private buildExplosiveCanisterMat(): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_canister_red_albedo', size, size, this.scene);
    const { tex: emissive, ctx: ectx } = createDynamicCanvas('tex_canister_red_emissive', size, size, this.scene);

    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#961717');
    grad.addColorStop(0.5, '#c91f1f');
    grad.addColorStop(1, '#7a1010');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#f0be24';
    ctx.fillRect(0, 96, size, 64);
    ctx.fillStyle = '#151515';
    for (let x = -32; x < size + 32; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 96);
      ctx.lineTo(x + 14, 96);
      ctx.lineTo(x + 2, 112);
      ctx.lineTo(x - 12, 112);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, 144);
      ctx.lineTo(x + 14, 144);
      ctx.lineTo(x + 2, 160);
      ctx.lineTo(x - 12, 160);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#151515';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLAMMABLE', size / 2, 135);

    ctx.fillStyle = '#f8f0dc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('DANGER | PRESSURIZED', size / 2, 68);
    ctx.fillText('FUEL CELL  //  DCA-09', size / 2, 198);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);
    ectx.fillStyle = '#ff5a1f';
    ectx.fillRect(0, 94, size, 3);
    ectx.fillRect(0, 160, size, 3);
    ectx.fillStyle = '#ffaa22';
    ectx.fillRect(size / 2 - 20, 40, 40, 10);

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size).fill(0.95);
    const rough = new Float32Array(size * size).fill(0.3);
    const metal = new Float32Array(size * size).fill(0.66);
    for (let y = 0; y < size; y++) {
      const rib = (y >= 46 && y <= 54) || (y >= 204 && y <= 212);
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        height[i] = rib ? 0.95 : 0.5;
        if (rib) {
          rough[i] = 0.22;
          metal[i] = 0.85;
        }
      }
    }

    albedo.update(true);
    emissive.update(true);
    const normal = buildNormalFromHeight('tex_canister_red_nrm', size, height, 2.4, this.scene);
    const orm = buildOrmTexture('tex_canister_red_orm', size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial('canister_red', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    mat.emissiveTexture = this.track(emissive);
    mat.emissiveColor = new Color3(1.0, 0.45, 0.15);
    mat.emissiveIntensity = 1.4;
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildAseGlyphMat(): PBRMaterial {
    const size = 256;
    const { tex, ctx } = createDynamicCanvas('tex_ase_glyph', size, size, this.scene);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;

    const glowGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    glowGrad.addColorStop(0, 'rgba(130, 245, 255, 0.95)');
    glowGrad.addColorStop(0.35, 'rgba(35, 190, 255, 0.55)');
    glowGrad.addColorStop(0.75, 'rgba(255, 195, 65, 0.22)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#7bf5ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffd15c';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = cx + Math.cos(a) * 52;
      const py = cy + Math.sin(a) * 52;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#a8fbff';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#53e5ff';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 78, cy + Math.sin(a) * 78);
      ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
      ctx.stroke();
    }

    tex.hasAlpha = true;
    tex.update(true);

    const mat = new PBRMaterial('ase_glyph_glow', this.scene);
    mat.albedoTexture = this.track(tex);
    mat.emissiveTexture = tex;
    mat.emissiveColor = new Color3(0.35, 0.92, 1.0);
    mat.emissiveIntensity = 2.0;
    mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    mat.backFaceCulling = false;
    mat.metallic = 0;
    mat.roughness = 0.2;
    return mat;
  }

  private buildAseCoreMat(): PBRMaterial {
    const mat = new PBRMaterial('ase_energy_core', this.scene);
    mat.albedoColor = new Color3(0.35, 0.92, 1.0);
    mat.emissiveColor = new Color3(0.28, 0.88, 1.0);
    mat.emissiveIntensity = 2.2;
    mat.metallic = 0.2;
    mat.roughness = 0.12;
    return mat;
  }

  // --------------------------------------------------------------------------
  // Metro Station & Train Livery
  // --------------------------------------------------------------------------

  private buildMetroTileWall(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(412);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_metro_tile_albedo', size, size, this.scene);

    ctx.fillStyle = '#8b9296';
    ctx.fillRect(0, 0, size, size);

    const tileW = 64;
    const tileH = 32;
    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);

    for (let row = 0; row < size / tileH; row++) {
      const offset = (row % 2) * (tileW / 2);
      const isAccentRow = row === 3;
      for (let col = -1; col <= size / tileW; col++) {
        const x = col * tileW + offset;
        const y = row * tileH;
        const shade = Math.floor((rng() - 0.5) * 18);
        if (isAccentRow) {
          ctx.fillStyle = `rgb(${24 + shade}, ${76 + shade}, ${126 + shade})`;
        } else {
          ctx.fillStyle = `rgb(${155 + shade}, ${158 + shade}, ${152 + shade})`;
        }
        ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
    }

    const grime = ctx.createLinearGradient(0, size * 0.65, 0, size);
    grime.addColorStop(0, 'rgba(20,24,22,0)');
    grime.addColorStop(1, 'rgba(20,24,22,0.45)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, size * 0.65, size, size * 0.35);

    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / tileH);
      const offset = (row % 2) * (tileW / 2);
      const groutY = y % tileH < 2 || y % tileH > tileH - 2;
      for (let x = 0; x < size; x++) {
        const lx = (x + offset) % tileW;
        const groutX = lx < 2 || lx > tileW - 2;
        const i = y * size + x;
        if (groutX || groutY) {
          height[i] = 0.15;
          ao[i] = 0.5;
          rough[i] = 0.9;
          metal[i] = 0.02;
        } else {
          height[i] = 0.85;
          ao[i] = 0.95;
          rough[i] = 0.22;
          metal[i] = 0.06;
        }
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight('tex_metro_tile_nrm', size, height, 2.5, this.scene);
    const orm = buildOrmTexture('tex_metro_tile_orm', size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial('metro_tile_wall', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    mat.bumpTexture.level = 0.85;
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildMetroPlatformFloor(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(419);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_metro_platform_albedo', size, size, this.scene);

    ctx.fillStyle = '#5a433d';
    ctx.fillRect(0, 0, size, size);

    const tile = 32;
    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);

    for (let ty = 0; ty < size / tile; ty++) {
      for (let tx = 0; tx < size / tile; tx++) {
        const d = Math.floor((rng() - 0.5) * 16);
        ctx.fillStyle = `rgb(${92 + d}, ${68 + d}, ${60 + d})`;
        ctx.fillRect(tx * tile + 1, ty * tile + 1, tile - 2, tile - 2);
      }
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const seam = x % tile < 2 || y % tile < 2;
        height[i] = seam ? 0.2 : 0.78 + (rng() - 0.5) * 0.08;
        ao[i] = seam ? 0.55 : 0.94;
        rough[i] = seam ? 0.9 : 0.58;
        metal[i] = 0.05;
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight('tex_metro_platform_nrm', size, height, 2.2, this.scene);
    const orm = buildOrmTexture('tex_metro_platform_orm', size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial('metro_platform_floor', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildMetroTrainLivery(): PBRMaterial {
    const w = 512;
    const h = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_metro_train_livery', w, h, this.scene);

    const silverGrad = ctx.createLinearGradient(0, 0, 0, h);
    silverGrad.addColorStop(0, '#c8ccd0');
    silverGrad.addColorStop(0.5, '#adb3b9');
    silverGrad.addColorStop(1, '#787e85');
    ctx.fillStyle = silverGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#5e141c';
    ctx.fillRect(0, 18, w, 108);

    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(0, 126, w, 5);

    ctx.strokeStyle = 'rgba(40,45,50,0.28)';
    ctx.lineWidth = 2;
    for (let y = 148; y < h - 12; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#e8ecf0';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('M', w * 0.72, 82);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('METRO', w * 0.72, 108);

    ctx.fillStyle = '#252a30';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WMATA 3042', 24, 152);

    albedo.update(true);

    const mat = new PBRMaterial('metro_train_livery', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.78;
    mat.roughness = 0.24;
    mat.environmentIntensity = 1.25;
    mat.clearCoat.isEnabled = true;
    mat.clearCoat.intensity = 0.45;
    mat.clearCoat.roughness = 0.16;
    return mat;
  }

  // --------------------------------------------------------------------------
  // Secondary Environment, Props & Character Materials
  // --------------------------------------------------------------------------

  private buildAirportCarpet(): PBRMaterial {
    const size = 256;
    const rng = mulberry32(501);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_airport_carpet', size, size, this.scene);

    ctx.fillStyle = '#233142';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#2f4359';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        ctx.strokeRect(x + 4, y + 4, 24, 24);
      }
    }
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(130,170,210,0.08)' : 'rgba(10,14,20,0.16)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }

    albedo.update(true);
    const mat = new PBRMaterial('airport_carpet', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.02;
    mat.roughness = 0.92;
    return mat;
  }

  private buildCeilingPanel(): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_ceiling_panel', size, size, this.scene);

    ctx.fillStyle = '#535a63';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#2e333a';
    ctx.lineWidth = 4;
    for (let p = 0; p <= size; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    albedo.update(true);
    const mat = new PBRMaterial('ceiling_panel', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.15;
    mat.roughness = 0.72;
    return mat;
  }

  private buildCeilingLight(): PBRMaterial {
    const mat = new PBRMaterial('ceiling_light', this.scene);
    mat.albedoColor = new Color3(0.92, 0.96, 1.0);
    mat.emissiveColor = new Color3(0.82, 0.92, 1.0);
    mat.emissiveIntensity = 1.85;
    mat.metallic = 0.05;
    mat.roughness = 0.18;
    return mat;
  }

  private buildBenchLeather(): PBRMaterial {
    const size = 128;
    const rng = mulberry32(612);
    const { tex: albedo, ctx } = createDynamicCanvas('tex_bench_leather', size, size, this.scene);

    ctx.fillStyle = '#22262d';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#15181d';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, size - 12, size - 12);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }

    albedo.update(true);
    const mat = new PBRMaterial('bench_leather', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.08;
    mat.roughness = 0.38;
    return mat;
  }

  private buildAmmoCrateBody(): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_ammo_crate', size, size, this.scene);

    ctx.fillStyle = '#363d38';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#1e2420';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.fillStyle = '#e8b923';
    ctx.fillRect(20, 28, size - 40, 14);
    ctx.fillStyle = '#e8e0c5';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AMMO', size / 2, 126);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('TRUST TACTICAL SUPPLY', size / 2, 162);

    albedo.update(true);
    const mat = new PBRMaterial('ammo_crate_body', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.metallic = 0.58;
    mat.roughness = 0.44;
    return mat;
  }

  private buildAmmoCrateGlow(): PBRMaterial {
    const mat = new PBRMaterial('ammo_crate_glow', this.scene);
    mat.albedoColor = new Color3(1.0, 0.85, 0.25);
    mat.emissiveColor = new Color3(1.0, 0.78, 0.16);
    mat.emissiveIntensity = 1.9;
    mat.metallic = 0.2;
    mat.roughness = 0.2;
    return mat;
  }

  private buildHealthPackBody(): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas('tex_health_pack', size, size, this.scene);
    const { tex: emissive, ctx: ectx } = createDynamicCanvas('tex_health_pack_emissive', size, size, this.scene);

    ctx.fillStyle = '#dce4ec';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#3b4a59';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.fillStyle = '#12d66a';
    ctx.fillRect(size / 2 - 22, 48, 44, size - 96);
    ctx.fillRect(48, size / 2 - 22, size - 96, 44);

    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);
    ectx.fillStyle = '#20ff88';
    ectx.fillRect(size / 2 - 20, 50, 40, size - 100);
    ectx.fillRect(50, size / 2 - 20, size - 100, 40);

    albedo.update(true);
    emissive.update(true);

    const mat = new PBRMaterial('health_pack_body', this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.emissiveTexture = this.track(emissive);
    mat.emissiveColor = new Color3(0.2, 1.0, 0.55);
    mat.emissiveIntensity = 1.5;
    mat.metallic = 0.22;
    mat.roughness = 0.28;
    return mat;
  }

  private buildArmorMaterial(
    id: ProceduralMaterialId,
    baseHex: string,
    trimHex: string,
    metallicVal: number,
    roughVal: number
  ): PBRMaterial {
    const size = 256;
    const { tex: albedo, ctx } = createDynamicCanvas(`tex_${id}_albedo`, size, size, this.scene);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 3;
    for (let y = 0; y < size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let x = 0; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    const height = new Float32Array(size * size);
    const ao = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const metal = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const seam = y % 32 < 3 || x % 64 < 3;
        height[i] = seam ? 0.2 : 0.85;
        ao[i] = seam ? 0.5 : 0.96;
        rough[i] = seam ? 0.75 : roughVal;
        metal[i] = seam ? 0.2 : metallicVal;
      }
    }

    albedo.update(true);
    const normal = buildNormalFromHeight(`tex_${id}_nrm`, size, height, 2.4, this.scene);
    const orm = buildOrmTexture(`tex_${id}_orm`, size, ao, rough, metal, this.scene);

    const mat = new PBRMaterial(id, this.scene);
    mat.albedoTexture = this.track(albedo);
    mat.bumpTexture = this.track(normal);
    configureOrmMaterial(mat, this.track(orm));
    return mat;
  }

  private buildSuitMaterial(): PBRMaterial {
    const mat = new PBRMaterial('trust_suit_navy', this.scene);
    mat.albedoColor = new Color3(0.11, 0.14, 0.2);
    mat.metallic = 0.05;
    mat.roughness = 0.78;
    return mat;
  }

  private buildVisorMaterial(id: ProceduralMaterialId, color: Color3): PBRMaterial {
    const mat = new PBRMaterial(id, this.scene);
    mat.albedoColor = color.scale(0.6);
    mat.emissiveColor = color;
    mat.emissiveIntensity = 2.2;
    mat.metallic = 0.85;
    mat.roughness = 0.1;
    return mat;
  }

  private buildWeaponMaterial(
    id: ProceduralMaterialId,
    hex: string,
    metallic: number,
    roughness: number
  ): PBRMaterial {
    const mat = new PBRMaterial(id, this.scene);
    mat.albedoColor = Color3.FromHexString(hex);
    mat.metallic = metallic;
    mat.roughness = roughness;
    mat.environmentIntensity = 1.15;
    return mat;
  }

  public dispose(): void {
    for (const tex of this.createdTextures) {
      tex.dispose();
    }
    this.createdTextures.length = 0;
  }
}

export function registerAllAirportMaterials(
  scene: Scene,
  assets: AssetRegistry,
  options?: ProceduralTextureOptions
): ProceduralTextureLibrary {
  const library = new ProceduralTextureLibrary(scene, assets, options);
  library.registerAll();
  return library;
}
