import type { EventBus } from '../core/EventBus';
import type { RadioMessage, RadioSpeaker } from '../core/types';

const WAVE_BAR_COUNT = 14;

const SPEAKER_META: Record<
  RadioSpeaker,
  { role: string; accent: string; svg: string }
> = {
  'John Adams': {
    role: 'THE TRUST // DIRECTOR',
    accent: '#5ce2ff',
    svg: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="14" r="6.5" stroke="#78e8ff" stroke-width="1.8" fill="rgba(70,195,255,0.18)"/>
      <path d="M8 35C8 27.5 13 23.5 20 23.5C27 23.5 32 27.5 32 35" stroke="#78e8ff" stroke-width="1.8" fill="rgba(40,145,210,0.22)"/>
      <path d="M17.5 24L20 31L22.5 24" stroke="#f5df5a" stroke-width="1.6"/>
      <polygon points="20,4 22.5,7.5 17.5,7.5" fill="#5ce2ff"/>
    </svg>`,
  },
  'Michael Ford': {
    role: 'SECRET SERVICE // AGENT',
    accent: '#49f2a1',
    svg: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 15C12 10 15.5 7 20 7C24.5 7 28 10 28 15V19C28 22 24.5 24 20 24C15.5 24 12 22 12 19V15Z" stroke="#5cf5b2" stroke-width="1.8" fill="rgba(52,220,148,0.18)"/>
      <rect x="14" y="13" width="12" height="4" rx="1.5" fill="#5cf5b2"/>
      <path d="M9 35C9.5 28.5 14 25.5 20 25.5C26 25.5 30.5 28.5 31 35" stroke="#5cf5b2" stroke-width="1.8" fill="rgba(34,160,115,0.22)"/>
    </svg>`,
  },
  Prometheus: {
    role: 'ENCRYPTED SIGNAL // UNKNOWN',
    accent: '#c084ff',
    svg: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="20,5 34,20 20,35 6,20" stroke="#c894ff" stroke-width="1.8" fill="rgba(165,92,255,0.2)"/>
      <circle cx="20" cy="20" r="6" stroke="#e4c2ff" stroke-width="1.6"/>
      <circle cx="20" cy="20" r="2.2" fill="#e4c2ff"/>
    </svg>`,
  },
  'Security PA': {
    role: 'DCA TERMINAL // INTERCOM',
    accent: '#ffba42',
    svg: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M9 16H15L25 10V30L15 24H9V16Z" stroke="#ffc24e" stroke-width="1.8" fill="rgba(255,180,55,0.2)"/>
      <path d="M29 14C31.5 16.5 31.5 23.5 29 26" stroke="#ffc24e" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M32.5 11C36.2 15.2 36.2 24.8 32.5 29" stroke="#ffc24e" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    </svg>`,
  },
  System: {
    role: 'ASE TELEMETRY // VISOR',
    accent: '#52e8ff',
    svg: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="12" stroke="#52e8ff" stroke-width="1.6" stroke-dasharray="4 3"/>
      <path d="M10 20C13 15 16.5 13.5 20 13.5C23.5 13.5 27 15 30 20C27 25 23.5 26.5 20 26.5C16.5 26.5 13 25 10 20Z" stroke="#9cf5ff" stroke-width="1.6"/>
      <circle cx="20" cy="20" r="3" fill="#52e8ff"/>
    </svg>`,
  },
};

export class Subtitles {
  public readonly element: HTMLDivElement;
  private readonly boxEl: HTMLDivElement;
  private readonly portraitEl: HTMLDivElement;
  private readonly speakerEl: HTMLSpanElement;
  private readonly roleEl: HTMLSpanElement;
  private readonly textEl: HTMLDivElement;
  private readonly waveBars: HTMLDivElement[] = [];

  private readonly unsubRadio: () => void;
  private queue: RadioMessage[] = [];
  private activeMessage: RadioMessage | null = null;
  private activeTimer = 0;
  private wavePhase = 0;
  private enabled = true;

  constructor(parent: HTMLElement, eventBus: EventBus) {
    this.element = document.createElement('div');
    this.element.className = 'conduit-comms-wrap';

    this.boxEl = document.createElement('div');
    this.boxEl.className = 'conduit-comms-box';

    this.portraitEl = document.createElement('div');
    this.portraitEl.className = 'conduit-comms-portrait';

    const content = document.createElement('div');
    content.className = 'conduit-comms-content';

    const header = document.createElement('div');
    header.className = 'conduit-comms-header';

    const speakerGroup = document.createElement('div');
    speakerGroup.className = 'conduit-comms-speaker-group';

    this.speakerEl = document.createElement('span');
    this.speakerEl.className = 'conduit-comms-speaker';
    this.roleEl = document.createElement('span');
    this.roleEl.className = 'conduit-comms-role';
    speakerGroup.append(this.speakerEl, this.roleEl);

    const waveform = document.createElement('div');
    waveform.className = 'conduit-comms-waveform';
    for (let i = 0; i < WAVE_BAR_COUNT; i++) {
      const bar = document.createElement('div');
      bar.className = 'conduit-wave-bar';
      waveform.appendChild(bar);
      this.waveBars.push(bar);
    }

    header.append(speakerGroup, waveform);

    this.textEl = document.createElement('div');
    this.textEl.className = 'conduit-comms-text';

    content.append(header, this.textEl);
    this.boxEl.append(this.portraitEl, content);
    this.element.appendChild(this.boxEl);
    parent.appendChild(this.element);

    this.unsubRadio = eventBus.on('mission:radio', ({ message }) => {
      this.enqueue(message);
    });
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.element.classList.remove('visible');
    } else if (this.activeMessage) {
      this.element.classList.add('visible');
    }
  }

  public enqueue(message: RadioMessage): void {
    if (message.priority === 'urgent') {
      this.activateMessage(message);
      return;
    }
    if (!this.activeMessage) {
      this.activateMessage(message);
    } else {
      // Avoid duplicate queued message IDs
      if (this.activeMessage.id === message.id) return;
      if (this.queue.some((m) => m.id === message.id)) return;
      this.queue.push(message);
    }
  }

  private activateMessage(message: RadioMessage): void {
    this.activeMessage = message;
    this.activeTimer = Math.max(2.2, message.durationSec || 4.5);

    const meta = SPEAKER_META[message.speaker] ?? SPEAKER_META.System;
    this.portraitEl.innerHTML = meta.svg;
    this.speakerEl.textContent = message.speaker;
    this.speakerEl.style.color = meta.accent;
    this.roleEl.textContent = message.role ?? meta.role;
    this.textEl.textContent = message.text;

    this.boxEl.classList.toggle('urgent', message.priority === 'urgent');
    this.boxEl.style.borderLeftColor =
      message.priority === 'urgent' ? '#ffaa2b' : meta.accent;

    for (const bar of this.waveBars) {
      bar.style.background = message.priority === 'urgent' ? '#ffbe4a' : meta.accent;
    }

    if (this.enabled) {
      this.element.classList.add('visible');
    }
  }

  public update(dt: number): void {
    if (!this.activeMessage) return;

    this.activeTimer -= dt;
    this.wavePhase += dt * 14;

    // Animate waveform bars organically while transmission is active
    const energy = Math.min(1, Math.max(0.25, this.activeTimer * 0.8));
    for (let i = 0; i < this.waveBars.length; i++) {
      const env = Math.sin(((i + 0.5) / this.waveBars.length) * Math.PI);
      const wave =
        0.35 +
        0.65 *
          Math.abs(
            Math.sin(this.wavePhase + i * 0.72) *
              Math.cos(this.wavePhase * 0.43 - i * 0.41)
          );
      const heightPx = Math.max(3, Math.round(3 + env * wave * 13 * energy));
      this.waveBars[i].style.height = `${heightPx}px`;
    }

    if (this.activeTimer <= 0) {
      const next = this.queue.shift();
      if (next) {
        this.activateMessage(next);
      } else {
        this.activeMessage = null;
        this.element.classList.remove('visible');
      }
    }
  }

  public clear(): void {
    this.queue = [];
    this.activeMessage = null;
    this.activeTimer = 0;
    this.element.classList.remove('visible');
  }

  public dispose(): void {
    this.unsubRadio();
    this.clear();
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
