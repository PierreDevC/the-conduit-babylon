import type { EventBus } from '../core/EventBus';
import type { HudSnapshot, Vec3, WeaponId } from '../core/types';
import { GRENADE_ICON_SVG, WEAPON_SILHOUETTES } from './ConduitArtwork';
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

const ASE_RING_CIRCUMFERENCE = 2 * Math.PI * 44;

function stripEmDashes(text: string): string {
  return text.replace(/\u2014/g, ' - ').replace(/\u2013/g, '-');
}

export class HudManager {
  public readonly element: HTMLDivElement;
  public readonly radar: Radar;
  public readonly subtitles: Subtitles;

  // Vignettes & scope
  private readonly lowHpVignette: HTMLDivElement;
  private readonly scopeOverlay: HTMLDivElement;

  // Top-left (1-to-1 Conduit HP + split grenade tray + floating feed)
  private readonly hpFill: HTMLDivElement;
  private readonly grenadeActiveEl: HTMLDivElement;
  private readonly grenadeReserveEl: HTMLDivElement;
  private readonly eventFeedEl: HTMLDivElement;

  // Top-center minimalist objective line
  private readonly zoneEl: HTMLDivElement;
  private readonly objLineEl: HTMLDivElement;
  private readonly objTitleEl: HTMLSpanElement;
  private readonly objDistEl: HTMLSpanElement;
  private readonly disksEl: HTMLDivElement;

  // Top-right active weapon + 7-seg LED + docked secondary + ASE mode
  private readonly weaponBoxEl: HTMLDivElement;
  private readonly weaponSilEl: HTMLDivElement;
  private readonly ammoLedRowEl: HTMLDivElement;
  private readonly ammoMagWrap: HTMLDivElement;
  private readonly ammoMagLive: HTMLSpanElement;
  private readonly ammoResLive: HTMLSpanElement;
  private readonly reloadHairlineEl: HTMLDivElement;
  private readonly reloadHairlineFill: HTMLDivElement;
  private readonly aseBarWrapEl: HTMLDivElement;
  private readonly aseBarFillEl: HTMLDivElement;
  private readonly secondaryDockEl: HTMLDivElement;
  private readonly reloadHintEl: HTMLDivElement;

  // Center combat HUD
  private readonly crosshairEl: HTMLDivElement;
  private readonly chRing: HTMLDivElement;
  private readonly chTop: HTMLDivElement;
  private readonly chBottom: HTMLDivElement;
  private readonly chLeft: HTMLDivElement;
  private readonly chRight: HTMLDivElement;
  private readonly hitmarkerEl: HTMLDivElement;
  private readonly headshotTagEl: HTMLDivElement;
  private readonly damageRingEl: HTMLDivElement;
  private readonly chevronLeftEl: HTMLDivElement;
  private readonly chevronRightEl: HTMLDivElement;
  private readonly aseReticleEl: HTMLDivElement;
  private readonly aseProgressCircle: SVGCircleElement;
  private readonly aseLabelEl: HTMLDivElement;
  private readonly interactPromptEl: HTMLDivElement;

  private readonly unsubs: Array<() => void> = [];
  private damageArcs: DamageArcInstance[] = [];
  private feedEntries: FeedEntry[] = [];

  private lastWeaponId: WeaponId | null = null;
  private lastSecondaryId: WeaponId | null | undefined = undefined;
  private lastGrenades = -1;
  private lastMaxGrenades = -1;
  private lastAseActive = false;
  private lastPlayerPos: Vec3 = { x: 0, y: 0, z: 0 };
  private lastPlayerYaw = 0;

  private hitmarkerTimer = 0;
  private headshotTimer = 0;
  private hurtFlashTimer = 0;
  private lastSnapshot: HudSnapshot | null = null;

