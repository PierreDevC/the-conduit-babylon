import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus } from '../core/EventBus';
import {
  ObjectiveState,
  RadarBlip,
  toVector3,
  Vec3,
} from '../core/types';

/**
 * Tracks active mission objective state and renders a floating 3D Conduit cyan
 * diamond waypoint beacon in the world so the player always has clear orientation.
 */
export class Objectives {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly assets: AssetRegistry;

  private currentObjective: ObjectiveState | null = null;
  private readonly completedIds = new Set<string>();

  private markerRoot: TransformNode;
  private diamondMesh: Mesh;
  private ringMesh: Mesh;
  private animTime = 0;

  constructor(scene: Scene, eventBus: EventBus, assets: AssetRegistry) {
    this.scene = scene;
    this.eventBus = eventBus;
    this.assets = assets;

    this.markerRoot = new TransformNode('objective_waypoint_root', scene);
    const { diamond, ring } = this.createWaypointMeshes();
    this.diamondMesh = diamond;
    this.ringMesh = ring;
    this.markerRoot.setEnabled(false);
  }

  private createWaypointMeshes(): { diamond: Mesh; ring: Mesh } {
    const cyanMat = this.assets.getOrCreatePBR('objective_waypoint_mat', (mat) => {
      mat.albedoColor = new Color3(0.18, 0.88, 1.0);
      mat.emissiveColor = new Color3(0.35, 1.8, 2.2);
      mat.metallic = 0.2;
      mat.roughness = 0.2;
      mat.alpha = 0.82;
      mat.unlit = true;
    });

    const ringMat = this.assets.getOrCreatePBR('objective_ring_mat', (mat) => {
      mat.albedoColor = new Color3(0.35, 0.92, 1.0);
      mat.emissiveColor = new Color3(0.25, 1.4, 1.9);
      mat.alpha = 0.55;
      mat.unlit = true;
    });

    const diamond = MeshBuilder.CreatePolyhedron(
      'objective_waypoint_diamond',
      { type: 1, size: 0.28 },
      this.scene
    );
    diamond.parent = this.markerRoot;
    diamond.material = cyanMat;
    diamond.isPickable = false;
    diamond.checkCollisions = false;

    const ring = MeshBuilder.CreateTorus(
      'objective_waypoint_ring',
      { diameter: 0.85, thickness: 0.045, tessellation: 24 },
      this.scene
    );
    ring.parent = this.markerRoot;
    ring.material = ringMat;
    ring.isPickable = false;
    ring.checkCollisions = false;

    return { diamond, ring };
  }

  public setObjective(objective: Omit<ObjectiveState, 'completed' | 'distanceMeters'>): void {
    this.currentObjective = {
      ...objective,
      completed: false,
      distanceMeters: undefined,
    };

    if (objective.targetPosition) {
      this.markerRoot.setEnabled(true);
      this.markerRoot.position.set(
        objective.targetPosition.x,
        objective.targetPosition.y + 2.15,
        objective.targetPosition.z
      );
    } else {
      this.markerRoot.setEnabled(false);
    }

    this.eventBus.emit('mission:objective_updated', {
      objective: { ...this.currentObjective },
    });
    this.eventBus.emit('audio:play', {
      id: 'objective_updated',
      volume: 0.65,
    });
  }

  public updateTargetPosition(targetPosition: Vec3 | undefined): void {
    if (!this.currentObjective) return;
    this.currentObjective.targetPosition = targetPosition;
    if (targetPosition) {
      this.markerRoot.setEnabled(true);
      this.markerRoot.position.set(
        targetPosition.x,
        targetPosition.y + 2.15,
        targetPosition.z
      );
    } else {
      this.markerRoot.setEnabled(false);
    }
  }

  public completeCurrent(): void {
    if (!this.currentObjective || this.currentObjective.completed) return;
    this.currentObjective.completed = true;
    this.completedIds.add(this.currentObjective.id);
    this.markerRoot.setEnabled(false);
    this.eventBus.emit('mission:objective_updated', {
      objective: { ...this.currentObjective },
    });
  }

  public getCurrentObjective(): ObjectiveState | null {
    return this.currentObjective ? { ...this.currentObjective } : null;
  }

  public getRadarBlip(): RadarBlip | null {
    if (!this.currentObjective || this.currentObjective.completed || !this.currentObjective.targetPosition) {
      return null;
    }
    return {
      id: `obj_${this.currentObjective.id}`,
      kind: 'objective',
      position: this.currentObjective.targetPosition,
    };
  }

  public update(dt: number, playerPosition: Vec3): void {
    if (!this.currentObjective || this.currentObjective.completed) {
      this.markerRoot.setEnabled(false);
      return;
    }

    const target = this.currentObjective.targetPosition;
    if (!target) {
      this.markerRoot.setEnabled(false);
      return;
    }

    const dist = Vector3.Distance(toVector3(playerPosition), toVector3(target));
    this.currentObjective.distanceMeters = Math.round(dist * 10) / 10;

    // Hide beacon right in player's face when closer than 2.2m so it doesn't obstruct view
    const showMarker = dist > 2.2;
    this.markerRoot.setEnabled(showMarker);
    if (!showMarker) return;

    this.animTime += dt;
    const bob = Math.sin(this.animTime * 2.8) * 0.18;
    this.markerRoot.position.set(target.x, target.y + 2.15 + bob, target.z);
    this.diamondMesh.rotation.y = this.animTime * 1.9;
    this.ringMesh.rotation.x = Math.PI * 0.5 + Math.sin(this.animTime * 1.6) * 0.25;
    this.ringMesh.rotation.z = this.animTime * 1.2;

    // Subtle distance scaling so far objectives stay legible across the concourse
    const scale = Math.min(1.8, Math.max(0.85, dist / 24));
    this.markerRoot.scaling.set(scale, scale, scale);
  }

  public reset(): void {
    this.currentObjective = null;
    this.completedIds.clear();
    this.markerRoot.setEnabled(false);
    this.animTime = 0;
  }

  public dispose(): void {
    this.markerRoot.dispose(false, true);
  }
}
