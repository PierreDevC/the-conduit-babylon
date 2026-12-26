import type { EventBus } from '../core/EventBus';
import {
  DEFAULT_SETTINGS,
  type GraphicsQuality,
  type SettingsConfig,
} from '../core/types';

export type SettingsTabId = 'controls' | 'display' | 'audio' | 'gameplay';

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
  private activeTab: SettingsTabId = 'controls';

  private readonly tabButtons = {} as Record<SettingsTabId, HTMLButtonElement>;
  private readonly tabPanes = {} as Record<SettingsTabId, HTMLDivElement>;

  // Control refs
  private mouseSensInput!: HTMLInputElement;
  private mouseSensVal!: HTMLSpanElement;
  private adsSensInput!: HTMLInputElement;
  private adsSensVal!: HTMLSpanElement;
  private gamepadSensInput!: HTMLInputElement;
  private gamepadSensVal!: HTMLSpanElement;
  private gamepadDzInput!: HTMLInputElement;
  private gamepadDzVal!: HTMLSpanElement;
  private invertYButtons!: Record<'off' | 'on', HTMLButtonElement>;

  private fovInput!: HTMLInputElement;
  private fovVal!: HTMLSpanElement;
  private qualityButtons!: Record<GraphicsQuality, HTMLButtonElement>;
  private bloomButtons!: Record<'off' | 'on', HTMLButtonElement>;
  private ssaoButtons!: Record<'off' | 'on', HTMLButtonElement>;
  private subtitlesButtons!: Record<'off' | 'on', HTMLButtonElement>;

  private masterVolInput!: HTMLInputElement;
  private masterVolVal!: HTMLSpanElement;
  private sfxVolInput!: HTMLInputElement;
  private sfxVolVal!: HTMLSpanElement;
  private musicVolInput!: HTMLInputElement;
  private musicVolVal!: HTMLSpanElement;

  private regenButtons!: Record<'off' | 'on', HTMLButtonElement>;

  constructor(parent: HTMLElement, options: SettingsPanelOptions) {
    this.eventBus = options.eventBus;
    this.settings = { ...options.initialSettings };
    this.onUpdateSettings = options.onUpdateSettings;
    this.onClose = options.onClose;

    this.element = document.createElement('div');
    this.element.className = 'conduit-submenu-backdrop conduit-hidden';

    // Top-right Conduit header + double hairline + white bevel tab (ref_02)
    const header = document.createElement('div');
    header.className = 'conduit-page-header';
    header.innerHTML = `
      <div class="conduit-page-title-row">
        <h2 class="conduit-page-title">Settings</h2>
      </div>
      <div class="conduit-header-rule"><div class="conduit-header-tab"></div></div>
    `;

    const stage = document.createElement('div');
    stage.className = 'conduit-dossier-stage';

    // Category tabs
    const tabsBar = document.createElement('div');
    tabsBar.className = 'conduit-tabs-bar';
    const tabDefs: Array<{ id: SettingsTabId; label: string }> = [
      { id: 'controls', label: 'Controls' },
      { id: 'display', label: 'Display' },
      { id: 'audio', label: 'Audio' },
      { id: 'gameplay', label: 'Gameplay' },
    ];
    for (const td of tabDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'conduit-tab-btn';
      btn.textContent = td.label;
      btn.addEventListener('mouseenter', () => {
        this.eventBus.emit('audio:play', { id: 'ui_hover', volume: 0.45 });
      });
      btn.addEventListener('click', () => {
        this.playClick();
        this.selectTab(td.id);
      });
      this.tabButtons[td.id] = btn;
      tabsBar.appendChild(btn);
    }

    const frame = document.createElement('div');
    frame.className = 'conduit-chamfer-frame';
    frame.style.flex = '1';

    // ---- TAB 1: CONTROLS (PC Mouse/Keyboard + Gamepad ONLY) ----
    const controlsPane = document.createElement('div');
    controlsPane.className = 'conduit-settings-list';

    const ms = this.makeSlider(0.2, 3.0, 0.05, (v) => {
      this.mouseSensVal.textContent = `${v.toFixed(2)}x`;
      this.applyPartial({ mouseSensitivity: v });
    });
    this.mouseSensInput = ms.input;
    this.mouseSensVal = ms.val;
    controlsPane.appendChild(
      this.makeRow('Mouse Sensitivity', 'Hipfire look responsiveness', ms.el)
    );

    const ads = this.makeSlider(0.25, 1.0, 0.05, (v) => {
      this.adsSensVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ adsSensitivityMultiplier: v });
    });
    this.adsSensInput = ads.input;
    this.adsSensVal = ads.val;
    controlsPane.appendChild(
      this.makeRow('ADS Sensitivity Scale', 'Aim sensitivity multiplier while aiming down sights', ads.el)
    );

    const inv = this.makeBoolSeg((on) => this.applyPartial({ invertY: on }));
    this.invertYButtons = inv.buttons;
    controlsPane.appendChild(
      this.makeRow('Invert Y Axis', 'Reverse vertical look pitch for mouse and controller', inv.el)
    );

    const gpSens = this.makeSlider(0.4, 3.0, 0.05, (v) => {
      this.gamepadSensVal.textContent = `${v.toFixed(2)}x`;
      this.applyPartial({ gamepadSensitivity: v });
    });
    this.gamepadSensInput = gpSens.input;
    this.gamepadSensVal = gpSens.val;
    controlsPane.appendChild(
      this.makeRow('Gamepad Sensitivity', 'Right analog stick look velocity', gpSens.el)
    );

    const gpDz = this.makeSlider(0.05, 0.3, 0.01, (v) => {
      this.gamepadDzVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ gamepadDeadzone: v });
    });
    this.gamepadDzInput = gpDz.input;
    this.gamepadDzVal = gpDz.val;
    controlsPane.appendChild(
      this.makeRow('Gamepad Stick Deadzone', 'Inner radial threshold for analog sticks', gpDz.el)
    );

    // Clean two-column Input Bindings Reference inside SETTINGS > CONTROLS
    const bindings = document.createElement('div');
    bindings.className = 'conduit-bindings-grid';
    bindings.innerHTML = `
      <div class="conduit-bindings-col">
        <div class="conduit-bindings-title">Keyboard &amp; Mouse</div>
        <div class="conduit-bind-list">
          <div class="conduit-bind-row"><span>Move</span><span class="conduit-bind-key">WASD</span></div>
          <div class="conduit-bind-row"><span>Fire / Scan</span><span class="conduit-bind-key">LMB</span></div>
          <div class="conduit-bind-row"><span>Tactical Sprint</span><span class="conduit-bind-key">SHIFT</span></div>
          <div class="conduit-bind-row"><span>Aim Down Sights</span><span class="conduit-bind-key">RMB</span></div>
          <div class="conduit-bind-row"><span>Crouch / Slide</span><span class="conduit-bind-key">C / CTRL</span></div>
          <div class="conduit-bind-row"><span>Reload</span><span class="conduit-bind-key">R</span></div>
          <div class="conduit-bind-row"><span>Jump</span><span class="conduit-bind-key">SPACE</span></div>
          <div class="conduit-bind-row"><span>Frag Grenade</span><span class="conduit-bind-key">G</span></div>
          <div class="conduit-bind-row"><span>Melee Bash</span><span class="conduit-bind-key">V / F</span></div>
          <div class="conduit-bind-row"><span>All-Seeing Eye</span><span class="conduit-bind-key">E / TAB</span></div>
          <div class="conduit-bind-row"><span>Switch Weapon</span><span class="conduit-bind-key">1-4 / Q</span></div>
          <div class="conduit-bind-row"><span>Pause</span><span class="conduit-bind-key">ESC</span></div>
        </div>
      </div>
      <div class="conduit-bindings-col">
        <div class="conduit-bindings-title">Gamepad / Controller</div>
        <div class="conduit-bind-list">
          <div class="conduit-bind-row"><span>Move</span><span class="conduit-bind-key">L-STICK</span></div>
          <div class="conduit-bind-row"><span>Fire / Scan</span><span class="conduit-bind-key">RT</span></div>
          <div class="conduit-bind-row"><span>Look</span><span class="conduit-bind-key">R-STICK</span></div>
          <div class="conduit-bind-row"><span>Aim Down Sights</span><span class="conduit-bind-key">LT</span></div>
          <div class="conduit-bind-row"><span>Tactical Sprint</span><span class="conduit-bind-key">L3</span></div>
          <div class="conduit-bind-row"><span>Reload</span><span class="conduit-bind-key">X</span></div>
          <div class="conduit-bind-row"><span>Crouch / Slide</span><span class="conduit-bind-key">B / R3</span></div>
          <div class="conduit-bind-row"><span>Frag Grenade</span><span class="conduit-bind-key">RB</span></div>
          <div class="conduit-bind-row"><span>Jump</span><span class="conduit-bind-key">A</span></div>
          <div class="conduit-bind-row"><span>All-Seeing Eye</span><span class="conduit-bind-key">D-UP</span></div>
          <div class="conduit-bind-row"><span>Swap Weapon</span><span class="conduit-bind-key">Y / LB</span></div>
          <div class="conduit-bind-row"><span>Pause</span><span class="conduit-bind-key">START</span></div>
        </div>
      </div>
    `;
    controlsPane.appendChild(bindings);
    this.tabPanes.controls = controlsPane;

    // ---- TAB 2: DISPLAY ----
    const displayPane = document.createElement('div');
    displayPane.className = 'conduit-settings-list conduit-hidden';

    const fov = this.makeSlider(65, 95, 1, (v) => {
      this.fovVal.textContent = `${Math.round(v)} deg`;
      this.applyPartial({ fov: Math.round(v) });
    });
    this.fovInput = fov.input;
    this.fovVal = fov.val;
    displayPane.appendChild(
      this.makeRow('Field of View', 'Horizontal viewport angle in degrees', fov.el)
    );

    const qual = this.makeSegmented<GraphicsQuality>(
      [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
      ],
      (q) => this.applyPartial({ graphicsQuality: q })
    );
    this.qualityButtons = qual.buttons;
    displayPane.appendChild(
      this.makeRow('Graphics Quality', 'Anti-aliasing, lighting quality, and shader detail', qual.el)
    );

    const bloom = this.makeBoolSeg((on) => this.applyPartial({ bloomEnabled: on }));
    this.bloomButtons = bloom.buttons;
    displayPane.appendChild(
      this.makeRow('Bloom', 'High-dynamic-range light glow on fixtures and ASE energy', bloom.el)
    );

    const ssao = this.makeBoolSeg((on) => this.applyPartial({ ssaoEnabled: on }));
    this.ssaoButtons = ssao.buttons;
    displayPane.appendChild(
      this.makeRow('Ambient Occlusion (SSAO)', 'Contact shadowing in architectural corners and cover', ssao.el)
    );

    const subs = this.makeBoolSeg((on) => this.applyPartial({ subtitlesEnabled: on }));
    this.subtitlesButtons = subs.buttons;
    displayPane.appendChild(
      this.makeRow('Subtitles', 'Display radio comms and terminal intercom captions', subs.el)
    );
    this.tabPanes.display = displayPane;

    // ---- TAB 3: AUDIO ----
    const audioPane = document.createElement('div');
    audioPane.className = 'conduit-settings-list conduit-hidden';

    const mv = this.makeSlider(0, 1, 0.02, (v) => {
      this.masterVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ masterVolume: v });
    });
    this.masterVolInput = mv.input;
    this.masterVolVal = mv.val;
    audioPane.appendChild(this.makeRow('Master Volume', 'Overall output gain', mv.el));

    const sv = this.makeSlider(0, 1, 0.02, (v) => {
      this.sfxVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ sfxVolume: v });
    });
    this.sfxVolInput = sv.input;
    this.sfxVolVal = sv.val;
    audioPane.appendChild(
      this.makeRow('SFX Volume', 'Weapons, reloads, explosions, alarms, and ASE audio', sv.el)
    );

    const muv = this.makeSlider(0, 1, 0.02, (v) => {
      this.musicVolVal.textContent = `${Math.round(v * 100)}%`;
      this.applyPartial({ musicVolume: v });
    });
    this.musicVolInput = muv.input;
    this.musicVolVal = muv.val;
    audioPane.appendChild(
      this.makeRow('Music Volume', 'Dynamic ambient and combat soundtrack', muv.el)
    );
    this.tabPanes.audio = audioPane;

    // ---- TAB 4: GAMEPLAY ----
    const gameplayPane = document.createElement('div');
    gameplayPane.className = 'conduit-settings-list conduit-hidden';

    const regen = this.makeBoolSeg((on) => this.applyPartial({ healthRegen: on }));
    this.regenButtons = regen.buttons;
    gameplayPane.appendChild(
      this.makeRow(
        'Health Regeneration',
        'OFF preserves authentic Mission 2 medkit rules. ON enables automatic recovery.',
        regen.el
      )
    );
    this.tabPanes.gameplay = gameplayPane;

    frame.append(controlsPane, displayPane, audioPane, gameplayPane);

    // Bottom action row
    const actions = document.createElement('div');
    actions.className = 'conduit-action-row';

    const resetBtn = this.makeMetalButton('Reset Defaults', '', () => {
      this.applyPartial({ ...DEFAULT_SETTINGS });
    });
    const backBtn = this.makeMetalButton('Apply & Back', 'bronze', () => {
      this.onClose();
    });
    actions.append(resetBtn, backBtn);

    stage.append(tabsBar, frame, actions);
    this.element.append(header, stage);
    parent.appendChild(this.element);

    this.selectTab('controls');
    this.syncControls();
  }

  public selectTab(tab: SettingsTabId): void {
    this.activeTab = tab;
    (Object.keys(this.tabButtons) as SettingsTabId[]).forEach((id) => {
      this.tabButtons[id].classList.toggle('active', id === tab);
      this.tabPanes[id].classList.toggle('conduit-hidden', id !== tab);
    });
  }

  public cycleTab(delta: number): void {
    const order: SettingsTabId[] = ['controls', 'display', 'audio', 'gameplay'];
    const idx = (order.indexOf(this.activeTab) + delta + order.length) % order.length;
    this.playClick();
    this.selectTab(order[idx]);
  }

  private makeRow(name: string, desc: string, control: HTMLElement): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'conduit-setting-row';
    const left = document.createElement('div');
    left.innerHTML = `<div class="conduit-setting-name">${name}</div><div class="conduit-setting-desc">${desc}</div>`;
    const right = document.createElement('div');
    right.className = 'conduit-setting-ctrl';
    right.appendChild(control);
    row.append(left, right);
    return row;
  }

  private makeSlider(
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void
  ): { el: HTMLDivElement; input: HTMLInputElement; val: HTMLSpanElement } {
    const el = document.createElement('div');
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.gap = '10px';
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'conduit-slider';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    const val = document.createElement('span');
    val.className = 'conduit-slider-val';
    input.addEventListener('input', () => onChange(parseFloat(input.value)));
    el.append(input, val);
    return { el, input, val };
  }

  private makeBoolSeg(onChange: (on: boolean) => void) {
    return this.makeSegmented<'off' | 'on'>(
      [
        { value: 'off', label: 'Off' },
        { value: 'on', label: 'On' },
      ],
      (v) => onChange(v === 'on')
    );
  }

  private makeSegmented<T extends string>(
    items: Array<{ value: T; label: string }>,
    onChange: (v: T) => void
  ): { el: HTMLDivElement; buttons: Record<T, HTMLButtonElement> } {
    const el = document.createElement('div');
    el.className = 'conduit-seg-group';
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
      el.appendChild(btn);
    }
    return { el, buttons };
  }

  private makeMetalButton(
    label: string,
    extraClass: string,
    onClick: () => void
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `conduit-metal-btn ${extraClass}`.trim();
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

    this.mouseSensInput.value = String(s.mouseSensitivity);
    this.mouseSensVal.textContent = `${s.mouseSensitivity.toFixed(2)}x`;

    this.adsSensInput.value = String(s.adsSensitivityMultiplier);
    this.adsSensVal.textContent = `${Math.round(s.adsSensitivityMultiplier * 100)}%`;

    this.invertYButtons.off.classList.toggle('active', !s.invertY);
    this.invertYButtons.on.classList.toggle('active', s.invertY);

    this.gamepadSensInput.value = String(s.gamepadSensitivity);
    this.gamepadSensVal.textContent = `${s.gamepadSensitivity.toFixed(2)}x`;

    this.gamepadDzInput.value = String(s.gamepadDeadzone);
    this.gamepadDzVal.textContent = `${Math.round(s.gamepadDeadzone * 100)}%`;

    this.fovInput.value = String(s.fov);
    this.fovVal.textContent = `${Math.round(s.fov)} deg`;

    this.qualityButtons.low.classList.toggle('active', s.graphicsQuality === 'low');
    this.qualityButtons.medium.classList.toggle('active', s.graphicsQuality === 'medium');
    this.qualityButtons.high.classList.toggle('active', s.graphicsQuality === 'high');

    this.bloomButtons.off.classList.toggle('active', !s.bloomEnabled);
    this.bloomButtons.on.classList.toggle('active', s.bloomEnabled);

    this.ssaoButtons.off.classList.toggle('active', !s.ssaoEnabled);
    this.ssaoButtons.on.classList.toggle('active', s.ssaoEnabled);

    this.subtitlesButtons.off.classList.toggle('active', !s.subtitlesEnabled);
    this.subtitlesButtons.on.classList.toggle('active', s.subtitlesEnabled);

    this.masterVolInput.value = String(s.masterVolume);
    this.masterVolVal.textContent = `${Math.round(s.masterVolume * 100)}%`;

    this.sfxVolInput.value = String(s.sfxVolume);
    this.sfxVolVal.textContent = `${Math.round(s.sfxVolume * 100)}%`;

    this.musicVolInput.value = String(s.musicVolume);
    this.musicVolVal.textContent = `${Math.round(s.musicVolume * 100)}%`;

    this.regenButtons.off.classList.toggle('active', !s.healthRegen);
    this.regenButtons.on.classList.toggle('active', s.healthRegen);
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
