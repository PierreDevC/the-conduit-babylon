import { Scene, Vector3 } from '@babylonjs/core';
import type { AssetRegistry } from '../core/AssetRegistry';
import type { EventBus } from '../core/EventBus';
import {
  createInitialStats,
  DoorDef,
  IMissionSubsystem,
  LevelData,
  MissionStats,
  ObjectiveState,
  RadarBlip,
  TriggerZone,
  Vec3,
} from '../core/types';
import type { EnemyManager } from '../enemies/EnemyManager';
import { Objectives } from './Objectives';
import { Pickups } from './Pickups';
import { CONTAGION_RADIO, RadioComms } from './RadioComms';

export type MissionBeat =
  | 'intro'
  | 'security_ambush'
  | 'ticket_hall'
  | 'concourse_battle'
  | 'rappel_ambush'
  | 'escalator_ambush'
  | 'metro_platform'
  | 'board_train'
  | 'climax_explosion'
  | 'completed';

export interface MissionDirectorOptions {
  scene: Scene;
  eventBus: EventBus;
  assets: AssetRegistry;
  level: LevelData;
  enemyManager: EnemyManager;
  getPlayerPosition: () => Vec3;
  getPlayerHealth?: () => number;
  getPlayerMaxHealth?: () => number;
  getStats?: () => MissionStats;
}

/**
 * Drives the full Mission 2: Contagion (Reagan National Airport → Metro) progression:
 * triggers, metal detector alarm ambush, multi-wave concourse & rappel encounters,
 * escalator ambush, Metro platform clear, boarding the forward Metro car, TPC explosion
 * climax, and Mission Complete summary emission.
 */
export class MissionDirector implements IMissionSubsystem {
  private readonly eventBus: EventBus;
  private readonly level: LevelData;
  private readonly enemyManager: EnemyManager;
  private readonly getPlayerPosition: () => Vec3;
  private readonly getStats?: () => MissionStats;

  public readonly objectives: Objectives;
  public readonly radio: RadioComms;
  public readonly pickups: Pickups;

  private beat: MissionBeat = 'intro';
  private currentZoneId: string;
  private currentZoneName: string;
  private started = false;

  // Wave & progression bookkeeping (one-shot guards prevent repeat emissions)
  private concourseWaveInitialCount = 0;
  private rappelTriggered = false;
  private securityCleared = false;
  private ticketCleared = false;
  private concourseCleared = false;
  private escalatorCleared = false;
  private alarmStrobeTimer = 0;
  private alarmStrobeRemaining = 0;
  private alarmPosition: Vec3 | null = null;
  private climaxTimer = 0;
  private climaxBlastFired = false;

  // ASE Trust Disks
  private readonly scannedDiskIds = new Set<string>();
  private readonly trustDiskTotal: number;

  // Fallback local stats if getStats isn't provided
  private fallbackStats: MissionStats;
  private doorInteractPrompt: string | null = null;
  private lockedDoorBeepCooldown = 0;

  // Initial door states snapshot for clean reset()
  private readonly initialDoorStates = new Map<string, { locked: boolean; isOpen: boolean; pos?: Vector3 }>();
  private readonly unsubscribers: Array<() => void> = [];

  constructor(options: MissionDirectorOptions) {
    this.eventBus = options.eventBus;
    this.level = options.level;
    this.enemyManager = options.enemyManager;
    this.getPlayerPosition = options.getPlayerPosition;
    this.getStats = options.getStats;

    this.objectives = new Objectives(options.scene, options.eventBus, options.assets);
    this.radio = new RadioComms(options.eventBus);
    this.pickups = new Pickups({
      scene: options.scene,
      eventBus: options.eventBus,
      assets: options.assets,
      level: options.level,
      getPlayerPosition: options.getPlayerPosition,
      getPlayerHealth: options.getPlayerHealth ?? (() => 100),
      getPlayerMaxHealth: options.getPlayerMaxHealth ?? (() => 100),
    });

    // Wire dynamic enemy loot drops directly into Pickups
    this.enemyManager.setDropHandler((drop) => this.pickups.spawnDrop(drop));

    this.trustDiskTotal = Math.max(
      1,
      this.level.aseTargets.filter((t) => t.kind === 'trust_disk').length ||
        this.level.pickups.filter((p) => p.type === 'trust_disk').length ||
        3
    );
    this.fallbackStats = createInitialStats(this.trustDiskTotal);

    const startZone = this.level.zones.find((z) => z.id === this.level.playerSpawn.zoneId);
    this.currentZoneId = startZone?.id ?? this.level.playerSpawn.zoneId ?? 'briefing_room';
    this.currentZoneName = startZone?.name ?? 'Reagan National Airport';

    for (const door of this.level.doors) {
      this.initialDoorStates.set(door.id, {
        locked: door.locked,
        isOpen: door.isOpen,
        pos: door.mesh ? door.mesh.position.clone() : undefined,
      });
    }

    this.bindEvents();
  }

