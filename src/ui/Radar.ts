import type { RadarBlip, Vec3 } from '../core/types';

export interface RadarOptions {
  rangeMeters?: number;
}

export class Radar {
  public readonly element: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly labelEl: HTMLDivElement;

  private readonly rangeMeters: number;
  private sweepAngle = 0;
  private pulseTime = 0;
  private lastCssSize = 0;

  constructor(parent: HTMLElement, options: RadarOptions = {}) {
    this.rangeMeters = options.rangeMeters ?? 32;

    this.element = document.createElement('div');
    this.element.className = 'conduit-radar-wrap';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'conduit-radar-canvas';
    this.element.appendChild(this.canvas);

    this.labelEl = document.createElement('div');
    this.labelEl.className = 'conduit-radar-label';
    this.labelEl.textContent = `MOTION // ${this.rangeMeters}M`;
    this.element.appendChild(this.labelEl);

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
    this.sweepAngle = (this.sweepAngle + dt * 2.1) % (Math.PI * 2);
    this.pulseTime += dt;

    if (!this.ctx) return;

    const rect = this.canvas.getBoundingClientRect();
    const cssSize = Math.max(120, Math.round(rect.width || 156));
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
    const radius = cssSize / 2 - 4;

    ctx.clearRect(0, 0, cssSize, cssSize);

    // Clip to radar circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Subtle interior grid
    ctx.strokeStyle = 'rgba(72, 206, 255, 0.18)';
    ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66, 0.98]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cross axes
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Player forward FOV wedge (up = forward)
    const fovHalf = (38 * Math.PI) / 180;
    const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    coneGrad.addColorStop(0, 'rgba(78, 224, 255, 0.24)');
    coneGrad.addColorStop(1, 'rgba(78, 224, 255, 0.02)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, -Math.PI / 2 - fovHalf, -Math.PI / 2 + fovHalf);
    ctx.closePath();
    ctx.fill();

    // Rotating sonar sweep beam
    const sweepSpan = 0.65;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sweepAngle);
    const sweepGrad = ctx.createLinearGradient(0, 0, radius, 0);
    sweepGrad.addColorStop(0, 'rgba(72, 232, 255, 0.28)');
    sweepGrad.addColorStop(1, 'rgba(72, 232, 255, 0.03)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, -sweepSpan, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(118, 240, 255, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();
    ctx.restore();

    // Compass North indicator rotated by playerYaw
    // In Babylon.js left-handed space: forward = (sin(yaw), cos(yaw)), right = (cos(yaw), -sin(yaw))
    // World North (+Z) projected into radar space: localForward = cos(yaw), localRight = -sin(yaw)
    const northX = cx + -Math.sin(playerYaw) * (radius - 10);
    const northY = cy - Math.cos(playerYaw) * (radius - 10);
    ctx.fillStyle = 'rgba(130, 225, 255, 0.85)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', northX, northY);

    const sinY = Math.sin(playerYaw);
    const cosY = Math.cos(playerYaw);
    const scale = (radius - 8) / this.rangeMeters;

    const projectToRadar = (pos: Vec3) => {
      const dx = pos.x - playerPos.x;
      const dz = pos.z - playerPos.z;
      const localForward = dx * sinY + dz * cosY;
      const localRight = dx * cosY - dz * sinY;
      let rx = localRight * scale;
      let ry = -localForward * scale;
      const dist = Math.hypot(rx, ry);
      const maxR = radius - 7;
      const clamped = dist > maxR;
      if (clamped && dist > 0.001) {
        rx = (rx / dist) * maxR;
        ry = (ry / dist) * maxR;
      }
      return { x: cx + rx, y: cy + ry, clamped, angle: Math.atan2(ry, rx) };
    };

    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 7);

    // Draw blips (pickups & hazards first, then enemies, then objective on top)
    for (const blip of blips) {
      const p = projectToRadar(blip.position);

      if (blip.kind === 'pickup') {
        if (p.clamped) continue;
        ctx.fillStyle = 'rgba(84, 240, 152, 0.85)';
        ctx.fillRect(p.x - 2.5, p.y - 1, 5, 2);
        ctx.fillRect(p.x - 1, p.y - 2.5, 2, 5);
      } else if (blip.kind === 'ase') {
        ctx.strokeStyle = `rgba(74, 244, 255, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#9cfaff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'hazard') {
        if (p.clamped) continue;
        ctx.fillStyle = `rgba(255, 134, 38, ${0.75 + pulse * 0.25})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 4.2);
        ctx.lineTo(p.x + 3.8, p.y + 3.2);
        ctx.lineTo(p.x - 3.8, p.y + 3.2);
        ctx.closePath();
        ctx.fill();
      } else if (blip.kind === 'enemy') {
        if (blip.alerted && !p.clamped) {
          ctx.strokeStyle = `rgba(255, 62, 68, ${0.4 + pulse * 0.5})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.5 + pulse * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = blip.alerted ? '#ff3442' : '#ff6b52';
        ctx.beginPath();
        if (p.clamped) {
          // Rim arrow pointing outward
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.moveTo(4, 0);
          ctx.lineTo(-3, -3);
          ctx.lineTo(-3, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.arc(p.x, p.y, blip.alerted ? 3.5 : 2.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (blip.kind === 'objective') {
        this.drawObjectiveMarker(ctx, p.x, p.y, pulse);
      }
    }

    // Also render active objective targetPosition if not already in blips
    if (objectivePos && !blips.some((b) => b.kind === 'objective')) {
      const p = projectToRadar(objectivePos);
      this.drawObjectiveMarker(ctx, p.x, p.y, pulse);
    }

    // Center player chevron
    ctx.fillStyle = '#e8fbff';
    ctx.shadowColor = '#4de2ff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5.5);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  private drawObjectiveMarker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pulse: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f6df4b';
    ctx.shadowColor = 'rgba(246, 223, 75, 0.85)';
    ctx.shadowBlur = 6;
    const s = 3.8 + pulse * 1.1;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }

  public dispose(): void {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}
