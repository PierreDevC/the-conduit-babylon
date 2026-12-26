import type { EventBus } from '../core/EventBus';
import type { GamePhase, MissionStats } from '../core/types';

export interface MainMenuOptions {
  eventBus: EventBus;
  onOpenSettings: () => void;
  onReturnToMenu: () => void;
}

export class MainMenu {
  public readonly element: HTMLDivElement;
  private readonly titleOverlay: HTMLDivElement;
  private readonly briefingOverlay: HTMLDivElement;
  private readonly endOverlay: HTMLDivElement;
  private readonly endPanel: HTMLDivElement;
  private readonly endTitleEl: HTMLHeadingElement;
  private readonly endTagEl: HTMLSpanElement;
  private readonly endSubtitleEl: HTMLParagraphElement;
  private readonly endStatsGrid: HTMLDivElement;
  private readonly endCheckpointBtn: HTMLButtonElement;

  private readonly eventBus: EventBus;

  constructor(parent: HTMLElement, options: MainMenuOptions) {
    this.eventBus = options.eventBus;

    this.element = document.createElement('div');
    this.element.className = 'conduit-ui-layer';

    // ==================== 1. TITLE SCREEN ====================
    this.titleOverlay = document.createElement('div');
    this.titleOverlay.className = 'conduit-overlay title-backdrop';

    const titleBlock = document.createElement('div');
    titleBlock.className = 'conduit-title-block';
    titleBlock.innerHTML = `
      <div class="conduit-eyebrow">TRUST CLASSIFIED DOSSIER // MISSION 02</div>
      <h1 class="conduit-main-title">THE CONDUIT</h1>
      <div class="conduit-subtitle-bar">THE CONDUIT — REAGAN NATIONAL AIRPORT</div>
      <p class="conduit-menu-desc">
        Rogue Trust operatives have locked down Ronald Reagan Washington National Airport.
        Equip the All-Seeing Eye, push through Terminal Security and the Main Concourse,
        and reach the underground Metro evacuation train before detonation.
      </p>
    `;

    const titleButtons = document.createElement('div');
    titleButtons.className = 'conduit-btn-stack';
    titleButtons.append(
      this.makeButton('Start Mission', 'primary', () => {
        this.eventBus.emit('game:start_requested', {});
      }),
      this.makeButton('Mission Briefing', '', () => {
        this.showBriefing();
      }),
      this.makeButton('Settings & Wii Aim', '', () => {
        options.onOpenSettings();
      })
    );
    titleBlock.appendChild(titleButtons);

    const controlsStrip = document.createElement('div');
    controlsStrip.className = 'conduit-controls-strip';
    controlsStrip.innerHTML = `
      <span><b>WASD</b> Move</span>
      <span><b>SHIFT</b> Sprint</span>
      <span><b>SPACE</b> Jump</span>
      <span><b>LMB</b> Fire</span>
      <span><b>RMB</b> ADS</span>
      <span><b>R</b> Reload</span>
      <span><b>G</b> Grenade</span>
      <span><b>V/F</b> Melee</span>
      <span><b>E/TAB</b> ASE Scanner</span>
      <span><b>1-4</b> Weapons</span>
      <span><b>ESC</b> Pause</span>
    `;

    this.titleOverlay.append(titleBlock, controlsStrip);

    // ==================== 2. BRIEFING OVERLAY ====================
    this.briefingOverlay = document.createElement('div');
    this.briefingOverlay.className = 'conduit-overlay conduit-hidden';

    const briefPanel = document.createElement('div');
    briefPanel.className = 'conduit-panel wide';
    briefPanel.innerHTML = `
      <div class="conduit-panel-header">
        <h2 class="conduit-panel-title">Mission 02: Contagion</h2>
        <span class="conduit-panel-tag">PRIORITY ALPHA // DCA</span>
      </div>
      <div class="conduit-briefing-meta">
        <div><strong>OPERATIVE:</strong> AGENT MICHAEL FORD</div>
        <div><strong>HANDLER:</strong> JOHN ADAMS (THE TRUST)</div>
        <div><strong>LOCATION:</strong> REAGAN NATIONAL AIRPORT, DC</div>
        <div><strong>GADGET:</strong> ALL-SEEING EYE (ASE MK.I)</div>
      </div>
      <p class="conduit-menu-desc" style="max-width:none; margin-bottom:10px;">
        "Ford, Prometheus has compromised the airport transit hub and deployed heavily armed
        Trust agents across the terminal. Eliminate resistance, scan hidden security nodes and
        Trust Data Disks with the ASE, and board the forward Metro car before the terminal blows."
      </p>
      <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;color:#68e4ff;text-transform:uppercase;">
        Primary Directives
      </div>
      <ul class="conduit-briefing-list">
        <li>Exit the arrival lobby and breach the TSA Security Checkpoint (watch for metal detector ambushes).</li>
        <li>Cross the Main Terminal Concourse — neutralize balcony snipers and rappel squads, and exploit red explosive canisters.</li>
        <li>Descend the escalators to the underground Metro station and clear the boarding platform.</li>
        <li>Use the <strong>All-Seeing Eye [E]</strong> to uncover hidden Trust Data Disks and bypass encrypted locks.</li>
      </ul>
    `;

    const briefBtns = document.createElement('div');
    briefBtns.className = 'conduit-btn-row';
    briefBtns.append(
      this.makeButton('Deploy to Terminal', 'primary compact', () => {
        this.eventBus.emit('game:start_requested', {});
      }),
      this.makeButton('Back to Title', 'compact', () => {
        this.showTitle();
      })
    );
    briefPanel.appendChild(briefBtns);
    this.briefingOverlay.appendChild(briefPanel);

    // ==================== 3. MISSION COMPLETE / GAME OVER ====================
    this.endOverlay = document.createElement('div');
    this.endOverlay.className = 'conduit-overlay conduit-hidden';

    this.endPanel = document.createElement('div');
    this.endPanel.className = 'conduit-panel wide';

    const endHeader = document.createElement('div');
    endHeader.className = 'conduit-panel-header';
    this.endTitleEl = document.createElement('h2');
    this.endTitleEl.className = 'conduit-panel-title';
    this.endTagEl = document.createElement('span');
    this.endTagEl.className = 'conduit-panel-tag';
    endHeader.append(this.endTitleEl, this.endTagEl);

    this.endSubtitleEl = document.createElement('p');
    this.endSubtitleEl.className = 'conduit-menu-desc';
    this.endSubtitleEl.style.maxWidth = 'none';

    this.endStatsGrid = document.createElement('div');
    this.endStatsGrid.className = 'conduit-stats-grid';

    const endBtns = document.createElement('div');
    endBtns.className = 'conduit-btn-row';
    const restartBtn = this.makeButton('Restart Mission', 'primary compact', () => {
      this.eventBus.emit('game:restart_requested', {});
    });
    this.endCheckpointBtn = this.makeButton('Load Checkpoint', 'compact', () => {
      this.eventBus.emit('game:checkpoint_restart', {});
    });
    const menuBtn = this.makeButton('Main Menu', 'compact', () => {
      options.onReturnToMenu();
    });
    endBtns.append(restartBtn, this.endCheckpointBtn, menuBtn);

    this.endPanel.append(endHeader, this.endSubtitleEl, this.endStatsGrid, endBtns);
    this.endOverlay.appendChild(this.endPanel);

    this.element.append(this.titleOverlay, this.briefingOverlay, this.endOverlay);
    parent.appendChild(this.element);
  }

