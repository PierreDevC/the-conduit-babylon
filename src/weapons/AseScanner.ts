import { AbstractMesh, Ray, Scene, Vector3 } from '@babylonjs/core';
import { EventBus } from '../core/EventBus';
import {
  AseHudState,
  AseScanTarget,
  DoorDef,
  LevelData,
  Vec3,
  fromVector3,
  toVector3,
} from '../core/types';
import { AimSystem } from '../player/AimSystem';
import { resolveMeshMetadata } from './Ballistics';
import { ASE_TUNING } from './WeaponDefs';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * All-Seeing Eye (ASE) scanner gadget (toggle via E or Tab):
 * - Passive 22m reveal aura exposing hidden Trust Data Disks, Conduit glyphs, and security circuits
 * - Periodic 1.8s volumetric cyan scan pulse VFX
 * - Active beam scanning (hold LMB within 18° cone, or steady center-aim within 7.5° cone)
 * - Smooth progress decay when losing target lock, rising-pitch scan ticks, and door/disk unlocks
 */
export class AseScanner {
  private readonly scene: Scene;
  private readonly eventBus: EventBus;
  private readonly aim: AimSystem;
  private readonly getPlayerPosition: () => Vec3;

  private targets: AseScanTarget[] = [];
  private doors: DoorDef[] = [];

  private active = false;
  private scanning = false;
  private currentTargetId: string | null = null;
  private currentTargetLabel: string | null = null;
  private progress = 0;
  private nearbyHiddenCount = 0;

  private pulseTimer = 0;
  private tickAudioTimer = 0;
  private objectiveGuideCooldown = 0;

  constructor(
    scene: Scene,
    eventBus: EventBus,
    aim: AimSystem,
    getPlayerPosition: () => Vec3,
    levelData?: LevelData
  ) {
    this.scene = scene;
    this.eventBus = eventBus;
    this.aim = aim;
    this.getPlayerPosition = getPlayerPosition;

    if (levelData) {
      this.setLevelData(levelData);
    }
  }

  public setLevelData(levelData: LevelData): void {
    this.targets = levelData.aseTargets;
    this.doors = levelData.doors;
    this.updateHiddenTargetVisibility();
  }

  public isActive(): boolean {
    return this.active;
  }

  public isScanning(): boolean {
    return this.active && this.scanning;
  }

  public setActive(next: boolean, silent = false): void {
    if (this.active === next) return;
    this.active = next;
    this.scanning = false;
    this.currentTargetId = null;
    this.currentTargetLabel = null;
    this.progress = 0;
    this.pulseTimer = 0;
    this.tickAudioTimer = 0;

    this.updateHiddenTargetVisibility();

    this.eventBus.emit('ase:toggled', { active: next });
    if (!silent) {
      this.eventBus.emit('audio:play', { id: 'ase_toggle', volume: 0.78 });
    }
    if (next) {
      this.emitScanPulse(this.getPlayerPosition(), ASE_TUNING.revealAuraRadiusMeters);
    }
  }

  public toggle(): boolean {
    this.setActive(!this.active);
    return this.active;
  }

  /**
   * Right-click while ASE is active emits a golden objective guidance pulse (authentic Conduit feature).
   */
  public triggerObjectiveGuidePulse(): void {
    if (!this.active || this.objectiveGuideCooldown > 0) return;
    this.objectiveGuideCooldown = ASE_TUNING.objectiveGuideDurationSec;
    const pos = this.getPlayerPosition();
    this.eventBus.emit('vfx:spawn', {
      type: 'ase_pulse',
      position: pos,
      radius: 26,
      color: '#FFD766',
      intensity: 1.2,
      durationSec: 1.4,
    });
    this.eventBus.emit('audio:play', {
      id: 'ase_scan_tick',
      volume: 0.8,
      pitch: 1.15,
    });
  }

  public getHudState(): AseHudState {
    return {
      active: this.active,
      scanning: this.active && this.scanning,
      targetId: this.active ? this.currentTargetId : null,
      targetLabel: this.active ? this.currentTargetLabel : null,
      progress: this.active ? clamp(this.progress, 0, 1) : 0,
      nearbyHiddenCount: this.nearbyHiddenCount,
    };
  }

