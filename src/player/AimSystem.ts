import { Matrix, Ray, Scene, UniversalCamera, Vector3 } from '@babylonjs/core';
import { AimMode, DEFAULT_SETTINGS, SettingsConfig } from '../core/types';

export interface ScreenShakeState {
  intensity: number;
  durationSec: number;
  elapsedSec: number;
  seed: number;
}

const MAX_PITCH_RAD = 1.4835; // 85 degrees
const MIN_PITCH_RAD = -MAX_PITCH_RAD;
const PC_BASE_SENS = 0.0022;
const WII_RETICLE_SENS = 0.0018;
const WII_RETICLE_LIMIT = 0.92;
const ADS_SENS_MULTIPLIER = 0.55;
const SCOPE_SENS_MULTIPLIER = 0.38;
const RECOIL_RECOVERY_SPEED = 6.5;
const MAX_MOUSE_DELTA_PX = 350;
const QUICK_TURN_DURATION_SEC = 0.22;
const QUICK_TURN_COOLDOWN_SEC = 0.45;

function finiteOrZero(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Dual-mode FPS aiming system:
 *  1) 'pc': Crisp standard pointer-lock FPS mouse-look (reticle locked at center).
 *  2) 'wii-deadzone': Authentic *The Conduit* Wii bounding-box deadzone aim
 *     (reticle moves freely inside the configurable inner deadzone box and smoothly
 *      turns the camera as the reticle approaches the viewport edges).
 *
 * Guarantees zero NaN camera rotations under any mouse/DOM edge case.
 */
export class AimSystem {
  private readonly camera: UniversalCamera;
  private readonly canvas: HTMLCanvasElement;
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

  // Wii deadzone reticle in normalized [-1, 1] viewport coordinates
  // (+x right, +y down for screen space consistency with HUD reticle)
  private reticleX = 0;
  private reticleY = 0;

  // Latest frame mouse delta for weapon look-sway feedback
  private lastDeltaX = 0;
  private lastDeltaY = 0;
  private pendingMouseX = 0;
  private pendingMouseY = 0;

  // Keyboard look fallback (Arrow keys) for accessibility / automated testing
  private keysHeld = new Set<string>();

  // ADS state & FOV interpolation
  private isAds = false;
  private adsAlpha = 0;
  private adsFovDeg = 58;

  // Quick 180° turn (X key, authentic Conduit Wii homage)
  private quickTurnRemaining = 0;
  private quickTurnCooldown = 0;

  // Screen shakes
  private shakes: ScreenShakeState[] = [];
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private shakeRoll = 0;

  // Bound listeners
  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onWindowBlurBound: () => void;