  // --------------------------------------------------------------------------
  // EventBus Subscriptions
  // --------------------------------------------------------------------------

  private bindEvents(): void {
    this.unsubscribers.push(
      this.eventBus.on('game:phase_changed', ({ phase }) => {
        if (phase === 'playing' && !this.started) {
          this.beginMission();
        }
      })
    );

    this.unsubscribers.push(
      this.eventBus.on('ase:scan_completed', ({ targetId, kind, unlocksId }) => {
        if (kind === 'trust_disk' && !this.scannedDiskIds.has(targetId)) {
          this.scannedDiskIds.add(targetId);
          this.fallbackStats.trustDisksFound = this.scannedDiskIds.size;
          this.eventBus.emit('audio:play', { id: 'pickup_disk', volume: 0.9 });
          this.radio.enqueue(
            CONTAGION_RADIO.trustDiskFound(this.scannedDiskIds.size, this.trustDiskTotal)
          );
        }

        if (kind === 'door_lock' || kind === 'security_node') {
          let unlockedAny = false;
          for (const door of this.level.doors) {
            if (door.requiresAseId === targetId || (unlocksId && door.id === unlocksId)) {
              this.unlockAndOpenDoor(door);
              unlockedAny = true;
            }
          }
          if (unlockedAny) {
            this.eventBus.emit('audio:play', { id: 'ase_unlock', volume: 0.85 });
            this.radio.enqueue(CONTAGION_RADIO.aseDoorUnlocked);
          }
        }
      })
    );

    this.unsubscribers.push(
      this.eventBus.on('pickup:collected', ({ pickupId, type }) => {
        if (type === 'trust_disk' && !this.scannedDiskIds.has(pickupId)) {
          this.scannedDiskIds.add(pickupId);
          this.fallbackStats.trustDisksFound = this.scannedDiskIds.size;
          this.radio.enqueue(
            CONTAGION_RADIO.trustDiskFound(this.scannedDiskIds.size, this.trustDiskTotal)
          );
        }
      })
    );

    // Fallback stats tracking
    this.unsubscribers.push(
      this.eventBus.on('weapon:fired', () => {
        this.fallbackStats.shotsFired += 1;
      }),
      this.eventBus.on('combat:hit_confirmed', ({ isHeadshot }) => {
        this.fallbackStats.shotsHit += 1;
        if (isHeadshot) this.fallbackStats.headshots += 1;
      }),
      this.eventBus.on('combat:enemy_killed', () => {
        this.fallbackStats.enemiesKilled += 1;
      }),
      this.eventBus.on('player:damaged', ({ amount }) => {
        this.fallbackStats.damageTaken += amount;
      })
    );
  }

  // --------------------------------------------------------------------------
  // Mission Start & Beat Transitions
  // --------------------------------------------------------------------------

  public beginMission(): void {
    this.started = true;
    this.beat = 'intro';
    this.radio.playSequence(CONTAGION_RADIO.introSequence, 0.45);
    this.eventBus.emit('audio:music_state', { mood: 'ambient' });

    this.objectives.setObjective({
      id: 'obj_security',
      title: 'Proceed to Airport Security',
      description: 'Move through the checkpoint corridor toward the main terminal.',
      targetPosition: this.findZoneOrTriggerPoint('security_checkpoint', 'alarm'),
    });
  }

