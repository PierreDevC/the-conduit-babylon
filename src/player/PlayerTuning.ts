export interface PhysicsTuningConfig {
  // Movement speeds (m/s)
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  adsSpeedMultiplier: number;
  backpedalMultiplier: number;
  strafeMultiplier: number;

  // Acceleration & friction
  groundAcceleration: number;
  groundDeceleration: number;
  airControl: number;

  // Jumping, gravity & fall damage
  jumpVelocity: number;
  gravity: number;
  maxFallSpeed: number;
  coyoteTimeSec: number;
  jumpBufferSec: number;
  fallDamageThresholdSpeed: number;
  fallDamagePerMeterPerSec: number;

  // Player dimensions & collision
  standingEyeHeight: number;
  crouchEyeHeight: number;
  crouchTransitionSpeed: number;
  playerRadius: number;
  standingHeight: number;
  crouchHeight: number;
  maxSlopeCosine: number;
  stepAssistHeight: number;

  // Camera feel (walk bob, landing thump, footsteps)
  walkBobFrequency: number;
  walkBobAmplitudeY: number;
  walkBobAmplitudeX: number;
  sprintBobMultiplier: number;
  adsBobAttenuation: number;
  landThumpMinSpeed: number;
  landThumpMaxDip: number;
  footstepIntervalWalk: number;
  footstepIntervalSprint: number;
  footstepIntervalCrouch: number;

  // Health & damage
  maxHealth: number;
  lowHealthThreshold: number;
  healthRegenDelaySec: number;
  healthRegenPerSec: number;
  respawnInvulnSec: number;
  explosionSelfDamageMult: number;
}

export const DEFAULT_PLAYER_TUNING: PhysicsTuningConfig = {
  walkSpeed: 5.2,
  sprintSpeed: 7.8,
  crouchSpeed: 2.6,
  adsSpeedMultiplier: 0.58,
  backpedalMultiplier: 0.85,
  strafeMultiplier: 0.95,

  groundAcceleration: 38.0,
  groundDeceleration: 34.0,
  airControl: 0.35,

  jumpVelocity: 5.6,
  gravity: 18.0,
  maxFallSpeed: 28.0,
  coyoteTimeSec: 0.1,
  jumpBufferSec: 0.1,
  fallDamageThresholdSpeed: 13.5,
  fallDamagePerMeterPerSec: 6.0,

  standingEyeHeight: 1.68,
  crouchEyeHeight: 1.02,
  crouchTransitionSpeed: 12.5,
  playerRadius: 0.42,
  standingHeight: 1.82,
  crouchHeight: 1.15,
  maxSlopeCosine: 0.58, // Safely climbs 35°-54° escalators & stairs without snagging
  stepAssistHeight: 0.38,

  walkBobFrequency: 11.6, // ~1.85 Hz sinusoidal walk cycle (2*PI*1.85)
  walkBobAmplitudeY: 0.032,
  walkBobAmplitudeX: 0.018,
  sprintBobMultiplier: 1.43,
  adsBobAttenuation: 0.15,
  landThumpMinSpeed: 4.0,
  landThumpMaxDip: 0.09,
  footstepIntervalWalk: 0.48,
  footstepIntervalSprint: 0.33,
  footstepIntervalCrouch: 0.65,

  maxHealth: 100,
  lowHealthThreshold: 30,
  healthRegenDelaySec: 5.0,
  healthRegenPerSec: 14.0,
  respawnInvulnSec: 0.85,
  explosionSelfDamageMult: 0.6,
};

/**
 * Merges numeric fields from a research/spec/physics-tuning.json object cleanly.
 */
export function mergePhysicsTuning(
  raw: Record<string, unknown>,
  base: PhysicsTuningConfig = DEFAULT_PLAYER_TUNING
): PhysicsTuningConfig {
  const result: PhysicsTuningConfig = { ...base };
  const playerBlock =
    raw.player && typeof raw.player === 'object'
      ? (raw.player as Record<string, unknown>)
      : raw;

  const assignNumber = (key: keyof PhysicsTuningConfig, ...aliases: string[]): void => {
    for (const alias of aliases) {
      const val = playerBlock[alias] ?? raw[alias];
      if (typeof val === 'number' && Number.isFinite(val)) {
        result[key] = val;
        return;
      }
    }
  };

  assignNumber('walkSpeed', 'walkSpeed', 'walk_speed');
  assignNumber('sprintSpeed', 'sprintSpeed', 'sprint_speed');
  assignNumber('crouchSpeed', 'crouchSpeed', 'crouch_speed');
  assignNumber('jumpVelocity', 'jumpVelocity', 'jump_velocity');
  assignNumber('gravity', 'gravity');
  assignNumber('standingEyeHeight', 'playerEyeHeight', 'standingEyeHeight', 'eyeHeight');
  assignNumber('crouchEyeHeight', 'crouchEyeHeight', 'crouch_eye_height');
  assignNumber('playerRadius', 'playerRadius', 'player_radius');
  assignNumber('maxHealth', 'playerMaxHp', 'maxHealth', 'maxHp');
  assignNumber('healthRegenDelaySec', 'regenDelaySec', 'healthRegenDelaySec');
  assignNumber('healthRegenPerSec', 'regenPerSec', 'healthRegenPerSec');

  // Ensure gravity is always stored as a positive downward magnitude
  if (result.gravity < 0) {
    result.gravity = Math.abs(result.gravity);
  }

  return result;
}
