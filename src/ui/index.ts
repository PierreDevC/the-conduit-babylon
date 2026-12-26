import type { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  type GamePhase,
  type GameState,
  type HudSnapshot,
  type IUISubsystem,
  type SettingsConfig,
} from '../core/types';
import { HudManager } from './HudManager';
import { MainMenu } from './MainMenu';
import { PauseMenu } from './PauseMenu';
import { SettingsPanel } from './SettingsPanel';
import { injectConduitStyles } from './styles';

export interface UIManagerOptions {
  uiRoot: HTMLElement;
  eventBus: EventBus;
  initialSettings?: SettingsConfig;
  onUpdateSettings?: (partial: Partial<SettingsConfig>) => void;
  onReturnToMenu?: () => void;
}

export class UIManager implements IUISubsystem {
  public readonly hud: HudManager;
  public readonly mainMenu: MainMenu;
  public readonly pauseMenu: PauseMenu;
  public readonly settingsPanel: SettingsPanel;

  private readonly eventBus: EventBus;
  private readonly cleanupStyles: () => void;
  private readonly unsubs: Array<() => void> = [];
  private readonly onReturnToMenuCallback?: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  private currentState: GameState | null = null;
  private settingsSnapshot: SettingsConfig;
  private settingsReturnTarget: 'menu' | 'paused' = 'menu';

  // Gamepad menu navigation state
  private gpCooldown = 0;
  private gpPrevA = false;
  private gpPrevB = false;
  private gpPrevLB = false;
  private gpPrevRB = false;