  private enterSecurityAmbush(triggerPos?: Vec3): void {
    if (this.beat !== 'intro') return;
    this.beat = 'security_ambush';

    // Metal detector alarm audio + strobe VFX
    const alarmPos = triggerPos ?? this.findZoneOrTriggerPoint('security_checkpoint', 'alarm');
    this.alarmPosition = alarmPos ?? null;
    this.alarmStrobeRemaining = 4.5;
    this.alarmStrobeTimer = 0;

    this.eventBus.emit('audio:play', {
      id: 'alarm_metal_detector',
      position: alarmPos,
      volume: 0.9,
    });
    this.eventBus.emit('audio:music_state', { mood: 'combat' });

    this.spawnEncounter(['wave_1', 'wave_security', 'security_wave'], 'security');

    this.radio.playUrgent(CONTAGION_RADIO.securityAmbush[0]);
    this.radio.enqueue(CONTAGION_RADIO.securityAmbush[1], 0.35);
    this.radio.enqueue(CONTAGION_RADIO.paBaggage, 3.0);

    this.objectives.setObjective({
      id: 'obj_clear_security',
      title: 'Eliminate Hostile Agents',
      description: 'Defend yourself against compromised Trust agents at the security checkpoint.',
      targetPosition: this.findZoneCenter('security_checkpoint'),
    });
  }

  private enterTicketHall(): void {
    if (this.isBeatAtLeast('ticket_hall')) return;
    this.beat = 'ticket_hall';

    this.saveCheckpoint('checkpoint_ticket', 'ticket');
    this.unlockDoorsInZone('security');

    const spawned = this.spawnEncounter(['wave_2', 'wave_ticket', 'ticket_wave'], 'ticket');
    this.radio.enqueue(CONTAGION_RADIO.ticketHall, 0.3);
    this.radio.enqueue(CONTAGION_RADIO.ticketHallFollowup, 0.35);

    this.objectives.setObjective({
      id: 'obj_ticket_hall',
      title: 'Push Through Ticket Concourse',
      description:
        spawned > 0
          ? 'Eliminate Trust agents in the Aero-Evac ticketing hall.'
          : 'Advance through the ticket hall into the main concourse.',
      targetPosition: this.findZoneCenter('ticket_hall') ?? this.findZoneCenter('main_concourse'),
    });
  }

  private enterMainConcourse(): void {
    if (this.isBeatAtLeast('concourse_battle')) return;
    this.beat = 'concourse_battle';

    this.saveCheckpoint('checkpoint_concourse', 'concourse');
    this.unlockDoorsInZone('ticket');

    // Spawn Wave 3A (ground agents + balcony snipers; hold rappel commandos for mid-concourse trigger)
    let spawned = this.enemyManager.spawnWave('wave_3a').length;
    if (spawned === 0) spawned = this.enemyManager.spawnWave('wave_concourse_1').length;
    if (spawned === 0) spawned = this.enemyManager.spawnZone('concourse', false).length;
    this.concourseWaveInitialCount = spawned;

    this.eventBus.emit('audio:music_state', { mood: 'combat' });
    this.radio.playUrgent(CONTAGION_RADIO.concourseSnipers);
    this.radio.enqueue(CONTAGION_RADIO.paPackages, 4.5);

    this.objectives.setObjective({
      id: 'obj_main_concourse',
      title: 'Clear Main Terminal Concourse',
      description: 'Neutralize balcony snipers and Trust operatives across the main concourse.',
      targetPosition: this.findZoneCenter('main_concourse'),
    });
  }

  private triggerRappelAmbush(): void {
    if (this.rappelTriggered) return;
    this.rappelTriggered = true;
    this.beat = 'rappel_ambush';

    let spawned = this.enemyManager.spawnWave('wave_3b').length;
    if (spawned === 0) spawned = this.enemyManager.spawnWave('wave_rappel').length;
    if (spawned === 0) spawned = this.enemyManager.spawnRappelByZone('concourse', 'wave_3b').length;

    if (spawned > 0) {
      this.eventBus.emit('audio:music_state', { mood: 'intense' });
      this.radio.playUrgent(CONTAGION_RADIO.rappelAmbush);
      this.objectives.setObjective({
        id: 'obj_rappel_ambush',
        title: 'Survive the Rappel Ambush',
        description: 'Eliminate the rappelling Trust commandos and secure the escalator gate.',
        targetPosition: this.findZoneCenter('main_concourse'),
      });
    }
  }

  private enterEscalatorCorridor(): void {
    if (this.isBeatAtLeast('escalator_ambush')) return;
    this.beat = 'escalator_ambush';

    this.saveCheckpoint('checkpoint_escalator', 'escalator');
    this.unlockDoorsInZone('concourse');

    this.spawnEncounter(['wave_4', 'wave_escalator', 'escalator_wave'], 'escalator');
    this.eventBus.emit('audio:music_state', { mood: 'combat' });
    this.radio.enqueue(CONTAGION_RADIO.escalatorWarning, 0.2);

    this.objectives.setObjective({
      id: 'obj_escalator',
      title: 'Descend to the Metro Station',
      description: 'Fight down the escalator corridor toward the underground Metro terminal.',
      targetPosition: this.findZoneCenter('metro_station') ?? this.findZoneCenter('escalator_corridor'),
    });
  }

