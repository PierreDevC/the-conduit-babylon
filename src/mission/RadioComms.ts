import type { EventBus } from '../core/EventBus';
import type { RadioMessage } from '../core/types';

// ============================================================================
// Mission 2: Contagion (Reagan National Airport) Scripted Radio Library
// Aligned with research/video/gameplay.en.vtt & research/spec/game-design-spec.md
// ============================================================================

export const CONTAGION_RADIO = {
  introSequence: [
    {
      id: 'radio_intro_1',
      speaker: 'John Adams',
      role: 'Director, The Trust',
      text: 'Remember, everything you see and hear will be relayed to us via the visor we provided you.',
      durationSec: 5.4,
      priority: 'normal',
      voId: 'vo_john_21',
    },
    {
      id: 'radio_intro_2',
      speaker: 'Michael Ford',
      role: 'Secret Service Agent',
      text: "Hold on a minute. You still haven't explained what's going on here.",
      durationSec: 2.9,
      priority: 'normal',
      voId: 'vo_ford_37',
    },
    {
      id: 'radio_intro_3',
      speaker: 'John Adams',
      role: 'Director, The Trust',
      text: "I don't know, Mr. Ford. Something's wrong. I can't get in contact with my other agents. Be careful!",
      durationSec: 6.9,
      priority: 'urgent',
      voId: 'vo_john_22',
    },
  ] satisfies RadioMessage[],

  securityAmbush: [
    {
      id: 'radio_security_1',
      speaker: 'John Adams',
      role: 'Director, The Trust',
      text: 'My men are firing on you?! What the hell is going on here?!',
      durationSec: 2.9,
      priority: 'urgent',
      voId: 'vo_john_28',
    },
    {
      id: 'radio_security_2',
      speaker: 'John Adams',
      role: 'Director, The Trust',
      text: "If these men are attacking you, they must be working for Prometheus, and you'll have to eliminate them.",
      durationSec: 4.9,
      priority: 'urgent',
      voId: 'vo_john_18',
    },
  ] satisfies RadioMessage[],

  paBaggage: {
    id: 'radio_pa_baggage',
    speaker: 'Security PA',
    role: 'Emergency Alert System',
    text: 'This is a bulletin from the emergency alert system. Ronald Reagan Washington National Airport is not in service. Metrorail Yellow and Blue lines will not stop here.',
    durationSec: 9.5,
    priority: 'normal',
    voId: 'vo_eas_218',
  } satisfies RadioMessage,

  ticketHall: {
    id: 'radio_ticket_hall',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Somehow, Prometheus has turned our own men against us.',
    durationSec: 3.7,
    priority: 'normal',
    voId: 'vo_john_03',
  } satisfies RadioMessage,

  ticketHallFollowup: {
    id: 'radio_ticket_hall_2',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: "I don't like this anymore than you do, Mr. Ford, but you'll have to defend yourself if you're going to catch up with Prometheus.",
    durationSec: 6.0,
    priority: 'normal',
    voId: 'vo_john_04',
  } satisfies RadioMessage,

  paPackages: {
    id: 'radio_pa_packages',
    speaker: 'Security PA',
    role: 'Reagan National Airport',
    text: 'Security reminder: do not accept any packages or luggage to carry for anyone.',
    durationSec: 6.5,
    priority: 'normal',
    voId: 'vo_psa_30',
  } satisfies RadioMessage,

  concourseSnipers: {
    id: 'radio_concourse_snipers',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: "Hurry! You can't let Prometheus get away! Watch the upper concourse snipers!",
    durationSec: 3.4,
    priority: 'urgent',
    voId: 'vo_john_13',
  } satisfies RadioMessage,

  rappelAmbush: {
    id: 'radio_rappel_ambush',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Keep moving! Armored Trust units dropping from the ceiling skylight!',
    durationSec: 2.6,
    priority: 'urgent',
    voId: 'vo_john_15',
  } satisfies RadioMessage,

  concourseClear: {
    id: 'radio_concourse_clear',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Keep going, Prometheus is heading for the subway terminal under the airport!',
    durationSec: 4.5,
    priority: 'urgent',
    voId: 'vo_john_19',
  } satisfies RadioMessage,

  escalatorWarning: {
    id: 'radio_escalator_warning',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'You should catch up with them soon. Watch those pressurized O2 canisters on the lower landing!',
    durationSec: 3.2,
    priority: 'normal',
    voId: 'vo_john_16',
  } satisfies RadioMessage,

  metroArrival: {
    id: 'radio_metro_arrival',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Prometheus and his men are on the subway! You have to get onboard that train!',
    durationSec: 4.2,
    priority: 'urgent',
    voId: 'vo_john_17',
  } satisfies RadioMessage,

  metroBoardNow: {
    id: 'radio_metro_board',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: "Platform is clear! Hurry, you can't let Prometheus get away! Board the forward Metro car!",
    durationSec: 3.2,
    priority: 'urgent',
    voId: 'vo_john_13',
  } satisfies RadioMessage,

  trainExplosionWarning: {
    id: 'radio_train_tpc',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Wait, those are Transporter Power Cells! Ford, get down!',
    durationSec: 2.0,
    priority: 'urgent',
    voId: 'vo_john_24',
  } satisfies RadioMessage,

  missionDebrief: {
    id: 'radio_debrief',
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text: 'Good work, Mr. Ford. Unfortunately, Prometheus himself was not on board that train, but the ASE prototype is intact. Keep it safe and await extraction.',
    durationSec: 9.2,
    priority: 'urgent',
    voId: 'vo_john_02',
  } satisfies RadioMessage,

  trustDiskFound: (found: number, total: number): RadioMessage => ({
    id: `radio_trust_disk_${found}`,
    speaker: 'John Adams',
    role: 'Director, The Trust',
    text:
      found >= total
        ? `All ${total} Trust Data Disks recovered. Excellent work with the ASE, Mr. Ford.`
        : `Encrypted Trust Data Disk recovered (${found}/${total}). Keep scanning with the ASE for more intel.`,
    durationSec: found === 1 ? 6.5 : 3.2,
    priority: 'normal',
    voId: found === 1 ? 'vo_john_07' : 'vo_john_01',
  }),

  aseDoorUnlocked: {
    id: 'radio_ase_door',
    speaker: 'System',
    role: 'All-Seeing Eye',
    text: 'Security lock bypassed via All-Seeing Eye. Access granted.',
    durationSec: 3.2,
    priority: 'normal',
  } satisfies RadioMessage,
} as const;

