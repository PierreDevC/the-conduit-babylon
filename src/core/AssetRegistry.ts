import {
  AbstractMesh,
  AssetContainer,
  BaseTexture,
  Color3,
  Constants,
  CubeTexture,
  HDRCubeTexture,
  InstantiatedEntries,
  Material,
  PBRMaterial,
  RawCubeTexture,
  Scene,
  SceneLoader,
  Texture,
  TransformNode,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import type {
  AssetManifest,
  EnvironmentManifestEntry,
  ModelManifestEntry,
  PbrTextureSetEntry,
} from './types';

export type MeshFactory<T extends TransformNode | AbstractMesh = TransformNode> = (
  scene: Scene,
  name: string,
  options?: Record<string, unknown>
) => T;

export interface PreloadAssetItem {
  kind: 'model' | 'texture' | 'env';
  key: string;
  url: string;
  label?: string;
  intensity?: number;
}

export interface PreloadResult {
  loaded: number;
  failed: string[];
}

export interface InstantiateModelOptions {
  doNotInstantiate?: boolean;
  cloneMaterials?: boolean;
}

function normalizeAssetUrl(rawPath: string): string {
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('data:')) {
    return rawPath;
  }
  const clean = rawPath.replace(/^\/+/, '');
  return `./${clean}`;
}

export class AssetRegistry {
  private readonly scene: Scene;
  private readonly materials = new Map<string, Material>();
  private readonly textures = new Map<string, BaseTexture>();
  private readonly meshFactories = new Map<string, MeshFactory<TransformNode | AbstractMesh>>();
  private readonly modelContainers = new Map<string, AssetContainer>();
  private readonly pendingModelLoads = new Map<string, Promise<AssetContainer>>();

  private manifest: AssetManifest | null = null;
  private readonly manifestModels = new Map<string, ModelManifestEntry>();
  private readonly manifestPbrSets = new Map<string, PbrTextureSetEntry>();
  private environmentTexture: BaseTexture | null = null;
  private environmentIntensity = 0.85;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  // --------------------------------------------------------------------------
  // Materials
  // --------------------------------------------------------------------------

  public registerMaterial(id: string, material: Material): Material {
    const existing = this.materials.get(id);
    if (existing && existing !== material) {
      existing.dispose(false, false);
    }
    this.materials.set(id, material);
    return material;
  }

  public getMaterial<T extends Material = Material>(id: string): T | undefined {
    return this.materials.get(id) as T | undefined;
  }

  public hasMaterial(id: string): boolean {
    return this.materials.has(id);
  }

  public getOrCreateMaterial<T extends Material>(id: string, factory: (scene: Scene) => T): T {
    const existing = this.materials.get(id);
    if (existing) {
      return existing as T;
    }
    const created = factory(this.scene);
    this.materials.set(id, created);
    return created;
  }

  public getOrCreatePBR(
    id: string,
    configure?: (mat: PBRMaterial, scene: Scene) => void
  ): PBRMaterial {
    return this.getOrCreateMaterial(id, (scene) => {
      const mat = new PBRMaterial(id, scene);
      mat.albedoColor = new Color3(0.75, 0.78, 0.82);
      mat.metallic = 0.15;
      mat.roughness = 0.55;
      configure?.(mat, scene);
      return mat;
    });
  }

  // --------------------------------------------------------------------------
  // Textures
  // --------------------------------------------------------------------------

  public registerTexture(id: string, texture: BaseTexture): BaseTexture {
    const existing = this.textures.get(id);
    if (existing && existing !== texture) {
      existing.dispose();
    }
    this.textures.set(id, texture);
    return texture;
  }

  public getTexture<T extends BaseTexture = BaseTexture>(id: string): T | undefined {
    return this.textures.get(id) as T | undefined;
  }

  public hasTexture(id: string): boolean {
    return this.textures.has(id);
  }

  public getOrCreateTexture<T extends BaseTexture>(
    id: string,
    factory: (scene: Scene) => T
  ): T {
    const existing = this.textures.get(id);
    if (existing) {
      return existing as T;
    }
    const created = factory(this.scene);
    this.textures.set(id, created);
    return created;
  }

