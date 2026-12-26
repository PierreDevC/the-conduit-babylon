import type { EventBus } from '../core/EventBus';
import type { RadioMessage, RadioSpeaker } from '../core/types';

const WAVE_BAR_COUNT = 10;

const SPEAKER_ACCENT: Record<RadioSpeaker, string> = {
  'John Adams': '#5B82C8',
  'Michael Ford': '#5AFF63',
  Prometheus: '#B27CF5',
  'Security PA': '#F5B82E',
  System: '#6CB4FF',
};

function sanitizeCopy(text: string): string {
  return text.replace(/\u2014/g, ' - ').replace(/\u2013/g, '-');
}

export class Subtitles {
  public readonly element: HTMLDivElement;
  private readonly boxEl: HTMLDivElement;
  private readonly speakerEl: HTMLSpanElement;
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

    const content = document.createElement('div');
    content.className = 'conduit-comms-content';

    const header = document.createElement('div');
    header.className = 'conduit-comms-header';

    this.speakerEl = document.createElement('span');
    this.speakerEl.className = 'conduit-comms-speaker';

    const waveform = document.createElement('div');
    waveform.className = 'conduit-comms-waveform';
    for (let i = 0; i < WAVE_BAR_COUNT; i++) {
      const bar = document.createElement('div');
      bar.className = 'conduit-wave-bar';
      waveform.appendChild(bar);
      this.waveBars.push(bar);
    }

    header.append(this.speakerEl, waveform);

    this.textEl = document.createElement('div');
    this.textEl.className = 'conduit-comms-text';

    content.append(header, this.textEl);
    this.boxEl.appendChild(content);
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
      if (this.activeMessage.id === message.id) return;
      if (this.queue.some((m) => m.id === message.id)) return;
      this.queue.push(message);
    }
  }

  private activateMessage(message: RadioMessage): void {
    this.activeMessage = message;
    this.activeTimer = Math.max(2.2, message.durationSec || 4.5);

    const accent =
      message.priority === 'urgent'
        ? '#F5B82E'
        : SPEAKER_ACCENT[message.speaker] ?? '#6CB4FF';

    this.speakerEl.textContent = message.role
      ? `${message.speaker} | ${sanitizeCopy(message.role)}`
      : message.speaker;
    this.speakerEl.style.color = accent;
    this.textEl.textContent = sanitizeCopy(message.text);

    this.boxEl.classList.toggle('urgent', message.priority === 'urgent');
    this.boxEl.style.borderLeftColor = accent;
    for (const bar of this.waveBars) {
      bar.style.background = accent;
    }

    if (this.enabled) {
      this.element.classList.add('visible');
    }
  }

  public update(dt: number): void {
    if (!this.activeMessage) return;

    this.activeTimer -= dt;
    this.wavePhase += dt * 14;

    const energy = Math.min(1, Math.max(0.25, this.activeTimer * 0.8));
    for (let i = 0; i < this.waveBars.length; i++) {
      const env = Math.sin(((i + 0.5) / this.waveBars.length) * Math.PI);
      const wave =
        0.3 +
        0.7 *
          Math.abs(
            Math.sin(this.wavePhase + i * 0.78) *
              Math.cos(this.wavePhase * 0.45 - i * 0.37)
          );
      const heightPx = Math.max(2, Math.round(2 + env * wave * 10 * energy));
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