  constructor(
    camera: UniversalCamera,
    canvas: HTMLCanvasElement,
    scene: Scene,
    initialSettings?: SettingsConfig
  ) {
    this.camera = camera;
    this.canvas = canvas;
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
  // Configuration & Lifecycle
  // --------------------------------------------------------------------------

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pendingMouseX = 0;
      this.pendingMouseY = 0;
      this.lastDeltaX = 0;
      this.lastDeltaY = 0;
      this.keysHeld.clear();
    }
  }

  public setPointerLocked(locked: boolean): void {
    this.pointerLocked = locked;
    if (!locked && this.settings.aimMode === 'pc') {
      this.pendingMouseX = 0;
      this.pendingMouseY = 0;
    }
  }

  public updateSettings(settings: SettingsConfig): void {
    const prevMode: AimMode = this.settings.aimMode;
    this.settings = { ...settings };
    if (prevMode !== settings.aimMode && settings.aimMode === 'pc') {
      this.reticleX = 0;
      this.reticleY = 0;
    }
  }

  public getAimMode(): AimMode {
    return this.settings.aimMode;
  }

  public setLookAngles(yaw: number, pitch = 0): void {
    this.yaw = finiteOrZero(yaw);
    this.pitch = clamp(finiteOrZero(pitch), MIN_PITCH_RAD, MAX_PITCH_RAD);
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.reticleX = 0;
    this.reticleY = 0;
    this.applyCameraRotation();
  }

  public getYaw(): number {
    return this.yaw;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public getReticleNormalized(): { x: number; y: number } {
    if (this.settings.aimMode === 'pc') {
      return { x: 0, y: 0 };
    }
    return { x: this.reticleX, y: this.reticleY };
  }

  public getLookDelta(): { x: number; y: number } {
    return { x: this.lastDeltaX, y: this.lastDeltaY };
  }

  public setAdsState(isAds: boolean, targetFovDeg: number): void {
    this.isAds = isAds;
    if (Number.isFinite(targetFovDeg) && targetFovDeg > 15 && targetFovDeg < 110) {
      this.adsFovDeg = targetFovDeg;
    }
  }

  public getAdsAlpha(): number {
    return this.adsAlpha;
  }

  public addRecoil(pitchRad: number, yawRad: number): void {
    const p = finiteOrZero(pitchRad);
    const y = finiteOrZero(yawRad);
    // Negative pitch looks UP in Babylon right/left-handed camera (rotation.x < 0 is up)
    this.recoilPitch = clamp(this.recoilPitch - Math.abs(p), -0.32, 0.32);
    this.recoilYaw = clamp(this.recoilYaw + y, -0.22, 0.22);
    // Subtle permanent climb component for weighty gunfeel
    this.pitch = clamp(this.pitch - Math.abs(p) * 0.25, MIN_PITCH_RAD, MAX_PITCH_RAD);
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
    this.reticleX = 0;
    this.reticleY = 0;
    this.pendingMouseX = 0;
    this.pendingMouseY = 0;
    this.lastDeltaX = 0;
    this.lastDeltaY = 0;
    this.isAds = false;
    this.adsAlpha = 0;
    this.quickTurnRemaining = 0;
    this.quickTurnCooldown = 0;
    this.shakes = [];
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.shakeRoll = 0;
  }

  // --------------------------------------------------------------------------
  // Input Handling
  // --------------------------------------------------------------------------

  private handleMouseMove(e: MouseEvent): void {
    if (!this.enabled) return;

    // Discard anomalous browser pointer-lock jumps per physics-tuning.json
    const rawDx = finiteOrZero(e.movementX);
    const rawDy = finiteOrZero(e.movementY);
    if (Math.abs(rawDx) > MAX_MOUSE_DELTA_PX || Math.abs(rawDy) > MAX_MOUSE_DELTA_PX) {
      return;
    }
    const dx = rawDx;
    const dy = rawDy;

    if (this.settings.aimMode === 'pc') {
      if (this.pointerLocked) {
        this.pendingMouseX += dx;
        this.pendingMouseY += dy;
      }
      return;
    }

    // Wii-deadzone mode: works seamlessly both with pointer lock and free cursor
    if (this.pointerLocked) {
      const sens = this.settings.mouseSensitivity * WII_RETICLE_SENS;
      const ySign = this.settings.invertY ? -1 : 1;
      this.reticleX = clamp(this.reticleX + dx * sens, -WII_RETICLE_LIMIT, WII_RETICLE_LIMIT);
      this.reticleY = clamp(
        this.reticleY + dy * sens * ySign,
        -WII_RETICLE_LIMIT,
        WII_RETICLE_LIMIT
      );
      this.pendingMouseX += dx;
      this.pendingMouseY += dy;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        this.reticleX = clamp(nx, -WII_RETICLE_LIMIT, WII_RETICLE_LIMIT);
        this.reticleY = clamp(
          this.settings.invertY ? -ny : ny,
          -WII_RETICLE_LIMIT,
          WII_RETICLE_LIMIT
        );
      }
    }
  }

  // --------------------------------------------------------------------------
  // Per-Frame Update
  // --------------------------------------------------------------------------

  public update(dt: number): void {
    const safeDt = clamp(dt, 0.0001, 0.05);

    // Smooth ADS alpha & camera FOV
    const adsTarget = this.isAds ? 1 : 0;
    const adsLerp = 1 - Math.exp(-14 * safeDt);
    this.adsAlpha += (adsTarget - this.adsAlpha) * adsLerp;
    if (Math.abs(this.adsAlpha - adsTarget) < 0.001) {
      this.adsAlpha = adsTarget;
    }

    const baseFovDeg = clamp(this.settings.fov, 55, 110);
    const currentFovDeg = baseFovDeg + (this.adsFovDeg - baseFovDeg) * this.adsAlpha;
    this.camera.fov = (currentFovDeg * Math.PI) / 180;

    // Sensitivity scales smoothly while ADS (tighter for scoped optics like SCAR/Sniper)
    const targetAdsMult = this.adsFovDeg <= 40 ? SCOPE_SENS_MULTIPLIER : ADS_SENS_MULTIPLIER;
    const adsSensFactor = 1 - (1 - targetAdsMult) * this.adsAlpha;
    const ySign = this.settings.invertY ? -1 : 1;

    // Quick 180° turn interpolation
    if (this.quickTurnCooldown > 0) {
      this.quickTurnCooldown = Math.max(0, this.quickTurnCooldown - safeDt);
    }
    if (this.quickTurnRemaining > 0) {
      const step = Math.min(this.quickTurnRemaining, (Math.PI / QUICK_TURN_DURATION_SEC) * safeDt);
      this.yaw += step;
      this.quickTurnRemaining -= step;
    }

    // Consume accumulated mouse delta
    const dx = this.pendingMouseX;
    const dy = this.pendingMouseY;
    this.pendingMouseX = 0;
    this.pendingMouseY = 0;
    this.lastDeltaX = dx;
    this.lastDeltaY = dy;

    if (this.enabled) {
      if (this.settings.aimMode === 'pc') {
        const sens = this.settings.mouseSensitivity * PC_BASE_SENS * adsSensFactor;
        this.yaw += dx * sens;
        this.pitch = clamp(this.pitch + dy * sens * ySign, MIN_PITCH_RAD, MAX_PITCH_RAD);
        this.reticleX = 0;
        this.reticleY = 0;
      } else {
        // Authentic Wii bounding-box deadzone turning (per game-design-spec.md Section 3.2):
        // Reticle stays free inside the deadzone box; outside it smoothly rotates camera.
        const rawHalfW = clamp(this.settings.deadzoneWidth, 0.05, 0.6);
        const rawHalfH = clamp(this.settings.deadzoneHeight, 0.05, 0.5);
        const halfDeadW = rawHalfW + (0.06 - rawHalfW) * this.adsAlpha;
        const halfDeadH = rawHalfH + (0.06 - rawHalfH) * this.adsAlpha;
        const turnSpeed = clamp(this.settings.wiiTurnSpeed, 0.8, 5.5) * adsSensFactor;

        if (Math.abs(this.reticleX) > halfDeadW) {
          const ex =
            Math.sign(this.reticleX) *
            Math.min(1, (Math.abs(this.reticleX) - halfDeadW) / Math.max(0.05, WII_RETICLE_LIMIT - halfDeadW));
          const curveX = 0.25 * ex + 0.75 * ex * Math.abs(ex);
          this.yaw += curveX * turnSpeed * safeDt;
        }

        if (Math.abs(this.reticleY) > halfDeadH) {
          const ey =
            Math.sign(this.reticleY) *
            Math.min(1, (Math.abs(this.reticleY) - halfDeadH) / Math.max(0.05, WII_RETICLE_LIMIT - halfDeadH));
          const curveY = 0.25 * ey + 0.75 * ey * Math.abs(ey);
          this.pitch = clamp(
            this.pitch + curveY * turnSpeed * 0.65 * safeDt,
            MIN_PITCH_RAD,
            MAX_PITCH_RAD
          );
        }

        // Smoothly recenter reticle while ADS in Wii mode for steady scoping
        if (this.isAds) {
          const recenter = 1 - Math.exp(-8.0 * safeDt);
          this.reticleX += (0 - this.reticleX) * recenter;
          this.reticleY += (0 - this.reticleY) * recenter;
        }
      }

      // Keyboard arrow-key look fallback (always smooth & safe)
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

    // Wrap yaw cleanly to [-PI, PI] to prevent floating-point drift over long play sessions
    if (this.yaw > Math.PI || this.yaw < -Math.PI) {
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    }

    // Recover recoil smoothly
    const recoilDecay = Math.exp(-RECOIL_RECOVERY_SPEED * safeDt);
    this.recoilPitch *= recoilDecay;
    this.recoilYaw *= recoilDecay;
    if (Math.abs(this.recoilPitch) < 0.0001) this.recoilPitch = 0;
    if (Math.abs(this.recoilYaw) < 0.0001) this.recoilYaw = 0;

    // Update active screen shakes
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
    const finalRoll = clamp(finiteOrZero(this.shakeRoll), -0.15, 0.15);

    this.camera.rotation.x = finalPitch;
    this.camera.rotation.y = finalYaw;
    this.camera.rotation.z = finalRoll;
  }

  // --------------------------------------------------------------------------
  // Accurate Reticle Picking Ray (Supports Both PC Center & Wii Deadzone Cursor)
  // --------------------------------------------------------------------------

  public getAimRay(maxLength = 150): Ray {
    const engine = this.scene.getEngine();
    const renderW = engine.getRenderWidth();
    const renderH = engine.getRenderHeight();

    if (renderW > 1 && renderH > 1) {
      const reticle = this.getReticleNormalized();
      const screenX = (reticle.x * 0.5 + 0.5) * renderW;
      const screenY = (reticle.y * 0.5 + 0.5) * renderH;
      const ray = this.scene.createPickingRay(screenX, screenY, Matrix.Identity(), this.camera);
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

    // Fallback straight forward from camera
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
