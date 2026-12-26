import {
  AbstractMesh,
  Mesh,
  MeshBuilder,
  Ray,
  Scene,
  UniversalCamera,
  Vector3,
} from '@babylonjs/core';
import { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  IPlayerSubsystem,
  LevelData,
  MeshMetadata,
  SettingsConfig,
  Vec3,
  fromVector3,
  toVector3,
} from '../core/types';
import { AimSystem } from './AimSystem';
import { GamepadInput } from './GamepadInput';
import { PlayerHealth } from './PlayerHealth';
import { DEFAULT_PLAYER_TUNING, PhysicsTuningConfig } from './PlayerTuning';

export interface PlayerControllerOptions {
  scene: Scene;
  camera: UniversalCamera;
  canvas: HTMLCanvasElement;
  eventBus: EventBus;
  settings?: SettingsConfig;
  tuning?: PhysicsTuningConfig;
  levelData?: LevelData;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function isWalkableCollisionMesh(mesh: AbstractMesh, selfCollider: AbstractMesh): boolean {
  if (mesh === selfCollider) return false;
  if (!mesh.checkCollisions || !mesh.isEnabled()) return false;
  const meta = mesh.metadata as MeshMetadata | undefined;
  if (
    meta?.entityId ||
    meta?.hitboxZone === 'head' ||
    meta?.hitboxZone === 'torso' ||
    meta?.hitboxZone === 'limb'
  ) {
    return false;
  }
  return true;
}

/**
 * Call of Duty-grade FPS player controller (PC Mouse+Keyboard + Full Gamepad):
 * - Weighted ground acceleration, snappy friction deceleration & crisp counter-strafing
 * - Tactical Sprint (Shift / L3) with smooth sprintProgress (0..1), +7 deg FOV kick & sprint-to-fire cancel
 * - Fluid Crouch (C/Ctrl / B/R3) with spring eye-height transition & sprint crouch-slide momentum burst
 * - Smooth Babylon ellipsoid collision + escalator/ramp step-up, slope-stick & oblique wall sliding
 * - Landing weight dip/jolt, rhythmic footsteps, strafe camera roll, and screen shake integration
 */
export class PlayerController implements IPlayerSubsystem {
  public readonly aim: AimSystem;
  public readonly health: PlayerHealth;
  public readonly gamepad: GamepadInput;

  private readonly scene: Scene;
  private readonly camera: UniversalCamera;
  private readonly eventBus: EventBus;
  private readonly collider: Mesh;

  private tuning: PhysicsTuningConfig;
  private levelData?: LevelData;
  private enabled = false;

  // Input state
  private keys = new Set<string>();
  private crouchToggled = false;
  private gamepadSprintToggled = false;
  private adsActive = false;
  private sprintLockoutTimer = 0;

  // Kinematic & collision state
  private velocity = new Vector3(0, 0, 0);
  private grounded = false;
  private wasGrounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private currentHalfHeight: number;
  private currentEyeHeight: number;
  private eyeHeightVel = 0;
  private isCrouchingState = false;
  private isSprintingState = false;
  private sprintProgress = 0;
  private strafeSmooth = 0;

  // CoD Crouch-Slide momentum state
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = 0;

  // Camera & weapon feel polish
  private bobPhase = 0;
  private bobBlend = 0;
  private footstepTimer = 0;
  private landDip = 0;
  private landDipVelocity = 0;
  private landingJolt = 0;

  // Zone tracking
  private currentZoneId = '';

  // Listeners & EventBus unsubscribers
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onWindowBlurBound: () => void;
  private readonly unsubscribers: Array<() => void> = [];

  constructor(options: PlayerControllerOptions) {
    this.scene = options.scene;
    this.camera = options.camera;
    this.eventBus = options.eventBus;
    this.tuning = { ...(options.tuning ?? DEFAULT_PLAYER_TUNING) };
    this.levelData = options.levelData;

    const initialSettings = options.settings ?? DEFAULT_SETTINGS;
    this.aim = new AimSystem(this.camera, options.canvas, this.scene, initialSettings);
    this.health = new PlayerHealth(this.eventBus, this.tuning, initialSettings);
    this.gamepad = new GamepadInput(initialSettings);

    this.currentHalfHeight = this.tuning.standingHeight * 0.5;
    this.currentEyeHeight = this.tuning.standingEyeHeight;

    // Invisible player ellipsoid collider (never pickable, never blocks weapon rays)
    this.collider = MeshBuilder.CreateBox('playerCollider', { size: 0.1 }, this.scene);
    this.collider.isVisible = false;
    this.collider.isPickable = false;
    this.collider.checkCollisions = false;
    this.collider.ellipsoid = new Vector3(
      this.tuning.playerRadius,
      this.currentHalfHeight,
      this.tuning.playerRadius
    );
    this.collider.ellipsoidOffset = Vector3.Zero();

    if (this.levelData) {
      this.teleport(this.levelData.playerSpawn.position, this.levelData.playerSpawn.rotationY);
      this.health.setCheckpoint(
        this.levelData.playerSpawn.id,
        this.levelData.playerSpawn.position,
        this.levelData.playerSpawn.rotationY
      );
    } else {
      this.collider.position.set(
        this.camera.position.x,
        Math.max(
          this.currentHalfHeight,
          this.camera.position.y - this.currentEyeHeight + this.currentHalfHeight
        ),
        this.camera.position.z
      );
      this.syncCameraPosition(0, 0);
    }

    this.onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
    this.onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
    this.onWindowBlurBound = () => this.clearInputState();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);