  private enterMetroPlatform(): void {
    if (this.isBeatAtLeast('metro_platform')) return;
    this.beat = 'metro_platform';

    this.saveCheckpoint('checkpoint_metro', 'metro');
    this.unlockDoorsInZone('escalator');

    this.spawnEncounter(['wave_5', 'wave_metro', 'metro_wave'], 'metro');
    this.eventBus.emit('audio:music_state', { mood: 'intense' });
    this.radio.playUrgent(CONTAGION_RADIO.metroArrival);

    this.objectives.setObjective({
      id: 'obj_metro_platform',
      title: 'Secure the Metro Platform',
      description: 'Eliminate remaining Trust forces guarding the waiting Metro train.',
      targetPosition: this.findZoneCenter('metro_station') ?? this.level.metroExit.boardingPoint,
    });
  }

  private enterBoardTrainPhase(): void {
    if (this.isBeatAtLeast('board_train')) return;
    this.beat = 'board_train';

    this.unlockDoorsInZone('metro_station');
    this.radio.playUrgent(CONTAGION_RADIO.metroBoardNow);
    this.eventBus.emit('audio:play', {
      id: 'subway_door',
      position: this.level.metroExit.boardingPoint,
      volume: 0.85,
    });
    this.eventBus.emit('audio:play', {
      id: 'metro_horn',
      position: this.level.metroExit.boardingPoint,
      volume: 0.85,
    });

    this.objectives.setObjective({
      id: 'obj_board_train',
      title: 'Board the Forward Metro Car',
      description: 'Step aboard the forward subway car to pursue Prometheus.',
      targetPosition: this.level.metroExit.boardingPoint,
    });
  }

  private beginClimaxExplosion(): void {
    if (this.isBeatAtLeast('climax_explosion')) return;
    this.beat = 'climax_explosion';
    this.climaxTimer = 0;
    this.climaxBlastFired = false;

    this.objectives.completeCurrent();
    this.eventBus.emit('audio:play', {
      id: 'metro_horn',
      position: this.level.metroExit.boardingPoint,
      volume: 0.95,
    });
    this.radio.playUrgent(CONTAGION_RADIO.trainExplosionWarning);
    this.eventBus.emit('camera:shake', { intensity: 0.16, durationSec: 1.5 });
  }

  private finishMission(): void {
    if (this.beat === 'completed') return;
    this.beat = 'completed';

    this.radio.playUrgent(CONTAGION_RADIO.missionDebrief);
    const finalStats = this.getStats ? { ...this.getStats() } : { ...this.fallbackStats };
    finalStats.trustDisksFound = Math.max(finalStats.trustDisksFound, this.scannedDiskIds.size);
    finalStats.trustDisksTotal = this.trustDiskTotal;

    this.eventBus.emit('mission:completed', { stats: finalStats });
  }

  // --------------------------------------------------------------------------
  // Frame Update
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    if (!this.started) {
      this.beginMission();
    }

    this.fallbackStats.elapsedSeconds += dt;
    const playerPos = this.getPlayerPosition();

    this.radio.update(dt);
    this.objectives.update(dt, playerPos);
    this.pickups.update(dt);