  public loadTexture2D(
    key: string,
    url: string,
    options?: {
      invertY?: boolean;
      anisotropicFilteringLevel?: number;
      wrapU?: number;
      wrapV?: number;
    }
  ): Promise<Texture> {
    const existing = this.textures.get(key);
    if (existing instanceof Texture) {
      return Promise.resolve(existing);
    }

    const resolvedUrl = normalizeAssetUrl(url);
    return new Promise<Texture>((resolve, reject) => {
      const tex = new Texture(
        resolvedUrl,
        this.scene,
        false,
        options?.invertY ?? true,
        Texture.TRILINEAR_SAMPLINGMODE,
        () => {
          tex.anisotropicFilteringLevel = options?.anisotropicFilteringLevel ?? 8;
          tex.wrapU = options?.wrapU ?? Texture.WRAP_ADDRESSMODE;
          tex.wrapV = options?.wrapV ?? Texture.WRAP_ADDRESSMODE;
          this.registerTexture(key, tex);
          resolve(tex);
        },
        (msg) => {
          tex.dispose();
          reject(new Error(`[AssetRegistry] Texture load failed (${resolvedUrl}): ${msg ?? 'unknown'}`));
        }
      );
    });
  }

  // --------------------------------------------------------------------------
  // glTF / GLB Asset Containers
  // --------------------------------------------------------------------------

  public async loadModelContainer(key: string, url: string): Promise<AssetContainer> {
    const cached = this.modelContainers.get(key);
    if (cached) {
      return cached;
    }

    const inflight = this.pendingModelLoads.get(key);
    if (inflight) {
      return inflight;
    }

    const resolvedUrl = normalizeAssetUrl(url);
    const lastSlash = resolvedUrl.lastIndexOf('/');
    const rootUrl = lastSlash >= 0 ? resolvedUrl.slice(0, lastSlash + 1) : '';
    const sceneFilename = lastSlash >= 0 ? resolvedUrl.slice(lastSlash + 1) : resolvedUrl;
    const loadPromise = SceneLoader.LoadAssetContainerAsync(rootUrl, sceneFilename, this.scene)
      .then((container) => {
        // Keep templates detached from the active scene until instantiated
        container.removeAllFromScene();
        this.modelContainers.set(key, container);
        this.pendingModelLoads.delete(key);
        return container;
      })
      .catch((err) => {
        this.pendingModelLoads.delete(key);
        throw err;
      });

    this.pendingModelLoads.set(key, loadPromise);
    return loadPromise;
  }

  public getModelContainer(key: string): AssetContainer | undefined {
    return this.modelContainers.get(key);
  }

  public hasModelContainer(key: string): boolean {
    return this.modelContainers.has(key);
  }

  public instantiateModel(
    key: string,
    namePrefix: string,
    options?: InstantiateModelOptions
  ): InstantiatedEntries | null {
    const container = this.modelContainers.get(key);
    if (!container) {
      return null;
    }
    return container.instantiateModelsToScene(
      (sourceName) => `${namePrefix}_${sourceName}`,
      options?.cloneMaterials ?? false,
      { doNotInstantiate: options?.doNotInstantiate ?? true }
    );
  }

  // --------------------------------------------------------------------------
  // IBL Environment Lighting (.env / .hdr + High-Craft Procedural Fallback)
  // --------------------------------------------------------------------------

  public getEnvironmentTexture(): BaseTexture | null {
    return this.environmentTexture;
  }

  public getEnvironmentIntensity(): number {
    return this.environmentIntensity;
  }