  constructor(parent: HTMLElement, eventBus: EventBus) {
    this.element = document.createElement('div');
    this.element.className = 'conduit-ui-layer conduit-hud conduit-hidden';

    // Vignettes & SCAR/Sniper Mil-Dot Scope Overlay (ref_11_hud_scar_scope.png)
    this.lowHpVignette = document.createElement('div');
    this.lowHpVignette.className = 'conduit-lowhp-vignette';

    const aseVignette = document.createElement('div');
    aseVignette.className = 'conduit-ase-vignette';

    this.scopeOverlay = document.createElement('div');
    this.scopeOverlay.className = 'conduit-scope-overlay';
    this.scopeOverlay.innerHTML = `<svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="200" cy="200" r="188" stroke="rgba(8,12,18,0.88)" stroke-width="2.5"/>
      <path d="M52 200 A148 148 0 0 1 200 52" stroke="rgba(22,34,48,0.72)" stroke-width="1.4"/>
      <path d="M64 200 A136 136 0 0 1 200 64" stroke="rgba(22,34,48,0.48)" stroke-width="1"/>
      <line x1="0" y1="200" x2="146" y2="200" stroke="rgba(6,10,14,0.95)" stroke-width="2.6"/>
      <line x1="254" y1="200" x2="400" y2="200" stroke="rgba(6,10,14,0.95)" stroke-width="2.6"/>
      <line x1="200" y1="0" x2="200" y2="146" stroke="rgba(6,10,14,0.95)" stroke-width="2.6"/>
      <line x1="200" y1="254" x2="200" y2="400" stroke="rgba(6,10,14,0.95)" stroke-width="2.6"/>
      <line x1="146" y1="200" x2="254" y2="200" stroke="rgba(10,16,22,0.85)" stroke-width="1.2"/>
      <line x1="200" y1="146" x2="200" y2="254" stroke="rgba(10,16,22,0.85)" stroke-width="1.2"/>
      <rect x="146" y="146" width="108" height="108" stroke="rgba(14,22,30,0.8)" stroke-width="1.3"/>
      <line x1="164" y1="196" x2="164" y2="204" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="182" y1="195" x2="182" y2="205" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="218" y1="195" x2="218" y2="205" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="236" y1="196" x2="236" y2="204" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="196" y1="164" x2="204" y2="164" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="195" y1="182" x2="205" y2="182" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="195" y1="218" x2="205" y2="218" stroke="#0B1016" stroke-width="1.2"/>
      <line x1="196" y1="236" x2="204" y2="236" stroke="#0B1016" stroke-width="1.2"/>
      <circle cx="200" cy="200" r="2" fill="#FF3A3A"/>
    </svg>`;
    this.element.append(this.lowHpVignette, aseVignette, this.scopeOverlay);

    // ---- TOP-LEFT CLUSTER (ref_08, ref_10) ----
    const tl = document.createElement('div');
    tl.className = 'conduit-hud-tl';

    const hpCapsule = document.createElement('div');
    hpCapsule.className = 'conduit-hud-box conduit-hp-capsule';
    const hpTrack = document.createElement('div');
    hpTrack.className = 'conduit-hp-track';
    this.hpFill = document.createElement('div');
    this.hpFill.className = 'conduit-hp-fill';
    hpTrack.appendChild(this.hpFill);
    hpCapsule.appendChild(hpTrack);

    const grenadeCapsule = document.createElement('div');
    grenadeCapsule.className = 'conduit-hud-box conduit-grenade-capsule';
    this.grenadeActiveEl = document.createElement('div');
    this.grenadeActiveEl.className = 'conduit-grenade-active';
    this.grenadeReserveEl = document.createElement('div');
    this.grenadeReserveEl.className = 'conduit-grenade-reserve';
    grenadeCapsule.append(this.grenadeActiveEl, this.grenadeReserveEl);

    this.eventFeedEl = document.createElement('div');
    this.eventFeedEl.className = 'conduit-event-feed';

    tl.append(hpCapsule, grenadeCapsule, this.eventFeedEl);
    this.element.appendChild(tl);

    // ---- TOP-CENTER MINIMALIST OBJECTIVE STRIP ----
    const tc = document.createElement('div');
    tc.className = 'conduit-hud-tc';

    this.zoneEl = document.createElement('div');
    this.zoneEl.className = 'conduit-hud-zone';
    this.zoneEl.textContent = 'REAGAN NATIONAL AIRPORT';

    this.objLineEl = document.createElement('div');
    this.objLineEl.className = 'conduit-hud-obj-line';
    this.objTitleEl = document.createElement('span');
    this.objDistEl = document.createElement('span');
    this.objDistEl.className = 'conduit-hud-obj-dist';
    this.objLineEl.append(this.objTitleEl, this.objDistEl);

    this.disksEl = document.createElement('div');
    this.disksEl.className = 'conduit-hud-disks conduit-hidden';

    tc.append(this.zoneEl, this.objLineEl, this.disksEl);
    this.element.appendChild(tc);

    // ---- TOP-RIGHT WEAPON & 7-SEG LED + SECONDARY DOCK (ref_08, ref_09, ref_12) ----
    const tr = document.createElement('div');
    tr.className = 'conduit-hud-tr';

    this.weaponBoxEl = document.createElement('div');
    this.weaponBoxEl.className = 'conduit-hud-box conduit-weapon-box';

    this.weaponSilEl = document.createElement('div');
    this.weaponSilEl.className = 'conduit-weapon-sil';

    this.ammoLedRowEl = document.createElement('div');
    this.ammoLedRowEl.className = 'conduit-ammo-led-row';

    this.ammoMagWrap = document.createElement('div');
    this.ammoMagWrap.className = 'conduit-led-slot conduit-led-mag';
    const magGhost = document.createElement('span');
    magGhost.className = 'conduit-led-ghost';
    magGhost.textContent = '888';
    this.ammoMagLive = document.createElement('span');
    this.ammoMagLive.className = 'conduit-led-live';
    this.ammoMagLive.textContent = '18';
    this.ammoMagWrap.append(magGhost, this.ammoMagLive);

    const resPill = document.createElement('div');
    resPill.className = 'conduit-led-res-pill';
    const resSlot = document.createElement('div');
    resSlot.className = 'conduit-led-slot conduit-led-res';
    const resGhost = document.createElement('span');
    resGhost.className = 'conduit-led-ghost';
    resGhost.textContent = '888';
    this.ammoResLive = document.createElement('span');
    this.ammoResLive.className = 'conduit-led-live';
    this.ammoResLive.textContent = '90';
    resSlot.append(resGhost, this.ammoResLive);
    resPill.appendChild(resSlot);

    this.ammoLedRowEl.append(this.ammoMagWrap, resPill);

    this.reloadHairlineEl = document.createElement('div');
    this.reloadHairlineEl.className = 'conduit-reload-hairline';
    this.reloadHairlineFill = document.createElement('div');
    this.reloadHairlineFill.className = 'conduit-reload-hairline-fill';
    this.reloadHairlineEl.appendChild(this.reloadHairlineFill);

    // ASE charge track (shown only when ASE active)
    this.aseBarWrapEl = document.createElement('div');
    this.aseBarWrapEl.className = 'conduit-ase-bar-wrap conduit-hidden';
    const aseBarLbl = document.createElement('div');
    aseBarLbl.className = 'conduit-ase-bar-label';
    aseBarLbl.textContent = 'ASE ACTIVE';
    const aseBarTrack = document.createElement('div');
    aseBarTrack.className = 'conduit-ase-bar-track';
    this.aseBarFillEl = document.createElement('div');
    this.aseBarFillEl.className = 'conduit-ase-bar-fill';
    aseBarTrack.appendChild(this.aseBarFillEl);
    this.aseBarWrapEl.append(aseBarLbl, aseBarTrack);

    this.weaponBoxEl.append(
      this.weaponSilEl,
      this.ammoLedRowEl,
      this.aseBarWrapEl,
      this.reloadHairlineEl
    );

    this.secondaryDockEl = document.createElement('div');
    this.secondaryDockEl.className = 'conduit-hud-box conduit-secondary-dock';

    this.reloadHintEl = document.createElement('div');
    this.reloadHintEl.className = 'conduit-reload-hint conduit-hidden';
    this.reloadHintEl.textContent = 'RELOAD [R]';

    tr.append(this.weaponBoxEl, this.secondaryDockEl, this.reloadHintEl);
    this.element.appendChild(tr);

    // ---- CENTER: Damage Ring, Off-screen Chevrons, Crosshair, Hitmarker, ASE ----
    this.damageRingEl = document.createElement('div');
    this.damageRingEl.className = 'conduit-damage-ring';
    this.element.appendChild(this.damageRingEl);

    this.chevronLeftEl = document.createElement('div');
    this.chevronLeftEl.className = 'conduit-edge-chevron left';
    this.chevronLeftEl.textContent = '<';
    this.chevronRightEl = document.createElement('div');
    this.chevronRightEl.className = 'conduit-edge-chevron right';
    this.chevronRightEl.textContent = '>';
    this.element.append(this.chevronLeftEl, this.chevronRightEl);

    const centerAnchor = document.createElement('div');
    centerAnchor.className = 'conduit-center-anchor';

    this.crosshairEl = document.createElement('div');
    this.crosshairEl.className = 'conduit-crosshair';
    this.chRing = document.createElement('div');
    this.chRing.className = 'conduit-ch-ring';
    this.chTop = document.createElement('div');
    this.chTop.className = 'conduit-ch-tick top';
    this.chBottom = document.createElement('div');
    this.chBottom.className = 'conduit-ch-tick bottom';
    this.chLeft = document.createElement('div');
    this.chLeft.className = 'conduit-ch-tick left';
    this.chRight = document.createElement('div');
    this.chRight.className = 'conduit-ch-tick right';
    this.crosshairEl.append(this.chRing, this.chTop, this.chBottom, this.chLeft, this.chRight);

    this.hitmarkerEl = document.createElement('div');
    this.hitmarkerEl.className = 'conduit-hitmarker';
    this.hitmarkerEl.innerHTML = `<svg viewBox="0 0 32 32" width="30" height="30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="5" y1="5" x2="12" y2="12" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="27" y1="5" x2="20" y2="12" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="5" y1="27" x2="12" y2="20" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="27" y1="27" x2="20" y2="20" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;

    this.headshotTagEl = document.createElement('div');
    this.headshotTagEl.className = 'conduit-headshot-tag';
    this.headshotTagEl.textContent = 'HEADSHOT';

    // ASE center scan ring
    this.aseReticleEl = document.createElement('div');
    this.aseReticleEl.className = 'conduit-ase-reticle';
    const aseSvgWrap = document.createElement('div');
    aseSvgWrap.innerHTML = `<svg viewBox="0 0 116 116" width="116" height="116" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="58" cy="58" r="50" stroke="rgba(116,174,250,0.45)" stroke-width="1.3" stroke-dasharray="8 6"/>
      <circle cx="58" cy="58" r="44" stroke="rgba(116,174,250,0.22)" stroke-width="3.5"/>
      <circle class="ase-progress-ring" cx="58" cy="58" r="44" stroke="#84D4FF" stroke-width="3.5" stroke-linecap="round"
        stroke-dasharray="${ASE_RING_CIRCUMFERENCE.toFixed(2)}"
        stroke-dashoffset="${ASE_RING_CIRCUMFERENCE.toFixed(2)}"
        transform="rotate(-90 58 58)"/>
      <path d="M38 58 C44 50 51 46 58 46 C65 46 72 50 78 58 C72 66 65 70 58 70 C51 70 44 66 38 58 Z"
        stroke="#B8E4FF" stroke-width="1.5" fill="rgba(70,145,235,0.14)"/>
      <circle cx="58" cy="58" r="4.2" fill="#B8E4FF"/>
    </svg>`;
    this.aseProgressCircle = aseSvgWrap.querySelector(
      '.ase-progress-ring'
    ) as SVGCircleElement;
    this.aseLabelEl = document.createElement('div');
    this.aseLabelEl.className = 'conduit-ase-label';
    this.aseReticleEl.append(aseSvgWrap, this.aseLabelEl);

    centerAnchor.append(
      this.crosshairEl,
      this.hitmarkerEl,
      this.headshotTagEl,
      this.aseReticleEl
    );
    this.element.appendChild(centerAnchor);

    this.interactPromptEl = document.createElement('div');
    this.interactPromptEl.className = 'conduit-interact-prompt';
    this.element.appendChild(this.interactPromptEl);

    // ---- BOTTOM-LEFT RADAR & BOTTOM-CENTER RADIO COMMS ----
    this.radar = new Radar(this.element);
    this.subtitles = new Subtitles(this.element, eventBus);

    parent.appendChild(this.element);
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
        this.hurtFlashTimer = Math.min(0.4, Math.max(this.hurtFlashTimer, 0.24));
        if (sourcePosition) {
          this.spawnDamageArc(sourcePosition, Math.min(1, amount / 24));
        }
      }),
      eventBus.on('hud:interact_prompt', ({ text }) => {
        this.setInteractPrompt(text);
      }),
      eventBus.on('mission:objective_updated', ({ objective }) => {
        this.pushFeed(
          objective.completed
            ? 'Objective Completed'
            : `Objective Updated: ${stripEmDashes(objective.title)}`,
          'objective'
        );
      }),
      eventBus.on('mission:checkpoint', () => {
        this.pushFeed('Checkpoint Reached', 'checkpoint');
      }),
      eventBus.on('pickup:collected', ({ type, amount, weaponId }) => {
        if (type === 'health_small' || type === 'health_large') {
          this.pushFeed(`Picked up Health Pack (+${amount}).`, 'pickup');
        } else if (type === 'ammo') {
          this.pushFeed(`Picked up ammo (+${amount}).`, 'pickup');
        } else if (type === 'grenade') {
          this.pushFeed('Picked up Frag Grenade.', 'pickup');
        } else if (type === 'weapon') {
          this.pushFeed(`Picked up ${(weaponId ?? 'Weapon').toUpperCase()}.`, 'pickup');
        } else if (type === 'trust_disk') {
          this.pushFeed('Trust Data Disk Recovered.', 'checkpoint');
        }
      }),
      eventBus.on('ase:scan_completed', ({ kind }) => {
        if (kind === 'trust_disk') {
          this.pushFeed('Trust Data Disk Decrypted.', 'checkpoint');
        } else if (kind === 'door_lock' || kind === 'security_node') {
          this.pushFeed('Security Lock Bypassed.', 'checkpoint');
        } else {
          this.pushFeed('ASE Signal Decoded.', 'checkpoint');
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
    el.className = `conduit-feed-line ${kind}`;
    el.textContent = stripEmDashes(text);
    this.eventFeedEl.appendChild(el);
    this.feedEntries.push({ el, age: 0, duration: 4.5 });

    while (this.feedEntries.length > 4) {
      const oldest = this.feedEntries.shift();
      oldest?.el.remove();
    }
  }

  public triggerHitmarker(isHeadshot: boolean, killed: boolean): void {
    this.hitmarkerTimer = isHeadshot || killed ? 0.16 : 0.1;
    this.hitmarkerEl.classList.add('active');
    this.hitmarkerEl.classList.toggle('headshot', isHeadshot);

    const lines = this.hitmarkerEl.querySelectorAll('line');
    const stroke = isHeadshot ? '#FFD452' : killed ? '#FF3A3A' : '#FFFFFF';
    lines.forEach((line) => line.setAttribute('stroke', stroke));

    if (isHeadshot) {
      this.headshotTimer = 0.45;
      this.headshotTagEl.textContent = killed ? 'HEADSHOT KILL' : 'HEADSHOT';
      this.headshotTagEl.classList.add('active');
    }
  }

  public spawnDamageArc(sourcePos: Vec3, intensity = 0.8): void {
    const el = document.createElement('div');
    el.className = 'conduit-damage-arc';
    el.innerHTML = `<svg viewBox="0 0 220 220" width="220" height="220" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M76 20 A96 96 0 0 1 144 20" stroke="#FF2424" stroke-width="8.5" stroke-linecap="round"
        style="filter: drop-shadow(0 0 8px rgba(255, 36, 36, 0.9));"/>
    </svg>`;
    this.damageRingEl.appendChild(el);

    const arc: DamageArcInstance = {
      el,
      sourcePos: { ...sourcePos },
      age: 0,
      duration: 0.72,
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
    const angleDeg = (Math.atan2(localRight, localForward) * 180) / Math.PI;
    arc.el.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
  }

  private setInteractPrompt(text: string | null): void {
    if (text && text.trim().length > 0) {
      this.interactPromptEl.textContent = stripEmDashes(text);
      this.interactPromptEl.classList.add('visible');
    } else {
      this.interactPromptEl.classList.remove('visible');
    }
  }

  public applySnapshot(snapshot: HudSnapshot): void {
    this.lastSnapshot = snapshot;
    this.lastPlayerPos = snapshot.playerPosition;
    this.lastPlayerYaw = snapshot.playerYaw;

    // 1. Health Bar (ref_08 emerald -> amber <45% -> red <25%)
    const maxHp = Math.max(1, snapshot.maxHealth);
    const hpPct = Math.max(0, Math.min(100, (snapshot.health / maxHp) * 100));
    this.hpFill.style.width = `${hpPct.toFixed(1)}%`;
    this.hpFill.classList.toggle('warn', hpPct < 45 && hpPct >= 25);
    this.hpFill.classList.toggle('critical', hpPct < 25);

    const isLowHp = hpPct < 30;
    const lowHpAlpha = isLowHp ? ((30 - hpPct) / 30) * 0.8 + 0.12 : 0;
    const hurtAlpha = this.hurtFlashTimer > 0 ? Math.min(0.6, this.hurtFlashTimer * 1.7) : 0;
    this.lowHpVignette.style.opacity = `${Math.max(lowHpAlpha, hurtAlpha).toFixed(2)}`;
    this.lowHpVignette.classList.toggle('pulsing', hpPct > 0 && hpPct < 25);

    // 2. Split Grenade Belt (1 active left cell + up to 4 reserve right icons = 5 max)
    const maxGrenades = Math.max(1, Math.min(5, snapshot.maxGrenades));
    if (maxGrenades !== this.lastMaxGrenades || snapshot.grenades !== this.lastGrenades) {
      this.lastMaxGrenades = maxGrenades;
      this.lastGrenades = snapshot.grenades;
      const hasActive = snapshot.grenades > 0;
      this.grenadeActiveEl.innerHTML = `<div class="conduit-grenade-svg${hasActive ? '' : ' empty'}">${GRENADE_ICON_SVG}</div>`;

      const reserveSlots = Math.max(0, maxGrenades - 1);
      const reserveHeld = Math.max(0, snapshot.grenades - 1);
      let html = '';
      for (let i = 0; i < reserveSlots; i++) {
        const empty = i >= reserveHeld ? ' empty' : '';
        html += `<div class="conduit-grenade-svg small${empty}">${GRENADE_ICON_SVG}</div>`;
      }
      this.grenadeReserveEl.innerHTML = html;
    }

    // 3. Minimalist Top-Center Objective Line + Off-screen Amber Chevrons
    this.zoneEl.textContent = stripEmDashes(snapshot.zoneName).toUpperCase();
    if (snapshot.objective) {
      this.objLineEl.classList.remove('conduit-hidden');
      this.objTitleEl.textContent = stripEmDashes(snapshot.objective.title);
      let distMeters: number | null = null;
      if (snapshot.objective.distanceMeters !== undefined) {
        distMeters = Math.max(0, Math.round(snapshot.objective.distanceMeters));
      } else if (snapshot.objective.targetPosition) {
        const tp = snapshot.objective.targetPosition;
        distMeters = Math.round(
          Math.hypot(
            tp.x - snapshot.playerPosition.x,
            tp.y - snapshot.playerPosition.y,
            tp.z - snapshot.playerPosition.z
          )
        );
      }

      if (distMeters !== null) {
        this.objDistEl.textContent = `| ${distMeters}m`;
        this.objDistEl.classList.remove('conduit-hidden');
      } else {
        this.objDistEl.classList.add('conduit-hidden');
      }

      // Off-screen left/right amber chevron (ref_11, ref_12)
      if (snapshot.objective.targetPosition && (distMeters === null || distMeters > 4)) {
        const tp = snapshot.objective.targetPosition;
        const dx = tp.x - snapshot.playerPosition.x;
        const dz = tp.z - snapshot.playerPosition.z;
        const sinY = Math.sin(snapshot.playerYaw);
        const cosY = Math.cos(snapshot.playerYaw);
        const localForward = dx * sinY + dz * cosY;
        const localRight = dx * cosY - dz * sinY;
        const relAngle = Math.atan2(localRight, localForward);
        const offScreen = Math.abs(relAngle) > 0.72;
        this.chevronLeftEl.classList.toggle('visible', offScreen && relAngle < 0);
        this.chevronRightEl.classList.toggle('visible', offScreen && relAngle > 0);
      } else {
        this.chevronLeftEl.classList.remove('visible');
        this.chevronRightEl.classList.remove('visible');
      }
    } else {
      this.objLineEl.classList.add('conduit-hidden');
      this.chevronLeftEl.classList.remove('visible');
      this.chevronRightEl.classList.remove('visible');
    }

    const showDisks = snapshot.ase.active || snapshot.trustDisksFound > 0;
    this.disksEl.classList.toggle('conduit-hidden', !showDisks);
    if (showDisks) {
      this.disksEl.textContent = `TRUST DISKS ${snapshot.trustDisksFound}/${snapshot.trustDisksTotal}`;
    }

    // 4. Top-Right Active Weapon / ASE Mode + Docked Secondary Slot
    const aseActive = snapshot.ase.active;
    if (aseActive !== this.lastAseActive) {
      this.lastAseActive = aseActive;
      this.weaponBoxEl.classList.toggle('ase-mode', aseActive);
      this.ammoLedRowEl.classList.toggle('conduit-hidden', aseActive);
      this.aseBarWrapEl.classList.toggle('conduit-hidden', !aseActive);
      this.secondaryDockEl.classList.toggle('conduit-hidden', aseActive);
      this.element.classList.toggle('ase-active', aseActive);
    }

    const effectiveWeaponId: WeaponId = aseActive ? 'ase' : snapshot.weaponId;
    if (effectiveWeaponId !== this.lastWeaponId) {
      this.lastWeaponId = effectiveWeaponId;
      this.weaponSilEl.innerHTML =
        WEAPON_SILHOUETTES[effectiveWeaponId] ?? WEAPON_SILHOUETTES.usp45;
      this.weaponSilEl.style.width = aseActive ? '44px' : '100%';
    }

    if (aseActive) {
      this.aseBarFillEl.style.width = `${Math.round(
        Math.max(0.18, snapshot.ase.scanning ? snapshot.ase.progress : 1) * 100
      )}%`;
      this.reloadHintEl.classList.add('conduit-hidden');
      this.reloadHairlineEl.classList.remove('active');
    } else {
      this.ammoMagLive.textContent = `${snapshot.ammoInMag}`;
      this.ammoResLive.textContent = `${snapshot.ammoReserve}`;
      const lowAmmo =
        snapshot.magSize > 0 && snapshot.ammoInMag <= Math.ceil(snapshot.magSize * 0.2);
      this.ammoMagWrap.classList.toggle('low', lowAmmo);
      this.reloadHintEl.classList.toggle(
        'conduit-hidden',
        !lowAmmo || snapshot.isReloading || snapshot.ammoReserve <= 0
      );
      this.reloadHintEl.textContent = snapshot.gamepadConnected ? 'RELOAD [X]' : 'RELOAD [R]';

      this.reloadHairlineEl.classList.toggle('active', snapshot.isReloading);
      if (snapshot.isReloading) {
        this.reloadHairlineFill.style.width = `${Math.max(
          0,
          Math.min(100, snapshot.reloadProgress * 100)
        ).toFixed(1)}%`;
      }

      // Docked secondary holstered weapon
      const secId = snapshot.secondaryWeaponId ?? null;
      if (secId !== this.lastSecondaryId) {
        this.lastSecondaryId = secId;
        if (secId && WEAPON_SILHOUETTES[secId]) {
          this.secondaryDockEl.innerHTML = WEAPON_SILHOUETTES[secId];
          this.secondaryDockEl.classList.remove('conduit-hidden');
        } else {
          this.secondaryDockEl.innerHTML = '';
          this.secondaryDockEl.classList.add('conduit-hidden');
        }
      }
    }

    // 5. CoD / Conduit Reticle (fades cleanly to 0 during iron-sight ADS) + SCAR/Sniper Scope
    const adsProgress = Math.max(0, Math.min(1, snapshot.adsProgress ?? (snapshot.isAds ? 1 : 0)));
    const isScopedWeapon = snapshot.weaponId === 'scar' || snapshot.weaponId === 'sniper';
    const scopeActive = !aseActive && isScopedWeapon && adsProgress > 0.72;
    this.scopeOverlay.classList.toggle('active', scopeActive);

    const crosshairAlpha = aseActive
      ? 0
      : Math.max(0, 1 - adsProgress * 2.6);
    this.crosshairEl.style.opacity = crosshairAlpha.toFixed(2);
    this.crosshairEl.classList.toggle('conduit-hidden', aseActive || scopeActive);

    if (crosshairAlpha > 0.02) {
      const spreadNorm = Math.max(0, Math.min(1.4, snapshot.crosshairSpread));
      const sprintBoost = (snapshot.sprintProgress ?? 0) * 10;
      const ringSize = Math.round(18 + spreadNorm * 28 + sprintBoost);
      const tickOffset = Math.round(ringSize / 2 + 2);
      this.chRing.style.width = `${ringSize}px`;
      this.chRing.style.height = `${ringSize}px`;
      this.chTop.style.transform = `translateY(${-tickOffset - 7}px)`;
      this.chBottom.style.transform = `translateY(${tickOffset}px)`;
      this.chLeft.style.transform = `translateX(${-tickOffset - 7}px)`;
      this.chRight.style.transform = `translateX(${tickOffset}px)`;
    }

    // 6. ASE Center Scan Ring
    this.aseReticleEl.classList.toggle('visible', aseActive);
    if (aseActive) {
      const progress = Math.max(0, Math.min(1, snapshot.ase.progress));
      this.aseProgressCircle.setAttribute(
        'stroke-dashoffset',
        (ASE_RING_CIRCUMFERENCE * (1 - progress)).toFixed(2)
      );
      if (snapshot.ase.scanning && snapshot.ase.targetLabel) {
        this.aseLabelEl.textContent = `${stripEmDashes(snapshot.ase.targetLabel)} ${Math.round(progress * 100)}%`;
      } else if (snapshot.ase.targetLabel) {
        this.aseLabelEl.textContent = stripEmDashes(snapshot.ase.targetLabel);
      } else if (snapshot.ase.nearbyHiddenCount > 0) {
        this.aseLabelEl.textContent = `${snapshot.ase.nearbyHiddenCount} SIGNAL${snapshot.ase.nearbyHiddenCount === 1 ? '' : 'S'} DETECTED`;
      } else {
        this.aseLabelEl.textContent = 'ASE SCANNING';
      }
    }

    // 7. Interact Prompt
    this.setInteractPrompt(snapshot.interactPrompt);
  }

  public update(dt: number): void {
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) {
        this.hitmarkerEl.classList.remove('active', 'headshot');
      }
    }

    if (this.headshotTimer > 0) {
      this.headshotTimer -= dt;
      if (this.headshotTimer <= 0) {
        this.headshotTagEl.classList.remove('active');
      }
    }

    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    }

    for (let i = this.damageArcs.length - 1; i >= 0; i--) {
      const arc = this.damageArcs[i];
      arc.age += dt;
      if (arc.age >= arc.duration) {
        arc.el.remove();
        this.damageArcs.splice(i, 1);
      } else {
        this.updateDamageArcRotation(arc);
        arc.el.style.opacity = ((1 - arc.age / arc.duration) * arc.intensity).toFixed(2);
      }
    }

    for (let i = this.feedEntries.length - 1; i >= 0; i--) {
      const entry = this.feedEntries[i];
      entry.age += dt;
      if (entry.age >= entry.duration) {
        entry.el.remove();
        this.feedEntries.splice(i, 1);
      } else if (entry.age > entry.duration - 0.6) {
        entry.el.style.opacity = Math.max(0, (entry.duration - entry.age) / 0.6).toFixed(2);
      }
    }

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
    this.headshotTagEl.classList.remove('active');
    this.chevronLeftEl.classList.remove('visible');
    this.chevronRightEl.classList.remove('visible');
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
