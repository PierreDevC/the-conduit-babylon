import type { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  type AimMode,
  type GraphicsQuality,
  type SettingsConfig,
} from '../core/types';

export interface SettingsPanelOptions {
  eventBus: EventBus;
  initialSettings: SettingsConfig;
  onUpdateSettings: (partial: Partial<SettingsConfig>) => void;
  onClose: () => void;
}

export class SettingsPanel {
  public readonly element: HTMLDivElement;
  private readonly eventBus: EventBus;
  private readonly onUpdateSettings: (partial: Partial<SettingsConfig>) => void;
  private readonly onClose: () => void;

  private settings: SettingsConfig;
  private readonly wiiRows: HTMLDivElement[] = [];

  // Control references for syncing on reset/external change
  private aimButtons!: Record<AimMode, HTMLButtonElement>;
  private qualityButtons!: Record<GraphicsQuality, HTMLButtonElement>;
  private sensitivityInput!: HTMLInputElement;
  private sensitivityVal!: HTMLSpanElement;
  private fovInput!: HTMLInputElement;
  private fovVal!: HTMLSpanElement;
  private dzWidthInput!: HTMLInputElement;
  private dzWidthVal!: HTMLSpanElement;
  private dzHeightInput!: HTMLInputElement;
  private dzHeightVal!: HTMLSpanElement;
  private wiiSpeedInput!: HTMLInputElement;
  private wiiSpeedVal!: HTMLSpanElement;
  private invertYToggle!: HTMLInputElement;
  private healthRegenToggle!: HTMLInputElement;
  private bloomToggle!: HTMLInputElement;
  private subtitlesToggle!: HTMLInputElement;
  private masterVolInput!: HTMLInputElement;
  private masterVolVal!: HTMLSpanElement;
  private sfxVolInput!: HTMLInputElement;
  private sfxVolVal!: HTMLSpanElement;
  private musicVolInput!: HTMLInputElement;
  private musicVolVal!: HTMLSpanElement;

