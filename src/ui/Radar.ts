import type { RadarBlip, Vec3 } from '../core/types';

export interface RadarOptions {
  rangeMeters?: number;
}

export class Radar {
  public readonly element: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;

  private readonly rangeMeters: number;
  private sweepAngle = 0;
  private pulseTime = 0;
  private lastCssSize = 0;

  constructor(parent: HTMLElement, options: RadarOptions = {}) {
    this.rangeMeters = options.rangeMeters ?? 30;

    this.element = document.createElement('div');
    this.element.className = 'conduit-radar-wrap';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'conduit-radar-canvas';
    this.element.appendChild(this.canvas);

    parent.appendChild(this.element);
    this.ctx = this.canvas.getContext('2d');
  }

  public setVisible(visible: boolean): void {
    this.element.classList.toggle('conduit-hidden', !visible);
  }

  public update(
    dt: number,
    playerPos: Vec3,
    playerYaw: number,
    blips: RadarBlip[],
    objectivePos?: Vec3
  ): void {
    this.sweepAngle = (this.sweepAngle + dt * 1.9) % (Math.PI * 2);
    this.pulseTime += dt;

    if (!this.ctx) return;

    const rect = this.canvas.getBoundingClientRect();
    const cssSize = Math.max(96, Math.round(rect.width || 116));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (cssSize !== this.lastCssSize || this.canvas.width !== Math.round(cssSize * dpr)) {
      this.lastCssSize = cssSize;
      this.canvas.width = Math.round(cssSize * dpr);
      this.canvas.height = Math.round(cssSize * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const cx = cssSize / 2;
    const cy = cssSize / 2;
    const radius = cssSize / 2 - 3;

    ctx.clearRect(0, 0, cssSize, cssSize);

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Concentric range rings matching Conduit steel-blue aesthetic
    ctx.strokeStyle = 'rgba(110, 152, 218, 0.24)';
    ctx.lineWidth = 1;
    for (const frac of [0.35, 0.7]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Forward vision cone
    const fovHalf = (36 * Math.PI) / 180;
    const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    coneGrad.addColorStop(0, 'rgba(122, 174, 245, 0.24)');
    coneGrad.addColorStop(1, 'rgba(122, 174, 245, 0.02)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, -Math.PI / 2 - fovHalf, -Math.PI / 2 + fovHalf);
    ctx.closePath();
    ctx.fill();

    // Subtle sweep line
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sweepAngle);
    ctx.strokeStyle = 'rgba(148, 198, 255, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();
    ctx.restore();

    // Compass North tick
    const northX = cx + -Math.sin(playerYaw) * (radius - 8);
    const northY = cy - Math.cos(playerYaw) * (radius - 8);
    ctx.fillStyle = 'rgba(170, 206, 250, 0.85)';
    ctx.font = 'bold 8px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', northX, northY);

    const sinY = Math.sin(playerYaw);
    const cosY = Math.cos(playerYaw);
    const scale = (radius - 6) / this.rangeMeters;

    const project = (pos: Vec3) => {
      const dx = pos.x - playerPos.x;
      const dz = pos.z - playerPos.z;
      const localForward = dx * sinY + dz * cosY;
      const localRight = dx * cosY - dz * sinY;
      let rx = localRight * scale;
      let ry = -localForward * scale;
      const dist = Math.hypot(rx, ry);
      const maxR = radius - 6;
      const clamped = dist > maxR;
      if (clamped && dist > 0.001) {
        rx = (rx / dist) * maxR;
        ry = (ry / dist) * maxR;
      }
      return { x: cx + rx, y: cy + ry, clamped, angle: Math.atan2(ry, rx) };
    };

    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 6.5);

    for (const blip of blips) {
      const p = project(blip.position);
      if (blip.kind === 'pickup') {
        if (p.clamped) continue;
        ctx.fillStyle = 'rgba(90, 255, 99, 0.82)';
        ctx.fillRect(p.x - 2, p.y - 0.75, 4, 1.5);
        ctx.fillRect(p.x - 0.75, p.y - 2, 1.5, 4);
      } else if (blip.kind === 'ase') {
        ctx.strokeStyle = `rgba(98, 224, 255, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'hazard') {
        if (p.clamped) continue;
        ctx.fillStyle = '#FF8A2B';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 3.4);
        ctx.lineTo(p.x + 3.1, p.y + 2.6);
        ctx.lineTo(p.x - 3.1, p.y + 2.6);
        ctx.closePath();
        ctx.fill();
      } else if (blip.kind === 'enemy') {
        if (blip.alerted && !p.clamped) {
          ctx.strokeStyle = `rgba(255, 59, 59, ${0.35 + pulse * 0.45})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.4 + pulse * 2.0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = blip.alerted ? '#FF3038' : '#FF6652';
        ctx.beginPath();
        if (p.clamped) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.moveTo(3.5, 0);
          ctx.lineTo(-2.5, -2.5);
          ctx.lineTo(-2.5, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.arc(p.x, p.y, blip.alerted ? 2.9 : 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (blip.kind === 'objective') {
        this.drawObjective(ctx, p.x, p.y, pulse);
      }
    }

    if (objectivePos && !blips.some((b) => b.kind === 'objective')) {
      const p = project(objectivePos);
      this.drawObjective(ctx, p.x, p.y, pulse);
    }

    // Center player chevron
    ctx.fillStyle = '#F2F8FF';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4.5);
    ctx.lineTo(cx + 3.2, cy + 3.2);
    ctx.lineTo(cx, cy + 1.5);
    ctx.lineTo(cx - 3.2, cy + 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawObjective(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pulse: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#F5E842';
    const s = 3.4 + pulse * 0.8;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