  constructor(options: UIManagerOptions) {
    this.eventBus = options.eventBus;
    this.onReturnToMenuCallback = options.onReturnToMenu;
    this.settingsSnapshot = { ...(options.initialSettings ?? DEFAULT_SETTINGS) };
    this.cleanupStyles = injectConduitStyles();

    const handleSettingsUpdate = (partial: Partial<SettingsConfig>) => {
      Object.assign(this.settingsSnapshot, partial);
      this.hud.setSubtitlesEnabled(this.settingsSnapshot.subtitlesEnabled);

      if (options.onUpdateSettings) {
        options.onUpdateSettings(partial);
      } else {
        const changedKeys = Object.keys(partial) as Array<keyof SettingsConfig>;
        this.eventBus.emit('settings:changed', {
          settings: { ...this.settingsSnapshot },
          changedKeys,
        });
      }
    };

    const returnToMenu = () => {
      this.settingsPanel.setVisible(false);
      this.pauseMenu.setVisible(false);
      this.hud.setVisible(false);
      this.mainMenu.showTitle();
      this.onReturnToMenuCallback?.();
    };

    this.hud = new HudManager(options.uiRoot, this.eventBus);
    this.hud.setSubtitlesEnabled(this.settingsSnapshot.subtitlesEnabled);

    this.mainMenu = new MainMenu(options.uiRoot, {
      eventBus: this.eventBus,
      onOpenSettings: () => this.openSettings('menu'),
      onReturnToMenu: returnToMenu,
    });

    this.pauseMenu = new PauseMenu(options.uiRoot, {
      eventBus: this.eventBus,
      onOpenSettings: () => this.openSettings('paused'),
      onReturnToMenu: returnToMenu,
    });

    this.settingsPanel = new SettingsPanel(options.uiRoot, {
      eventBus: this.eventBus,
      initialSettings: this.settingsSnapshot,
      onUpdateSettings: handleSettingsUpdate,
      onClose: () => this.closeSettings(),
    });

    this.onKeyDownBound = (e: KeyboardEvent) => this.handleMenuKeyDown(e);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDownBound);
    }

    this.unsubs.push(
      this.eventBus.on('settings:changed', ({ settings }) => {
        this.settingsSnapshot = { ...settings };
        this.settingsPanel.syncSettings(settings);
        this.hud.setSubtitlesEnabled(settings.subtitlesEnabled);
      }),
      this.eventBus.on('game:phase_changed', ({ phase }) => {
        this.applyPhase(phase);
      })
    );
  }

  private handleMenuKeyDown(e: KeyboardEvent): void {
    if (this.currentState?.phase === 'playing' || this.currentState?.phase === 'loading') {
      return;
    }

    if (this.settingsPanel.isVisible()) {
      if (e.code === 'Escape' || e.code === 'Backspace') {
        e.preventDefault();
        this.eventBus.emit('audio:play', { id: 'ui_back', volume: 0.6 });
        this.closeSettings();
      } else if (e.code === 'BracketLeft') {
        this.settingsPanel.cycleTab(-1);
      } else if (e.code === 'BracketRight') {
        this.settingsPanel.cycleTab(1);
      }
      return;
    }

    if (this.pauseMenu.isVisible()) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.pauseMenu.navigate(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.pauseMenu.navigate(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.pauseMenu.activateFocused();
      }
      return;
    }

    if (this.mainMenu.isActive()) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.mainMenu.navigate(-1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.mainMenu.navigate(1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.mainMenu.activateFocused();
      } else if (e.code === 'Escape' || e.code === 'Backspace') {
        if (this.mainMenu.handleBack()) {
          e.preventDefault();
        }
      }
    }
  }

  private pollGamepadMenus(dt: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    if (this.currentState?.phase === 'playing' || this.currentState?.phase === 'loading') {
      return;
    }

    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) return;

    this.gpCooldown = Math.max(0, this.gpCooldown - dt);

    const axisY = pad.axes[1] ?? 0;
    const dpadUp = Boolean(pad.buttons[12]?.pressed);
    const dpadDown = Boolean(pad.buttons[13]?.pressed);
    const btnA = Boolean(pad.buttons[0]?.pressed);
    const btnB = Boolean(pad.buttons[1]?.pressed);
    const btnLB = Boolean(pad.buttons[4]?.pressed);
    const btnRB = Boolean(pad.buttons[5]?.pressed);

    if (this.gpCooldown <= 0) {
      if (dpadUp || axisY < -0.55) {
        this.gpCooldown = 0.22;
        if (this.pauseMenu.isVisible()) this.pauseMenu.navigate(-1);
        else if (this.mainMenu.isActive()) this.mainMenu.navigate(-1);
      } else if (dpadDown || axisY > 0.55) {
        this.gpCooldown = 0.22;
        if (this.pauseMenu.isVisible()) this.pauseMenu.navigate(1);
        else if (this.mainMenu.isActive()) this.mainMenu.navigate(1);
      }
    }

    if (btnA && !this.gpPrevA) {
      if (this.pauseMenu.isVisible()) this.pauseMenu.activateFocused();
      else if (this.mainMenu.isActive()) this.mainMenu.activateFocused();
    }

    if (btnB && !this.gpPrevB) {
      if (this.settingsPanel.isVisible()) {
        this.closeSettings();
      } else if (this.pauseMenu.isVisible()) {
        this.eventBus.emit('game:resume_requested', {});
      } else {
        this.mainMenu.handleBack();
      }
    }

    if (this.settingsPanel.isVisible()) {
      if (btnLB && !this.gpPrevLB) this.settingsPanel.cycleTab(-1);
      if (btnRB && !this.gpPrevRB) this.settingsPanel.cycleTab(1);
    }

    this.gpPrevA = btnA;
    this.gpPrevB = btnB;
    this.gpPrevLB = btnLB;
    this.gpPrevRB = btnRB;
  }

  private openSettings(from: 'menu' | 'paused'): void {
    this.settingsReturnTarget = from;
    this.mainMenu.hideAll();
    this.pauseMenu.setVisible(false);
    this.settingsPanel.setVisible(true);
  }

  private closeSettings(): void {
    this.settingsPanel.setVisible(false);
    if (this.settingsReturnTarget === 'paused') {
      this.pauseMenu.setVisible(true);
    } else {
      this.mainMenu.showTitle();
    }
  }

  private applyPhase(phase: GamePhase): void {
    this.settingsPanel.setVisible(false);

    if (phase === 'loading') {
      this.pauseMenu.setVisible(false);
      this.hud.setVisible(false);
      this.mainMenu.showLoading();
    } else if (phase === 'playing') {
      this.mainMenu.hideAll();
      this.pauseMenu.setVisible(false);
      this.hud.setVisible(true);
    } else if (phase === 'paused') {
      this.mainMenu.hideAll();
      this.hud.setVisible(true);
      if (this.currentState) {
        this.pauseMenu.updateFromState(this.currentState);
      }
      this.pauseMenu.setVisible(true);
    } else {
      this.pauseMenu.setVisible(false);
      this.hud.setVisible(false);
      if (this.currentState) {
        this.mainMenu.syncPhase(phase, this.currentState.stats);
      } else if (phase === 'menu') {
        this.mainMenu.showTitle();
      } else if (phase === 'briefing') {
        this.mainMenu.showBriefing();
      }
    }
  }

  public setLoadingProgress(progress: number, label?: string): void {
    this.mainMenu.setLoadingProgress(progress, label);
  }

  public setGameState(state: GameState): void {
    this.currentState = state;
    this.settingsSnapshot = { ...state.settings };
    this.settingsPanel.syncSettings(state.settings);
    this.hud.setSubtitlesEnabled(state.settings.subtitlesEnabled);
    this.applyPhase(state.phase);
  }

  public updateHud(snapshot: HudSnapshot): void {
    this.hud.applySnapshot(snapshot);
  }

  public update(dt: number): void {
    this.hud.update(dt);
    this.pollGamepadMenus(dt);
  }

  public reset(): void {
    this.hud.reset();
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDownBound);
    }
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.hud.dispose();
    this.mainMenu.dispose();
    this.pauseMenu.dispose();
    this.settingsPanel.dispose();
    this.cleanupStyles();
  }
}

export { HudManager } from './HudManager';
export { Radar } from './Radar';
export { Subtitles } from './Subtitles';
export { MainMenu } from './MainMenu';
export { PauseMenu } from './PauseMenu';
export { SettingsPanel, type SettingsTabId } from './SettingsPanel';