  private makeButton(label: string, extraClass: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `conduit-btn ${extraClass}`;
    btn.innerHTML = extraClass.includes('compact')
      ? `<span>${label}</span>`
      : `<span>${label}</span><span>›</span>`;
    btn.addEventListener('mouseenter', () => {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    });
    btn.addEventListener('click', () => {
      this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.65 });
      onClick();
    });
    return btn;
  }

  public showTitle(): void {
    this.titleOverlay.classList.remove('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.endOverlay.classList.add('conduit-hidden');
  }

  public showBriefing(): void {
    this.titleOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.remove('conduit-hidden');
    this.endOverlay.classList.add('conduit-hidden');
  }

  public showEndScreen(phase: 'victory' | 'gameover', stats: MissionStats): void {
    this.titleOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.endOverlay.classList.remove('conduit-hidden');

    const isVictory = phase === 'victory';
    this.endPanel.classList.toggle('victory', isVictory);
    this.endPanel.classList.toggle('gameover', !isVictory);

    this.endTitleEl.textContent = isVictory
      ? 'Mission Completed'
      : 'Agent Down — Mission Failed';
    this.endTagEl.textContent = isVictory
      ? 'METRO EXTRACTION CONFIRMED'
      : 'SIGNAL LOST // DCA';
    this.endSubtitleEl.textContent = isVictory
      ? 'Michael Ford boarded the Metro evacuation train as the terminal detonated. Debrief telemetry logged below.'
      : 'Critical trauma sustained inside Reagan National Airport. Reload your last checkpoint or restart the mission.';

    this.endCheckpointBtn.classList.toggle('conduit-hidden', isVictory);

    const accuracy =
      stats.shotsFired > 0 ? Math.round((stats.shotsHit / stats.shotsFired) * 100) : 0;
    const mins = Math.floor(stats.elapsedSeconds / 60);
    const secs = Math.floor(stats.elapsedSeconds % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    this.endStatsGrid.innerHTML = `
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Mission Time</span>
        <span class="conduit-stat-val">${timeStr}</span>
      </div>
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Accuracy</span>
        <span class="conduit-stat-val">${accuracy}%</span>
      </div>
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Headshots</span>
        <span class="conduit-stat-val">${stats.headshots}</span>
      </div>
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Hostiles Neutralized</span>
        <span class="conduit-stat-val">${stats.enemiesKilled}</span>
      </div>
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Trust Data Disks</span>
        <span class="conduit-stat-val">${stats.trustDisksFound} / ${stats.trustDisksTotal}</span>
      </div>
      <div class="conduit-stat-card">
        <span class="conduit-stat-label">Damage Taken</span>
        <span class="conduit-stat-val">${Math.round(stats.damageTaken)}</span>
      </div>
    `;
  }

  public syncPhase(phase: GamePhase, stats: MissionStats): void {
    if (phase === 'menu') {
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
    this.titleOverlay.classList.add('conduit-hidden');
    this.briefingOverlay.classList.add('conduit-hidden');
    this.endOverlay.classList.add('conduit-hidden');
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
