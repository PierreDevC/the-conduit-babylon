import type { EventBus } from '../core/EventBus';
import type { GamePhase, MissionStats } from '../core/types';
import {
  BRONZE_PYRAMID_SVG,
  CONDUIT_CURSOR_PIP_SVG,
  renderAseBlueprintReticleSvg,
  renderCircuitRailSvg,
  renderConduitWordmarkSvg,
} from './ConduitArtwork';

export interface MainMenuOptions {
  eventBus: EventBus;
  onOpenSettings: () => void;
  onReturnToMenu: () => void;
}

interface RailEntry {
  button: HTMLButtonElement;
  description: string;
  action: () => void;
}

export class MainMenu {
  public readonly element: HTMLDivElement;

  private readonly loadingOverlay: HTMLDivElement;
  private readonly loadingFillEl: HTMLDivElement;
  private readonly loadingPctEl: HTMLSpanElement;
  private readonly loadingStageEl: HTMLSpanElement;

  private readonly mainOverlay: HTMLDivElement;
  private readonly contextLineEl: HTMLDivElement;
  private readonly railEntries: RailEntry[] = [];
  private focusedRailIndex = 0;

  private readonly briefingOverlay: HTMLDivElement;

  private readonly debriefOverlay: HTMLDivElement;
  private readonly debriefTitleEl: HTMLHeadingElement;
  private readonly debriefSubEl: HTMLParagraphElement;
  private readonly debriefStatsEl: HTMLDivElement;
  private readonly debriefCheckpointBtn: HTMLButtonElement;

  private readonly eventBus: EventBus;
  private activeView: 'loading' | 'menu' | 'briefing' | 'debrief' | 'hidden' = 'loading';

