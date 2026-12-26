import type { EventBus } from '../core/EventBus';
import type { HudSnapshot, Vec3, WeaponId } from '../core/types';
import { Radar } from './Radar';
import { Subtitles } from './Subtitles';

interface DamageArcInstance {
  el: HTMLDivElement;
  sourcePos: Vec3;
  age: number;
  duration: number;
  intensity: number;
}

interface FeedEntry {
  el: HTMLDivElement;
  age: number;
  duration: number;
}

const WEAPON_SVGS: Record<WeaponId, string> = {
  usp45: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 8H84L88 12V16H64L58 19H46L41 31H28L33 17H22V8ZM86 11H92V14H86V11ZM48 18H56L54 22H47L48 18Z"/>
  </svg>`,
  mp5: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 11H24V15H30V10H72L78 13H96V16H78V18H67L63 31H55L58 18H45L41 29H33L36 18H24V22H12V11ZM42 6H56V9H42V6Z"/>
  </svg>`,
  scar: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 12H25L29 9H74L79 12H104V15H79V18H69L67 30H58L60 18H46L42 28H35L38 18H24L20 24H6V12ZM42 5H60V8H42V5Z"/>
  </svg>`,
  shotgun: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 15L22 12H88V15H104V18H62V21H42L36 29H27L32 19H21L10 24L6 15ZM64 18H86V21H64V18Z"/>
  </svg>`,
  sniper: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 15H24L28 12H72V14H108V16.5H72V19H56L53 27H46L48 19H34L29 27H22L25 19H12L4 23V15ZM36 6H64V10H36V6Z"/>
  </svg>`,
  deatomizer: `<svg viewBox="0 0 110 34" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 14C16 10 24 8 38 8H76C86 8 96 11 98 15C96 19 86 21 74 21H52L46 30H36L40 21H22L16 14Z"/>
    <circle cx="72" cy="14.5" r="3.2" fill="#5cecff"/>
  </svg>`,
  ase: `<svg viewBox="0 0 110 34" fill="none" stroke="currentColor" stroke-width="2" xmlns="http://www.w3.org/2000/svg">
    <circle cx="55" cy="17" r="12" stroke-dasharray="4 2.5"/>
    <path d="M41 17C45 11.5 50 9.5 55 9.5C60 9.5 65 11.5 69 17C65 22.5 60 24.5 55 24.5C50 24.5 45 22.5 41 17Z"/>
    <circle cx="55" cy="17" r="3.5" fill="#5cecff" stroke="none"/>
  </svg>`,
};

const GRENADE_SVG = `<svg viewBox="0 0 20 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
  <path d="M7 2H13V4.5H15L16.5 7L14.5 8L13.2 6H6.8V4.5H7V2ZM5.5 8.5C5.5 7.4 7.5 6.8 10 6.8C12.5 6.8 14.5 7.4 14.5 8.5C15.8 10.5 16.2 13.5 15.2 17C14.3 20 12.2 22 10 22C7.8 22 5.7 20 4.8 17C3.8 13.5 4.2 10.5 5.5 8.5Z"/>
</svg>`;

const ASE_RING_CIRCUMFERENCE = 2 * Math.PI * 46;

export class HudManager {
  public readonly element: HTMLDivElement;
  public readonly radar: Radar;
  public readonly subtitles: Subtitles;

  // Vignettes & overlays
  private readonly lowHpVignette: HTMLDivElement;
  private readonly adsVignette: HTMLDivElement;
  private readonly scopeReticleEl: HTMLDivElement;

  // Top-left
  private readonly healthFill: HTMLDivElement;
  private readonly healthVal: HTMLDivElement;
  private readonly grenadeIconsWrap: HTMLDivElement;
  private readonly statusFeedEl: HTMLDivElement;

  // Top-center
  private readonly zoneNameEl: HTMLSpanElement;
  private readonly diskBadgeEl: HTMLSpanElement;
  private readonly objectiveRowEl: HTMLDivElement;
  private readonly objectiveTitleEl: HTMLSpanElement;
  private readonly objectiveDistEl: HTMLSpanElement;

  // Top-right
  private readonly weaponIconEl: HTMLDivElement;
  private readonly weaponNameEl: HTMLDivElement;
  private readonly ammoMagWrap: HTMLDivElement;
  private readonly ammoMagLive: HTMLSpanElement;
  private readonly ammoReserveLive: HTMLSpanElement;
  private readonly reloadTrack: HTMLDivElement;
  private readonly reloadFill: HTMLDivElement;
  private readonly reloadAlertEl: HTMLSpanElement;
  private readonly enemyCountEl: HTMLSpanElement;

  // Center reticle / deadzone / hitmarker / damage / ASE
  private readonly deadzoneBox: HTMLDivElement;
  private readonly reticleAnchor: HTMLDivElement;
  private readonly crosshairEl: HTMLDivElement;
  private readonly chRing: HTMLDivElement;
  private readonly chTop: HTMLDivElement;
  private readonly chBottom: HTMLDivElement;
  private readonly chLeft: HTMLDivElement;
  private readonly chRight: HTMLDivElement;
  private readonly hitmarkerEl: HTMLDivElement;
  private readonly headshotLabelEl: HTMLDivElement;
  private readonly damageRingEl: HTMLDivElement;
  private readonly aseReticleEl: HTMLDivElement;
  private readonly aseProgressCircle: SVGCircleElement;
  private readonly aseLabelEl: HTMLDivElement;
  private readonly aseBannerEl: HTMLDivElement;
  private readonly interactPromptEl: HTMLDivElement;

  private readonly unsubs: Array<() => void> = [];
  private damageArcs: DamageArcInstance[] = [];
  private feedEntries: FeedEntry[] = [];
  private lastWeaponId: WeaponId | null = null;
  private lastMaxGrenades = -1;
  private lastGrenades = -1;
  private lastPlayerPos: Vec3 = { x: 0, y: 0, z: 0 };
  private lastPlayerYaw = 0;

  private hitmarkerTimer = 0;
  private headshotTimer = 0;
  private hurtFlashTimer = 0;
  private lastSnapshot: HudSnapshot | null = null;

  constructor(parent: HTMLElement, eventBus: EventBus) {
    this.element = document.createElement('div');
    this.element.className = 'conduit-ui-layer conduit-hud conduit-hidden';

    // Curved sci-fi visor corner accents
    const visorFrame = document.createElement('div');
    visorFrame.className = 'conduit-visor-frame';
    visorFrame.innerHTML = `
      <div class="conduit-visor-corner tl"></div>
      <div class="conduit-visor-corner tr"></div>
      <div class="conduit-visor-corner bl"></div>
      <div class="conduit-visor-corner br"></div>
    `;
    this.element.appendChild(visorFrame);

    // Low-HP vignette, ASE vignette, ADS vignette
    this.lowHpVignette = document.createElement('div');
    this.lowHpVignette.className = 'conduit-lowhp-vignette';
    const aseVignette = document.createElement('div');
    aseVignette.className = 'conduit-ase-vignette';
    this.adsVignette = document.createElement('div');
    this.adsVignette.className = 'conduit-ads-vignette';
    this.scopeReticleEl = document.createElement('div');
    this.scopeReticleEl.className = 'conduit-scope-reticle';
    this.scopeReticleEl.innerHTML = `<svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="200" cy="200" r="186" stroke="rgba(10,16,22,0.85)" stroke-width="2.5"/>
      <path d="M52 200 A148 148 0 0 1 200 52" stroke="rgba(20,30,40,0.65)" stroke-width="1.4"/>
      <path d="M62 200 A138 138 0 0 1 200 62" stroke="rgba(20,30,40,0.45)" stroke-width="1"/>
      <line x1="0" y1="200" x2="152" y2="200" stroke="rgba(8,12,16,0.92)" stroke-width="2.6"/>
      <line x1="248" y1="200" x2="400" y2="200" stroke="rgba(8,12,16,0.92)" stroke-width="2.6"/>
      <line x1="200" y1="0" x2="200" y2="152" stroke="rgba(8,12,16,0.92)" stroke-width="2.6"/>
      <line x1="200" y1="248" x2="200" y2="400" stroke="rgba(8,12,16,0.92)" stroke-width="2.6"/>
      <line x1="152" y1="200" x2="248" y2="200" stroke="rgba(12,18,24,0.85)" stroke-width="1.2"/>
      <line x1="200" y1="152" x2="200" y2="248" stroke="rgba(12,18,24,0.85)" stroke-width="1.2"/>
      <rect x="152" y="152" width="96" height="96" stroke="rgba(15,24,32,0.78)" stroke-width="1.3"/>
      <line x1="168" y1="196" x2="168" y2="204" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="184" y1="195" x2="184" y2="205" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="216" y1="195" x2="216" y2="205" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="232" y1="196" x2="232" y2="204" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="196" y1="168" x2="204" y2="168" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="195" y1="184" x2="205" y2="184" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="195" y1="216" x2="205" y2="216" stroke="#0c1218" stroke-width="1.2"/>
      <line x1="196" y1="232" x2="204" y2="232" stroke="#0c1218" stroke-width="1.2"/>
      <circle cx="200" cy="200" r="2.2" fill="#46e6ff"/>
    </svg>`;
    this.element.append(this.lowHpVignette, aseVignette, this.adsVignette, this.scopeReticleEl);

    // ---- TOP-LEFT: Health, Grenades, Conduit Status Feed ----
    const topLeft = document.createElement('div');
    topLeft.className = 'conduit-top-left';

    const healthCapsule = document.createElement('div');
    healthCapsule.className = 'conduit-capsule conduit-health-capsule';
    const healthTrack = document.createElement('div');
    healthTrack.className = 'conduit-health-track';
    this.healthFill = document.createElement('div');
    this.healthFill.className = 'conduit-health-fill';
    healthTrack.appendChild(this.healthFill);
    this.healthVal = document.createElement('div');
    this.healthVal.className = 'conduit-health-value';
    this.healthVal.textContent = '100';
    healthCapsule.append(healthTrack, this.healthVal);

    const grenadeCapsule = document.createElement('div');
    grenadeCapsule.className = 'conduit-capsule conduit-grenade-capsule';
    this.grenadeIconsWrap = document.createElement('div');
    this.grenadeIconsWrap.className = 'conduit-grenade-icons';
    const grenadeKey = document.createElement('span');
    grenadeKey.className = 'conduit-key-hint';
    grenadeKey.textContent = 'G';
    grenadeCapsule.append(this.grenadeIconsWrap, grenadeKey);

    this.statusFeedEl = document.createElement('div');
    this.statusFeedEl.className = 'conduit-status-feed';

    topLeft.append(healthCapsule, grenadeCapsule, this.statusFeedEl);
    this.element.appendChild(topLeft);

    // ---- TOP-CENTER: Objective Banner & Zone ----
    const topCenter = document.createElement('div');
    topCenter.className = 'conduit-top-center';
    const objBanner = document.createElement('div');
    objBanner.className = 'conduit-objective-banner';

    const zoneRow = document.createElement('div');
    zoneRow.className = 'conduit-zone-row';
    this.zoneNameEl = document.createElement('span');
    this.zoneNameEl.textContent = 'REAGAN NATIONAL AIRPORT';
    const sep = document.createElement('span');
    sep.className = 'conduit-zone-sep';
    sep.textContent = '//';
    this.diskBadgeEl = document.createElement('span');
    this.diskBadgeEl.className = 'conduit-disk-badge';
    this.diskBadgeEl.textContent = 'DISKS 0/3';
    zoneRow.append(this.zoneNameEl, sep, this.diskBadgeEl);

    this.objectiveRowEl = document.createElement('div');
    this.objectiveRowEl.className = 'conduit-objective-row';
    const diamond = document.createElement('span');
    diamond.className = 'conduit-objective-diamond';
    this.objectiveTitleEl = document.createElement('span');
    this.objectiveTitleEl.className = 'conduit-objective-title';
    this.objectiveTitleEl.textContent = 'Infiltrate Terminal Security';
    this.objectiveDistEl = document.createElement('span');
    this.objectiveDistEl.className = 'conduit-objective-dist';
    this.objectiveDistEl.textContent = '--m';
    this.objectiveRowEl.append(diamond, this.objectiveTitleEl, this.objectiveDistEl);

    objBanner.append(zoneRow, this.objectiveRowEl);
    topCenter.appendChild(objBanner);
    this.element.appendChild(topCenter);

    // ---- TOP-RIGHT: Weapon Icon & 7-Segment Ammo ----
    const topRight = document.createElement('div');
    topRight.className = 'conduit-top-right';

    const weaponCapsule = document.createElement('div');
    weaponCapsule.className = 'conduit-capsule conduit-weapon-capsule';

    const weaponHeader = document.createElement('div');
    weaponHeader.className = 'conduit-weapon-header';
    this.weaponIconEl = document.createElement('div');
    this.weaponIconEl.className = 'conduit-weapon-icon';
    this.weaponNameEl = document.createElement('div');
    this.weaponNameEl.className = 'conduit-weapon-name';
    this.weaponNameEl.textContent = 'USP45';
    weaponHeader.append(this.weaponIconEl, this.weaponNameEl);

    const ammoRow = document.createElement('div');
    ammoRow.className = 'conduit-ammo-row';

    this.ammoMagWrap = document.createElement('div');
    this.ammoMagWrap.className = 'conduit-lcd-box conduit-ammo-mag';
    const magGhost = document.createElement('span');
    magGhost.className = 'conduit-lcd-ghost';
    magGhost.textContent = '888';
    this.ammoMagLive = document.createElement('span');
    this.ammoMagLive.className = 'conduit-lcd-live';
    this.ammoMagLive.textContent = '12';
    this.ammoMagWrap.append(magGhost, this.ammoMagLive);

    const reservePill = document.createElement('div');
    reservePill.className = 'conduit-ammo-reserve-pill';
    const reserveBox = document.createElement('div');
    reserveBox.className = 'conduit-lcd-box conduit-ammo-reserve';
    const resGhost = document.createElement('span');
    resGhost.className = 'conduit-lcd-ghost';
    resGhost.textContent = '888';
    this.ammoReserveLive = document.createElement('span');
    this.ammoReserveLive.className = 'conduit-lcd-live';
    this.ammoReserveLive.textContent = '72';
    reserveBox.append(resGhost, this.ammoReserveLive);
    reservePill.appendChild(reserveBox);

    ammoRow.append(this.ammoMagWrap, reservePill);

    this.reloadTrack = document.createElement('div');
    this.reloadTrack.className = 'conduit-reload-bar-track';
    this.reloadFill = document.createElement('div');
    this.reloadFill.className = 'conduit-reload-bar-fill';
    this.reloadTrack.appendChild(this.reloadFill);

    weaponCapsule.append(weaponHeader, ammoRow, this.reloadTrack);

    const subRow = document.createElement('div');
    subRow.className = 'conduit-weapon-subrow';
    this.reloadAlertEl = document.createElement('span');
    this.reloadAlertEl.className = 'conduit-reload-alert conduit-hidden';
    this.reloadAlertEl.textContent = 'RELOAD [R]';
    this.enemyCountEl = document.createElement('span');
    this.enemyCountEl.textContent = '[E] ASE SCANNER';
    subRow.append(this.reloadAlertEl, this.enemyCountEl);

    topRight.append(weaponCapsule, subRow);
    this.element.appendChild(topRight);

    // ---- CENTER: Deadzone Box, Dynamic Reticle, Hitmarker, Damage Arcs, ASE ----
    this.deadzoneBox = document.createElement('div');
    this.deadzoneBox.className = 'conduit-deadzone-box';
    const dzTag = document.createElement('div');
    dzTag.className = 'conduit-deadzone-tag';
    dzTag.textContent = 'WII DEADZONE';
    this.deadzoneBox.appendChild(dzTag);
    this.element.appendChild(this.deadzoneBox);

    this.damageRingEl = document.createElement('div');
    this.damageRingEl.className = 'conduit-damage-ring';
    this.element.appendChild(this.damageRingEl);

    this.reticleAnchor = document.createElement('div');
    this.reticleAnchor.className = 'conduit-reticle-anchor';

    this.crosshairEl = document.createElement('div');
    this.crosshairEl.className = 'conduit-crosshair';
    this.chRing = document.createElement('div');
    this.chRing.className = 'conduit-ch-ring';
    const chDot = document.createElement('div');
    chDot.className = 'conduit-ch-dot';
    this.chTop = document.createElement('div');
    this.chTop.className = 'conduit-ch-tick top';
    this.chBottom = document.createElement('div');
    this.chBottom.className = 'conduit-ch-tick bottom';
    this.chLeft = document.createElement('div');
    this.chLeft.className = 'conduit-ch-tick left';
    this.chRight = document.createElement('div');
    this.chRight.className = 'conduit-ch-tick right';
    this.crosshairEl.append(
      this.chRing,
      chDot,
      this.chTop,
      this.chBottom,
      this.chLeft,
      this.chRight
    );

    this.hitmarkerEl = document.createElement('div');
    this.hitmarkerEl.className = 'conduit-hitmarker';
    this.hitmarkerEl.innerHTML = `<svg viewBox="0 0 36 36" width="34" height="34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="6" y1="6" x2="14" y2="14" stroke="#ff3844" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="30" y1="6" x2="22" y2="14" stroke="#ff3844" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="6" y1="30" x2="14" y2="22" stroke="#ff3844" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="30" y1="30" x2="22" y2="22" stroke="#ff3844" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;

    this.headshotLabelEl = document.createElement('div');
    this.headshotLabelEl.className = 'conduit-headshot-label';
    this.headshotLabelEl.textContent = 'HEADSHOT';

    // ASE Lock-on Box & Circular Progress Reticle
    this.aseReticleEl = document.createElement('div');
    this.aseReticleEl.className = 'conduit-ase-reticle';
    const lockBox = document.createElement('div');
    lockBox.className = 'conduit-ase-lockbox';
    const aseSvgWrap = document.createElement('div');
    aseSvgWrap.innerHTML = `<svg class="conduit-ase-svg" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g class="conduit-ase-spin">
        <circle cx="60" cy="60" r="52" stroke="rgba(86,232,255,0.45)" stroke-width="1.5" stroke-dasharray="10 8"/>
        <circle cx="60" cy="60" r="34" stroke="rgba(86,232,255,0.35)" stroke-width="1.2" stroke-dasharray="5 5"/>
      </g>
      <circle cx="60" cy="60" r="46" stroke="rgba(68,210,255,0.22)" stroke-width="4"/>
      <circle class="ase-progress-ring" cx="60" cy="60" r="46" stroke="#68f5ff" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="${ASE_RING_CIRCUMFERENCE.toFixed(2)}"
        stroke-dashoffset="${ASE_RING_CIRCUMFERENCE.toFixed(2)}"
        transform="rotate(-90 60 60)"/>
      <path d="M38 60C44 51 52 47 60 47C68 47 76 51 82 60C76 69 68 73 60 73C52 73 44 69 38 60Z"
        stroke="#92f7ff" stroke-width="1.8" fill="rgba(48,225,255,0.12)"/>
      <circle cx="60" cy="60" r="5" fill="#7cf6ff"/>
    </svg>`;
    this.aseProgressCircle = aseSvgWrap.querySelector(
      '.ase-progress-ring'
    ) as SVGCircleElement;
    this.aseLabelEl = document.createElement('div');
    this.aseLabelEl.className = 'conduit-ase-label';
    this.aseLabelEl.textContent = 'SCANNING...';
    this.aseReticleEl.append(lockBox, aseSvgWrap, this.aseLabelEl);

    this.reticleAnchor.append(
      this.crosshairEl,
      this.hitmarkerEl,
      this.headshotLabelEl,
      this.aseReticleEl
    );
    this.element.appendChild(this.reticleAnchor);

    this.aseBannerEl = document.createElement('div');
    this.aseBannerEl.className = 'conduit-ase-banner';
    this.aseBannerEl.textContent = 'ASE SPECTRAL SCANNER ACTIVE';
    this.element.appendChild(this.aseBannerEl);

    this.interactPromptEl = document.createElement('div');
    this.interactPromptEl.className = 'conduit-interact-prompt';
    this.element.appendChild(this.interactPromptEl);

    // ---- BOTTOM-LEFT: Motion Radar & BOTTOM-CENTER: Radio Comms ----
    this.radar = new Radar(this.element);
    this.subtitles = new Subtitles(this.element, eventBus);

    parent.appendChild(this.element);

    // Subscribe to combat, pickup, mission, and HUD events
    this.bindEvents(eventBus);
  }

  private bindEvents(eventBus: EventBus): void {
    this.unsubs.push(
      eventBus.on('hud:hitmarker', ({ isHeadshot, killed }) => {
        this.triggerHitmarker(isHeadshot, killed);
      }),
      eventBus.on('combat:hit_confirmed', ({ isHeadshot, killed }) => {
        this.triggerHitmarker(isHeadshot, killed);
      }),
      eventBus.on('hud:damage_indicator', ({ sourcePosition, intensity }) => {
        this.spawnDamageArc(sourcePosition, intensity);
      }),
      eventBus.on('player:damaged', ({ sourcePosition, amount }) => {
        this.hurtFlashTimer = Math.min(0.45, Math.max(this.hurtFlashTimer, 0.25));
        if (sourcePosition) {
          this.spawnDamageArc(sourcePosition, Math.min(1, amount / 25));
        }
      }),
      eventBus.on('hud:interact_prompt', ({ text }) => {
        this.setInteractPrompt(text);
      }),
      eventBus.on('mission:objective_updated', ({ objective }) => {
        this.pushFeed(
          objective.completed ? `Objective Completed` : `Objective Updated: ${objective.title}`,
          'objective'
        );
      }),
      eventBus.on('mission:checkpoint', () => {
        this.pushFeed('Checkpoint Reached', 'checkpoint');
      }),
      eventBus.on('pickup:collected', ({ type, amount, weaponId }) => {
        if (type === 'health_small' || type === 'health_large') {
          this.pushFeed(`Picked up Health Pack (+${amount})`, 'pickup');
        } else if (type === 'ammo') {
          this.pushFeed(`Picked up Ammo (+${amount})`, 'pickup');
        } else if (type === 'grenade') {
          this.pushFeed(`Picked up Frag Grenade`, 'pickup');
        } else if (type === 'weapon') {
          this.pushFeed(`Acquired ${(weaponId ?? 'Weapon').toUpperCase()}`, 'pickup');
        } else if (type === 'trust_disk') {
          this.pushFeed('Trust Data Disk Recovered', 'checkpoint');
        }
      }),
      eventBus.on('ase:scan_completed', ({ kind }) => {
        if (kind === 'trust_disk') {
          this.pushFeed('ASE: Trust Data Disk Decrypted', 'checkpoint');
        } else if (kind === 'door_lock' || kind === 'security_node') {
          this.pushFeed('ASE: Security Lock Bypassed', 'checkpoint');
        } else {
          this.pushFeed('ASE: Signal Decoded', 'checkpoint');
        }
      })
    );
  }

  public setVisible(visible: boolean): void {
    this.element.classList.toggle('conduit-hidden', !visible);
  }

  public setSubtitlesEnabled(enabled: boolean): void {
    this.subtitles.setEnabled(enabled);
  }

  public pushFeed(
    text: string,
    kind: 'objective' | 'checkpoint' | 'pickup' | 'alert' = 'pickup'
  ): void {
    const el = document.createElement('div');
    el.className = `conduit-feed-item ${kind}`;
    el.textContent = text;
    this.statusFeedEl.appendChild(el);
    this.feedEntries.push({ el, age: 0, duration: 4.0 });

    // Keep feed uncluttered (max 4 lines)
    while (this.feedEntries.length > 4) {
      const oldest = this.feedEntries.shift();
      oldest?.el.remove();
    }
  }

  public triggerHitmarker(isHeadshot: boolean, killed: boolean): void {
    this.hitmarkerTimer = isHeadshot || killed ? 0.24 : 0.14;
    this.hitmarkerEl.classList.add('active');
    this.hitmarkerEl.classList.toggle('headshot', isHeadshot);

    const lines = this.hitmarkerEl.querySelectorAll('line');
    const stroke = isHeadshot ? '#ffd84d' : killed ? '#ff2432' : '#ff4d58';
    lines.forEach((line) => line.setAttribute('stroke', stroke));

    if (isHeadshot) {
      this.headshotTimer = 0.55;
      this.headshotLabelEl.textContent = killed ? 'HEADSHOT KILL' : 'HEADSHOT';
      this.headshotLabelEl.classList.add('active');
    }
  }

  public spawnDamageArc(sourcePos: Vec3, intensity = 0.8): void {
    const el = document.createElement('div');
    el.className = 'conduit-damage-arc';
    el.innerHTML = `<svg viewBox="0 0 240 240" width="240" height="240" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M84 22 A104 104 0 0 1 156 22" stroke="#ff2b3a" stroke-width="10" stroke-linecap="round"
        style="filter: drop-shadow(0 0 10px rgba(255, 36, 52, 0.95));"/>
    </svg>`;
    this.damageRingEl.appendChild(el);

    const arc: DamageArcInstance = {
      el,
      sourcePos: { ...sourcePos },
      age: 0,
      duration: 1.05,
      intensity: Math.min(1, Math.max(0.35, intensity)),
    };
    this.updateDamageArcRotation(arc);
    this.damageArcs.push(arc);

    while (this.damageArcs.length > 5) {
      const old = this.damageArcs.shift();
      old?.el.remove();
    }
  }

  private updateDamageArcRotation(arc: DamageArcInstance): void {
    const dx = arc.sourcePos.x - this.lastPlayerPos.x;
    const dz = arc.sourcePos.z - this.lastPlayerPos.z;
    const sinY = Math.sin(this.lastPlayerYaw);
    const cosY = Math.cos(this.lastPlayerYaw);
    const localForward = dx * sinY + dz * cosY;
    const localRight = dx * cosY - dz * sinY;
    // 0 deg = directly ahead (top of screen), +90 deg = right
    const angleRad = Math.atan2(localRight, localForward);
    const angleDeg = (angleRad * 180) / Math.PI;
    arc.el.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
  }

  private setInteractPrompt(text: string | null): void {
    if (text && text.trim().length > 0) {
      this.interactPromptEl.textContent = text;
      this.interactPromptEl.classList.add('visible');
    } else {
      this.interactPromptEl.classList.remove('visible');
    }
  }

  public applySnapshot(snapshot: HudSnapshot): void {
    this.lastSnapshot = snapshot;
    this.lastPlayerPos = snapshot.playerPosition;
    this.lastPlayerYaw = snapshot.playerYaw;

    // 1. Health & Low-HP Vignette
    const maxHp = Math.max(1, snapshot.maxHealth);
    const hpPct = Math.max(0, Math.min(100, (snapshot.health / maxHp) * 100));
    this.healthFill.style.width = `${hpPct.toFixed(1)}%`;
    this.healthFill.classList.toggle('warn', hpPct < 50 && hpPct >= 25);
    this.healthFill.classList.toggle('critical', hpPct < 25);
    this.healthVal.textContent = `${Math.ceil(Math.max(0, snapshot.health))}`;

    const isLowHp = hpPct <= 30;
    this.element.classList.toggle('low-hp', isLowHp);
    const lowHpAlpha = isLowHp ? ((30 - hpPct) / 30) * 0.85 + 0.15 : 0;
    const hurtAlpha = this.hurtFlashTimer > 0 ? Math.min(0.65, this.hurtFlashTimer * 1.8) : 0;
    this.lowHpVignette.style.opacity = `${Math.max(lowHpAlpha, hurtAlpha).toFixed(2)}`;
    this.lowHpVignette.classList.toggle('pulsing', hpPct > 0 && hpPct <= 25);

    // 2. Grenades
    const maxGrenades = Math.max(1, Math.min(6, snapshot.maxGrenades));
    if (maxGrenades !== this.lastMaxGrenades || snapshot.grenades !== this.lastGrenades) {
      this.lastMaxGrenades = maxGrenades;
      this.lastGrenades = snapshot.grenades;
      let html = '';
      for (let i = 0; i < maxGrenades; i++) {
        const empty = i >= snapshot.grenades ? ' empty' : '';
        html += `<div class="conduit-grenade-icon${empty}">${GRENADE_SVG}</div>`;
      }
      this.grenadeIconsWrap.innerHTML = html;
    }

    // 3. Objective Banner & Zone
    this.zoneNameEl.textContent = snapshot.zoneName.toUpperCase();
    this.diskBadgeEl.textContent = `DISKS ${snapshot.trustDisksFound}/${snapshot.trustDisksTotal}`;
    if (snapshot.objective) {
      this.objectiveRowEl.classList.remove('conduit-hidden');
      this.objectiveTitleEl.textContent = snapshot.objective.title;
      if (snapshot.objective.distanceMeters !== undefined) {
        this.objectiveDistEl.textContent = `${Math.max(0, Math.round(snapshot.objective.distanceMeters))}M`;
        this.objectiveDistEl.classList.remove('conduit-hidden');
      } else if (snapshot.objective.targetPosition) {
        const dx = snapshot.objective.targetPosition.x - snapshot.playerPosition.x;
        const dy = snapshot.objective.targetPosition.y - snapshot.playerPosition.y;
        const dz = snapshot.objective.targetPosition.z - snapshot.playerPosition.z;
        const dist = Math.round(Math.hypot(dx, dy, dz));
        this.objectiveDistEl.textContent = `${dist}M`;
        this.objectiveDistEl.classList.remove('conduit-hidden');
      } else {
        this.objectiveDistEl.classList.add('conduit-hidden');
      }
    } else {
      this.objectiveRowEl.classList.add('conduit-hidden');
    }

    // 4. Weapon Icon & 7-Segment Ammo Counter
    const effectiveWeaponId: WeaponId = snapshot.ase.active ? 'ase' : snapshot.weaponId;
    if (effectiveWeaponId !== this.lastWeaponId) {
      this.lastWeaponId = effectiveWeaponId;
      this.weaponIconEl.innerHTML = WEAPON_SVGS[effectiveWeaponId] ?? WEAPON_SVGS.usp45;
    }
    this.weaponNameEl.textContent = snapshot.ase.active
      ? 'ALL-SEEING EYE'
      : snapshot.weaponName;

    if (snapshot.ase.active) {
      this.ammoMagLive.textContent = 'ASE';
      this.ammoReserveLive.textContent = '---';
      this.ammoMagWrap.classList.remove('low');
      this.reloadAlertEl.classList.add('conduit-hidden');
    } else {
      this.ammoMagLive.textContent = `${snapshot.ammoInMag}`;
      this.ammoReserveLive.textContent = `${snapshot.ammoReserve}`;
      const lowAmmo =
        snapshot.magSize > 0 && snapshot.ammoInMag <= Math.ceil(snapshot.magSize * 0.25);
      this.ammoMagWrap.classList.toggle('low', lowAmmo);
      this.reloadAlertEl.classList.toggle(
        'conduit-hidden',
        !lowAmmo || snapshot.isReloading || snapshot.ammoReserve <= 0
      );
    }

    this.reloadTrack.classList.toggle('active', snapshot.isReloading);
    if (snapshot.isReloading) {
      this.reloadFill.style.width = `${Math.max(0, Math.min(100, snapshot.reloadProgress * 100)).toFixed(1)}%`;
    }

    this.enemyCountEl.textContent =
      snapshot.enemiesRemaining > 0
        ? `HOSTILES: ${snapshot.enemiesRemaining}`
        : '[E] ASE SCANNER';

    // 5. Dynamic Crosshair & Wii Deadzone Box
    const isWii = snapshot.aimMode === 'wii-deadzone';
    this.deadzoneBox.classList.toggle('visible', isWii);
    if (isWii) {
      this.deadzoneBox.style.width = `${Math.round(snapshot.deadzoneWidth * 100)}vw`;
      this.deadzoneBox.style.height = `${Math.round(snapshot.deadzoneHeight * 100)}vh`;
    }

    const rxPct = Math.max(4, Math.min(96, 50 + snapshot.reticleX * 50));
    const ryPct = Math.max(4, Math.min(96, 50 + snapshot.reticleY * 50));
    this.reticleAnchor.style.left = `${rxPct.toFixed(2)}%`;
    this.reticleAnchor.style.top = `${ryPct.toFixed(2)}%`;

    const spreadNorm = Math.max(0, Math.min(1.5, snapshot.crosshairSpread));
    const ringSize = Math.round((snapshot.isAds ? 16 : 24) + spreadNorm * 34);
    const tickOffset = Math.round(ringSize / 2 + 2);
    this.chRing.style.width = `${ringSize}px`;
    this.chRing.style.height = `${ringSize}px`;
    this.chRing.style.borderColor = snapshot.ase.active
      ? 'rgba(84, 244, 255, 0.85)'
      : 'rgba(235, 248, 255, 0.72)';

    this.chTop.style.transform = `translateY(${-tickOffset - 9}px)`;
    this.chBottom.style.transform = `translateY(${tickOffset}px)`;
    this.chLeft.style.transform = `translateX(${-tickOffset - 9}px)`;
    this.chRight.style.transform = `translateX(${tickOffset}px)`;

    // ADS vignette & SCAR/Sniper mil-dot scope overlay
    const scopedAds =
      snapshot.isAds &&
      !snapshot.ase.active &&
      (snapshot.weaponId === 'sniper' || snapshot.weaponId === 'scar');
    this.adsVignette.classList.toggle('active', snapshot.isAds && !snapshot.ase.active);
    this.adsVignette.classList.toggle(
      'sniper-scope',
      snapshot.isAds && snapshot.weaponId === 'sniper' && !snapshot.ase.active
    );
    this.scopeReticleEl.classList.toggle('active', scopedAds);

    // 6. ASE Overlay & Scan Reticle
    const aseActive = snapshot.ase.active;
    this.element.classList.toggle('ase-active', aseActive);
    this.crosshairEl.classList.toggle('conduit-hidden', aseActive || scopedAds);
    this.aseReticleEl.classList.toggle('visible', aseActive);

    if (aseActive) {
      const locked = Boolean(snapshot.ase.targetId || snapshot.ase.scanning);
      this.aseReticleEl.classList.toggle('locked', locked);
      const progress = Math.max(0, Math.min(1, snapshot.ase.progress));
      const dashOffset = ASE_RING_CIRCUMFERENCE * (1 - progress);
      this.aseProgressCircle.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));

      if (snapshot.ase.scanning && snapshot.ase.targetLabel) {
        this.aseLabelEl.textContent = `${snapshot.ase.targetLabel} // ${Math.round(progress * 100)}%`;
      } else if (snapshot.ase.targetLabel) {
        this.aseLabelEl.textContent = `LOCK: ${snapshot.ase.targetLabel} [HOLD LMB]`;
      } else {
        this.aseLabelEl.textContent = 'SWEEP AREA FOR SIGNATURES';
      }

      const hiddenCount = snapshot.ase.nearbyHiddenCount;
      this.aseBannerEl.textContent =
        hiddenCount > 0
          ? `ASE SPECTRAL SCANNER // ${hiddenCount} ANOMAL${hiddenCount === 1 ? 'Y' : 'IES'} DETECTED`
          : 'ASE SPECTRAL SCANNER ACTIVE // [E] HOLSTER';
    }

    // 7. Interact Prompt
    this.setInteractPrompt(snapshot.interactPrompt);
  }

  public update(dt: number): void {
    // Update hitmarker decay
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) {
        this.hitmarkerEl.classList.remove('active', 'headshot');
      }
    }

    if (this.headshotTimer > 0) {
      this.headshotTimer -= dt;
      if (this.headshotTimer <= 0) {
        this.headshotLabelEl.classList.remove('active');
      }
    }

    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    }

    // Update directional damage arcs (re-rotate as player turns!)
    for (let i = this.damageArcs.length - 1; i >= 0; i--) {
      const arc = this.damageArcs[i];
      arc.age += dt;
      if (arc.age >= arc.duration) {
        arc.el.remove();
        this.damageArcs.splice(i, 1);
      } else {
        this.updateDamageArcRotation(arc);
        const alpha = (1 - arc.age / arc.duration) * arc.intensity;
        arc.el.style.opacity = alpha.toFixed(2);
      }
    }

    // Update status feed fading
    for (let i = this.feedEntries.length - 1; i >= 0; i--) {
      const entry = this.feedEntries[i];
      entry.age += dt;
      if (entry.age >= entry.duration) {
        entry.el.remove();
        this.feedEntries.splice(i, 1);
      } else if (entry.age > entry.duration - 0.6) {
        entry.el.style.opacity = Math.max(
          0,
          (entry.duration - entry.age) / 0.6
        ).toFixed(2);
      }
    }

    // Update Radar & Radio Subtitles
    if (this.lastSnapshot) {
      this.radar.update(
        dt,
        this.lastSnapshot.playerPosition,
        this.lastSnapshot.playerYaw,
        this.lastSnapshot.radarBlips,
        this.lastSnapshot.objective?.targetPosition
      );
    }
    this.subtitles.update(dt);
  }

  public reset(): void {
    this.subtitles.clear();
    for (const arc of this.damageArcs) arc.el.remove();
    this.damageArcs = [];
    for (const entry of this.feedEntries) entry.el.remove();
    this.feedEntries = [];
    this.hitmarkerTimer = 0;
    this.headshotTimer = 0;
    this.hurtFlashTimer = 0;
    this.hitmarkerEl.classList.remove('active', 'headshot');
    this.headshotLabelEl.classList.remove('active');
  }

  public dispose(): void {
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.reset();
    this.radar.dispose();
    this.subtitles.dispose();
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
