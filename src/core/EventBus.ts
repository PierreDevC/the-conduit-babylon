import type {
  AseScanTarget,
  AudioEvent,
  EnemyArchetype,
  GamePhase,
  HitboxZone,
  HudSnapshot,
  MissionStats,
  MusicMood,
  ObjectiveState,
  PickupType,
  RadioMessage,
  SettingsConfig,
  TriggerZone,
  Vec3,
  VfxEvent,
  WeaponId,
} from './types';

export interface GameEventMap {
  // Lifecycle & Settings
  'game:phase_changed': { phase: GamePhase; previous: GamePhase };
  'game:start_requested': Record<string, never>;
  'game:restart_requested': Record<string, never>;
  'game:checkpoint_restart': Record<string, never>;
  'game:resume_requested': Record<string, never>;
  'game:pause_requested': Record<string, never>;
  'game:pointer_lock_changed': { locked: boolean };
  'settings:changed': {
    settings: SettingsConfig;
    changedKeys?: Array<keyof SettingsConfig>;
  };

  // Player
  'player:damaged': {
    amount: number;
    sourcePosition?: Vec3;
    currentHealth: number;
    maxHealth: number;
  };
  'player:healed': {
    amount: number;
    currentHealth: number;
    maxHealth: number;
  };
  'player:died': Record<string, never>;
  'player:respawned': { position: Vec3; rotationY: number };
  'player:zone_changed': { zoneId: string; zoneName: string };

  // Weapons & Gadgets
  'weapon:fired': {
    weaponId: WeaponId;
    origin: Vec3;
    direction: Vec3;
    hitPoint?: Vec3;
    ammoInMag: number;
  };
  'weapon:reloaded': {
    weaponId: WeaponId;
    ammoInMag: number;
    ammoReserve: number;
  };
  'weapon:switched': { weaponId: WeaponId };
  'weapon:melee': {
    origin: Vec3;
    direction: Vec3;
    hit: boolean;
    hitPoint?: Vec3;
  };
  'weapon:grenade_thrown': { origin: Vec3; velocity: Vec3 };

  // Combat
  'combat:damage_player': {
    amount: number;
    sourcePosition?: Vec3;
    source?: 'enemy' | 'bullet' | 'melee' | 'explosion' | 'hazard';
  };
  'combat:damage_enemy': {
    enemyId: string;
    damage: number;
    hitPoint: Vec3;
    hitNormal?: Vec3;
    hitboxZone: HitboxZone;
    isHeadshot: boolean;
    source: 'bullet' | 'melee' | 'grenade' | 'canister';
  };
  'combat:hit_confirmed': {
    isHeadshot: boolean;
    killed: boolean;
    damage: number;
    targetId: string;
  };
  'combat:enemy_killed': {
    enemyId: string;
    archetype: EnemyArchetype;
    position: Vec3;
    isHeadshot: boolean;
    waveId?: string;
  };
  'combat:canister_damaged': {
    canisterId: string;
    damage: number;
    hitPoint: Vec3;
  };
  'combat:explosion': {
    position: Vec3;
    radius: number;
    damage: number;
    source: 'grenade' | 'canister' | 'scripted';
    sourceId?: string;
  };

  // All-Seeing Eye (ASE)
  'ase:toggled': { active: boolean };
  'ase:scan_progress': { targetId: string; label: string; progress: number };
  'ase:scan_completed': {
    targetId: string;
    kind: AseScanTarget['kind'];
    unlocksId?: string;
    position: Vec3;
  };

  // World & Pickups
  'pickup:collected': {
    pickupId: string;
    type: PickupType;
    amount: number;
    weaponId?: WeaponId;
    position: Vec3;
  };
  'trigger:entered': {
    triggerId: string;
    zoneId: string;
    eventType: TriggerZone['eventType'];
    payload?: Record<string, unknown>;
  };
  'door:state_changed': {
    doorId: string;
    locked: boolean;
    isOpen: boolean;
  };

  // Mission & Narrative
  'mission:objective_updated': { objective: ObjectiveState };
  'mission:radio': { message: RadioMessage };
  'mission:checkpoint': {
    checkpointId: string;
    position: Vec3;
    rotationY: number;
  };
  'mission:completed': { stats: MissionStats };
  'mission:wave_spawn': { waveId: string; zoneId: string };

  // HUD
  'hud:snapshot': { snapshot: HudSnapshot };
  'hud:damage_indicator': { sourcePosition: Vec3; intensity: number };
  'hud:hitmarker': { isHeadshot: boolean; killed: boolean };
  'hud:interact_prompt': { text: string | null };

  // VFX, Audio & Camera
  'vfx:spawn': VfxEvent;
  'audio:play': AudioEvent;
  'audio:music_state': { mood: MusicMood };
  'camera:shake': { intensity: number; durationSec: number };
}

export type EventKey = keyof GameEventMap;
export type EventHandler<K extends EventKey> = (payload: GameEventMap[K]) => void;

export class EventBus {
  private listeners = new Map<EventKey, Set<EventHandler<EventKey>>>();

  public on<K extends EventKey>(event: K, handler: EventHandler<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler<EventKey>);
    return () => this.off(event, handler);
  }

  public once<K extends EventKey>(event: K, handler: EventHandler<K>): () => void {
    const wrapper: EventHandler<K> = (payload) => {
      this.off(event, wrapper);
      handler(payload);
    };
    return this.on(event, wrapper);
  }

  public off<K extends EventKey>(event: K, handler: EventHandler<K>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as EventHandler<EventKey>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  public emit<K extends EventKey>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    // Snapshot to tolerate handlers that subscribe/unsubscribe during dispatch.
    const snapshot = Array.from(set);
    for (const handler of snapshot) {
      handler(payload);
    }
  }

  public clear(event?: EventKey): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}
