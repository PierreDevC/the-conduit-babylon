import {
  AbstractMesh,
  BaseTexture,
  Color3,
  Material,
  PBRMaterial,
  Scene,
  TransformNode,
} from '@babylonjs/core';

export type MeshFactory<T extends TransformNode | AbstractMesh = TransformNode> = (
  scene: Scene,
  name: string,
  options?: Record<string, unknown>
) => T;

export class AssetRegistry {
  private readonly scene: Scene;
  private readonly materials = new Map<string, Material>();
  private readonly textures = new Map<string, BaseTexture>();
  private readonly meshFactories = new Map<string, MeshFactory<TransformNode | AbstractMesh>>();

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
    for (const mat of this.materials.values()) {
      mat.dispose(false, false);
    }
    this.materials.clear();

    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();

    this.meshFactories.clear();
  }
}
