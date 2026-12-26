import {
  AbstractMesh,
  Observer,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import {
  AnimatedPickupHandle,
  createAseGlyphNode,
  createTrustDataDisk,
  registerAllAirportMaterials,
  registerPropFactories,
} from '../assets';
import { AssetRegistry } from '../core/AssetRegistry';
import { EventBus } from '../core/EventBus';
import {
  DoorDef,
  ExplosiveBarrelDef,
  LevelData,
} from '../core/types';
import { buildConcourseArena } from './ConcourseArena';
import { buildEscalatorCorridor } from './EscalatorCorridor';
import { LevelBuildContext } from './LevelHelpers';
import { buildLevelLighting } from './LevelLighting';
import { buildMetroStation } from './MetroStation';
import { buildSecurityCheckpoint } from './SecurityCheckpoint';
import { buildTerminalAndTicketHalls } from './TerminalHall';
import { buildLevelMetadata } from './TriggerZones';

export interface BuildAirportLevelOptions {
  scene: Scene;
  assets: AssetRegistry;
  eventBus?: EventBus;
}

/**
 * Builds the complete playable Reagan National Airport → Underground D.C. Metro
 * level for Mission 2: Contagion, conforming strictly to `LevelData` in `src/core/types.ts`.
 *
 * Includes:
 * - All 6 seamless, zero-snag architectural zones (Z: -8..204, Y: 0..-7)
 * - Quantum3-inspired PBR materials, golden-hour dusk lighting, soft shadows & sunset vista
 * - Working Security Metal Detector arches with alarm LEDs
 * - Smooth continuous 19.3° escalator collision ramp overlaid with detailed visual steps
 * - Walk-in D.C. Metro train car finale flush with platform
 * - Full tactical metadata: player/checkpoint/enemy/sniper/rappel spawns, cover nodes,
 *   patrol waypoints, trigger zones, explosive canisters, pickups, ASE targets, and sliding doors
 */
export function buildAirportLevel(
  scene: Scene,
  assets: AssetRegistry,
  eventBus?: EventBus
): LevelData {
  // Ensure procedural PBR textures & prop mesh factories are registered in AssetRegistry
  const materials = registerAllAirportMaterials(scene, assets);
  registerPropFactories(assets);

  const rootNode = new TransformNode('reaganAirportLevelRoot', scene);
  const collisionMeshes: AbstractMesh[] = [];
  const doors: DoorDef[] = [];
  const explosiveBarrels: ExplosiveBarrelDef[] = [];
  const shadowCasters: AbstractMesh[] = [];
  const reflectiveTargets: AbstractMesh[] = [];
  const disposables: Array<() => void> = [];

  const ctx: LevelBuildContext = {
    scene,
    assets,
    materials,
    rootNode,
    collisionMeshes,
    doors,
    explosiveBarrels,
    shadowCasters,
    reflectiveTargets,
    disposables,
  };

  // 1. Build all 6 architectural zones seamlessly along +Z
  buildTerminalAndTicketHalls(ctx);
  const security = buildSecurityCheckpoint(ctx);
  buildConcourseArena(ctx);
  buildEscalatorCorridor(ctx);
  const metro = buildMetroStation(ctx);

  // 2. Build gameplay metadata & spawn ASE scannable visual nodes (Trust Disks + Security Lock Glyphs)
  const meta = buildLevelMetadata();
  const aseHandles = new Map<string, AnimatedPickupHandle>();

  for (const target of meta.aseTargets) {
    const pos = new Vector3(target.position.x, target.position.y, target.position.z);
    const handle =
      target.kind === 'trust_disk'
        ? createTrustDataDisk(scene, assets, target.id, pos, Boolean(target.hiddenUntilAse))
        : createAseGlyphNode(scene, assets, target.id, pos, Math.PI);

    handle.root.parent = rootNode;
    target.mesh = handle.primaryMesh;
    aseHandles.set(target.id, handle);
    disposables.push(() => handle.dispose());
  }

  // 3. Build Quantum3 lighting rig & exterior sunset tarmac vista AFTER all geometry/materials exist
  const lighting = buildLevelLighting(ctx);
  disposables.push(() => lighting.dispose());

  // 4. Hook live world animations (Metro train doors, hovering ASE disks/glyphs)
  let lastNow = performance.now();
  const renderObserver: Observer<Scene> | null = scene.onBeforeRenderObservable.add(() => {
    const now = performance.now();
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0.0001), 0.05);
    lastNow = now;

    metro.trainHandle.update(dt);
    for (const handle of aseHandles.values()) {
      if (handle.root.isEnabled()) {
        handle.update(dt);
      }
    }
  });

  // 5. Wire optional EventBus reactivity for metal detector alarms, ASE reveal, and clean resets
  const unsubscribers: Array<() => void> = [];
  if (eventBus) {
    unsubscribers.push(
      eventBus.on('trigger:entered', ({ eventType, triggerId }) => {
        if (eventType === 'alarm' || triggerId.includes('metal_detector')) {
          security.setAlarmActive(true);
        }
      }),
      eventBus.on('ase:toggled', ({ active }) => {
        for (const target of meta.aseTargets) {
          if (target.scanned) continue;
          const handle = aseHandles.get(target.id);
          handle?.setAseRevealed?.(active || !target.hiddenUntilAse);
        }
      }),
      eventBus.on('ase:scan_completed', ({ targetId, kind }) => {
        const handle = aseHandles.get(targetId);
        if (handle && kind === 'trust_disk') {
          handle.root.setEnabled(false);
        }
      }),
      eventBus.on('game:restart_requested', () => {
        security.setAlarmActive(false);
        metro.trainHandle.setDoorsOpen(true);
        for (const target of meta.aseTargets) {
          target.scanned = false;
          const handle = aseHandles.get(target.id);
          if (handle) {
            handle.root.setEnabled(true);
            handle.setAseRevealed?.(!target.hiddenUntilAse);
          }
        }
      }),
      eventBus.on('game:start_requested', () => {
        security.setAlarmActive(false);
        metro.trainHandle.setDoorsOpen(true);
        for (const target of meta.aseTargets) {
          target.scanned = false;
          const handle = aseHandles.get(target.id);
          if (handle) {
            handle.root.setEnabled(true);
            handle.setAseRevealed?.(!target.hiddenUntilAse);
          }
        }
      })
    );
  }

  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;

    if (renderObserver) {
      scene.onBeforeRenderObservable.remove(renderObserver);
    }
    for (const unsub of unsubscribers) {
      unsub();
    }
    unsubscribers.length = 0;

    for (let i = disposables.length - 1; i >= 0; i--) {
      disposables[i]();
    }
    disposables.length = 0;

    rootNode.dispose(false, true);
  };

  return {
    id: 'mission_02_contagion',
    name: 'Contagion | Reagan National Airport',
    rootNode,
    playerSpawn: meta.playerSpawn,
    checkpoints: meta.checkpoints,
    enemySpawns: meta.enemySpawns,
    coverNodes: meta.coverNodes,
    patrolWaypoints: meta.patrolWaypoints,
    triggerZones: meta.triggerZones,
    explosiveBarrels,
    pickups: meta.pickups,
    aseTargets: meta.aseTargets,
    doors,
    zones: meta.zones,
    metroExit: metro.metroExit,
    collisionMeshes,
    dispose,
  };
}

/**
 * Class wrapper around `buildAirportLevel` for consumers preferring OO instantiation.
 */
export class AirportLevel {
  public readonly data: LevelData;

  constructor(options: BuildAirportLevelOptions) {
    this.data = buildAirportLevel(options.scene, options.assets, options.eventBus);
  }

  public dispose(): void {
    this.data.dispose();
  }
}