  public update(dt: number, isScanHeld: boolean): void {
    const safeDt = clamp(dt, 0, 0.05);
    if (this.objectiveGuideCooldown > 0) {
      this.objectiveGuideCooldown = Math.max(0, this.objectiveGuideCooldown - safeDt);
    }

    const playerPos = toVector3(this.getPlayerPosition());

    // Always track nearby unscanned hidden targets (25m radius)
    let hiddenCount = 0;
    for (const target of this.targets) {
      if (target.scanned) continue;
      const tPos = target.mesh ? target.mesh.getAbsolutePosition() : toVector3(target.position);
      if (Vector3.Distance(playerPos, tPos) <= ASE_TUNING.nearbyCounterRadiusMeters) {
        hiddenCount += 1;
      }
    }
    this.nearbyHiddenCount = hiddenCount;

    if (!this.active) {
      this.scanning = false;
      this.progress = Math.max(0, this.progress - ASE_TUNING.progressDecayPerSec * safeDt);
      return;
    }

    // Periodic passive ASE reveal pulse every 1.8s
    this.pulseTimer += safeDt;
    if (this.pulseTimer >= ASE_TUNING.pulseIntervalSec) {
      this.pulseTimer = 0;
      this.emitScanPulse(fromVector3(playerPos), ASE_TUNING.revealAuraRadiusMeters);
    }

    this.updateHiddenTargetVisibility(playerPos);

    // Locate best scannable target inside the reticle cone
    const aimRay = this.aim.getAimRay(ASE_TUNING.scanRangeMeters);
    const maxCosCone = Math.cos((ASE_TUNING.coneHalfAngleDeg * Math.PI) / 180);
    const autoCosCone = Math.cos((ASE_TUNING.autoScanConeHalfAngleDeg * Math.PI) / 180);

    let bestTarget: AseScanTarget | null = null;
    let bestDot = maxCosCone;
    let bestDist = Infinity;

    for (const target of this.targets) {
      if (target.scanned) continue;
      const tPos = target.mesh ? target.mesh.getAbsolutePosition() : toVector3(target.position);
      const toTarget = tPos.subtract(aimRay.origin);
      const dist = toTarget.length();
      const maxRange = Math.max(ASE_TUNING.scanRangeMeters, target.radius);
      if (dist > maxRange || dist < 0.15) continue;

      const dir = toTarget.scale(1 / dist);
      const dot = Vector3.Dot(aimRay.direction, dir);
      if (dot < maxCosCone) continue;

      // Verify target isn't fully behind a solid structural wall
      if (!this.hasScanLineOfSight(aimRay.origin, dir, dist, target)) continue;

      if (dot > bestDot || (Math.abs(dot - bestDot) < 0.02 && dist < bestDist)) {
        bestDot = dot;
        bestDist = dist;
        bestTarget = target;
      }
    }

    if (bestTarget) {
      const switchedTarget = this.currentTargetId !== bestTarget.id;
      if (switchedTarget) {
        this.currentTargetId = bestTarget.id;
        this.currentTargetLabel = bestTarget.label;
        this.progress = 0;
      }

      const canAutoScan = bestDot >= autoCosCone;
      const activelyScanning = isScanHeld || canAutoScan;
      this.scanning = activelyScanning;

      if (activelyScanning) {
        const duration = Math.max(0.4, bestTarget.scanDurationSec || 1.6);
        const rateMult = isScanHeld ? 1.0 : ASE_TUNING.autoScanRateMultiplier;
        this.progress = clamp(this.progress + (safeDt / duration) * rateMult, 0, 1);

        this.eventBus.emit('ase:scan_progress', {
          targetId: bestTarget.id,
          label: bestTarget.label,
          progress: this.progress,
        });

        this.tickAudioTimer += safeDt;
        if (this.tickAudioTimer >= 0.24) {
          this.tickAudioTimer = 0;
          this.eventBus.emit('audio:play', {
            id: 'ase_scan_tick',
            volume: 0.52,
            pitch: 0.85 + this.progress * 0.6,
          });
        }

        if (this.progress >= 1.0) {
          this.completeScan(bestTarget);
        }
      } else {
        this.progress = Math.max(0, this.progress - ASE_TUNING.progressDecayPerSec * safeDt);
      }
    } else {
      this.scanning = false;
      this.progress = Math.max(0, this.progress - ASE_TUNING.progressDecayPerSec * safeDt);
      if (this.progress <= 0.001) {
        this.currentTargetId = null;
        this.currentTargetLabel = null;
      }
    }
  }

