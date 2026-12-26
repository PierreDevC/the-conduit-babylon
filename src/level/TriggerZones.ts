import {
  AseScanTarget,
  CoverNode,
  PatrolWaypoint,
  PickupSpawn,
  SpawnPoint,
  TriggerZone,
  ZoneBounds,
} from '../core/types';

export interface LevelMetadataBundle {
  zones: ZoneBounds[];
  playerSpawn: SpawnPoint;
  checkpoints: SpawnPoint[];
  enemySpawns: SpawnPoint[];
  coverNodes: CoverNode[];
  patrolWaypoints: PatrolWaypoint[];
  triggerZones: TriggerZone[];
  pickups: PickupSpawn[];
  aseTargets: AseScanTarget[];
}

/**
 * Authoritative spatial gameplay metadata for Mission 2: Contagion
 * (Reagan National Airport → Escalator Descent → Underground DC Metro Station).
 *
 * Every coordinate is strictly validated against the 6 architectural zones:
 * - Zone 1 briefing_room:        X[-10..10],   Y[0],      Z[-8..14]
 * - Zone 2 security_checkpoint:  X[-9.5..9.5], Y[0],      Z[14..38] (hallway X[-3.2..3.2] Z[14..24])
 * - Zone 3 ticket_hall:          X[-11..11],   Y[0],      Z[38..64]
 * - Zone 4 main_concourse:       X[-19..19],   Y[0/5.2],  Z[64..122]
 * - Zone 5 escalator_corridor:   X[-6.5..6.5], Y[0..-7],  Z[122..156]
 * - Zone 6 metro_station:        X[-10.5..3.7] platform Y[-7], train X[5.35], Z[156..204]
 */