    this.unsubscribers.push(
      this.eventBus.on('settings:changed', ({ settings }) => {
        this.aim.updateSettings(settings);
        this.gamepad.updateSettings(settings);
      }),
      this.eventBus.on('game:pointer_lock_changed', ({ locked }) => {
        this.aim.setPointerLocked(locked);
      }),
      this.eventBus.on('combat:explosion', ({ position, radius, damage, source }) => {
        this.handleExplosionImpact(position, radius, damage, source);
      })
    );
  }

  // --------------------------------------------------------------------------
  // Configuration & Weapon Feel Hooks
  // --------------------------------------------------------------------------

  public setLevelData(levelData: LevelData): void {
    this.levelData = levelData;
    this.currentZoneId = levelData.playerSpawn.zoneId;
    this.health.setCheckpoint(
      levelData.playerSpawn.id,
      levelData.playerSpawn.position,
      levelData.playerSpawn.rotationY
    );
  }

  public applyTuning(tuning: PhysicsTuningConfig): void {
    this.tuning = { ...tuning };
    this.health.applyTuning(this.tuning);
    this.collider.ellipsoid.x = this.tuning.playerRadius;
    this.collider.ellipsoid.z = this.tuning.playerRadius;
  }

  public setAdsActive(active: boolean): void {
    this.adsActive = active;
    if (active) {
      this.gamepadSprintToggled = false;
    }
  }

  /**
   * Called by WeaponManager when firing or entering ADS during sprint for crisp CoD sprint-to-fire.
   */
  public cancelSprint(lockoutSec = 0.18): void {
    this.isSprintingState = false;
    this.gamepadSprintToggled = false;
    this.sprintLockoutTimer = Math.max(this.sprintLockoutTimer, lockoutSec);
  }

  public applyKnockback(impulse: Vec3): void {
    if (!Number.isFinite(impulse.x) || !Number.isFinite(impulse.y) || !Number.isFinite(impulse.z)) {
      return;
    }
    this.velocity.x += impulse.x;
    this.velocity.y += impulse.y;
    this.velocity.z += impulse.z;
    if (impulse.y > 1.5) {
      this.grounded = false;
    }
  }