  private hasScanLineOfSight(
    origin: Vector3,
    dir: Vector3,
    dist: number,
    target: AseScanTarget
  ): boolean {
    if (dist <= 1.2) return true;
    const ray = new Ray(origin, dir, dist - 0.55);
    const hit = this.scene.pickWithRay(ray, (mesh: AbstractMesh) => {
      if (!mesh.isEnabled() || !mesh.checkCollisions) return false;
      if (mesh.name === 'playerCollider' || mesh.renderingGroupId === 1) return false;
      if (target.mesh && mesh === target.mesh) return false;
      const meta = resolveMeshMetadata(mesh);
      if (meta.scannableId === target.id || meta.tag === 'pickup' || meta.tag === 'viewmodel') {
        return false;
      }
      return true;
    });
    return !hit?.hit;
  }

  private completeScan(target: AseScanTarget): void {
    target.scanned = true;
    this.scanning = false;
    this.progress = 0;
    this.currentTargetId = null;
    this.currentTargetLabel = null;

    const pos = target.mesh
      ? fromVector3(target.mesh.getAbsolutePosition())
      : { ...target.position };

    this.eventBus.emit('ase:scan_completed', {
      targetId: target.id,
      kind: target.kind,
      unlocksId: target.unlocksId,
      position: pos,
    });

    this.eventBus.emit('audio:play', {
      id: target.kind === 'trust_disk' ? 'pickup_disk' : 'ase_scan_complete',
      position: pos,
      volume: 0.95,
    });

    this.emitScanPulse(pos, 6.0);

    // Unlock any door tied to this ASE node
    for (const door of this.doors) {
      const matchesDoor =
        door.requiresAseId === target.id ||
        (target.unlocksId !== undefined && door.id === target.unlocksId);
      if (matchesDoor && door.locked) {
        door.locked = false;
        door.isOpen = true;
        door.open?.();
        this.eventBus.emit('door:state_changed', {
          doorId: door.id,
          locked: false,
          isOpen: true,
        });
        this.eventBus.emit('audio:play', {
          id: 'door_open',
          position: door.position,
          volume: 0.9,
        });
      }
    }

    // Collected Trust Data Disks hide their floating collectible mesh
    if (target.kind === 'trust_disk' && target.mesh) {
      target.mesh.setEnabled(false);
    }
  }

  private emitScanPulse(position: Vec3, radius: number): void {
    this.eventBus.emit('vfx:spawn', {
      type: 'ase_pulse',
      position,
      radius,
      color: '#38E4FF',
      intensity: 1.0,
      durationSec: 1.1,
    });
  }

  private updateHiddenTargetVisibility(playerPos?: Vector3): void {
    for (const target of this.targets) {
      if (!target.mesh || !target.hiddenUntilAse) continue;
      if (target.scanned) {
        if (target.kind === 'trust_disk') {
          target.mesh.setEnabled(false);
        }
        continue;
      }

      if (!this.active) {
        target.mesh.isVisible = false;
        continue;
      }

      if (playerPos) {
        const dist = Vector3.Distance(playerPos, target.mesh.getAbsolutePosition());
        target.mesh.isVisible = dist <= ASE_TUNING.revealAuraRadiusMeters;
      } else {
        target.mesh.isVisible = true;
      }
    }
  }

  public reset(): void {
    this.setActive(false, true);
    this.progress = 0;
    this.scanning = false;
    this.currentTargetId = null;
    this.currentTargetLabel = null;
    this.pulseTimer = 0;
    this.tickAudioTimer = 0;
    this.objectiveGuideCooldown = 0;

    for (const target of this.targets) {
      target.scanned = false;
      if (target.mesh) {
        target.mesh.setEnabled(true);
        target.mesh.isVisible = !target.hiddenUntilAse;
      }
    }
  }

  public dispose(): void {
    this.active = false;
    this.targets = [];
    this.doors = [];
  }
}