export function buildLevelMetadata(): LevelMetadataBundle {
  const zones: ZoneBounds[] = [
    {
      id: 'briefing_room',
      name: 'Arrival & Check-In Lobby',
      min: { x: -10.5, y: -0.5, z: -8.5 },
      max: { x: 10.5, y: 7.5, z: 14.0 },
      ambientColor: '#2B3540',
    },
    {
      id: 'security_checkpoint',
      name: 'Terminal Security Checkpoint',
      min: { x: -10.0, y: -0.5, z: 14.0 },
      max: { x: 10.0, y: 6.0, z: 38.0 },
      ambientColor: '#24303B',
    },
    {
      id: 'ticket_hall',
      name: 'Panoramic Concourse & Ticketing',
      min: { x: -11.5, y: -0.5, z: 38.0 },
      max: { x: 11.5, y: 7.2, z: 64.0 },
      ambientColor: '#3A3A36',
    },
    {
      id: 'main_concourse',
      name: 'Reagan National — Grand Concourse',
      min: { x: -19.5, y: -0.5, z: 64.0 },
      max: { x: 19.5, y: 15.5, z: 122.0 },
      ambientColor: '#2E3944',
    },
    {
      id: 'escalator_corridor',
      name: 'Metro Escalator Descent',
      min: { x: -7.0, y: -7.5, z: 122.0 },
      max: { x: 7.0, y: 5.5, z: 156.0 },
      ambientColor: '#1E2C3A',
    },
    {
      id: 'metro_station',
      name: 'Underground D.C. Metro Station',
      min: { x: -12.0, y: -8.5, z: 156.0 },
      max: { x: 12.0, y: 4.0, z: 204.0 },
      ambientColor: '#332C26',
    },
  ];

  const playerSpawn: SpawnPoint = {
    id: 'start',
    position: { x: 0, y: 0, z: -4.5 },
    rotationY: 0,
    zoneId: 'briefing_room',
    kind: 'player',
  };

  const checkpoints: SpawnPoint[] = [
    {
      id: 'start',
      position: { x: 0, y: 0, z: -4.5 },
      rotationY: 0,
      zoneId: 'briefing_room',
      kind: 'checkpoint',
    },
    {
      id: 'checkpoint_ticket',
      position: { x: 0, y: 0, z: 40.5 },
      rotationY: 0,
      zoneId: 'ticket_hall',
      kind: 'checkpoint',
    },
    {
      id: 'checkpoint_concourse',
      position: { x: 0, y: 0, z: 67.0 },
      rotationY: 0,
      zoneId: 'main_concourse',
      kind: 'checkpoint',
    },
    {
      id: 'checkpoint_escalator',
      position: { x: 0, y: 0, z: 124.5 },
      rotationY: 0,
      zoneId: 'escalator_corridor',
      kind: 'checkpoint',
    },
    {
      id: 'checkpoint_metro',
      position: { x: -2.5, y: -7.0, z: 159.5 },
      rotationY: 0,
      zoneId: 'metro_station',
      kind: 'checkpoint',
    },
  ];

  // --------------------------------------------------------------------------
  // Enemy Spawn Points (Waves 1, 2, 3A, 3B Rappel, 4, 5)
  // --------------------------------------------------------------------------
  const enemySpawns: SpawnPoint[] = [
    // Wave 1: Security Checkpoint Ambush (4 Trust operatives)
    {
      id: 'spawn_sec_1',
      position: { x: -4.6, y: 0, z: 33.8 },
      rotationY: Math.PI,
      zoneId: 'security_checkpoint',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_1',
      coverNodeId: 'cover_sec_1',
    },
    {
      id: 'spawn_sec_2',
      position: { x: 4.6, y: 0, z: 34.2 },
      rotationY: Math.PI,
      zoneId: 'security_checkpoint',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_1',
      coverNodeId: 'cover_sec_2',
    },
    {
      id: 'spawn_sec_3',
      position: { x: -1.4, y: 0, z: 35.8 },
      rotationY: Math.PI,
      zoneId: 'security_checkpoint',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_1',
      coverNodeId: 'cover_sec_3',
    },
    {
      id: 'spawn_sec_4',
      position: { x: 2.2, y: 0, z: 36.0 },
      rotationY: Math.PI,
      zoneId: 'security_checkpoint',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_1',
    },

    // Wave 2: Ticket Hall / Checkerboard Panoramic Concourse (4 operatives)
    {
      id: 'spawn_ticket_1',
      position: { x: -5.2, y: 0, z: 50.5 },
      rotationY: Math.PI,
      zoneId: 'ticket_hall',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_2',
      coverNodeId: 'cover_ticket_1',
    },
    {
      id: 'spawn_ticket_2',
      position: { x: 5.5, y: 0, z: 53.0 },
      rotationY: Math.PI,
      zoneId: 'ticket_hall',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_2',
      coverNodeId: 'cover_ticket_2',
    },
    {
      id: 'spawn_ticket_3',
      position: { x: -2.0, y: 0, z: 58.0 },
      rotationY: Math.PI,
      zoneId: 'ticket_hall',
      kind: 'enemy',
      enemyType: 'trust_heavy',
      waveId: 'wave_2',
      coverNodeId: 'cover_ticket_3',
    },
    {
      id: 'spawn_ticket_4',
      position: { x: 3.4, y: 0, z: 59.5 },
      rotationY: Math.PI,
      zoneId: 'ticket_hall',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_2',
    },

    // Wave 3A: Main Grand Concourse — Ground Assault + Elevated Balcony Snipers
    {
      id: 'spawn_conc_sniper_w',
      position: { x: -14.8, y: 5.2, z: 86.0 },
      rotationY: Math.PI * 0.55,
      zoneId: 'main_concourse',
      kind: 'sniper',
      enemyType: 'balcony_sniper',
      waveId: 'wave_3a',
    },
    {
      id: 'spawn_conc_sniper_n',
      position: { x: 5.5, y: 5.2, z: 113.8 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'sniper',
      enemyType: 'balcony_sniper',
      waveId: 'wave_3a',
    },
    {
      id: 'spawn_conc_1',
      position: { x: -6.5, y: 0, z: 84.5 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_3a',
      coverNodeId: 'cover_conc_1',
    },
    {
      id: 'spawn_conc_2',
      position: { x: 6.8, y: 0, z: 86.0 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_3a',
      coverNodeId: 'cover_conc_2',
    },
    {
      id: 'spawn_conc_3',
      position: { x: -2.0, y: 0, z: 96.5 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_3a',
      coverNodeId: 'cover_conc_3',
    },
    {
      id: 'spawn_conc_4',
      position: { x: 3.5, y: 0, z: 103.5 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'enemy',
      enemyType: 'trust_heavy',
      waveId: 'wave_3a',
      coverNodeId: 'cover_conc_4',
    },

    // Wave 3B: Mid-Concourse Rappel Commando Ambush + Reinforcing Mezzanine Sniper
    {
      id: 'spawn_rappel_1',
      position: { x: -4.8, y: 0, z: 97.0 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'rappel',
      enemyType: 'rappel_commando',
      waveId: 'wave_3b',
      rappelStartY: 13.4,
    },
    {
      id: 'spawn_rappel_2',
      position: { x: 5.2, y: 0, z: 99.0 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'rappel',
      enemyType: 'rappel_commando',
      waveId: 'wave_3b',
      rappelStartY: 13.4,
    },
    {
      id: 'spawn_rappel_3',
      position: { x: 0.0, y: 0, z: 107.5 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'rappel',
      enemyType: 'rappel_commando',
      waveId: 'wave_3b',
      rappelStartY: 13.4,
    },
    {
      id: 'spawn_conc_sniper_n2',
      position: { x: -5.5, y: 5.2, z: 113.8 },
      rotationY: Math.PI,
      zoneId: 'main_concourse',
      kind: 'sniper',
      enemyType: 'balcony_sniper',
      waveId: 'wave_3b',
    },

    // Wave 4: Escalator Bottom Faregate Ambush (3 operatives at Y = -7.0)
    {
      id: 'spawn_esc_1',
      position: { x: -3.4, y: -7.0, z: 151.8 },
      rotationY: Math.PI,
      zoneId: 'escalator_corridor',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_4',
      coverNodeId: 'cover_esc_1',
    },
    {
      id: 'spawn_esc_2',
      position: { x: 3.2, y: -7.0, z: 152.0 },
      rotationY: Math.PI,
      zoneId: 'escalator_corridor',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_4',
      coverNodeId: 'cover_esc_2',
    },
    {
      id: 'spawn_esc_3',
      position: { x: 0.0, y: -7.0, z: 154.0 },
      rotationY: Math.PI,
      zoneId: 'escalator_corridor',
      kind: 'enemy',
      enemyType: 'trust_heavy',
      waveId: 'wave_4',
    },

    // Wave 5: Underground DC Metro Station Platform Finale (5 operatives guarding train)
    {
      id: 'spawn_metro_1',
      position: { x: -4.2, y: -7.0, z: 173.5 },
      rotationY: Math.PI,
      zoneId: 'metro_station',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_5',
      coverNodeId: 'cover_metro_1',
    },
    {
      id: 'spawn_metro_2',
      position: { x: 0.8, y: -7.0, z: 177.5 },
      rotationY: Math.PI,
      zoneId: 'metro_station',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_5',
      coverNodeId: 'cover_metro_2',
    },
    {
      id: 'spawn_metro_3',
      position: { x: -6.8, y: -7.0, z: 183.0 },
      rotationY: Math.PI,
      zoneId: 'metro_station',
      kind: 'enemy',
      enemyType: 'trust_trooper',
      waveId: 'wave_5',
      coverNodeId: 'cover_metro_3',
    },
    {
      id: 'spawn_metro_4',
      position: { x: -1.8, y: -7.0, z: 188.5 },
      rotationY: Math.PI,
      zoneId: 'metro_station',
      kind: 'enemy',
      enemyType: 'trust_heavy',
      waveId: 'wave_5',
      coverNodeId: 'cover_metro_4',
    },
    {
      id: 'spawn_metro_5',
      position: { x: 1.5, y: -7.0, z: 192.0 },
      rotationY: Math.PI,
      zoneId: 'metro_station',
      kind: 'enemy',
      enemyType: 'trust_smg',
      waveId: 'wave_5',
    },
  ];

  // --------------------------------------------------------------------------
  // Tactical Cover Nodes (Used by Enemy AI TakeCover / PeekAndShoot)
  // --------------------------------------------------------------------------
  const coverNodes: CoverNode[] = [
    // Security Checkpoint
    { id: 'cover_sec_1', position: { x: -5.2, y: 0, z: 33.2 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'security_checkpoint', crouchOnly: true },
    { id: 'cover_sec_2', position: { x: 5.2, y: 0, z: 33.2 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'security_checkpoint', crouchOnly: true },
    { id: 'cover_sec_3', position: { x: -0.4, y: 0, z: 35.0 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'security_checkpoint', crouchOnly: true },

    // Ticket Hall
    { id: 'cover_ticket_1', position: { x: -5.5, y: 0, z: 49.5 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'ticket_hall' },
    { id: 'cover_ticket_2', position: { x: 6.2, y: 0, z: 52.5 }, normal: { x: -0.6, y: 0, z: -0.8 }, zoneId: 'ticket_hall', crouchOnly: true },
    { id: 'cover_ticket_3', position: { x: -3.2, y: 0, z: 57.5 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'ticket_hall' },
    { id: 'cover_ticket_4', position: { x: 3.6, y: 0, z: 58.0 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'ticket_hall' },

    // Main Concourse
    { id: 'cover_conc_1', position: { x: -7.5, y: 0, z: 81.2 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse' },
    { id: 'cover_conc_2', position: { x: 8.4, y: 0, z: 84.0 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse', crouchOnly: true },
    { id: 'cover_conc_3', position: { x: 0.0, y: 0, z: 95.8 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse', crouchOnly: true },
    { id: 'cover_conc_4', position: { x: 7.5, y: 0, z: 104.2 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse' },
    { id: 'cover_conc_5', position: { x: -9.5, y: 0, z: 98.0 }, normal: { x: 0.4, y: 0, z: -0.9 }, zoneId: 'main_concourse', crouchOnly: true },
    { id: 'cover_conc_6', position: { x: -5.0, y: 0, z: 109.0 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse' },
    { id: 'cover_conc_7', position: { x: 5.5, y: 0, z: 110.5 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'main_concourse' },

    // Escalator Bottom Landing
    { id: 'cover_esc_1', position: { x: -3.5, y: -7.0, z: 151.6 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'escalator_corridor', crouchOnly: true },
    { id: 'cover_esc_2', position: { x: 3.5, y: -7.0, z: 151.6 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'escalator_corridor', crouchOnly: true },

    // Metro Station Platform
    { id: 'cover_metro_1', position: { x: -3.2, y: -7.0, z: 175.4 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'metro_station' },
    { id: 'cover_metro_2', position: { x: 0.4, y: -7.0, z: 178.0 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'metro_station', crouchOnly: true },
    { id: 'cover_metro_3', position: { x: -6.6, y: -7.0, z: 184.5 }, normal: { x: 0.2, y: 0, z: -0.95 }, zoneId: 'metro_station' },
    { id: 'cover_metro_4', position: { x: -2.4, y: -7.0, z: 190.5 }, normal: { x: 0, y: 0, z: -1 }, zoneId: 'metro_station' },
  ];

  // --------------------------------------------------------------------------
  // Patrol Waypoints
  // --------------------------------------------------------------------------
  const patrolWaypoints: PatrolWaypoint[] = [
    { id: 'wp_sec_1', position: { x: -4.5, y: 0, z: 33.5 }, zoneId: 'security_checkpoint', nextId: 'wp_sec_2', waitSeconds: 2 },
    { id: 'wp_sec_2', position: { x: 4.5, y: 0, z: 33.5 }, zoneId: 'security_checkpoint', nextId: 'wp_sec_1', waitSeconds: 2 },
    { id: 'wp_ticket_1', position: { x: -4.5, y: 0, z: 48.0 }, zoneId: 'ticket_hall', nextId: 'wp_ticket_2', waitSeconds: 1.5 },
    { id: 'wp_ticket_2', position: { x: 4.5, y: 0, z: 56.0 }, zoneId: 'ticket_hall', nextId: 'wp_ticket_1', waitSeconds: 1.5 },
    { id: 'wp_conc_1', position: { x: -8.0, y: 0, z: 86.0 }, zoneId: 'main_concourse', nextId: 'wp_conc_2', waitSeconds: 2 },
    { id: 'wp_conc_2', position: { x: 8.0, y: 0, z: 98.0 }, zoneId: 'main_concourse', nextId: 'wp_conc_1', waitSeconds: 2 },
    { id: 'wp_metro_1', position: { x: -5.5, y: -7.0, z: 174.0 }, zoneId: 'metro_station', nextId: 'wp_metro_2', waitSeconds: 2 },
    { id: 'wp_metro_2', position: { x: -1.5, y: -7.0, z: 189.0 }, zoneId: 'metro_station', nextId: 'wp_metro_1', waitSeconds: 2 },
  ];

  // --------------------------------------------------------------------------
  // Mission Trigger Zones
  // --------------------------------------------------------------------------
  const triggerZones: TriggerZone[] = [
    {
      id: 'trig_metal_detector_alarm',
      zoneId: 'security_checkpoint',
      center: { x: 0, y: 1.5, z: 27.5 },
      size: { x: 16.0, y: 3.5, z: 2.6 },
      once: true,
      eventType: 'alarm',
      payload: { waveId: 'wave_1' },
    },
    {
      id: 'trig_ticket_hall_entry',
      zoneId: 'ticket_hall',
      center: { x: 0, y: 1.5, z: 41.0 },
      size: { x: 14.0, y: 3.5, z: 3.0 },
      once: true,
      eventType: 'checkpoint',
      payload: { waveId: 'wave_2' },
    },
    {
      id: 'trig_concourse_entry',
      zoneId: 'main_concourse',
      center: { x: 0, y: 1.5, z: 68.0 },
      size: { x: 24.0, y: 4.0, z: 3.5 },
      once: true,
      eventType: 'checkpoint',
      payload: { waveId: 'wave_3a' },
    },
    {
      id: 'trig_concourse_rappel',
      zoneId: 'main_concourse',
      center: { x: 0, y: 1.5, z: 91.5 },
      size: { x: 32.0, y: 4.0, z: 4.0 },
      once: true,
      eventType: 'wave_spawn',
      payload: { waveId: 'wave_3b' },
    },
    {
      id: 'trig_escalator_entry',
      zoneId: 'escalator_corridor',
      center: { x: 0, y: 1.5, z: 125.0 },
      size: { x: 10.0, y: 3.5, z: 3.2 },
      once: true,
      eventType: 'checkpoint',
      payload: { waveId: 'wave_4' },
    },
    {
      id: 'trig_metro_platform_entry',
      zoneId: 'metro_station',
      center: { x: -2.0, y: -5.5, z: 160.0 },
      size: { x: 14.0, y: 3.8, z: 3.5 },
      once: true,
      eventType: 'checkpoint',
      payload: { waveId: 'wave_5' },
    },
    {
      id: 'trig_metro_train_board',
      zoneId: 'metro_station',
      center: { x: 5.35, y: -5.8, z: 182.0 },
      size: { x: 3.0, y: 3.0, z: 14.0 },
      once: false,
      eventType: 'metro_exit',
    },
  ];

  // --------------------------------------------------------------------------
  // Pickups (Health, Ammo, Grenades, Weapons — Pickups.ts handles visuals/collection)
  // --------------------------------------------------------------------------
  const pickups: PickupSpawn[] = [
    // Arrival Lobby
    { id: 'pk_lobby_ammo', type: 'ammo', position: { x: 6.5, y: 0, z: 6.5 }, zoneId: 'briefing_room', amount: 1 },
    { id: 'pk_lobby_health', type: 'health_small', position: { x: -6.5, y: 0, z: 8.5 }, zoneId: 'briefing_room', amount: 25 },

    // Security Checkpoint
    { id: 'pk_sec_health', type: 'health_small', position: { x: 7.0, y: 0, z: 31.5 }, zoneId: 'security_checkpoint', amount: 25 },
    { id: 'pk_sec_ammo', type: 'ammo', position: { x: -7.0, y: 0, z: 35.5 }, zoneId: 'security_checkpoint', amount: 1 },

    // Ticket Hall / Panoramic Concourse
    { id: 'pk_ticket_shotgun', type: 'weapon', weaponId: 'shotgun', position: { x: -7.4, y: 0, z: 48.0 }, zoneId: 'ticket_hall', amount: 1 },
    { id: 'pk_ticket_ammo', type: 'ammo', position: { x: 7.5, y: 0, z: 46.0 }, zoneId: 'ticket_hall', amount: 1 },
    { id: 'pk_ticket_health', type: 'health_small', position: { x: -7.8, y: 0, z: 59.0 }, zoneId: 'ticket_hall', amount: 25 },
    { id: 'pk_ticket_grenade', type: 'grenade', position: { x: 7.6, y: 0, z: 58.0 }, zoneId: 'ticket_hall', amount: 2 },

    // Main Concourse (National Hall)
    { id: 'pk_conc_scar', type: 'weapon', weaponId: 'scar', position: { x: -11.5, y: 0, z: 82.5 }, zoneId: 'main_concourse', amount: 1 },
    { id: 'pk_conc_ammo_1', type: 'ammo', position: { x: -7.2, y: 0, z: 77.2 }, zoneId: 'main_concourse', amount: 1 },
    { id: 'pk_conc_grenade', type: 'grenade', position: { x: 11.2, y: 0, z: 76.5 }, zoneId: 'main_concourse', amount: 2 },
    { id: 'pk_conc_health_1', type: 'health_large', position: { x: 12.2, y: 0, z: 89.5 }, zoneId: 'main_concourse', amount: 50 },
    { id: 'pk_conc_ammo_2', type: 'ammo', position: { x: 7.5, y: 0, z: 104.5 }, zoneId: 'main_concourse', amount: 1 },
    { id: 'pk_conc_health_2', type: 'health_small', position: { x: -12.5, y: 0, z: 106.0 }, zoneId: 'main_concourse', amount: 25 },

    // Escalator Bottom Landing
    { id: 'pk_esc_health', type: 'health_small', position: { x: -4.4, y: -7.0, z: 152.5 }, zoneId: 'escalator_corridor', amount: 25 },
    { id: 'pk_esc_ammo', type: 'ammo', position: { x: 4.4, y: -7.0, z: 152.5 }, zoneId: 'escalator_corridor', amount: 1 },

    // Underground Metro Station
    { id: 'pk_metro_grenade', type: 'grenade', position: { x: -5.0, y: -7.0, z: 164.5 }, zoneId: 'metro_station', amount: 2 },
    { id: 'pk_metro_health', type: 'health_large', position: { x: -8.2, y: -7.0, z: 170.5 }, zoneId: 'metro_station', amount: 50 },
    { id: 'pk_metro_ammo', type: 'ammo', position: { x: -8.2, y: -7.0, z: 180.0 }, zoneId: 'metro_station', amount: 1 },
  ];

  // --------------------------------------------------------------------------
  // ASE Scannable Targets (3 Trust Data Disks + 2 Security Lock Nodes)
  // --------------------------------------------------------------------------
  const aseTargets: AseScanTarget[] = [
    {
      id: 'ase_disk_1',
      label: 'Trust Data Disk — Airport Manifest',
      kind: 'trust_disk',
      position: { x: -6.8, y: 0.4, z: 2.5 },
      zoneId: 'briefing_room',
      scanDurationSec: 1.5,
      radius: 12,
      hiddenUntilAse: true,
    },
    {
      id: 'ase_sec_node_1',
      label: 'Security Bulkhead Override Node',
      kind: 'security_node',
      position: { x: 3.4, y: 1.65, z: 37.35 },
      zoneId: 'security_checkpoint',
      scanDurationSec: 1.8,
      radius: 10,
      unlocksId: 'door_security_exit',
      hiddenUntilAse: false,
    },
    {
      id: 'ase_disk_2',
      label: 'Trust Data Disk — Prometheus Intercept',
      kind: 'trust_disk',
      position: { x: -16.8, y: 0.4, z: 95.0 },
      zoneId: 'main_concourse',
      scanDurationSec: 1.5,
      radius: 12,
      hiddenUntilAse: true,
    },
    {
      id: 'ase_sec_node_2',
      label: 'Metro Escalator Gate Circuit',
      kind: 'security_node',
      position: { x: 3.8, y: 1.65, z: 121.35 },
      zoneId: 'main_concourse',
      scanDurationSec: 1.8,
      radius: 10,
      unlocksId: 'door_concourse_exit',
      hiddenUntilAse: false,
    },
    {
      id: 'ase_disk_3',
      label: 'Trust Data Disk — Red Line Cipher',
      kind: 'trust_disk',
      position: { x: -7.6, y: -6.6, z: 196.0 },
      zoneId: 'metro_station',
      scanDurationSec: 1.5,
      radius: 12,
      hiddenUntilAse: true,
    },
  ];

  return {
    zones,
    playerSpawn,
    checkpoints,
    enemySpawns,
    coverNodes,
    patrolWaypoints,
    triggerZones,
    pickups,
    aseTargets,
  };
}