    this.updateZoneTracking(playerPos);
    this.updateTriggerZones(playerPos);
    this.updateDoors(playerPos, dt);
    this.updateAlarmStrobe(dt);
    this.updateBeatProgression(playerPos, dt);
  }

  private updateZoneTracking(playerPos: Vec3): void {
    for (const zone of this.level.zones) {
      if (this.pointInBounds(playerPos, zone.min, zone.max)) {
        if (zone.id !== this.currentZoneId) {
          this.currentZoneId = zone.id;
          this.currentZoneName = zone.name;
          this.eventBus.emit('player:zone_changed', {
            zoneId: zone.id,
            zoneName: zone.name,
          });
          this.onZoneEntered(zone.id);
        }
        break;
      }
    }
  }

  private onZoneEntered(zoneId: string): void {
    const lower = zoneId.toLowerCase();
    if (lower.includes('security')) {
      this.enterSecurityAmbush();
    } else if (lower.includes('ticket')) {
      this.enterTicketHall();
    } else if (lower.includes('concourse')) {
      this.enterMainConcourse();
    } else if (lower.includes('escalator')) {
      this.enterEscalatorCorridor();
    } else if (lower.includes('metro')) {
      this.enterMetroPlatform();
    }
  }

  private updateTriggerZones(playerPos: Vec3): void {
    for (const tz of this.level.triggerZones) {
      if (tz.once && tz.triggered) continue;
      if (!this.pointInTrigger(playerPos, tz)) continue;

      tz.triggered = true;
      this.eventBus.emit('trigger:entered', {
        triggerId: tz.id,
        zoneId: tz.zoneId,
        eventType: tz.eventType,
        payload: tz.payload,
      });

      this.handleTrigger(tz);
    }
  }

  private handleTrigger(tz: TriggerZone): void {
    const idLower = tz.id.toLowerCase();
    const zoneLower = tz.zoneId.toLowerCase();
    const wavePayload = typeof tz.payload?.waveId === 'string' ? tz.payload.waveId : undefined;

    if (tz.eventType === 'alarm' || idLower.includes('metal_detector') || idLower.includes('security_alarm')) {
      this.enterSecurityAmbush(tz.center);
      return;
    }

    if (tz.eventType === 'metro_exit' || idLower.includes('metro_exit') || idLower.includes('train_board')) {
      if (this.beat === 'board_train' || this.enemyManager.getRemainingInZone('metro_station') === 0) {
        this.beginClimaxExplosion();
      }
      return;
    }

    if (
      idLower.includes('rappel') ||
      wavePayload === 'wave_3b' ||
      wavePayload === 'wave_rappel'
    ) {
      this.enterMainConcourse();
      this.triggerRappelAmbush();
      return;
    }

    if (tz.eventType === 'checkpoint') {
      this.saveCheckpoint(tz.id, tz.zoneId);
    }

    if (tz.eventType === 'wave_spawn' && wavePayload) {
      this.eventBus.emit('mission:wave_spawn', {
        waveId: wavePayload,
        zoneId: tz.zoneId,
      });
    }

    // Semantic fallback routing based on trigger zone
    if (zoneLower.includes('security')) {
      this.enterSecurityAmbush(tz.center);
    } else if (zoneLower.includes('ticket')) {
      this.enterTicketHall();
    } else if (zoneLower.includes('concourse')) {
      if (this.beat === 'concourse_battle' && (idLower.includes('mid') || idLower.includes('rappel'))) {
        this.triggerRappelAmbush();
      } else {
        this.enterMainConcourse();
      }
    } else if (zoneLower.includes('escalator')) {
      this.enterEscalatorCorridor();
    } else if (zoneLower.includes('metro')) {
      this.enterMetroPlatform();
    }
  }

  private updateBeatProgression(playerPos: Vec3, dt: number): void {
    switch (this.beat) {
      case 'security_ambush': {
        if (!this.securityCleared && this.enemyManager.getRemainingInZone('security') === 0) {
          this.securityCleared = true;
          this.unlockDoorsInZone('security');
          this.objectives.setObjective({
            id: 'obj_proceed_ticket',
            title: 'Advance to Ticket Hall',
            description: 'Security checkpoint cleared. Proceed into the ticketing concourse.',
            targetPosition:
              this.findZoneCenter('ticket') ?? this.findZoneCenter('concourse'),
          });
          // Automatically unlock Ticket Hall beat if no separate ticket hall zone exists
          if (!this.level.zones.some((z) => z.id.toLowerCase().includes('ticket'))) {
            this.beat = 'ticket_hall';
            this.ticketCleared = true;
          }
        }
        break;
      }

      case 'ticket_hall': {
        if (!this.ticketCleared && this.enemyManager.getRemainingInZone('ticket') === 0) {
          this.ticketCleared = true;
          this.unlockDoorsInZone('ticket');
          this.objectives.setObjective({
            id: 'obj_enter_concourse',
            title: 'Enter Main Terminal Concourse',
            description: 'Move into the main concourse hall.',
            targetPosition: this.findZoneCenter('concourse'),
          });
        }
        break;
      }

      case 'concourse_battle': {
        const remaining = this.enemyManager.getRemainingInZone('concourse');
        // Trigger Rappel Ambush once >= 50% of Wave 3A is eliminated
        if (
          !this.rappelTriggered &&
          this.concourseWaveInitialCount > 0 &&
          remaining <= Math.floor(this.concourseWaveInitialCount * 0.5)
        ) {
          this.triggerRappelAmbush();
        } else if (remaining === 0) {
          // If there were no rappel spawns in level, still advance cleanly
          this.triggerRappelAmbush();
          if (this.enemyManager.getRemainingInZone('concourse') === 0) {
            this.onConcourseCleared();
          }
        }
        break;
      }

      case 'rappel_ambush': {
        if (!this.concourseCleared && this.enemyManager.getRemainingInZone('concourse') === 0) {
          this.onConcourseCleared();
        }
        break;
      }

      case 'escalator_ambush': {
        if (!this.escalatorCleared && this.enemyManager.getRemainingInZone('escalator') === 0) {
          this.escalatorCleared = true;
          this.unlockDoorsInZone('escalator');
          this.objectives.setObjective({
            id: 'obj_enter_metro',
            title: 'Enter Underground Metro Station',
            description: 'Proceed down to the Reagan National Metro platform.',
            targetPosition:
              this.findZoneCenter('metro') ?? this.level.metroExit.boardingPoint,
          });
        }
        break;
      }

      case 'metro_platform': {
        const remaining = this.enemyManager.getRemainingInZone('metro');
        if (remaining === 0) {
          this.enterBoardTrainPhase();
        }
        break;
      }

      case 'board_train': {
        if (this.pointInMetroExit(playerPos)) {
          this.beginClimaxExplosion();
        }
        break;
      }

      case 'climax_explosion': {
        this.climaxTimer += dt;
        if (!this.climaxBlastFired && this.climaxTimer >= 1.65) {
          this.climaxBlastFired = true;
          const blastPos = this.level.metroExit.boardingPoint;
          this.eventBus.emit('audio:play', {
            id: 'subway_crash',
            position: blastPos,
            volume: 1.0,
          });
          this.eventBus.emit('audio:play', {
            id: 'explosion_canister',
            position: blastPos,
            volume: 0.9,
          });
          this.eventBus.emit('vfx:spawn', {
            type: 'explosion',
            position: { x: blastPos.x, y: blastPos.y + 1.2, z: blastPos.z },
            radius: 14,
            intensity: 2.2,
            color: '#66F0FF',
          });
          this.eventBus.emit('camera:shake', { intensity: 0.75, durationSec: 1.1 });
        }

        if (this.climaxTimer >= 3.2) {
          this.finishMission();
        }
        break;
      }

      default:
        break;
    }
  }

  private onConcourseCleared(): void {
    if (this.concourseCleared) return;
    this.concourseCleared = true;
    this.unlockDoorsInZone('concourse');
    this.radio.playUrgent(CONTAGION_RADIO.concourseClear);
    this.eventBus.emit('audio:music_state', { mood: 'ambient' });
    this.objectives.setObjective({
      id: 'obj_to_escalators',
      title: 'Descend to the Metro Station',
      description: 'Escalator security gate unlocked. Pursue Prometheus underground.',
      targetPosition:
        this.findZoneCenter('escalator') ?? this.findZoneCenter('metro'),
    });
  }

  private updateAlarmStrobe(dt: number): void {
    if (this.alarmStrobeRemaining <= 0 || !this.alarmPosition) return;
    this.alarmStrobeRemaining -= dt;
    this.alarmStrobeTimer -= dt;
    if (this.alarmStrobeTimer <= 0) {
      this.alarmStrobeTimer = 0.35;
      this.eventBus.emit('vfx:spawn', {
        type: 'spark_burst',
        position: {
          x: this.alarmPosition.x,
          y: this.alarmPosition.y + 2.3,
          z: this.alarmPosition.z,
        },
        color: '#FF2A2A',
        intensity: 1.2,
      });
    }
  }

  private updateDoors(playerPos: Vec3, dt: number): void {
    this.doorInteractPrompt = null;
    if (this.lockedDoorBeepCooldown > 0) {
      this.lockedDoorBeepCooldown = Math.max(0, this.lockedDoorBeepCooldown - dt);
    }

    for (const door of this.level.doors) {
      const dist = Math.hypot(
        playerPos.x - door.position.x,
        playerPos.z - door.position.z
      );

      if (door.locked) {
        if (dist < 3.2) {
          this.doorInteractPrompt = door.requiresAseId
            ? 'LOCKED: Scan Security Node with ASE [E] or eliminate hostiles'
            : 'LOCKED: Eliminate hostiles to open security door';
          if (dist < 2.2 && this.lockedDoorBeepCooldown <= 0) {
            this.lockedDoorBeepCooldown = 2.5;
            this.eventBus.emit('audio:play', {
              id: 'door_locked',
              position: door.position,
              volume: 0.7,
            });
          }
        }
        continue;
      }

      // Auto-open unlocked doors when player approaches within 4.5m
      if (!door.isOpen && dist < 4.5) {
        this.openDoor(door);
      }

      // Smooth slide animation for doors that use openOffset rather than custom open()
      if (door.isOpen && door.mesh && door.openOffset) {
        const orig = this.initialDoorStates.get(door.id)?.pos;
        if (orig) {
          const targetX = orig.x + door.openOffset.x;
          const targetY = orig.y + door.openOffset.y;
          const targetZ = orig.z + door.openOffset.z;
          const lerp = Math.min(1, dt * 4.5);
          door.mesh.position.x += (targetX - door.mesh.position.x) * lerp;
          door.mesh.position.y += (targetY - door.mesh.position.y) * lerp;
          door.mesh.position.z += (targetZ - door.mesh.position.z) * lerp;
        }
      }
    }
  }

  private unlockDoorsInZone(zoneNeedle: string): void {
    const lower = zoneNeedle.toLowerCase();
    for (const door of this.level.doors) {
      const doorZone = door.zoneId.toLowerCase();
      if ((doorZone === lower || doorZone.includes(lower) || lower.includes(doorZone)) && door.locked) {
        this.unlockAndOpenDoor(door);
      }
    }
  }

  private unlockAndOpenDoor(door: DoorDef): void {
    door.locked = false;
    this.openDoor(door);
  }

  private openDoor(door: DoorDef): void {
    if (door.isOpen) return;
    door.isOpen = true;
    door.open?.();
    if (door.mesh && !door.openOffset) {
      // Fallback if level-builder didn't supply open() or openOffset
      door.mesh.checkCollisions = false;
      door.mesh.isVisible = false;
    }
    this.eventBus.emit('door:state_changed', {
      doorId: door.id,
      locked: door.locked,
      isOpen: true,
    });
    this.eventBus.emit('audio:play', {
      id: 'door_open',
      position: door.position,
      volume: 0.75,
    });
  }

  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------

  private spawnEncounter(candidateWaves: string[], fallbackZoneId: string): number {
    for (const waveId of candidateWaves) {
      const count = this.enemyManager.spawnWave(waveId).length;
      if (count > 0) return count;
    }
    return this.enemyManager.spawnZone(fallbackZoneId, true).length;
  }

  private saveCheckpoint(checkpointId: string, zoneId: string): void {
    const cp =
      this.level.checkpoints.find((c) => c.id === checkpointId || c.zoneId === zoneId) ??
      null;
    if (cp) {
      this.eventBus.emit('mission:checkpoint', {
        checkpointId: cp.id,
        position: { ...cp.position },
        rotationY: cp.rotationY,
      });
    } else {
      const pos = this.getPlayerPosition();
      this.eventBus.emit('mission:checkpoint', {
        checkpointId,
        position: { ...pos },
        rotationY: 0,
      });
    }
    this.eventBus.emit('audio:play', {
      id: 'checkpoint',
      volume: 0.7,
    });
  }

  private isBeatAtLeast(target: MissionBeat): boolean {
    const order: MissionBeat[] = [
      'intro',
      'security_ambush',
      'ticket_hall',
      'concourse_battle',
      'rappel_ambush',
      'escalator_ambush',
      'metro_platform',
      'board_train',
      'climax_explosion',
      'completed',
    ];
    return order.indexOf(this.beat) >= order.indexOf(target);
  }

  private pointInBounds(p: Vec3, min: Vec3, max: Vec3): boolean {
    return (
      p.x >= min.x &&
      p.x <= max.x &&
      p.y >= min.y - 1.5 &&
      p.y <= max.y + 1.5 &&
      p.z >= min.z &&
      p.z <= max.z
    );
  }

  private pointInTrigger(p: Vec3, tz: TriggerZone): boolean {
    const hx = tz.size.x * 0.5;
    const hy = Math.max(tz.size.y * 0.5, 2.5);
    const hz = tz.size.z * 0.5;
    return (
      Math.abs(p.x - tz.center.x) <= hx &&
      Math.abs(p.y - tz.center.y) <= hy &&
      Math.abs(p.z - tz.center.z) <= hz
    );
  }

  private pointInMetroExit(p: Vec3): boolean {
    const { triggerCenter, triggerSize } = this.level.metroExit;
    return (
      Math.abs(p.x - triggerCenter.x) <= triggerSize.x * 0.5 &&
      Math.abs(p.y - triggerCenter.y) <= Math.max(triggerSize.y * 0.5, 2.5) &&
      Math.abs(p.z - triggerCenter.z) <= triggerSize.z * 0.5
    );
  }

  private findZoneCenter(zoneIdNeedle: string): Vec3 | undefined {
    const lower = zoneIdNeedle.toLowerCase();
    const zone = this.level.zones.find(
      (z) => z.id.toLowerCase() === lower || z.id.toLowerCase().includes(lower)
    );
    if (!zone) return undefined;
    return {
      x: (zone.min.x + zone.max.x) * 0.5,
      y: zone.min.y,
      z: (zone.min.z + zone.max.z) * 0.5,
    };
  }

  private findZoneOrTriggerPoint(zoneIdNeedle: string, eventType?: TriggerZone['eventType']): Vec3 | undefined {
    if (eventType) {
      const tz = this.level.triggerZones.find(
        (t) => t.eventType === eventType || t.zoneId.toLowerCase().includes(zoneIdNeedle)
      );
      if (tz) return { ...tz.center };
    }
    return this.findZoneCenter(zoneIdNeedle);
  }

  // --------------------------------------------------------------------------
  // IMissionSubsystem Contract
  // --------------------------------------------------------------------------

  public getCurrentObjective(): ObjectiveState | null {
    return this.objectives.getCurrentObjective();
  }

  public getZoneName(): string {
    return this.currentZoneName;
  }

  public getTrustDisksProgress(): { found: number; total: number } {
    return {
      found: this.scannedDiskIds.size,
      total: this.trustDiskTotal,
    };
  }

  public getInteractPrompt(): string | null {
    return this.pickups.getInteractPrompt() ?? this.doorInteractPrompt;
  }

  public getRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];

    const objBlip = this.objectives.getRadarBlip();
    if (objBlip) blips.push(objBlip);

    // Active explosive barrels as hazard blips on radar
    const playerPos = this.getPlayerPosition();
    for (const barrel of this.level.explosiveBarrels) {
      if (barrel.detonated) continue;
      const dist = Math.hypot(
        playerPos.x - barrel.position.x,
        playerPos.z - barrel.position.z
      );
      if (dist <= 30) {
        blips.push({
          id: barrel.id,
          kind: 'hazard',
          position: { ...barrel.position },
        });
      }
    }

    blips.push(...this.pickups.getRadarBlips());
    return blips;
  }

  public getCurrentBeat(): MissionBeat {
    return this.beat;
  }

  // --------------------------------------------------------------------------
  // Reset & Dispose
  // --------------------------------------------------------------------------

  public reset(): void {
    this.beat = 'intro';
    this.started = false;
    this.concourseWaveInitialCount = 0;
    this.rappelTriggered = false;
    this.securityCleared = false;
    this.ticketCleared = false;
    this.concourseCleared = false;
    this.escalatorCleared = false;
    this.alarmStrobeRemaining = 0;
    this.alarmPosition = null;
    this.climaxTimer = 0;
    this.climaxBlastFired = false;
    this.doorInteractPrompt = null;
    this.lockedDoorBeepCooldown = 0;
    this.scannedDiskIds.clear();
    this.fallbackStats = createInitialStats(this.trustDiskTotal);

    for (const tz of this.level.triggerZones) {
      tz.triggered = false;
    }

    for (const door of this.level.doors) {
      const snap = this.initialDoorStates.get(door.id);
      if (snap) {
        door.locked = snap.locked;
        door.isOpen = snap.isOpen;
        if (door.mesh && snap.pos) {
          door.mesh.position.copyFrom(snap.pos);
          door.mesh.isVisible = true;
          door.mesh.checkCollisions = !snap.isOpen;
        }
        if (!snap.isOpen) {
          door.close?.();
        }
      }
    }

    const startZone = this.level.zones.find((z) => z.id === this.level.playerSpawn.zoneId);
    this.currentZoneId = startZone?.id ?? this.level.playerSpawn.zoneId ?? 'briefing_room';
    this.currentZoneName = startZone?.name ?? 'Reagan National Airport';

    this.radio.reset();
    this.objectives.reset();
    this.pickups.reset();
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.objectives.dispose();
    this.pickups.dispose();
    this.radio.reset();
  }
}
