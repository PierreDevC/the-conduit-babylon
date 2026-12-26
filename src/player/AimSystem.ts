import { Matrix, Ray, Scene, UniversalCamera, Vector3 } from '@babylonjs/core';
import { DEFAULT_SETTINGS, SettingsConfig } from '../core/types';

export interface ScreenShakeState {
  intensity: number;
  durationSec: number;
  elapsedSec: number;
  seed: number;
}

const MAX_PITCH_RAD = 1.4835; // +/- 85 deg
const MIN_PITCH_RAD = -MAX_PITCH_RAD;
const PC_BASE_SENS = 0.0022;
const GAMEPAD_BASE_YAW_RAD_PER_SEC = 2.85;
const GAMEPAD_BASE_PITCH_RAD_PER_SEC = 1.95;
const SCOPE_SENS_CAP = 0.38;
const RECOIL_RECOVERY_SPEED = 7.8;
const MAX_MOUSE_DELTA_PX = 350;
const QUICK_TURN_DURATION_SEC = 0.22;
const QUICK_TURN_COOLDOWN_SEC = 0.45;
const SPRINT_FOV_BOOST_DEG = 7.0;

function finiteOrZero(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Call of Duty-grade PC Mouse + Gamepad FPS aiming system:
 * - Pure PC mouse-look (pointer-locked, spike-sanitized) + analog Gamepad Right Stick look
 * - Dynamic FOV blending for Tactical Sprint (+7 deg) and True Iron-Sight / Optic ADS
 * - Per-setting ADS sensitivity multiplier (tighter for scoped optics)
 * - Smooth strafe camera roll, recoil spring recovery, screen shake, and zero-NaN guards
 */
export class AimSystem {
  private readonly camera: UniversalCamera;
  private readonly scene: Scene;

  private settings: SettingsConfig = { ...DEFAULT_SETTINGS };
  private enabled = false;
  private pointerLocked = false;

  // Authoritative look angles (radians)
  private yaw = 0;
  private pitch = 0;

  // Recoil offsets (radians) smoothly recovered back to 0
  private recoilPitch = 0;
  private recoilYaw = 0;
  private recoilRoll = 0;

  // Latest frame look delta (for procedural weapon inertia sway)
  private lastDeltaX = 0;
  private lastDeltaY = 0;
  private pendingMouseX = 0;
  private pendingMouseY = 0;

  // Gamepad look input fed each frame by PlayerController
  private gamepadLookX = 0;
  private gamepadLookY = 0;

  // Keyboard arrow-key look fallback
  private keysHeld = new Set<string>();

  // Smooth ADS & Sprint FOV state
  private adsProgress = 0;
  private adsFovDeg = 54;
  private sprintProgress = 0;

  // Strafe & slide camera roll
  private targetCameraRoll = 0;
  private currentCameraRoll = 0;

  // Quick 180-degree turn (X key)
  private quickTurnRemaining = 0;
  private quickTurnCooldown = 0;

  // Screen shakes
  private shakes: ScreenShakeState[] = [];
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private shakeRoll = 0;

  // Bound DOM listeners
  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onWindowBlurBound: () => void;

  constructor(
    camera: UniversalCamera,
    _canvas: HTMLCanvasElement,
    scene: Scene,
    initialSettings?: SettingsConfig
  ) {
    this.camera = camera;
    this.scene = scene;
    if (initialSettings) {
      this.settings = { ...initialSettings };
    }

    this.yaw = finiteOrZero(camera.rotation.y);
    this.pitch = clamp(finiteOrZero(camera.rotation.x), MIN_PITCH_RAD, MAX_PITCH_RAD);

    this.onMouseMoveBound = (e: MouseEvent) => this.handleMouseMove(e);
    this.onKeyDownBound = (e: KeyboardEvent) => {
      this.keysHeld.add(e.code);
      if (this.enabled && e.code === 'KeyX' && !e.repeat && this.quickTurnCooldown <= 0) {
        this.quickTurnRemaining = Math.PI;
        this.quickTurnCooldown = QUICK_TURN_COOLDOWN_SEC;
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => this.keysHeld.delete(e.code);
    this.onWindowBlurBound = () => {
      this.keysHeld.clear();
      this.pendingMouseX = 0;
      this.pendingMouseY = 0;
    };

    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
  }

  // --------------------------------------------------------------------------
  // Configuration & External Hooks
  // --------------------------------------------------------------------------

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pendingMouseX = 0;
      this.pendingMouseY = 0;
      this.lastDeltaX = 0;
      this.lastDeltaY = 0;
      this.gamepadLookX = 0;
      this.gamepadLookY = 0;
      this.keysHeld.clear();
    }
  }

  public setPointerLocked(locked: boolean): void {
    this.pointerLocked = locked;
    if (!locked) {
      this.pendingMouseX = 0;
      this.pendingMouseY = 0;
    }
  }

  public updateSettings(settings: SettingsConfig): void {
    this.settings = { ...settings };
  }

  public setGamepadLook(lookX: number, lookY: number): void {
    this.gamepadLookX = finiteOrZero(lookX);
    this.gamepadLookY = finiteOrZero(lookY);
  }

  public setSprintProgress(progress: number): void {
    this.sprintProgress = clamp(progress, 0, 1);
  }

  public setTargetCameraRoll(rollRad: number): void {
    this.targetCameraRoll = clamp(finiteOrZero(rollRad), -0.1, 0.1);
  }

  public setAdsProgress(progress: number, targetFovDeg: number): void {
    this.adsProgress = clamp(progress, 0, 1);
    if (Number.isFinite(targetFovDeg) && targetFovDeg >= 16 && targetFovDeg <= 100) {
      this.adsFovDeg = targetFovDeg;
    }
  }

  /**
   * Convenience helper for boolean ADS callers.
   */
  public setAdsState(isAds: boolean, targetFovDeg: number): void {
    this.setAdsProgress(isAds ? 1 : 0, targetFovDeg);
  }

  public getAdsProgress(): number {
    return this.adsProgress;
  }

  public setLookAngles(yaw: number, pitch = 0): void {
    this.yaw = finiteOrZero(yaw);
    this.pitch = clamp(finiteOrZero(pitch), MIN_PITCH_RAD, MAX_PITCH_RAD);
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilRoll = 0;
    this.applyCameraRotation();
  }

  public getYaw(): number {
    return this.yaw;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public getLookDelta(): { x: number; y: number } {
    return { x: this.lastDeltaX, y: this.lastDeltaY };
  }

  public addRecoil(pitchRad: number, yawRad: number): void {
    const p = finiteOrZero(pitchRad);
    const y = finiteOrZero(yawRad);
    this.recoilPitch = clamp(this.recoilPitch - Math.abs(p), -0.32, 0.32);
    this.recoilYaw = clamp(this.recoilYaw + y, -0.22, 0.22);
    this.recoilRoll = clamp(this.recoilRoll + (Math.random() * 2 - 1) * Math.abs(p) * 0.45, -0.06, 0.06);
    // Subtle permanent climb component for authentic tactical gunfeel
    this.pitch = clamp(this.pitch - Math.abs(p) * 0.22, MIN_PITCH_RAD, MAX_PITCH_RAD);
  }

  public applyScreenShake(intensity: number, durationSec: number): void {
    if (!Number.isFinite(intensity) || !Number.isFinite(durationSec)) return;
    if (intensity <= 0 || durationSec <= 0) return;
    this.shakes.push({
      intensity: clamp(intensity, 0, 1.5),
      durationSec: clamp(durationSec, 0.02, 2.5),
      elapsedSec: 0,
      seed: Math.random() * 100,
    });
  }

  public getShakeCameraPositionOffset(): { x: number; y: number } {
    return { x: this.shakeOffsetX, y: this.shakeOffsetY };
  }

  public reset(): void {
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilRoll = 0;
    this.pendingMouseX = 0;
    this.pendingMouseY = 0;
    this.lastDeltaX = 0;
    this.lastDeltaY = 0;
    this.gamepadLookX = 0;
    this.gamepadLookY = 0;
    this.adsProgress = 0;
    this.sprintProgress = 0;
    this.targetCameraRoll = 0;
    this.currentCameraRoll = 0;
    this.quickTurnRemaining = 0;
    this.quickTurnCooldown = 0;
    this.shakes = [];
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.shakeRoll = 0;
  }

  // --------------------------------------------------------------------------
  // Mouse Input
  // --------------------------------------------------------------------------

  private handleMouseMove(e: MouseEvent): void {
    if (!this.enabled || !this.pointerLocked) return;

    const rawDx = finiteOrZero(e.movementX);
    const rawDy = finiteOrZero(e.movementY);
    if (Math.abs(rawDx) > MAX_MOUSE_DELTA_PX || Math.abs(rawDy) > MAX_MOUSE_DELTA_PX) {
      return;
    }

    this.pendingMouseX += rawDx;
    this.pendingMouseY += rawDy;
  }

  // --------------------------------------------------------------------------
  // Frame Update
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    const safeDt = clamp(dt, 0.0001, 0.05);

    // Dynamic FOV: Base + Tactical Sprint Boost (+7 deg) + ADS Zoom
    const baseFovDeg = clamp(this.settings.fov, 55, 110);
    const sprintBoost = this.sprintProgress * SPRINT_FOV_BOOST_DEG * (1 - this.adsProgress);
    const currentFovDeg = clamp(
      baseFovDeg + sprintBoost + (this.adsFovDeg - baseFovDeg) * this.adsProgress,
      18,
      115
    );
    this.camera.fov = (currentFovDeg * Math.PI) / 180;

    // Sensitivity scaling during ADS (respects user adsSensitivityMultiplier, tighter on scopes)
    const configuredAdsMult = clamp(this.settings.adsSensitivityMultiplier, 0.2, 1.0);
    const targetAdsMult =
      this.adsFovDeg <= 40 ? Math.min(SCOPE_SENS_CAP, configuredAdsMult) : configuredAdsMult;
    const adsSensFactor = 1 - (1 - targetAdsMult) * this.adsProgress;
    const ySign = this.settings.invertY ? -1 : 1;

    // Quick 180-degree turn
    if (this.quickTurnCooldown > 0) {
      this.quickTurnCooldown = Math.max(0, this.quickTurnCooldown - safeDt);
    }
    if (this.quickTurnRemaining > 0) {
      const step = Math.min(this.quickTurnRemaining, (Math.PI / QUICK_TURN_DURATION_SEC) * safeDt);
      this.yaw += step;
      this.quickTurnRemaining -= step;
    }

    // Consume mouse delta
    const dx = this.pendingMouseX;
    const dy = this.pendingMouseY;
    this.pendingMouseX = 0;
    this.pendingMouseY = 0;

    let frameSwayX = dx;
    let frameSwayY = dy;

    if (this.enabled) {
      // 1. Crisp PC Mouse Look
      const mouseSens = this.settings.mouseSensitivity * PC_BASE_SENS * adsSensFactor;
      this.yaw += dx * mouseSens;
      this.pitch = clamp(this.pitch + dy * mouseSens * ySign, MIN_PITCH_RAD, MAX_PITCH_RAD);

      // 2. Gamepad Right Stick Look (radial deadzone + exponential curve)
      if (Math.abs(this.gamepadLookX) > 0.0001 || Math.abs(this.gamepadLookY) > 0.0001) {
        const gpSens = clamp(this.settings.gamepadSensitivity, 0.2, 3.0) * adsSensFactor;
        const gpYaw = this.gamepadLookX * GAMEPAD_BASE_YAW_RAD_PER_SEC * gpSens * safeDt;
        const gpPitch =
          this.gamepadLookY * GAMEPAD_BASE_PITCH_RAD_PER_SEC * gpSens * ySign * safeDt;
        this.yaw += gpYaw;
        this.pitch = clamp(this.pitch + gpPitch, MIN_PITCH_RAD, MAX_PITCH_RAD);
        frameSwayX += this.gamepadLookX * 26;
        frameSwayY += this.gamepadLookY * 22;
      }

      // 3. Arrow-key look fallback
      const arrowYawSpeed = 2.0 * adsSensFactor;
      const arrowPitchSpeed = 1.45 * adsSensFactor;
      if (this.keysHeld.has('ArrowLeft')) this.yaw -= arrowYawSpeed * safeDt;
      if (this.keysHeld.has('ArrowRight')) this.yaw += arrowYawSpeed * safeDt;
      if (this.keysHeld.has('ArrowUp')) {
        this.pitch = clamp(this.pitch - arrowPitchSpeed * safeDt, MIN_PITCH_RAD, MAX_PITCH_RAD);
      }
      if (this.keysHeld.has('ArrowDown')) {
        this.pitch = clamp(this.pitch + arrowPitchSpeed * safeDt, MIN_PITCH_RAD, MAX_PITCH_RAD);
      }
    }

    this.lastDeltaX = frameSwayX;
    this.lastDeltaY = frameSwayY;

    // Wrap yaw cleanly to [-PI, PI]
    if (this.yaw > Math.PI || this.yaw < -Math.PI) {
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    }

    // Smooth recoil spring recovery
    const recoilDecay = Math.exp(-RECOIL_RECOVERY_SPEED * safeDt);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;
    this.recoilRoll *= Math.exp(-12 * safeDt);
    if (Math.abs(this.recoilPitch) < 0.0001) this.recoilPitch = 0;
    if (Math.abs(this.recoilYaw) < 0.0001) this.recoilYaw = 0;
    if (Math.abs(this.recoilRoll) < 0.0001) this.recoilRoll = 0;

    // Smooth strafe / slide camera roll
    const rollLerp = 1 - Math.exp(-11 * safeDt);
    this.currentCameraRoll += (this.targetCameraRoll - this.currentCameraRoll) * rollLerp;

    // Update screen shakes
    this.updateShakes(safeDt);

    // Apply sanitized rotation to Babylon camera
    this.applyCameraRotation();
  }

  private updateShakes(dt: number): void {
    let offsetX = 0;
    let offsetY = 0;
    let roll = 0;

    for (let i = this.shakes.length - 1; i >= 0; i--) {
      const s = this.shakes[i];
      s.elapsedSec += dt;
      if (s.elapsedSec >= s.durationSec) {
        this.shakes.splice(i, 1);
        continue;
      }
      const progress = s.elapsedSec / s.durationSec;
      const decay = (1 - progress) * (1 - progress);
      const t = s.elapsedSec * 38 + s.seed;
      const amp = s.intensity * decay;

      offsetX += Math.sin(t * 1.13) * amp * 0.055;
      offsetY += Math.cos(t * 1.47) * amp * 0.065;
      roll += Math.sin(t * 0.91) * amp * 0.045;
    }

    this.shakeOffsetX = finiteOrZero(offsetX);
    this.shakeOffsetY = finiteOrZero(offsetY);
    this.shakeRoll = finiteOrZero(roll);
  }

  private applyCameraRotation(): void {
    const finalPitch = clamp(
      finiteOrZero(this.pitch + this.recoilPitch),
      MIN_PITCH_RAD,
      MAX_PITCH_RAD
    );
    const finalYaw = finiteOrZero(this.yaw + this.recoilYaw);
    const finalRoll = clamp(
      finiteOrZero(this.currentCameraRoll + this.recoilRoll + this.shakeRoll),
      -0.16,
      0.16
    );

    this.camera.rotation.x = finalPitch;
    this.camera.rotation.y = finalYaw;
    this.camera.rotation.z = finalRoll;
  }

  // --------------------------------------------------------------------------
  // Center-Screen Picking Ray
  // --------------------------------------------------------------------------

  public getAimRay(maxLength = 150): Ray {
    const engine = this.scene.getEngine();
    const renderW = engine.getRenderWidth();
    const renderH = engine.getRenderHeight();

    if (renderW > 1 && renderH > 1) {
      const ray = this.scene.createPickingRay(
        renderW * 0.5,
        renderH * 0.5,
        Matrix.Identity(),
        this.camera
      );
      ray.length = maxLength;
      if (
        Number.isFinite(ray.direction.x) &&
        Number.isFinite(ray.direction.y) &&
        Number.isFinite(ray.direction.z) &&
        ray.direction.lengthSquared() > 0.0001
      ) {
        ray.direction.normalize();
        return ray;
      }
    }

    const forward = this.camera.getDirection(Vector3.Forward()).normalize();
    return new Ray(this.camera.globalPosition.clone(), forward, maxLength);
  }

  public dispose(): void {
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    this.keysHeld.clear();
    this.shakes = [];
  }
}