  constructor(parent: HTMLElement, options: MainMenuOptions) {
    this.eventBus = options.eventBus;

    this.element = document.createElement('div');
    this.element.className = 'conduit-ui-layer';

    // ==================== 1. LOADING SCREEN ====================
    this.loadingOverlay = document.createElement('div');
    this.loadingOverlay.className = 'conduit-loading-screen';
    this.loadingOverlay.innerHTML = `
      <div style="width:168px;height:168px;">${renderAseBlueprintReticleSvg(168)}</div>
      <div class="conduit-loading-title">Mission 02: Contagion</div>
      <div class="conduit-loading-sub">Reagan National Airport | Washington, D.C.</div>
    `;

    const trackWrap = document.createElement('div');
    trackWrap.className = 'conduit-loading-track-wrap';
    const track = document.createElement('div');
    track.className = 'conduit-loading-track';
    this.loadingFillEl = document.createElement('div');
    this.loadingFillEl.className = 'conduit-loading-fill';
    track.appendChild(this.loadingFillEl);

    const metaRow = document.createElement('div');
    metaRow.className = 'conduit-loading-meta';
    this.loadingStageEl = document.createElement('span');
    this.loadingStageEl.textContent = 'Initializing Quantum3 engine...';
    this.loadingPctEl = document.createElement('span');
    this.loadingPctEl.textContent = '0%';
    metaRow.append(this.loadingStageEl, this.loadingPctEl);

    trackWrap.append(track, metaRow);
    this.loadingOverlay.appendChild(trackWrap);

    // ==================== 2. 1-TO-1 RETAIL MAIN MENU (ref_05) ====================
    this.mainOverlay = document.createElement('div');
    this.mainOverlay.className = 'conduit-main-menu conduit-hidden';

    // Left rotating ASE technical blueprint reticle
    const motif = document.createElement('div');
    motif.className = 'conduit-main-motif';
    motif.innerHTML = renderAseBlueprintReticleSvg(340);

    // Upper-right slanted 45-degree circuit-rail menu
    const railMenu = document.createElement('div');
    railMenu.className = 'conduit-rail-menu';

    const items: Array<{ label: string; description: string; action: () => void }> = [
      {
        label: 'Campaign',
        description: 'Deploy to Reagan National Airport and intercept Prometheus.',
        action: () => this.eventBus.emit('game:start_requested', {}),
      },
      {
        label: 'Mission Briefing',
        description: 'Review Trust intelligence dossier and primary airport objectives.',
        action: () => this.showBriefing(),
      },
      {
        label: 'Settings',
        description: 'Configure mouse, controller, graphics, audio, and gameplay options.',
        action: () => options.onOpenSettings(),
      },
    ];

    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'conduit-rail-item';
      btn.innerHTML = `
        ${renderCircuitRailSvg(`main-${idx}`)}
        <span class="conduit-rail-label-wrap">
          ${CONDUIT_CURSOR_PIP_SVG}
          <span class="conduit-rail-label">${item.label}</span>
        </span>
      `;
      btn.addEventListener('mouseenter', () => {
        this.setFocusedRail(idx, true);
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

    // Lower-center-right metallic silver THE CONDUIT SVG wordmark
    const wordmarkAnchor = document.createElement('div');
    wordmarkAnchor.className = 'conduit-wordmark-anchor';
    wordmarkAnchor.innerHTML = `
      ${renderConduitWordmarkSvg('main')}
      <div class="conduit-wordmark-sub">Mission 02 | Contagion | Reagan National Airport</div>
    `;

    // Single clean bottom-left context description line (ZERO controls bar!)
    this.contextLineEl = document.createElement('div');
    this.contextLineEl.className = 'conduit-context-line';

    this.mainOverlay.append(motif, railMenu, wordmarkAnchor, this.contextLineEl);
    this.setFocusedRail(0, false);

    // ==================== 3. MISSION BRIEFING DOSSIER (ref_02) ====================
    this.briefingOverlay = document.createElement('div');
    this.briefingOverlay.className = 'conduit-submenu-backdrop conduit-hidden';
    this.briefingOverlay.innerHTML = `
      <div class="conduit-page-header">
        <div class="conduit-page-title-row">
          <h2 class="conduit-page-title">Mission Briefing</h2>
        </div>
        <div class="conduit-header-rule"><div class="conduit-header-tab"></div></div>
      </div>
    `;

    const briefStage = document.createElement('div');
    briefStage.className = 'conduit-dossier-stage';

    const briefFrame = document.createElement('div');
    briefFrame.className = 'conduit-chamfer-frame';
    briefFrame.innerHTML = `
      <div class="conduit-briefing-head">
        ${BRONZE_PYRAMID_SVG}
        <div>
          <h3 class="conduit-briefing-title">MISSION 02: CONTAGION</h3>
          <div class="conduit-briefing-meta">AGENT: MICHAEL FORD | HANDLER: JOHN ADAMS | LOCATION: REAGAN NATIONAL AIRPORT</div>
        </div>
      </div>
      <p class="conduit-briefing-body">
        Rogue Trust operatives have locked down Ronald Reagan Washington National Airport under
        orders from Prometheus. Armed squads hold the arrival security checkpoint, the grand
        concourse mezzanines, and the underground Metro platform.
      </p>
      <p class="conduit-briefing-body">
        Equip your All-Seeing Eye (ASE) to reveal hidden Trust Data Disks and bypass encrypted
        security locks. Fight through the terminal and board the forward Metro evacuation train
        before detonation.
      </p>
      <ul class="conduit-briefing-objectives">
        <li>01 | Breach the Terminal Security Checkpoint and eliminate the metal detector ambush.</li>
        <li>02 | Clear National Hall, suppress upper-mezzanine snipers, and defeat the rappel squad.</li>
        <li>03 | Descend to the Metro Station platform, recover Trust Data Disks, and board the train.</li>
      </ul>
    `;

    const briefActions = document.createElement('div');
    briefActions.className = 'conduit-action-row';
    const briefBackBtn = this.makeMetalButton('Back', '', () => this.showTitle(), 'ui_back');
    const briefDeployBtn = this.makeMetalButton('Deploy', 'bronze', () => {
      this.eventBus.emit('game:start_requested', {});
    });
    briefActions.append(briefBackBtn, briefDeployBtn);
    briefStage.append(briefFrame, briefActions);
    this.briefingOverlay.appendChild(briefStage);

    // ==================== 4. MISSION COMPLETED / FAILED (ref_07) ====================
    this.debriefOverlay = document.createElement('div');
    this.debriefOverlay.className = 'conduit-debrief-overlay conduit-hidden';

    this.debriefTitleEl = document.createElement('h2');
    this.debriefTitleEl.className = 'conduit-debrief-title';

    this.debriefSubEl = document.createElement('p');
    this.debriefSubEl.className = 'conduit-debrief-sub';

    this.debriefStatsEl = document.createElement('div');
    this.debriefStatsEl.className = 'conduit-debrief-stats';

    const debriefActions = document.createElement('div');
    debriefActions.className = 'conduit-debrief-actions';

    const playAgainBtn = this.makeMetalButton('Play Again', 'bronze', () => {
      this.eventBus.emit('game:restart_requested', {});
    });
    this.debriefCheckpointBtn = this.makeMetalButton('Reload Checkpoint', '', () => {
      this.eventBus.emit('game:checkpoint_restart', {});
    });
    const toMenuBtn = this.makeMetalButton('Main Menu', '', () => {
      options.onReturnToMenu();
    });
    debriefActions.append(playAgainBtn, this.debriefCheckpointBtn, toMenuBtn);

    this.debriefOverlay.append(
      this.debriefTitleEl,
      this.debriefSubEl,
      this.debriefStatsEl,
      debriefActions
    );

    this.element.append(
      this.loadingOverlay,
      this.mainOverlay,
      this.briefingOverlay,
      this.debriefOverlay
    );
    parent.appendChild(this.element);
  }

  private makeMetalButton(
    label: string,
    extraClass: string,
    onClick: () => void,
    clickSound: 'ui_click' | 'ui_back' = 'ui_click'
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `conduit-metal-btn ${extraClass}`.trim();
    btn.textContent = label;
    btn.addEventListener('mouseenter', () => {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    });
    btn.addEventListener('click', () => {
      this.eventBus.emit('audio:play', { id: clickSound, volume: 0.65 });
      onClick();
    });
    return btn;
  }

  public setFocusedRail(index: number, playHoverSfx: boolean): void {
    const len = this.railEntries.length;
    if (len === 0) return;
    const next = ((index % len) + len) % len;
    if (playHoverSfx && next !== this.focusedRailIndex) {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    }
    this.focusedRailIndex = next;
    this.railEntries.forEach((entry, i) => {
      entry.button.classList.toggle('focused', i === next);
    });
    this.contextLineEl.textContent = this.railEntries[next].description;
  }

  public navigate(delta: number): void {
    if (this.activeView === 'menu') {
      this.setFocusedRail(this.focusedRailIndex + delta, true);
    }
  }

  public activateFocused(): void {
    if (this.activeView === 'menu') {
      this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
      this.railEntries[this.focusedRailIndex]?.action();
    } else if (this.activeView === 'briefing') {
      this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
      this.eventBus.emit('game:start_requested', {});
    } else if (this.activeView === 'debrief') {
      this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
      this.eventBus.emit('game:restart_requested', {});
    }
  }

  public handleBack(): boolean {
    if (this.activeView === 'briefing') {
      this.eventBus.emit('audio:play', { id: 'ui_back', volume: 0.6 });
      this.showTitle();
      return true;
    }
    return false;
  }

  public setLoadingProgress(progress: number, label?: string): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.loadingFillEl.style.width = `${(clamped * 100).toFixed(1)}%`;
    this.loadingPctEl.textContent = `${Math.round(clamped * 100)}%`;
    if (label) {
      this.loadingStageEl.textContent = label.replace(/\u2014/g, ' - ');
    }
  }

  public showLoading(): void {
    this.activeView = 'loading';
    this.loadingOverlay.classList.remove('conduit-hidden');
    this.mainOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.debriefOverlay.classList.add('conduit-hidden');
  }

  public showTitle(): void {
    this.activeView = 'menu';
    this.loadingOverlay.classList.add('conduit-hidden');
    this.mainOverlay.classList.remove('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.debriefOverlay.classList.add('conduit-hidden');
    this.setFocusedRail(this.focusedRailIndex, false);
  }

  public showBriefing(): void {
    this.activeView = 'briefing';
    this.loadingOverlay.classList.add('conduit-hidden');
    this.mainOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.remove('conduit-hidden');
    this.debriefOverlay.classList.add('conduit-hidden');
  }

  public showEndScreen(phase: 'victory' | 'gameover', stats: MissionStats): void {
    this.activeView = 'debrief';
    this.loadingOverlay.classList.add('conduit-hidden');
    this.mainOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.debriefOverlay.classList.remove('conduit-hidden');

    const isVictory = phase === 'victory';
    this.debriefTitleEl.textContent = isVictory ? 'Mission Completed' : 'Mission Failed';
    this.debriefTitleEl.classList.toggle('failed', !isVictory);
    this.debriefSubEl.textContent = isVictory
      ? 'Metro extraction confirmed at Reagan National Airport.'
      : 'Agent Michael Ford was neutralized in the terminal.';

    this.debriefCheckpointBtn.classList.toggle('conduit-hidden', isVictory);

    const accuracy =
      stats.shotsFired > 0 ? Math.round((stats.shotsHit / stats.shotsFired) * 100) : 0;
    const mins = Math.floor(stats.elapsedSeconds / 60);
    const secs = Math.floor(stats.elapsedSeconds % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    this.debriefStatsEl.innerHTML = `
      <div class="conduit-debrief-stat">
        <span class="conduit-debrief-stat-label">Time</span>
        <span class="conduit-debrief-stat-val">${timeStr}</span>
      </div>
      <div class="conduit-debrief-stat">
        <span class="conduit-debrief-stat-label">Eliminations</span>
        <span class="conduit-debrief-stat-val">${stats.enemiesKilled}</span>
      </div>
      <div class="conduit-debrief-stat">
        <span class="conduit-debrief-stat-label">Headshots</span>
        <span class="conduit-debrief-stat-val">${stats.headshots}</span>
      </div>
      <div class="conduit-debrief-stat">
        <span class="conduit-debrief-stat-label">Accuracy</span>
        <span class="conduit-debrief-stat-val">${accuracy}%</span>
      </div>
      <div class="conduit-debrief-stat">
        <span class="conduit-debrief-stat-label">Trust Disks</span>
        <span class="conduit-debrief-stat-val">${stats.trustDisksFound}/${stats.trustDisksTotal}</span>
      </div>
    `;
  }

  public syncPhase(phase: GamePhase, stats: MissionStats): void {
    if (phase === 'loading') {
      this.showLoading();
    } else if (phase === 'menu') {
      this.showTitle();
    } else if (phase === 'briefing') {
      this.showBriefing();
    } else if (phase === 'victory' || phase === 'gameover') {
      this.showEndScreen(phase, stats);
    } else {
      this.hideAll();
    }
  }

  public hideAll(): void {
    this.activeView = 'hidden';
    this.loadingOverlay.classList.add('conduit-hidden');
    this.mainOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.debriefOverlay.classList.add('conduit-hidden');
  }

  public isActive(): boolean {
    return this.activeView !== 'hidden' && this.activeView !== 'loading';
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