  public async loadEnvironmentTexture(
    url: string,
    intensity = 0.85
  ): Promise<BaseTexture | null> {
    const resolvedUrl = normalizeAssetUrl(url);
    const lower = resolvedUrl.toLowerCase();

    try {
      let tex: BaseTexture;
      if (lower.endsWith('.env')) {
        tex = await new Promise<CubeTexture>((resolve, reject) => {
          const cube = CubeTexture.CreateFromPrefilteredData(resolvedUrl, this.scene);
          cube.onLoadObservable.addOnce(() => resolve(cube));
          // Safety fallback if already ready
          if (cube.isReady()) {
            resolve(cube);
          }
          setTimeout(() => {
            if (!cube.isReady()) {
              reject(new Error(`Timeout loading .env: ${resolvedUrl}`));
            }
          }, 12000);
        });
      } else if (lower.endsWith('.hdr')) {
        tex = await new Promise<HDRCubeTexture>((resolve, reject) => {
          const hdr = new HDRCubeTexture(
            resolvedUrl,
            this.scene,
            256,
            false,
            true,
            false,
            true,
            () => resolve(hdr),
            (msg) => reject(new Error(msg ?? `Failed loading .hdr: ${resolvedUrl}`))
          );
        });
      } else {
        return null;
      }

      if (this.environmentTexture && this.environmentTexture !== tex) {
        this.environmentTexture.dispose();
      }
      this.environmentTexture = tex;
      this.environmentIntensity = intensity;
      return tex;
    } catch {
      return null;
    }
  }

  /**
   * Builds a rich sunset-horizon / cool-steel-zenith procedural cube texture IBL
   * so PBR metallic and glossy clearcoat airport surfaces reflect realistically
   * even before or without an external .env/.hdr file.
   */
  public createFallbackEnvironmentTexture(): RawCubeTexture {
    const size = 32;
    const faces: Uint8Array[] = [];

    // Face order: +X, -X, +Y, -Y, +Z, -Z
    const sampleDir = (face: number, u: number, v: number): [number, number, number] => {
      switch (face) {
        case 0: return [1, -v, -u];   // +X (East sunset glass wall!)
        case 1: return [-1, -v, u];   // -X (Cool terminal interior)
        case 2: return [u, 1, v];     // +Y (Fluorescent skylight zenith)
        case 3: return [u, -1, -v];   // -Y (Polished dark terrazzo bounce)
        case 4: return [u, -v, 1];    // +Z (Concourse forward)
        default: return [-u, -v, -1]; // -Z (Rear lobby)
      }
    };

    for (let face = 0; face < 6; face++) {
      const data = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) {
        const v = (2 * (y + 0.5)) / size - 1;
        for (let x = 0; x < size; x++) {
          const u = (2 * (x + 0.5)) / size - 1;
          const [dx, dy, dz] = sampleDir(face, u, v);
          const len = Math.hypot(dx, dy, dz) || 1;
          const nx = dx / len;
          const ny = dy / len;
          const nz = dz / len;

          // Base steel-blue zenith -> warm amber dusk horizon -> dark reflective floor
          let r: number;
          let g: number;
          let b: number;

          if (ny >= 0) {
            const horizon = Math.pow(1 - ny, 2.4);
            // Zenith cool steel-blue + subtle fluorescent ceiling strips
            r = 0.16 + horizon * 0.42;
            g = 0.24 + horizon * 0.34;
            b = 0.38 + horizon * 0.16;

            // Warm golden sunset glow on +X (East window wall)
            const eastSun = Math.max(0, nx * 0.92 + ny * 0.28 + nz * 0.12);
            const sunLobe = Math.pow(eastSun, 4.0);
            const sunCore = Math.pow(eastSun, 22.0);
            r += sunLobe * 0.58 + sunCore * 0.9;
            g += sunLobe * 0.32 + sunCore * 0.62;
            b += sunLobe * 0.1 + sunCore * 0.28;

            // Overhead terminal cool-white light strips
            if (ny > 0.72 && Math.abs(Math.sin(nz * 10)) > 0.78) {
              r += 0.26;
              g += 0.3;
              b += 0.34;
            }
          } else {
            const down = Math.min(1, -ny);
            r = 0.16 * (1 - down * 0.65);
            g = 0.18 * (1 - down * 0.62);
            b = 0.22 * (1 - down * 0.55);
          }

          const idx = (y * size + x) * 4;
          data[idx] = Math.min(255, Math.max(0, Math.round(r * 255)));
          data[idx + 1] = Math.min(255, Math.max(0, Math.round(g * 255)));
          data[idx + 2] = Math.min(255, Math.max(0, Math.round(b * 255)));
          data[idx + 3] = 255;
        }
      }
      faces.push(data);
    }

