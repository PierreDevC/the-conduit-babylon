import type { EventBus } from '../core/EventBus';
import type { GameState } from '../core/types';

export interface PauseMenuOptions {
  eventBus: EventBus;
  onOpenSettings: () => void;
  onReturnToMenu: () => void;
}

export class PauseMenu {
  public readonly element: HTMLDivElement;
  private readonly eventBus: EventBus;
  private readonly metaEl: HTMLDivElement;

  constructor(parent: HTMLElement, options: PauseMenuOptions) {
    this.eventBus = options.eventBus;

    this.element = document.createElement('div');
    this.element.className = 'conduit-overlay conduit-hidden';

    const panel = document.createElement('div');
    panel.className = 'conduit-panel';
    panel.style.maxWidth = '480px';

    const header = document.createElement('div');
    header.className = 'conduit-panel-header';
    header.innerHTML = `
      <h2 class="conduit-panel-title">Mission Paused</h2>
      <span class="conduit-panel-tag">ESC TO RESUME</span>
    `;

    this.metaEl = document.createElement('div');
    this.metaEl.className = 'conduit-briefing-meta';
    this.metaEl.innerHTML = `
      <div><strong>MISSION:</strong> CONTAGION</div>
      <div><strong>LOCATION:</strong> DCA TERMINAL</div>
    `;

    const stack = document.createElement('div');
    stack.className = 'conduit-btn-stack';
    stack.style.width = '100%';

    stack.append(
      this.makeButton('Resume Mission', 'primary', () => {
        this.eventBus.emit('game:resume_requested', {});
      }),
      this.makeButton('Restart Checkpoint', '', () => {
        this.eventBus.emit('game:checkpoint_restart', {});
      }),
      this.makeButton('Restart Mission', '', () => {
        this.eventBus.emit('game:restart_requested', {});
      }),
      this.makeButton('Settings & Aiming', '', () => {
        options.onOpenSettings();
      }),
      this.makeButton('Exit to Title Screen', 'danger', () => {
        options.onReturnToMenu();
      })
    );

    panel.append(header, this.metaEl, stack);
    this.element.appendChild(panel);
    parent.appendChild(this.element);
  }

  private makeButton(label: string, extraClass: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `conduit-btn ${extraClass}`;
    btn.innerHTML = `<span>${label}</span><span>›</span>`;
    btn.addEventListener('mouseenter', () => {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    });
    btn.addEventListener('click', () => {
      this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
      onClick();
    });
    return btn;
  }

  public updateFromState(state: GameState): void {
    const mins = Math.floor(state.stats.elapsedSeconds / 60);
    const secs = Math.floor(state.stats.elapsedSeconds % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const aimLabel = state.settings.aimMode === 'wii-deadzone' ? 'WII DEADZONE' : 'PC MOUSE-LOOK';

    this.metaEl.innerHTML = `
      <div><strong>TIME:</strong> ${timeStr}</div>
      <div><strong>DISKS:</strong> ${state.stats.trustDisksFound}/${state.stats.trustDisksTotal}</div>
      <div><strong>KILLS:</strong> ${state.stats.enemiesKilled}</div>
      <div><strong>AIM:</strong> ${aimLabel}</div>
    `;
  }

  public setVisible(visible: boolean): void {
    this.element.classList.toggle('conduit-hidden', !visible);
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
