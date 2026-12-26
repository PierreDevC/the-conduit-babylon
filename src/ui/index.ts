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

  private currentState: GameState | null = null;
  private settingsSnapshot: SettingsConfig;
  private settingsReturnTarget: 'menu' | 'paused' = 'menu';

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

    if (phase === 'playing') {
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
  }

  public reset(): void {
    this.hud.reset();
  }

  public dispose(): void {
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
export { SettingsPanel } from './SettingsPanel';