    const cube = new RawCubeTexture(
      this.scene,
      faces,
      size,
      Constants.TEXTUREFORMAT_RGBA,
      Constants.TEXTURETYPE_UNSIGNED_BYTE,
      true,
      false,
      Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
    );
    cube.name = 'proceduralAirportSunsetIBL';
    return cube;
  }

  // --------------------------------------------------------------------------
  // Manifest & Async Preloader
  // --------------------------------------------------------------------------

  public getManifest(): AssetManifest | null {
    return this.manifest;
  }

  public getManifestModel(key: string): ModelManifestEntry | undefined {
    return this.manifestModels.get(key);
  }

  public getManifestPbrSet(key: string): PbrTextureSetEntry | undefined {
    return this.manifestPbrSets.get(key);
  }

  public async preloadAssets(
    items: PreloadAssetItem[],
    onProgress?: (progress: number, label: string) => void
  ): Promise<PreloadResult> {
    if (items.length === 0) {
      onProgress?.(1, 'Assets Ready');
      return { loaded: 0, failed: [] };
    }

    let completed = 0;
    let loaded = 0;
    const failed: string[] = [];

    const report = (label: string) => {
      const ratio = Math.min(1, completed / items.length);
      onProgress?.(ratio, label);
    };

    report('Initializing Asset Loader');

    // Bounded concurrency (4 parallel fetches) to keep frame pacing smooth during loading
    const concurrency = 4;
    let cursor = 0;

    const worker = async (): Promise<void> => {
      while (cursor < items.length) {
        const idx = cursor++;
        const item = items[idx];
        const label = item.label ?? item.key;

        try {
          if (item.kind === 'model') {
            await this.loadModelContainer(item.key, item.url);
            loaded += 1;
          } else if (item.kind === 'texture') {
            await this.loadTexture2D(item.key, item.url);
            loaded += 1;
          } else if (item.kind === 'env') {
            const tex = await this.loadEnvironmentTexture(item.url, item.intensity ?? 0.85);
            if (tex) {
              loaded += 1;
            } else {
              failed.push(item.url);
            }
          }
        } catch {
          failed.push(item.url);
        } finally {
          completed += 1;
          report(`Loaded ${label}`);
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
    onProgress?.(1, 'Deployment Ready');
    return { loaded, failed };
  }

  public async preloadFromManifest(
    manifestUrl = '/models/manifest.json',
    onProgress?: (progress: number, label: string) => void
  ): Promise<AssetManifest | null> {
    onProgress?.(0.04, 'Reading Asset Manifest');

    let parsed: AssetManifest | null = null;
    try {
      const response = await fetch(normalizeAssetUrl(manifestUrl));
      if (!response.ok) {
        onProgress?.(1, 'Procedural Pipeline Ready');
        return null;
      }
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('json') && !contentType.includes('text/plain')) {
        // Guard against SPA fallback returning index.html when manifest.json is not present yet
        onProgress?.(1, 'Procedural Pipeline Ready');
        return null;
      }
      parsed = (await response.json()) as AssetManifest;
    } catch {
      onProgress?.(1, 'Procedural Pipeline Ready');
      return null;
    }

    if (!parsed || typeof parsed !== 'object') {
      onProgress?.(1, 'Procedural Pipeline Ready');
      return null;
    }

    this.manifest = parsed;
    this.manifestModels.clear();
    this.manifestPbrSets.clear();

    const queue: PreloadAssetItem[] = [];

    // 1. Collect environment IBL entry
    const envEntries: EnvironmentManifestEntry[] = [];
    if (parsed.environment) {
      if (Array.isArray(parsed.environment)) {
        envEntries.push(...parsed.environment);
      } else {
        envEntries.push(parsed.environment);
      }
    } else if (parsed.env) {
      if ('path' in parsed.env && typeof parsed.env.path === 'string') {
        envEntries.push(parsed.env as EnvironmentManifestEntry);
      } else {
        for (const val of Object.values(parsed.env as Record<string, EnvironmentManifestEntry>)) {
          if (val && typeof val.path === 'string') {
            envEntries.push(val);
          }
        }
      }
    }
    if (envEntries[0]?.path) {
      queue.push({
        kind: 'env',
        key: 'scene_ibl',
        url: envEntries[0].path,
        label: 'Environment Lighting',
        intensity: envEntries[0].intensity ?? 0.85,
      });
    }

    // 2. Collect GLB models across flat or categorized maps
    const collectModels = (
      map: Record<string, ModelManifestEntry> | undefined,
      prefix?: string
    ) => {
      if (!map || typeof map !== 'object') return;
      for (const [k, entry] of Object.entries(map)) {
        if (!entry || typeof entry.path !== 'string') continue;
        const key = entry.key ?? k;
        this.manifestModels.set(key, entry);
        if (prefix && !key.startsWith(`${prefix}/`)) {
          this.manifestModels.set(`${prefix}/${key}`, entry);
        }
        queue.push({
          kind: 'model',
          key,
          url: entry.path,
          label: key,
        });
      }
    };

    collectModels(parsed.models);
    collectModels(parsed.characters, 'characters');
    collectModels(parsed.weapons, 'weapons');
    collectModels(parsed.props, 'props');

    // 3. Collect photographic PBR texture sets
    const pbrMap = parsed.pbr ?? parsed.textures;
    if (pbrMap && typeof pbrMap === 'object') {
      for (const [key, set] of Object.entries(pbrMap)) {
        if (!set || typeof set !== 'object') continue;
        this.manifestPbrSets.set(key, set);

        const albedoUrl = set.albedo ?? set.diffuse;
        if (albedoUrl) {
          queue.push({ kind: 'texture', key: `pbr:${key}:albedo`, url: albedoUrl, label: `${key} albedo` });
        }
        if (set.normal) {
          queue.push({ kind: 'texture', key: `pbr:${key}:normal`, url: set.normal, label: `${key} normal` });
        }
        if (set.arm) {
          queue.push({ kind: 'texture', key: `pbr:${key}:arm`, url: set.arm, label: `${key} surface` });
        } else {
          if (set.roughness) {
            queue.push({ kind: 'texture', key: `pbr:${key}:roughness`, url: set.roughness, label: `${key} roughness` });
          }
          if (set.metallic) {
            queue.push({ kind: 'texture', key: `pbr:${key}:metallic`, url: set.metallic, label: `${key} metallic` });
          }
          if (set.ao) {
            queue.push({ kind: 'texture', key: `pbr:${key}:ao`, url: set.ao, label: `${key} ao` });
          }
        }
      }
    }

    await this.preloadAssets(queue, (ratio, label) => {
      onProgress?.(0.08 + ratio * 0.87, label);
    });

    return parsed;
  }

  // --------------------------------------------------------------------------
  // Reusable Mesh Factories
  // --------------------------------------------------------------------------

  public registerMeshFactory<T extends TransformNode | AbstractMesh>(
    id: string,
    factory: MeshFactory<T>
  ): void {
    this.meshFactories.set(id, factory as MeshFactory<TransformNode | AbstractMesh>);
  }

  public hasMeshFactory(id: string): boolean {
    return this.meshFactories.has(id);
  }

  public createMesh<T extends TransformNode | AbstractMesh = TransformNode>(
    id: string,
    name: string,
    options?: Record<string, unknown>
  ): T {
    const factory = this.meshFactories.get(id);
    if (!factory) {
      throw new Error(`[AssetRegistry] Mesh factory not found: "${id}"`);
    }
    return factory(this.scene, name, options) as T;
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  public dispose(): void {
    for (const container of this.modelContainers.values()) {
      container.dispose();
    }
    this.modelContainers.clear();
    this.pendingModelLoads.clear();

    if (this.environmentTexture) {
      this.environmentTexture.dispose();
      this.environmentTexture = null;
    }

    for (const mat of this.materials.values()) {
      mat.dispose(false, false);
    }
    this.materials.clear();

    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();

    this.meshFactories.clear();
    this.manifestModels.clear();
    this.manifestPbrSets.clear();
    this.manifest = null;
  }
}
