import { EventBus } from '../core/EventBus';
import { DEFAULT_SETTINGS, SettingsConfig, Vec3, vec3 } from '../core/types';
import { DEFAULT_PLAYER_TUNING, PhysicsTuningConfig } from './PlayerTuning';

export interface CheckpointState {
  id: string;
  position: Vec3;
  rotationY: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Manages player health following *The Conduit* Mission 2 (Contagion) rules:
 * - Health packs restore HP (default: no automatic health regeneration).
 * - Optional health regeneration toggle via SettingsConfig.healthRegen.
 * - Low-health warning pulse tracking.
 * - Sole subscriber to 'combat:damage_player' and sole emitter of 'player:damaged'.
 * - Checkpoint tracking and death / respawn flow.
 */
export class PlayerHealth {
  private readonly eventBus: EventBus;
  private tuning: PhysicsTuningConfig;

  private health: number;
  private maxHealth: number;
  private dead = false;
  private regenEnabled: boolean = DEFAULT_SETTINGS.healthRegen;
  private timeSinceLastDamage = 999;
  private respawnInvulnTimer = 0;
  private lowHealthPulsePhase = 0;
  private regenEmitAccum = 0;

  private checkpoint: CheckpointState = {
    id: 'start',
    position: vec3(0, 0, 0),
    rotationY: 0,
  };

  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    eventBus: EventBus,
    tuning: PhysicsTuningConfig = DEFAULT_PLAYER_TUNING,
    initialSettings?: SettingsConfig
  ) {
    this.eventBus = eventBus;
    this.tuning = { ...tuning };
    this.maxHealth = this.tuning.maxHealth;
    this.health = this.maxHealth;

    if (initialSettings) {
      this.regenEnabled = initialSettings.healthRegen;
    }

    this.unsubscribers.push(
      this.eventBus.on('combat:damage_player', ({ amount, sourcePosition }) => {
        this.applyDamage(amount, sourcePosition);
      }),
      this.eventBus.on('pickup:collected', ({ type, amount }) => {
        if (type === 'health_small' || type === 'health_large') {
          this.heal(amount);
        }
      }),
      this.eventBus.on('settings:changed', ({ settings }) => {
        this.regenEnabled = settings.healthRegen;
      }),
      this.eventBus.on('mission:checkpoint', ({ checkpointId, position, rotationY }) => {
        this.checkpoint = {
          id: checkpointId,
          position: { ...position },
          rotationY,
        };
      })
    );
  }

  public applyTuning(tuning: PhysicsTuningConfig): void {
    const ratio = this.maxHealth > 0 ? this.health / this.maxHealth : 1;
    this.tuning = { ...tuning };
    this.maxHealth = Math.max(1, this.tuning.maxHealth);
    this.health = clamp(Math.round(ratio * this.maxHealth), 0, this.maxHealth);
  }

  public getHealth(): number {
    return Math.ceil(this.health);
  }

  public getExactHealth(): number {
    return this.health;
  }

  public getMaxHealth(): number {
    return this.maxHealth;
  }

  public isDead(): boolean {
    return this.dead;
  }

  public isLowHealth(): boolean {
    return !this.dead && this.health <= this.tuning.lowHealthThreshold;
  }

  public getLowHealthPulse(): number {
    if (!this.isLowHealth()) return 0;
    return 0.5 + 0.5 * Math.sin(this.lowHealthPulsePhase);
  }

  public getCheckpoint(): CheckpointState {
    return {
      id: this.checkpoint.id,
      position: { ...this.checkpoint.position },
      rotationY: this.checkpoint.rotationY,
    };
  }

  public setCheckpoint(id: string, position: Vec3, rotationY: number): void {
    this.checkpoint = { id, position: { ...position }, rotationY };
  }

  public applyDamage(amount: number, sourcePosition?: Vec3): void {
    if (this.dead) return;
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (this.respawnInvulnTimer > 0) return;

    const prevHealth = this.health;
    this.health = clamp(this.health - amount, 0, this.maxHealth);
    const actualDamage = prevHealth - this.health;
    if (actualDamage <= 0) return;

    this.timeSinceLastDamage = 0;

    this.eventBus.emit('player:damaged', {
      amount: actualDamage,
      sourcePosition,
      currentHealth: this.getHealth(),
      maxHealth: this.maxHealth,
    });

    if (sourcePosition) {
      this.eventBus.emit('hud:damage_indicator', {
        sourcePosition,
        intensity: clamp(actualDamage / 30, 0.28, 1.0),
      });
    }

    this.eventBus.emit('camera:shake', {
      intensity: clamp(actualDamage / 50, 0.12, 0.48),
      durationSec: 0.22,
    });

    if (this.health <= 0) {
      this.dead = true;
      this.eventBus.emit('audio:play', { id: 'player_death', volume: 1.0 });
      this.eventBus.emit('player:died', {});
    } else {
      this.eventBus.emit('audio:play', {
        id: 'player_hurt',
        volume: clamp(0.55 + actualDamage / 60, 0.55, 1.0),
      });
    }
  }

  public heal(amount: number, silent = false): number {
    if (this.dead) return 0;
    if (!Number.isFinite(amount) || amount <= 0) return 0;

    const prevHealth = this.health;
    this.health = clamp(this.health + amount, 0, this.maxHealth);
    const gained = this.health - prevHealth;
    if (gained <= 0) return 0;

    this.eventBus.emit('player:healed', {
      amount: gained,
      currentHealth: this.getHealth(),
      maxHealth: this.maxHealth,
    });

    if (!silent) {
      this.eventBus.emit('audio:play', { id: 'pickup_health', volume: 0.85 });
    }
    return gained;
  }

  public update(dt: number): void {
    const safeDt = clamp(dt, 0, 0.05);
    if (this.respawnInvulnTimer > 0) {
      this.respawnInvulnTimer = Math.max(0, this.respawnInvulnTimer - safeDt);
    }

    if (this.dead) return;

    this.timeSinceLastDamage += safeDt;

    if (this.isLowHealth()) {
      const urgency = 1 + (1 - this.health / Math.max(1, this.tuning.lowHealthThreshold));
      this.lowHealthPulsePhase += safeDt * 5.2 * urgency;
    } else {
      this.lowHealthPulsePhase = 0;
    }

    if (
      this.regenEnabled &&
      this.health < this.maxHealth &&
      this.timeSinceLastDamage >= this.tuning.healthRegenDelaySec
    ) {
      const prev = this.health;
      this.health = clamp(this.health + this.tuning.healthRegenPerSec * safeDt, 0, this.maxHealth);
      this.regenEmitAccum += this.health - prev;
      if (this.regenEmitAccum >= 2 || this.health >= this.maxHealth) {
        const amount = this.regenEmitAccum;
        this.regenEmitAccum = 0;
        this.eventBus.emit('player:healed', {
          amount,
          currentHealth: this.getHealth(),
          maxHealth: this.maxHealth,
        });
      }
    }
  }

  public reset(): void {
    this.health = this.maxHealth;
    this.dead = false;
    this.timeSinceLastDamage = 999;
    this.respawnInvulnTimer = this.tuning.respawnInvulnSec;
    this.lowHealthPulsePhase = 0;
    this.regenEmitAccum = 0;
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
  }
}