// ============================================================================
// Timed Radio Comms Queue Dispatcher
// ============================================================================

interface QueuedTransmission {
  message: RadioMessage;
  delayBeforeSec: number;
}

export class RadioComms {
  private readonly eventBus: EventBus;
  private readonly queue: QueuedTransmission[] = [];
  private readonly playedIds = new Set<string>();

  private activeMessage: RadioMessage | null = null;
  private activeRemainingSec = 0;
  private interMessageGapSec = 0;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public enqueue(message: RadioMessage, delayBeforeSec = 0, allowReplay = false): void {
    if (!allowReplay && this.playedIds.has(message.id)) return;
    this.playedIds.add(message.id);
    this.queue.push({ message, delayBeforeSec });
  }

  public playSequence(messages: readonly RadioMessage[], gapSec = 0.45): void {
    messages.forEach((msg, idx) => {
      this.enqueue(msg, idx === 0 ? 0 : gapSec);
    });
  }

  public playUrgent(message: RadioMessage, allowReplay = false): void {
    if (!allowReplay && this.playedIds.has(message.id)) return;
    this.playedIds.add(message.id);

    // Interrupt ambient PA or lower-priority chatter immediately
    if (this.activeMessage && this.activeMessage.priority !== 'urgent') {
      this.activeMessage = null;
      this.activeRemainingSec = 0;
      this.interMessageGapSec = 0;
    }
    this.queue.unshift({ message, delayBeforeSec: 0 });
  }

  public hasPlayed(id: string): boolean {
    return this.playedIds.has(id);
  }

  public getActiveMessage(): RadioMessage | null {
    return this.activeMessage;
  }

  public update(dt: number): void {
    if (this.activeMessage) {
      this.activeRemainingSec -= dt;
      if (this.activeRemainingSec <= 0) {
        this.activeMessage = null;
        this.activeRemainingSec = 0;
        this.interMessageGapSec = 0.35;
      }
      return;
    }

    if (this.interMessageGapSec > 0) {
      this.interMessageGapSec -= dt;
      return;
    }

    if (this.queue.length === 0) return;

    const next = this.queue[0];
    if (next.delayBeforeSec > 0) {
      next.delayBeforeSec -= dt;
      return;
    }

    this.queue.shift();
    this.activeMessage = next.message;
    this.activeRemainingSec = next.message.durationSec;

    this.eventBus.emit('mission:radio', { message: next.message });
    this.eventBus.emit('audio:play', {
      id: 'radio_squelch',
      volume: next.message.speaker === 'Security PA' ? 0.35 : 0.6,
      pitch: next.message.speaker === 'Security PA' ? 0.85 : 1.0,
    });
  }

  public reset(): void {
    this.queue.length = 0;
    this.playedIds.clear();
    this.activeMessage = null;
    this.activeRemainingSec = 0;
    this.interMessageGapSec = 0;
  }
}