  // --------------------------------------------------------------------------
  // IPlayerSubsystem Implementation
  // --------------------------------------------------------------------------

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.aim.setEnabled(enabled);
    if (!enabled) {
      this.clearInputState();
      this.gamepadSprintToggled = false;
      this.gamepad.reset();
    }
  }

  public isGamepadConnected(): boolean {
    return this.gamepad.isConnected();
  }

  public getSprintProgress(): number {
    return this.sprintProgress;
  }

  public getStrafeInput(): number {
    return this.strafeSmooth;
  }

  public getLandingJolt(): number {
    return this.landingJolt;
  }

  public isSliding(): boolean {
    return this.slideTimer > 0;
  }

  public getPosition(): Vec3 {
    const feetY = this.collider.position.y - this.currentHalfHeight;
    return {
      x: this.collider.position.x,
      y: feetY + this.currentEyeHeight * 0.65,
      z: this.collider.position.z,
    };
  }

  public getFeetPosition(): Vec3 {
    return {
      x: this.collider.position.x,
      y: this.collider.position.y - this.currentHalfHeight,
      z: this.collider.position.z,
    };
  }

  public getEyePosition(): Vec3 {
    return fromVector3(this.camera.position);
  }

  public getVelocity(): Vec3 {
    return fromVector3(this.velocity);
  }

  public getMovementSpeedRatio(): number {
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    return clamp(horizSpeed / Math.max(0.1, this.tuning.sprintSpeed), 0, 1.2);
  }

  public isGrounded(): boolean {
    return this.grounded;
  }

  public isSprinting(): boolean {
    return this.isSprintingState;
  }

  public isCrouching(): boolean {
    return this.isCrouchingState;
  }

  public getYaw(): number {
    return this.aim.getYaw();
  }

  public getHealth(): number {
    return this.health.getHealth();
  }

  public getMaxHealth(): number {
    return this.health.getMaxHealth();
  }

  public applyDamage(amount: number, sourcePosition?: Vec3): void {
    this.health.applyDamage(amount, sourcePosition);
  }

  public takeDamage(amount: number, sourcePosition?: Vec3): void {
    this.health.applyDamage(amount, sourcePosition);
  }

  public applyScreenShake(intensity: number, durationSec: number): void {
    this.aim.applyScreenShake(intensity, durationSec);
  }

  public teleport(position: Vec3, rotationY: number): void {
    this.crouchToggled = false;
    this.gamepadSprintToggled = false;
    this.isCrouchingState = false;
    this.isSprintingState = false;
    this.sprintProgress = 0;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.eyeHeightVel = 0;
    this.currentHalfHeight = this.tuning.standingHeight * 0.5;
    this.currentEyeHeight = this.tuning.standingEyeHeight;
    this.collider.ellipsoid.set(
      this.tuning.playerRadius,
      this.currentHalfHeight,
      this.tuning.playerRadius
    );

    const safeX = Number.isFinite(position.x) ? position.x : 0;
    const safeY = Number.isFinite(position.y) ? position.y : 0;
    const safeZ = Number.isFinite(position.z) ? position.z : 0;

    this.collider.position.set(safeX, safeY + this.currentHalfHeight + 0.04, safeZ);
    this.velocity.set(0, 0, 0);
    this.grounded = false;
    this.wasGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landDip = 0;
    this.landDipVelocity = 0;
    this.landingJolt = 0;
    this.bobBlend = 0;
    this.strafeSmooth = 0;

    this.aim.setLookAngles(rotationY, 0);
    this.syncCameraPosition(0, 0);

    this.eventBus.emit('player:respawned', {
      position: { x: safeX, y: safeY, z: safeZ },
      rotationY: Number.isFinite(rotationY) ? rotationY : 0,
    });
  }

  public reset(): void {
    this.clearInputState();
    this.crouchToggled = false;
    this.gamepadSprintToggled = false;
    this.isCrouchingState = false;
    this.isSprintingState = false;
    this.sprintProgress = 0;
    this.sprintLockoutTimer = 0;
    this.adsActive = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.eyeHeightVel = 0;
    this.velocity.set(0, 0, 0);
    this.grounded = false;
    this.wasGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landDip = 0;
    this.landDipVelocity = 0;
    this.landingJolt = 0;
    this.bobPhase = 0;
    this.bobBlend = 0;
    this.strafeSmooth = 0;
    this.footstepTimer = 0;
    this.aim.reset();
    this.health.reset();
    this.gamepad.reset();
  }

  // --------------------------------------------------------------------------
  // Input Handling
  // --------------------------------------------------------------------------

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.enabled) return;

    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.keys.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        this.jumpBufferTimer = this.tuning.jumpBufferSec;
      }
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.toggleOrTriggerCrouchSlide();
    } else if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat) {
      this.tryStartSlide();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private clearInputState(): void {
    this.keys.clear();
  }

  private toggleOrTriggerCrouchSlide(): void {
    if (!this.isCrouchingState && this.tryStartSlide()) {
      this.crouchToggled = true;
      return;
    }
    this.crouchToggled = !this.crouchToggled;
    if (!this.crouchToggled) {
      this.slideTimer = 0;
    }
  }

  private tryStartSlide(): boolean {
    if (
      !this.grounded ||
      this.slideTimer > 0 ||
      this.slideCooldown > 0 ||
      this.sprintProgress < 0.55 ||
      this.adsActive
    ) {
      return false;
    }
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed < this.tuning.walkSpeed * 1.1) return false;

    this.slideDirX = this.velocity.x / horizSpeed;
    this.slideDirZ = this.velocity.z / horizSpeed;
    this.slideTimer = this.tuning.slideDurationSec;
    this.slideCooldown = this.tuning.slideDurationSec + this.tuning.slideCooldownSec;
    this.isCrouchingState = true;
    this.isSprintingState = false;
    this.gamepadSprintToggled = false;
    this.velocity.x = this.slideDirX * this.tuning.slideInitialSpeed;
    this.velocity.z = this.slideDirZ * this.tuning.slideInitialSpeed;

    this.eventBus.emit('audio:play', { id: 'land', volume: 0.45, pitch: 1.25 });
    return true;
  }

  // --------------------------------------------------------------------------
  // Frame Update (CoD Locomotion + Gamepad + Escalator Solver)
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    const safeDt = clamp(dt, 0.0001, 0.05);

    // Poll Gamepad once per frame (used by both PlayerController and WeaponManager)
    const gp = this.gamepad.poll();
    if (gp.pausePressed && this.enabled) {
      this.eventBus.emit('game:pause_requested', {});
      return;
    }

    // Feed Gamepad right stick to AimSystem
    this.aim.setGamepadLook(gp.lookX, gp.lookY);
    this.aim.setSprintProgress(this.sprintProgress);
    this.aim.update(safeDt);
    this.health.update(safeDt);

    if (!this.enabled || this.health.isDead()) {
      return;
    }

    // Decay timers
    if (this.sprintLockoutTimer > 0) {
      this.sprintLockoutTimer = Math.max(0, this.sprintLockoutTimer - safeDt);
    }
    if (this.slideCooldown > 0) {
      this.slideCooldown = Math.max(0, this.slideCooldown - safeDt);
    }
    if (this.landingJolt > 0) {
      this.landingJolt = Math.max(0, this.landingJolt - safeDt * 4.2);
    }

    // Handle Gamepad jump / crouch / sprint edges
    if (gp.jumpPressed) {
      this.jumpBufferTimer = this.tuning.jumpBufferSec;
    }
    if (gp.crouchPressed) {
      this.toggleOrTriggerCrouchSlide();
    }
    if (gp.sprintPressed && gp.moveY > 0.35 && !this.adsActive) {
      this.gamepadSprintToggled = !this.gamepadSprintToggled;
      if (this.gamepadSprintToggled && this.isCrouchingState && this.hasHeadroomToStand()) {
        this.crouchToggled = false;
        this.slideTimer = 0;
      }
    }

    // 1. Update crouch & slide posture (with smooth spring eye-height + ceiling headroom check)
    this.updateCrouchState(safeDt);

    // 2. Probe ground beneath player
    const preGround = this.probeGround();
    this.wasGrounded = this.grounded;
    this.grounded = preGround.grounded && this.velocity.y <= 0.1;

    if (this.grounded) {
      this.coyoteTimer = this.tuning.coyoteTimeSec;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
    }

    // 3. Combine WASD + Gamepad Left Stick analog axes
    const kbForward = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const kbRight = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const moveForward = clamp(kbForward + gp.moveY, -1, 1);
    const moveRight = clamp(kbRight + gp.moveX, -1, 1);

    // Stop gamepad toggle-sprint if player stops pushing forward
    if (gp.moveY < 0.25) {
      this.gamepadSprintToggled = false;
    }

    // Smooth strafe factor for CoD camera & weapon lean
    const strafeLerp = 1 - Math.exp(-10 * safeDt);
    this.strafeSmooth += (moveRight - this.strafeSmooth) * strafeLerp;

    // 4. Tactical Sprint state & smooth sprintProgress (0..1)
    const sprintKeyDown = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (sprintKeyDown && this.isCrouchingState && moveForward > 0.35 && this.hasHeadroomToStand()) {
      // Sprinting cleanly stands you up from toggle-crouch (standard CoD feel)
      this.crouchToggled = false;
      this.isCrouchingState = false;
      this.slideTimer = 0;
    }

    const wantsSprint =
      (sprintKeyDown || this.gamepadSprintToggled || gp.sprintHeld) &&
      moveForward > 0.3 &&
      !this.isCrouchingState &&
      !this.adsActive &&
      this.slideTimer <= 0 &&
      this.sprintLockoutTimer <= 0 &&
      this.grounded;

    this.isSprintingState = wantsSprint;
    if (wantsSprint) {
      this.sprintProgress = clamp(
        this.sprintProgress + safeDt / Math.max(0.05, this.tuning.sprintRampInSec),
        0,
        1
      );
    } else {
      this.sprintProgress = clamp(
        this.sprintProgress - safeDt / Math.max(0.05, this.tuning.sprintRampOutSec),
        0,
        1
      );
    }

    // 5. CoD Weighted Acceleration, Snappy Friction & Crouch-Slide Velocity
    const yaw = this.aim.getYaw();
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - safeDt);
      const slideFrac = this.slideTimer / Math.max(0.05, this.tuning.slideDurationSec);
      // Smooth ease-out deceleration from slide burst into crouch speed
      const slideSpeed =
        this.tuning.crouchSpeed +
        (this.tuning.slideInitialSpeed - this.tuning.crouchSpeed) * (slideFrac * slideFrac);
      // Allow slight lateral steering during slide
      const steerX = cosY * moveRight * 1.4;
      const steerZ = -sinY * moveRight * 1.4;
      this.velocity.x = this.slideDirX * slideSpeed + steerX * safeDt * 4;
      this.velocity.z = this.slideDirZ * slideSpeed + steerZ * safeDt * 4;
    } else {
      let maxSpeed = this.tuning.walkSpeed;
      if (this.isCrouchingState) {
        maxSpeed = this.tuning.crouchSpeed;
      } else {
        maxSpeed =
          this.tuning.walkSpeed +
          (this.tuning.sprintSpeed - this.tuning.walkSpeed) * this.sprintProgress;
      }
      if (this.adsActive) {
        maxSpeed *= this.tuning.adsSpeedMultiplier;
      }
      if (moveForward < -0.1 && Math.abs(moveRight) < 0.2) {
        maxSpeed *= this.tuning.backpedalMultiplier;
      } else if (Math.abs(moveForward) < 0.1 && Math.abs(moveRight) > 0.1) {
        maxSpeed *= this.tuning.strafeMultiplier;
      }

      let wishX = sinY * moveForward + cosY * moveRight;
      let wishZ = cosY * moveForward - sinY * moveRight;
      const inputMag = Math.min(1, Math.hypot(moveForward, moveRight));
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 0.0001) {
        wishX = (wishX / wishLen) * inputMag;
        wishZ = (wishZ / wishLen) * inputMag;
      }

      const targetVelX = wishX * maxSpeed;
      const targetVelZ = wishZ * maxSpeed;

      if (this.grounded) {
        if (inputMag > 0.02) {
          // Weighted CoD acceleration with crisp counter-strafe boost when reversing direction
          const curHorizLen = Math.hypot(this.velocity.x, this.velocity.z);
          let accel = this.tuning.groundAcceleration;
          if (curHorizLen > 0.5) {
            const alignment =
              (this.velocity.x * wishX + this.velocity.z * wishZ) /
              (curHorizLen * Math.max(0.01, inputMag));
            if (alignment < -0.15) {
              accel *= this.tuning.counterStrafeMultiplier;
            }
          }
          const diffX = targetVelX - this.velocity.x;
          const diffZ = targetVelZ - this.velocity.z;
          const diffLen = Math.hypot(diffX, diffZ);
          const maxDelta = accel * safeDt;
          if (diffLen <= maxDelta || diffLen < 0.0001) {
            this.velocity.x = targetVelX;
            this.velocity.z = targetVelZ;
          } else {
            const s = maxDelta / diffLen;
            this.velocity.x += diffX * s;
            this.velocity.z += diffZ * s;
          }
        } else {
          // Snappy exponential friction deceleration (zero ice-skating, zero jarring snap)
          const damp = Math.exp(-this.tuning.groundFriction * safeDt);
          this.velocity.x *= damp;
          this.velocity.z *= damp;
          if (Math.hypot(this.velocity.x, this.velocity.z) < 0.08) {
            this.velocity.x = 0;
            this.velocity.z = 0;
          }
        }
      } else {
        // Air control: gentle steering without bunny-hop acceleration exploits
        const airDelta = this.tuning.groundAcceleration * this.tuning.airControl * safeDt;
        const diffX = targetVelX - this.velocity.x;
        const diffZ = targetVelZ - this.velocity.z;
        const diffLen = Math.hypot(diffX, diffZ);
        if (diffLen > 0.0001) {
          const s = Math.min(1, airDelta / diffLen);
          this.velocity.x += diffX * s;
          this.velocity.z += diffZ * s;
        }
      }
    }

    // 6. Jump trigger (coyote time + jump buffer; cancels crouch-slide cleanly)
    let jumpedThisFrame = false;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      if (this.slideTimer > 0) {
        this.slideTimer = 0;
        this.crouchToggled = false;
      }
      this.velocity.y = this.tuning.jumpVelocity;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      jumpedThisFrame = true;
      this.eventBus.emit('audio:play', { id: 'jump', volume: 0.6 });
    }

    // 7. Horizontal displacement with smooth ramp/escalator step-up & wall sliding
    const horizDisp = new Vector3(this.velocity.x * safeDt, 0, this.velocity.z * safeDt);
    this.moveHorizontalWithStepAndSlide(horizDisp);

    // 8. Vertical displacement + gravity + slope-stick + landing weight
    const preImpactVelY = this.velocity.y;
    if (this.grounded && !jumpedThisFrame) {
      const postGround = this.probeGround(0.45);
      if (postGround.grounded) {
        const targetCenterY = postGround.groundY + this.currentHalfHeight + 0.005;
        const deltaY = targetCenterY - this.collider.position.y;
        if (Math.abs(deltaY) < 0.5) {
          this.collider.position.y = targetCenterY;
        } else {
          this.collider.moveWithCollisions(new Vector3(0, deltaY, 0));
        }
        this.velocity.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
        this.velocity.y = -this.tuning.gravity * safeDt;
        this.collider.moveWithCollisions(new Vector3(0, this.velocity.y * safeDt, 0));
      }
    } else {
      this.velocity.y = clamp(
        this.velocity.y - this.tuning.gravity * safeDt,
        -this.tuning.maxFallSpeed,
        25
      );
      const intendedDy = this.velocity.y * safeDt;
      const beforeY = this.collider.position.y;
      this.collider.moveWithCollisions(new Vector3(0, intendedDy, 0));
      const actualDy = this.collider.position.y - beforeY;

      if (intendedDy > 0.002 && actualDy < intendedDy * 0.25) {
        this.velocity.y = 0;
      }

      if (this.velocity.y <= 0) {
        const landingGround = this.probeGround(0.16);
        if (landingGround.grounded) {
          const targetCenterY = landingGround.groundY + this.currentHalfHeight + 0.005;
          if (this.collider.position.y <= targetCenterY + 0.14) {
            this.collider.position.y = targetCenterY;
            this.grounded = true;
            this.velocity.y = 0;

            const fallSpeed = Math.abs(preImpactVelY);
            if (!this.wasGrounded && fallSpeed >= this.tuning.landThumpMinSpeed) {
              const strength = clamp(
                (fallSpeed - this.tuning.landThumpMinSpeed) / 9.5,
                0.22,
                1.0
              );
              this.landDipVelocity = -strength * 1.55;
              this.landingJolt = Math.max(this.landingJolt, strength);
              this.eventBus.emit('audio:play', {
                id: 'land',
                volume: clamp(0.35 + strength * 0.55, 0.35, 0.9),
              });
              if (fallSpeed > this.tuning.fallDamageThresholdSpeed) {
                const fallDmg =
                  (fallSpeed - this.tuning.fallDamageThresholdSpeed) *
                  this.tuning.fallDamagePerMeterPerSec;
                this.health.applyDamage(fallDmg);
              }
            }
          }
        }
      }
    }

    // Safety floor clamp
    if (!Number.isFinite(this.collider.position.y) || this.collider.position.y < -40) {
      const cp = this.health.getCheckpoint();
      this.teleport(cp.position, cp.rotationY);
      return;
    }

    // 9. Camera roll, walk bob, landing spring, footsteps & camera placement
    this.updateCameraPolish(safeDt);

    // 10. Zone boundary tracking
    this.updateZoneTracking();
  }

  private updateCrouchState(dt: number): void {
    const wantsCrouch =
      this.slideTimer > 0 ||
      this.crouchToggled ||
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight');

    if (wantsCrouch) {
      this.isCrouchingState = true;
    } else if (this.isCrouchingState) {
      if (this.hasHeadroomToStand()) {
        this.isCrouchingState = false;
      }
    }

    const targetHalfHeight =
      (this.isCrouchingState ? this.tuning.crouchHeight : this.tuning.standingHeight) * 0.5;
    const targetEyeHeight =
      this.slideTimer > 0
        ? this.tuning.slideEyeHeight
        : this.isCrouchingState
          ? this.tuning.crouchEyeHeight
          : this.tuning.standingEyeHeight;

    // Critically damped spring for buttery CoD crouch/slide eye-height transition
    const stiffness = 175;
    const damping = 24;
    const force = (targetEyeHeight - this.currentEyeHeight) * stiffness - this.eyeHeightVel * damping;
    this.eyeHeightVel += force * dt;
    this.currentEyeHeight = clamp(
      this.currentEyeHeight + this.eyeHeightVel * dt,
      this.tuning.slideEyeHeight - 0.05,
      this.tuning.standingEyeHeight + 0.05
    );

    const lerpFactor = 1 - Math.exp(-this.tuning.crouchTransitionSpeed * dt);
    const prevHalfHeight = this.currentHalfHeight;
    this.currentHalfHeight += (targetHalfHeight - this.currentHalfHeight) * lerpFactor;

    const halfDelta = this.currentHalfHeight - prevHalfHeight;
    if (Math.abs(halfDelta) > 0.00001) {
      this.collider.position.y += halfDelta;
      this.collider.ellipsoid.y = this.currentHalfHeight;
    }
  }

  private hasHeadroomToStand(): boolean {
    const feetY = this.collider.position.y - this.currentHalfHeight;
    const origin = new Vector3(
      this.collider.position.x,
      feetY + this.tuning.crouchHeight * 0.5,
      this.collider.position.z
    );
    const neededLength =
      this.tuning.standingHeight - this.tuning.crouchHeight * 0.5 + 0.08;
    const ray = new Ray(origin, Vector3.Up(), neededLength);
    const hit = this.scene.pickWithRay(ray, (mesh) =>
      isWalkableCollisionMesh(mesh, this.collider)
    );
    return !hit?.hit;
  }

  private moveHorizontalWithStepAndSlide(horizDisp: Vector3): void {
    const desiredDist = Math.hypot(horizDisp.x, horizDisp.z);
    if (desiredDist < 0.00005) return;

    const startPos = this.collider.position.clone();
    this.collider.moveWithCollisions(horizDisp);

    const movedX = this.collider.position.x - startPos.x;
    const movedZ = this.collider.position.z - startPos.z;
    const actualDist = Math.hypot(movedX, movedZ);

    // If obstructed while grounded (or near ground), attempt smooth step-up for stairs/escalators
    if ((this.grounded || this.coyoteTimer > 0) && actualDist < desiredDist * 0.55) {
      const blockedPos = this.collider.position.clone();
      const stepH = this.tuning.stepAssistHeight;

      this.collider.position.copyFrom(startPos);
      this.collider.moveWithCollisions(new Vector3(0, stepH, 0));
      const liftedY = this.collider.position.y;
      const actualLift = liftedY - startPos.y;

      if (actualLift > 0.06) {
        this.collider.moveWithCollisions(horizDisp);
        const stepMovedDist = Math.hypot(
          this.collider.position.x - startPos.x,
          this.collider.position.z - startPos.z
        );

        if (stepMovedDist > actualDist + 0.004) {
          const stepGround = this.probeGround(actualLift + 0.25);
          if (stepGround.grounded) {
            const newCenterY = stepGround.groundY + this.currentHalfHeight + 0.005;
            if (newCenterY <= liftedY + 0.05) {
              this.collider.position.y = newCenterY;
              this.grounded = true;
              return;
            }
          }
        }
      }

      this.collider.position.copyFrom(blockedPos);

      // Smooth oblique wall-slide assist when walking diagonally against walls/pillars
      if (actualDist < desiredDist * 0.35 && desiredDist > 0.001) {
        const dir = new Vector3(horizDisp.x / desiredDist, 0, horizDisp.z / desiredDist);
        const probeRay = new Ray(
          this.collider.position.clone(),
          dir,
          this.tuning.playerRadius + desiredDist + 0.12
        );
        const wallHit = this.scene.pickWithRay(probeRay, (mesh) =>
          isWalkableCollisionMesh(mesh, this.collider)
        );
        if (wallHit?.hit) {
          const n = wallHit.getNormal(true, true);
          if (n && Math.abs(n.y) < 0.45) {
            const nx = n.x;
            const nz = n.z;
            const nLen = Math.hypot(nx, nz);
            if (nLen > 0.001) {
              const ux = nx / nLen;
              const uz = nz / nLen;
              const dot = horizDisp.x * ux + horizDisp.z * uz;
              if (dot < 0) {
                const slideX = horizDisp.x - ux * dot;
                const slideZ = horizDisp.z - uz * dot;
                this.collider.moveWithCollisions(new Vector3(slideX * 0.85, 0, slideZ * 0.85));
              }
            }
          }
        }
      }
    }
  }

  private probeGround(extraDepth = 0.2): { grounded: boolean; groundY: number; normalY: number } {
    const feetY = this.collider.position.y - this.currentHalfHeight;
    const probeOriginOffset = 0.36;
    const rayLength = probeOriginOffset + extraDepth;
    const r = this.tuning.playerRadius * 0.65;

    const offsets: Array<[number, number]> = [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ];

    let bestY = -Infinity;
    let bestNormalY = 0;
    let found = false;

    for (let i = 0; i < offsets.length; i++) {
      const ox = offsets[i][0];
      const oz = offsets[i][1];
      const origin = new Vector3(
        this.collider.position.x + ox,
        feetY + probeOriginOffset,
        this.collider.position.z + oz
      );
      const ray = new Ray(origin, Vector3.Down(), rayLength);
      const hit = this.scene.pickWithRay(ray, (mesh) =>
        isWalkableCollisionMesh(mesh, this.collider)
      );

      if (hit?.hit && hit.pickedPoint) {
        const normal = hit.getNormal(true, true);
        const ny = normal ? normal.y : 1;
        if (ny >= this.tuning.maxSlopeCosine && hit.pickedPoint.y > bestY) {
          bestY = hit.pickedPoint.y;
          bestNormalY = ny;
          found = true;
        }
      }
    }

    return {
      grounded: found,
      groundY: found ? bestY : feetY,
      normalY: bestNormalY,
    };
  }

  private updateCameraPolish(dt: number): void {
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const movingOnGround = this.grounded && horizSpeed > 0.35 && this.slideTimer <= 0;

    // Landing thump spring
    const springK = 150;
    const damping = 19;
    const springForce = -springK * this.landDip - damping * this.landDipVelocity;
    this.landDipVelocity += springForce * dt;
    this.landDip = clamp(
      this.landDip + this.landDipVelocity * dt,
      -this.tuning.landThumpMaxDip,
      0.04
    );

    // Subtle CoD strafe & slide camera roll
    const adsRollAtten = 1 - this.aim.getAdsProgress() * 0.82;
    const slideRoll = this.slideTimer > 0 ? -0.055 : 0;
    this.aim.setTargetCameraRoll(
      -this.strafeSmooth * this.tuning.strafeCameraRollRad * adsRollAtten + slideRoll
    );

    // Walk bob & rhythmic footsteps
    const targetBobBlend = movingOnGround
      ? clamp(horizSpeed / this.tuning.walkSpeed, 0, 1.35) *
        (1 - this.aim.getAdsProgress() * (1 - this.tuning.adsBobAttenuation))
      : 0;
    this.bobBlend += (targetBobBlend - this.bobBlend) * (1 - Math.exp(-10 * dt));

    if (movingOnGround) {
      const freqMult =
        1 +
        (this.tuning.sprintBobMultiplier - 1) * this.sprintProgress -
        (this.isCrouchingState ? 0.35 : 0);
      this.bobPhase += dt * this.tuning.walkBobFrequency * freqMult;

      const stepInterval = this.isSprintingState
        ? this.tuning.footstepIntervalSprint
        : this.isCrouchingState
          ? this.tuning.footstepIntervalCrouch
          : this.tuning.footstepIntervalWalk;
      this.footstepTimer += dt;
      if (this.footstepTimer >= stepInterval) {
        this.footstepTimer = 0;
        this.eventBus.emit('audio:play', {
          id: 'footstep',
          volume: this.isCrouchingState ? 0.2 : this.isSprintingState ? 0.52 : 0.36,
          pitch: 0.92 + Math.random() * 0.16,
        });
      }
    } else {
      this.footstepTimer = this.tuning.footstepIntervalWalk * 0.65;
    }

    const bobY = Math.sin(this.bobPhase * 2) * this.tuning.walkBobAmplitudeY * this.bobBlend;
    const bobX = Math.cos(this.bobPhase) * this.tuning.walkBobAmplitudeX * this.bobBlend;

    this.syncCameraPosition(bobX, bobY + this.landDip);
  }

  private syncCameraPosition(localOffsetX: number, localOffsetY: number): void {
    const feetY = this.collider.position.y - this.currentHalfHeight;
    const shake = this.aim.getShakeCameraPositionOffset();
    const totalRight = localOffsetX + shake.x;
    const totalUp = localOffsetY + shake.y;

    const yaw = this.aim.getYaw();
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const camX = this.collider.position.x + rightX * totalRight;
    const camY = feetY + this.currentEyeHeight + totalUp;
    const camZ = this.collider.position.z + rightZ * totalRight;

    this.camera.position.set(
      Number.isFinite(camX) ? camX : 0,
      Number.isFinite(camY) ? camY : this.tuning.standingEyeHeight,
      Number.isFinite(camZ) ? camZ : 0
    );
  }

  private updateZoneTracking(): void {
    if (!this.levelData || this.levelData.zones.length === 0) return;
    const pos = this.getPosition();

    for (const zone of this.levelData.zones) {
      if (
        pos.x >= zone.min.x &&
        pos.x <= zone.max.x &&
        pos.y >= zone.min.y &&
        pos.y <= zone.max.y &&
        pos.z >= zone.min.z &&
        pos.z <= zone.max.z
      ) {
        if (zone.id !== this.currentZoneId) {
          this.currentZoneId = zone.id;
          this.eventBus.emit('player:zone_changed', {
            zoneId: zone.id,
            zoneName: zone.name,
          });
        }
        return;
      }
    }
  }

  private handleExplosionImpact(
    origin: Vec3,
    radius: number,
    damage: number,
    source: 'grenade' | 'canister' | 'scripted'
  ): void {
    if (this.health.isDead() || radius <= 0) return;
    const playerPos = toVector3(this.getPosition());
    const blastPos = toVector3(origin);
    const diff = playerPos.subtract(blastPos);
    const dist = diff.length();

    if (source === 'scripted' && dist < radius * 2.4) {
      const shakeFactor = 1 - dist / (radius * 2.4);
      this.applyScreenShake(clamp(shakeFactor * 0.65, 0.12, 0.65), 0.35);
    }

    if (dist > radius) return;

    const dir = dist > 0.001 ? diff.scale(1 / dist) : Vector3.Up();
    const losRay = new Ray(
      blastPos.add(new Vector3(0, 0.25, 0)),
      dir,
      Math.max(0.1, dist - 0.35)
    );
    const coverHit = this.scene.pickWithRay(losRay, (mesh) =>
      isWalkableCollisionMesh(mesh, this.collider)
    );
    const coverMult = coverHit?.hit ? 0.25 : 1.0;

    const falloff = clamp(1 - dist / radius, 0.1, 1.0);
    const splashDamage = damage * falloff * this.tuning.explosionSelfDamageMult * coverMult;

    if (splashDamage >= 2) {
      this.health.applyDamage(splashDamage, origin);
    }

    const knockStrength = 8.5 * falloff * coverMult;
    this.applyKnockback({
      x: dir.x * knockStrength,
      y: Math.max(2.2, dir.y * knockStrength + 2.8 * falloff),
      z: dir.z * knockStrength,
    });
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;

    this.aim.dispose();
    this.health.dispose();
    this.gamepad.dispose();
    this.collider.dispose();
  }
}