  constructor(parent: HTMLElement, options: SettingsPanelOptions) {
    this.eventBus = options.eventBus;
    this.settings = { ...options.initialSettings };
    this.onUpdateSettings = options.onUpdateSettings;
    this.onClose = options.onClose;

    this.element = document.createElement('div');
    this.element.className = 'conduit-overlay conduit-hidden';

    const panel = document.createElement('div');
    panel.className = 'conduit-panel wide';

    const header = document.createElement('div');
    header.className = 'conduit-panel-header';
    header.innerHTML = `
      <h2 class="conduit-panel-title">System Configuration</h2>
      <span class="conduit-panel-tag">QUANTUM3 // LIVE SYNC</span>
    `;

    const sections = document.createElement('div');
    sections.className = 'conduit-settings-sections';

    // ---- 1. AIMING & CONTROLS ----
    const controlsGroup = this.createGroup('Aiming & Controls');

    // Aim Mode Segmented Toggle (PC Mouse-Look vs Wii Deadzone)
    const aimSeg = this.createSegmented<AimMode>(
      [
        { value: 'pc', label: 'PC Mouse-Look' },
        { value: 'wii-deadzone', label: 'Wii Deadzone' },
      ],
      (mode) => this.applyPartial({ aimMode: mode })
    );
    this.aimButtons = aimSeg.buttons;
    controlsGroup.appendChild(
      this.createRow(
        'Aiming Mode',
        'Switch between direct PC mouse-look and classic Conduit Wii bounding-box deadzone',
        aimSeg.container
      )
    );

    const sens = this.createSlider(0.2, 3.0, 0.05, (v) => {
      this.sensitivityVal.textContent = `${v.toFixed(2)}x`;
      this.applyPartial({ mouseSensitivity: v });
    });
    this.sensitivityInput = sens.input;
    this.sensitivityVal = sens.val;
    controlsGroup.appendChild(
      this.createRow('Mouse Sensitivity', 'Camera & reticle tracking speed', sens.container)
    );

    const fov = this.createSlider(60, 105, 1, (v) => {
      this.fovVal.textContent = `${Math.round(v)}°`;
      this.applyPartial({ fov: Math.round(v) });
    });
    this.fovInput = fov.input;
    this.fovVal = fov.val;
    controlsGroup.appendChild(
      this.createRow('Field of View (FOV)', 'Horizontal perspective angle', fov.container)
    );

    const dzW = this.createSlider(0.15, 0.65, 0.01, (v) => {
      this.dzWidthVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ deadzoneWidth: v });
    });
    this.dzWidthInput = dzW.input;
    this.dzWidthVal = dzW.val;
    const dzWRow = this.createRow(
      'Wii Deadzone Width',
      'Inner horizontal free-aim box before camera turns',
      dzW.container
    );
    this.wiiRows.push(dzWRow);
    controlsGroup.appendChild(dzWRow);

    const dzH = this.createSlider(0.15, 0.55, 0.01, (v) => {
      this.dzHeightVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ deadzoneHeight: v });
    });
    this.dzHeightInput = dzH.input;
    this.dzHeightVal = dzH.val;
    const dzHRow = this.createRow(
      'Wii Deadzone Height',
      'Inner vertical free-aim box before camera pitches',
      dzH.container
    );
    this.wiiRows.push(dzHRow);
    controlsGroup.appendChild(dzHRow);

    const wiiSpd = this.createSlider(1.0, 5.0, 0.1, (v) => {
      this.wiiSpeedVal.textContent = `${v.toFixed(1)}`;
      this.applyPartial({ wiiTurnSpeed: v });
    });
    this.wiiSpeedInput = wiiSpd.input;
    this.wiiSpeedVal = wiiSpd.val;
    const wiiSpdRow = this.createRow(
      'Wii Edge Turn Speed',
      'Camera turn velocity when pushing past deadzone edges',
      wiiSpd.container
    );
    this.wiiRows.push(wiiSpdRow);
    controlsGroup.appendChild(wiiSpdRow);

    this.invertYToggle = this.createToggle((checked) =>
      this.applyPartial({ invertY: checked })
    );
    controlsGroup.appendChild(
      this.createRow('Invert Y-Axis', 'Reverse vertical look pitch', this.invertYToggle)
    );

    this.healthRegenToggle = this.createToggle((checked) =>
      this.applyPartial({ healthRegen: checked })
    );
    controlsGroup.appendChild(
      this.createRow(
        'Auto Health Regen',
        'Off = Authentic Contagion medkits only',
        this.healthRegenToggle
      )
    );

    // ---- 2. GRAPHICS & DISPLAY ----
    const gfxGroup = this.createGroup('Graphics & Display');

    const qualSeg = this.createSegmented<GraphicsQuality>(
      [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
      ],
      (q) => this.applyPartial({ graphicsQuality: q })
    );
    this.qualityButtons = qualSeg.buttons;
    gfxGroup.appendChild(
      this.createRow('Graphics Quality', 'MSAA samples, bloom kernel & post-FX', qualSeg.container)
    );

    this.bloomToggle = this.createToggle((checked) =>
      this.applyPartial({ bloomEnabled: checked })
    );
    gfxGroup.appendChild(
      this.createRow('Quantum3 Bloom', 'Emissive glow on visors, ASE & airport lights', this.bloomToggle)
    );

    this.subtitlesToggle = this.createToggle((checked) =>
      this.applyPartial({ subtitlesEnabled: checked })
    );
    gfxGroup.appendChild(
      this.createRow('Radio Comms Box', 'Display John Adams & Michael Ford transmissions', this.subtitlesToggle)
    );

    // ---- 3. AUDIO MIX ----
    const audioGroup = this.createGroup('Audio Mix');

    const master = this.createSlider(0, 1, 0.02, (v) => {
      this.masterVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ masterVolume: v });
    });
    this.masterVolInput = master.input;
    this.masterVolVal = master.val;
    audioGroup.appendChild(this.createRow('Master Volume', 'Overall output gain', master.container));

    const sfx = this.createSlider(0, 1, 0.02, (v) => {
      this.sfxVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ sfxVolume: v });
    });
    this.sfxVolInput = sfx.input;
    this.sfxVolVal = sfx.val;
    audioGroup.appendChild(
      this.createRow('SFX Volume', 'Gunfire, explosions, alarms & ASE chimes', sfx.container)
    );

    const music = this.createSlider(0, 1, 0.02, (v) => {
      this.musicVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ musicVolume: v });
    });
    this.musicVolInput = music.input;
    this.musicVolVal = music.val;
    audioGroup.appendChild(
      this.createRow('Music Volume', 'Dynamic ambient & combat score', music.container)
    );

    sections.append(controlsGroup, gfxGroup, audioGroup);

    // ---- ACTIONS ----
    const btnRow = document.createElement('div');
    btnRow.className = 'conduit-btn-row';

    const backBtn = this.makeButton('Apply & Back', 'primary compact', () => {
      this.onClose();
    });
    const resetBtn = this.makeButton('Reset Defaults', 'compact', () => {
      this.applyPartial({ ...DEFAULT_SETTINGS });
    });

    btnRow.append(backBtn, resetBtn);
    panel.append(header, sections, btnRow);
    this.element.appendChild(panel);
    parent.appendChild(this.element);

    this.syncControls();
  }

  private createGroup(title: string): HTMLDivElement {
    const group = document.createElement('div');
    group.className = 'conduit-settings-group';
    const heading = document.createElement('div');
    heading.className = 'conduit-settings-group-title';
    heading.textContent = title;
    group.appendChild(heading);
    return group;
  }

  private createRow(label: string, hint: string, control: HTMLElement): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'conduit-setting-row';
    const left = document.createElement('div');
    left.className = 'conduit-setting-label';
    left.innerHTML = `<span>${label}</span><span class="conduit-setting-hint">${hint}</span>`;
    const right = document.createElement('div');
    right.className = 'conduit-setting-control';
    right.appendChild(control);
    row.append(left, right);
    return row;
  }

  private createSlider(
    min: number,
    max: number,
    step: number,
    onChange: (value: number) => void
  ): { container: HTMLDivElement; input: HTMLInputElement; val: HTMLSpanElement } {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.gap = '10px';
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'conduit-slider';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    const val = document.createElement('span');
    val.className = 'conduit-slider-val';
    input.addEventListener('input', () => onChange(parseFloat(input.value)));
    container.append(input, val);
    return { container, input, val };
  }

  private createToggle(onChange: (checked: boolean) => void): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'conduit-toggle';
    input.addEventListener('change', () => {
      this.playClick();
      onChange(input.checked);
    });
    return input;
  }

  private createSegmented<T extends string>(
    items: Array<{ value: T; label: string }>,
    onChange: (value: T) => void
  ): { container: HTMLDivElement; buttons: Record<T, HTMLButtonElement> } {
    const container = document.createElement('div');
    container.className = 'conduit-seg-group';
    const buttons = {} as Record<T, HTMLButtonElement>;

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'conduit-seg-btn';
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        this.playClick();
        onChange(item.value);
      });
      buttons[item.value] = btn;
      container.appendChild(btn);
    }

    return { container, buttons };
  }

  private makeButton(label: string, extraClass: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `conduit-btn ${extraClass}`;
    btn.textContent = label;
    btn.addEventListener('mouseenter', () => {
      this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
    });
    btn.addEventListener('click', () => {
      this.playClick();
      onClick();
    });
    return btn;
  }

  private playClick(): void {
    this.eventBus.emit('audio:play', { id: 'ui_click', volume: 0.6 });
  }

  private applyPartial(partial: Partial<SettingsConfig>): void {
    Object.assign(this.settings, partial);
    this.syncControls();
    this.onUpdateSettings(partial);
  }

  public syncSettings(next: SettingsConfig): void {
    this.settings = { ...next };
    this.syncControls();
  }

  private syncControls(): void {
    const s = this.settings;
    this.aimButtons.pc.classList.toggle('active', s.aimMode === 'pc');
    this.aimButtons['wii-deadzone'].classList.toggle('active', s.aimMode === 'wii-deadzone');

    const wiiActive = s.aimMode === 'wii-deadzone';
    for (const row of this.wiiRows) {
      row.classList.toggle('dimmed', !wiiActive);
    }

    this.sensitivityInput.value = String(s.mouseSensitivity);
    this.sensitivityVal.textContent = `${s.mouseSensitivity.toFixed(2)}x`;

    this.fovInput.value = String(s.fov);
    this.fovVal.textContent = `${Math.round(s.fov)}°`;

    this.dzWidthInput.value = String(s.deadzoneWidth);
    this.dzWidthVal.textContent = `${Math.round(s.deadzoneWidth * 100)}%`;

    this.dzHeightInput.value = String(s.deadzoneHeight);
    this.dzHeightVal.textContent = `${Math.round(s.deadzoneHeight * 100)}%`;

    this.wiiSpeedInput.value = String(s.wiiTurnSpeed);
    this.wiiSpeedVal.textContent = `${s.wiiTurnSpeed.toFixed(1)}`;

    this.invertYToggle.checked = s.invertY;
    this.healthRegenToggle.checked = s.healthRegen;

    this.qualityButtons.low.classList.toggle('active', s.graphicsQuality === 'low');
    this.qualityButtons.medium.classList.toggle('active', s.graphicsQuality === 'medium');
    this.qualityButtons.high.classList.toggle('active', s.graphicsQuality === 'high');

    this.bloomToggle.checked = s.bloomEnabled;
    this.subtitlesToggle.checked = s.subtitlesEnabled;

    this.masterVolInput.value = String(s.masterVolume);
    this.masterVolVal.textContent = `${Math.round(s.masterVolume * 100)}%`;

    this.sfxVolInput.value = String(s.sfxVolume);
    this.sfxVolVal.textContent = `${Math.round(s.sfxVolume * 100)}%`;

    this.musicVolInput.value = String(s.musicVolume);
    this.musicVolVal.textContent = `${Math.round(s.musicVolume * 100)}%`;
  }

  public setVisible(visible: boolean): void {
    this.element.classList.toggle('conduit-hidden', !visible);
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
