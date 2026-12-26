import type { EventBus } from '../core/EventBus';
import type { GameState } from '../core/types';
import {
  CONDUIT_CURSOR_PIP_SVG,
  renderAseBlueprintReticleSvg,
  renderCircuitRailSvg,
} from './ConduitArtwork';

export interface PauseMenuOptions {
  eventBus: EventBus;
  onOpenSettings: () => void;
  onReturnToMenu: () => void;
}

interface PauseRailEntry {
  button: HTMLButtonElement;
  description: string;
  action: () => void;
}

export class PauseMenu {
  public readonly element: HTMLDivElement;
  private readonly eventBus: EventBus;
  private readonly contextLineEl: HTMLDivElement;
  private readonly metaSummaryEl: HTMLDivElement;
  private readonly railEntries: PauseRailEntry[] = [];
  private focusedIndex = 0;

  constructor(parent: HTMLElement, options: PauseMenuOptions) {
    this.eventBus = options.eventBus;

    this.element = document.createElement('div');
    this.element.className = 'conduit-submenu-backdrop conduit-hidden';

    // Top-right PAUSED header + double hairline + white tab
    const header = document.createElement('div');
    header.className = 'conduit-page-header';
    header.innerHTML = `
      <div class="conduit-page-title-row">
        <h2 class="conduit-page-title">Paused</h2>
      </div>
      <div class="conduit-header-rule"><div class="conduit-header-tab"></div></div>
    `;

    // Left subtle ASE blueprint reticle + mission status summary
    const motif = document.createElement('div');
    motif.className = 'conduit-main-motif';
    motif.style.opacity = '0.38';
    motif.innerHTML = renderAseBlueprintReticleSvg(300);

    this.metaSummaryEl = document.createElement('div');
    this.metaSummaryEl.style.position = 'absolute';
    this.metaSummaryEl.style.left = 'clamp(36px, 5vw, 72px)';
    this.metaSummaryEl.style.top = 'clamp(112px, 16vh, 164px)';
    this.metaSummaryEl.style.fontFamily = "'Consolas', 'Menlo', monospace";
    this.metaSummaryEl.style.fontSize = '12px';
    this.metaSummaryEl.style.letterSpacing = '0.14em';
    this.metaSummaryEl.style.color = '#8FB0DF';
    this.metaSummaryEl.style.lineHeight = '1.8';

    // Right-aligned slanted Conduit circuit-rail stack
    const railMenu = document.createElement('div');
    railMenu.className = 'conduit-rail-menu pause-rails';

    const items: Array<{ label: string; description: string; action: () => void }> = [
      {
        label: 'Resume',
        description: 'Return immediately to active combat in Reagan National Airport.',
        action: () => this.eventBus.emit('game:resume_requested', {}),
      },
      {
        label: 'Restart Checkpoint',
        description: 'Reload your last reached mission checkpoint.',
        action: () => this.eventBus.emit('game:checkpoint_restart', {}),
      },
      {
        label: 'Settings',
        description: 'Adjust mouse, controller, display, audio, and gameplay settings.',
        action: () => options.onOpenSettings(),
      },
      {
        label: 'Quit to Menu',
        description: 'Abort the current operation and return to the Main Menu.',
        action: () => options.onReturnToMenu(),
      },
    ];

    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'conduit-rail-item';
      btn.innerHTML = `
        ${renderCircuitRailSvg(`pause-${idx}`)}
        <span class="conduit-rail-label-wrap">
          ${CONDUIT_CURSOR_PIP_SVG}
          <span class="conduit-rail-label">${item.label}</span>
        </span>
      `;
      btn.addEventListener('mouseenter', () => {
        this.setFocused(idx, true);
      });
      btn.addEventListener('click', () => {
        this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
        item.action();
      });
      railMenu.appendChild(btn);
      this.railEntries.push({
        button: btn,
        description: item.description,
        action: item.action,
      });
    });

    this.contextLineEl = document.createElement('div');
    this.contextLineEl.className = 'conduit-context-line';

    this.element.append(header, motif, this.metaSummaryEl, railMenu, this.contextLineEl);
    parent.appendChild(this.element);

    this.setFocused(0, false);
  }

  public setFocused(index: number, playSfx: boolean): void {
    const len = this.railEntries.length;
    if (len === 0) return;
    const next = ((index % len) + len) % len;
    if (playSfx && next !== this.focusedIndex) {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    }
    this.focusedIndex = next;
    this.railEntries.forEach((entry, i) => {
      entry.button.classList.toggle('focused', i === next);
    });
    this.contextLineEl.textContent = this.railEntries[next].description;
  }

  public navigate(delta: number): void {
    this.setFocused(this.focusedIndex + delta, true);
  }

  public activateFocused(): void {
    this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
    this.railEntries[this.focusedIndex]?.action();
  }

  public updateFromState(state: GameState): void {
    const mins = Math.floor(state.stats.elapsedSeconds / 60);
    const secs = Math.floor(state.stats.elapsedSeconds % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.metaSummaryEl.innerHTML = `
      <div>MISSION 02: CONTAGION</div>
      <div>ELAPSED: ${timeStr}</div>
      <div>ELIMINATIONS: ${state.stats.enemiesKilled}</div>
      <div>TRUST DISKS: ${state.stats.trustDisksFound}/${state.stats.trustDisksTotal}</div>
    `;
  }

  public setVisible(visible: boolean): void {
    this.element.classList.toggle('conduit-hidden', !visible);
    if (visible) {
      this.setFocused(0, false);
    }
  }

  public isVisible(): boolean {
    return !this.element.classList.contains('conduit-hidden');
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
