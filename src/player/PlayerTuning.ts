export interface PhysicsTuningConfig {
  // Movement speeds (m/s)
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  slideInitialSpeed: number;
  slideDurationSec: number;
  slideCooldownSec: number;
  adsSpeedMultiplier: number;
  backpedalMultiplier: number;
  strafeMultiplier: number;

  // Call of Duty weighted acceleration & snappy friction deceleration
  groundAcceleration: number;
  groundFriction: number;
  counterStrafeMultiplier: number;
  airControl: number;
  sprintRampInSec: number;
  sprintRampOutSec: number;
  sprintFovBoostDeg: number;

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
  slideEyeHeight: number;
  crouchTransitionSpeed: number;
  playerRadius: number;
  standingHeight: number;
  crouchHeight: number;
  maxSlopeCosine: number;
  stepAssistHeight: number;

  // Camera feel (walk bob, landing thump, footsteps, strafe roll)
  walkBobFrequency: number;
  walkBobAmplitudeY: number;
  walkBobAmplitudeX: number;
  sprintBobMultiplier: number;
  adsBobAttenuation: number;
  strafeCameraRollRad: number;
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
  walkSpeed: 5.4,
  sprintSpeed: 8.1,
  crouchSpeed: 2.75,
  slideInitialSpeed: 10.4,
  slideDurationSec: 0.5,
  slideCooldownSec: 0.75,
  adsSpeedMultiplier: 0.56,
  backpedalMultiplier: 0.85,
  strafeMultiplier: 0.95,

  groundAcceleration: 42.0,
  groundFriction: 11.8,
  counterStrafeMultiplier: 1.65,
  airControl: 0.35,
  sprintRampInSec: 0.16,
  sprintRampOutSec: 0.13,
  sprintFovBoostDeg: 7.0,

  jumpVelocity: 5.8,
  gravity: 18.0,
  maxFallSpeed: 28.0,
  coyoteTimeSec: 0.1,
  jumpBufferSec: 0.1,
  fallDamageThresholdSpeed: 13.5,
  fallDamagePerMeterPerSec: 6.0,

  standingEyeHeight: 1.68,
  crouchEyeHeight: 1.02,
  slideEyeHeight: 0.86,
  crouchTransitionSpeed: 14.0,
  playerRadius: 0.42,
  standingHeight: 1.82,
  crouchHeight: 1.15,
  maxSlopeCosine: 0.58,
  stepAssistHeight: 0.38,

  walkBobFrequency: 11.6,
  walkBobAmplitudeY: 0.03,
  walkBobAmplitudeX: 0.017,
  sprintBobMultiplier: 1.44,
  adsBobAttenuation: 0.12,
  strafeCameraRollRad: 0.02, // ~1.15 deg crisp CoD lateral lean
  landThumpMinSpeed: 3.6,
  landThumpMaxDip: 0.1,
  footstepIntervalWalk: 0.46,
  footstepIntervalSprint: 0.32,
  footstepIntervalCrouch: 0.64,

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

  if (result.gravity < 0) {
    result.gravity = Math.abs(result.gravity);
  }

  return result;
}
