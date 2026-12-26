import { DEFAULT_SETTINGS, SettingsConfig } from '../core/types';

export interface GamepadSnapshot {
  connected: boolean;
  // Analog axes (after radial deadzone + curve)
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 back .. +1 forward
  lookX: number; // -1 left .. +1 right
  lookY: number; // -1 up   .. +1 down

  // Held states
  fireHeld: boolean;
  adsHeld: boolean;
  sprintHeld: boolean;
  crouchHeld: boolean;

  // Edge-triggered presses (true for 1 frame)
  firePressed: boolean;
  adsPressed: boolean;
  jumpPressed: boolean;
  crouchPressed: boolean;
  sprintPressed: boolean;
  reloadPressed: boolean;
  grenadePressed: boolean;
  weaponNextPressed: boolean;
  weaponSwapPressed: boolean;
  aseTogglePressed: boolean;
  meleePressed: boolean;
  pausePressed: boolean;
}

const EMPTY_SNAPSHOT: GamepadSnapshot = {
  connected: false,
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  fireHeld: false,
  adsHeld: false,
  sprintHeld: false,
  crouchHeld: false,
  firePressed: false,
  adsPressed: false,
  jumpPressed: false,
  crouchPressed: false,
  sprintPressed: false,
  reloadPressed: false,
  grenadePressed: false,
  weaponNextPressed: false,
  weaponSwapPressed: false,
  aseTogglePressed: false,
  meleePressed: false,
  pausePressed: false,
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < min ? min : v > max ? max : v;
}

/**
 * Applies radial deadzone and smooth exponential response curve to a 2D analog stick.
 */
function processStick(
  rawX: number,
  rawY: number,
  deadzone: number,
  exponent: number
): { x: number; y: number } {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  const dz = clamp(deadzone, 0.04, 0.45);
  if (mag <= dz) {
    return { x: 0, y: 0 };
  }
  const normalized = clamp((mag - dz) / (1 - dz), 0, 1);
  // Blend linear precision near deadzone with exponential acceleration near rim
  const curved = normalized * 0.3 + Math.pow(normalized, exponent) * 0.7;
  const scale = curved / mag;
  return { x: x * scale, y: y * scale };
}

function isButtonDown(gp: Gamepad, index: number, threshold = 0.35): boolean {
  const btn = gp.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value >= threshold;
}

/**
 * Full W3C Gamepad API input manager for PC controllers (Xbox / DualSense / standard layout):
 * - Left Stick: analog movement
 * - Right Stick: radial deadzone + exponential response curve look
 * - RT (7): Fire / ASE Scan | LT (6): ADS Zoom | X (2): Reload | A (0): Jump
 * - B (1) / R3 (11): Crouch / Slide | L3 (10): Sprint | RB (5): Frag Grenade
 * - Y (3) / LB (4): Weapon Swap | D-Pad Up (12): ASE | D-Pad Down (13): Melee | Start (9): Pause
 */
export class GamepadInput {
  private settings: SettingsConfig = { ...DEFAULT_SETTINGS };
  private connected = false;
  private prevButtons = new Map<string, boolean>();
  private snapshot: GamepadSnapshot = { ...EMPTY_SNAPSHOT };

  private readonly onConnectedBound: () => void;
  private readonly onDisconnectedBound: () => void;

  constructor(initialSettings?: SettingsConfig) {
    if (initialSettings) {
      this.settings = { ...initialSettings };
    }

    this.onConnectedBound = () => {
      this.connected = true;
    };
    this.onDisconnectedBound = () => {
      this.connected = this.findActiveGamepad() !== null;
    };

    window.addEventListener('gamepadconnected', this.onConnectedBound);
    window.addEventListener('gamepaddisconnected', this.onDisconnectedBound);
    this.connected = this.findActiveGamepad() !== null;
  }

  public updateSettings(settings: SettingsConfig): void {
    this.settings = { ...settings };
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getSnapshot(): Readonly<GamepadSnapshot> {
    return this.snapshot;
  }

  private findActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (pad && pad.connected) {
        return pad;
      }
    }
    return null;
  }

  private edge(key: string, down: boolean): boolean {
    const wasDown = this.prevButtons.get(key) ?? false;
    this.prevButtons.set(key, down);
    return down && !wasDown;
  }

  public poll(): Readonly<GamepadSnapshot> {
    const gp = this.findActiveGamepad();
    if (!gp) {
      this.connected = false;
      if (this.snapshot.connected) {
        this.snapshot = { ...EMPTY_SNAPSHOT };
        this.prevButtons.clear();
      }
      return this.snapshot;
    }

    this.connected = true;
    const dz = clamp(this.settings.gamepadDeadzone, 0.05, 0.4);

    // Left stick: axes[0] right, axes[1] down -> invert Y so up = +1 forward
    const leftStick = processStick(gp.axes[0] ?? 0, -(gp.axes[1] ?? 0), dz, 1.45);
    // Right stick: axes[2] right, axes[3] down -> exponential curve for surgical CoD look
    const rightStick = processStick(gp.axes[2] ?? 0, gp.axes[3] ?? 0, dz, 2.2);

    const fireDown = isButtonDown(gp, 7, 0.3);
    const adsDown = isButtonDown(gp, 6, 0.3);
    const jumpDown = isButtonDown(gp, 0);
    const crouchDown = isButtonDown(gp, 1) || isButtonDown(gp, 11);
    const reloadDown = isButtonDown(gp, 2);
    const swapYDown = isButtonDown(gp, 3);
    const swapLbDown = isButtonDown(gp, 4);
    const grenadeDown = isButtonDown(gp, 5);
    const pauseDown = isButtonDown(gp, 9);
    const sprintDown = isButtonDown(gp, 10);
    const aseDown = isButtonDown(gp, 12);
    const meleeDown = isButtonDown(gp, 13);
    const dpadRight = isButtonDown(gp, 15);
    const dpadLeft = isButtonDown(gp, 14);

    this.snapshot = {
      connected: true,
      moveX: leftStick.x,
      moveY: leftStick.y,
      lookX: rightStick.x,
      lookY: rightStick.y,
      fireHeld: fireDown,
      adsHeld: adsDown,
      sprintHeld: sprintDown,
      crouchHeld: crouchDown,
      firePressed: this.edge('fire', fireDown),
      adsPressed: this.edge('ads', adsDown),
      jumpPressed: this.edge('jump', jumpDown),
      crouchPressed: this.edge('crouch', crouchDown),
      sprintPressed: this.edge('sprint', sprintDown),
      reloadPressed: this.edge('reload', reloadDown),
      grenadePressed: this.edge('grenade', grenadeDown),
      weaponNextPressed: this.edge('wNext', swapLbDown || dpadRight),
      weaponSwapPressed: this.edge('wSwap', swapYDown || dpadLeft),
      aseTogglePressed: this.edge('ase', aseDown),
      meleePressed: this.edge('melee', meleeDown),
      pausePressed: this.edge('pause', pauseDown),
    };

    return this.snapshot;
  }

  public reset(): void {
    this.prevButtons.clear();
    this.snapshot = { ...EMPTY_SNAPSHOT, connected: this.connected };
  }

  public dispose(): void {
    window.removeEventListener('gamepadconnected', this.onConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.onDisconnectedBound);
    this.prevButtons.clear();
  }
}
