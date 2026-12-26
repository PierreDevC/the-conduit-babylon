const STYLE_ELEMENT_ID = 'conduit-ui-styles';

export const CONDUIT_UI_CSS = `
/* ============================================================================
   THE CONDUIT — Sci-Fi Visor HUD & Menu Theme
   Responsive for 1280x720 and 1920x1080 with zero overlap
   ============================================================================ */

.conduit-ui-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  font-family: 'Eurostile', 'Orbitron', 'Rajdhani', 'Segoe UI', system-ui, sans-serif;
  color: #e6f6ff;
  letter-spacing: 0.04em;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.conduit-hidden {
  display: none !important;
}

/* ---------- Curved Sci-Fi Visor Perimeter Accents ---------- */

.conduit-visor-frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}

.conduit-visor-corner {
  position: absolute;
  width: clamp(54px, 5vw, 96px);
  height: clamp(54px, 5vw, 96px);
  border-color: rgba(88, 212, 255, 0.28);
  border-style: solid;
  border-width: 0;
  transition: border-color 0.25s ease, opacity 0.25s ease;
}

.conduit-visor-corner.tl {
  top: 10px;
  left: 10px;
  border-top-width: 2px;
  border-left-width: 2px;
  border-top-left-radius: 18px;
}

.conduit-visor-corner.tr {
  top: 10px;
  right: 10px;
  border-top-width: 2px;
  border-right-width: 2px;
  border-top-right-radius: 18px;
}

.conduit-visor-corner.bl {
  bottom: 10px;
  left: 10px;
  border-bottom-width: 2px;
  border-left-width: 2px;
  border-bottom-left-radius: 18px;
}

.conduit-visor-corner.br {
  bottom: 10px;
  right: 10px;
  border-bottom-width: 2px;
  border-right-width: 2px;
  border-bottom-right-radius: 18px;
}

.conduit-hud.ase-active .conduit-visor-corner {
  border-color: rgba(62, 238, 255, 0.72);
}

.conduit-hud.low-hp .conduit-visor-corner {
  border-color: rgba(255, 62, 62, 0.75);
}

/* ---------- Low-HP Red Vignette & ASE Spectral Vignette ---------- */

.conduit-lowhp-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  background: radial-gradient(
    ellipse at center,
    rgba(190, 12, 18, 0) 48%,
    rgba(195, 16, 22, 0.36) 80%,
    rgba(220, 14, 24, 0.72) 100%
  );
  transition: opacity 0.14s ease;
}

.conduit-lowhp-vignette.pulsing {
  animation: conduitLowHpPulse 1.05s ease-in-out infinite;
}

@keyframes conduitLowHpPulse {
  0%, 100% { filter: brightness(0.88); }
  50% { filter: brightness(1.25); }
}

.conduit-ase-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  background:
    radial-gradient(
      ellipse at center,
      rgba(16, 175, 225, 0) 52%,
      rgba(18, 170, 225, 0.18) 82%,
      rgba(12, 195, 255, 0.42) 100%
    ),
    repeating-linear-gradient(
      0deg,
      rgba(80, 225, 255, 0.03) 0px,
      rgba(80, 225, 255, 0.03) 1px,
      transparent 1px,
      transparent 4px
    );
  transition: opacity 0.25s ease;
}

.conduit-hud.ase-active .conduit-ase-vignette {
  opacity: 1;
}

/* ---------- Sniper / ADS Optic Overlay ---------- */

.conduit-ads-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  background: radial-gradient(
    circle at center,
    rgba(0, 0, 0, 0) 36%,
    rgba(3, 10, 20, 0.45) 75%,
    rgba(2, 6, 14, 0.85) 100%
  );
  transition: opacity 0.15s ease;
}

.conduit-ads-vignette.active {
  opacity: 1;
}

.conduit-ads-vignette.sniper-scope {
  background: radial-gradient(
    circle at center,
    rgba(0, 24, 38, 0.04) 27%,
    rgba(0, 14, 24, 0.48) 31%,
    rgba(1, 5, 10, 0.96) 34%
  );
}

.conduit-scope-reticle {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 5;
  opacity: 0;
  transition: opacity 0.14s ease;
}

.conduit-scope-reticle.active {
  opacity: 1;
}

.conduit-scope-reticle svg {
  width: min(68vh, 68vw);
  height: min(68vh, 68vw);
}

/* ---------- Shared Conduit Chamfered HUD Capsule ---------- */

.conduit-capsule {
  position: relative;
  background: linear-gradient(180deg, rgba(6, 14, 24, 0.84) 0%, rgba(4, 10, 18, 0.9) 100%);
  border: 1.5px solid rgba(196, 236, 255, 0.72);
  box-shadow:
    0 0 14px rgba(32, 184, 255, 0.18),
    inset 0 0 12px rgba(48, 192, 255, 0.1);
  clip-path: polygon(
    10px 0%,
    calc(100% - 10px) 0%,
    100% 10px,
    100% calc(100% - 10px),
    calc(100% - 10px) 100%,
    10px 100%,
    0% calc(100% - 10px),
    0% 10px
  );
}

/* ---------- TOP-LEFT: Health, Grenades, Status Feed ---------- */

.conduit-top-left {
  position: absolute;
  top: clamp(16px, 2.2vh, 28px);
  left: clamp(20px, 2.2vw, 36px);
  width: clamp(238px, 19vw, 300px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.conduit-health-capsule {
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.conduit-health-track {
  flex: 1;
  height: 12px;
  background: rgba(10, 24, 34, 0.95);
  border: 1px solid rgba(165, 224, 255, 0.35);
  border-radius: 2px;
  overflow: hidden;
  position: relative;
}

.conduit-health-fill {
  height: 100%;
  width: 100%;
  background: linear-gradient(90deg, #18c852 0%, #38ff7a 65%, #8effb0 100%);
  box-shadow: 0 0 12px rgba(46, 245, 114, 0.65);
  transition: width 0.12s ease-out, background 0.2s ease;
}

.conduit-health-fill.warn {
  background: linear-gradient(90deg, #d68d14 0%, #ffbe2e 70%, #ffe382 100%);
  box-shadow: 0 0 12px rgba(255, 190, 46, 0.65);
}

.conduit-health-fill.critical {
  background: linear-gradient(90deg, #b8141e 0%, #ff3642 75%, #ff8289 100%);
  box-shadow: 0 0 14px rgba(255, 54, 66, 0.8);
}

.conduit-health-value {
  font-family: 'Share Tech Mono', 'Consolas', 'SF Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  min-width: 30px;
  text-align: right;
  color: #cfffe0;
  text-shadow: 0 0 8px rgba(46, 245, 114, 0.45);
}

.conduit-grenade-capsule {
  padding: 6px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.conduit-grenade-icons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.conduit-grenade-icon {
  width: 18px;
  height: 22px;
  color: #e6f7ff;
  filter: drop-shadow(0 0 5px rgba(96, 215, 255, 0.55));
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.conduit-grenade-icon.empty {
  opacity: 0.2;
  filter: none;
}

.conduit-key-hint {
  font-family: 'Share Tech Mono', 'Consolas', monospace;
  font-size: 11px;
  color: rgba(145, 216, 255, 0.72);
  padding: 1px 5px;
  border: 1px solid rgba(110, 200, 255, 0.35);
  border-radius: 3px;
  background: rgba(8, 22, 36, 0.75);
}

.conduit-status-feed {
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.conduit-feed-item {
  font-size: clamp(12px, 1.05vw, 14px);
  font-weight: 600;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.92), 0 0 8px rgba(0, 0, 0, 0.65);
  animation: conduitFeedIn 0.22s ease-out;
  transition: opacity 0.35s ease;
}

.conduit-feed-item.objective {
  color: #f4ea4e;
}

.conduit-feed-item.checkpoint {
  color: #6cd2ff;
}

.conduit-feed-item.pickup {
  color: #e4f5ff;
}

.conduit-feed-item.alert {
  color: #ff6e6e;
}

@keyframes conduitFeedIn {
  from { opacity: 0; transform: translateX(-8px); }
  to { opacity: 1; transform: translateX(0); }
}

/* ---------- TOP-CENTER: Objective Banner & Zone ---------- */

.conduit-top-center {
  position: absolute;
  top: clamp(14px, 2vh, 24px);
  left: 50%;
  transform: translateX(-50%);
  width: clamp(320px, 34vw, 500px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.conduit-objective-banner {
  width: 100%;
  padding: 7px 16px;
  background: linear-gradient(180deg, rgba(6, 16, 28, 0.84) 0%, rgba(5, 11, 20, 0.88) 100%);
  border-top: 2px solid rgba(86, 215, 255, 0.85);
  border-bottom: 1px solid rgba(86, 215, 255, 0.35);
  border-left: 1px solid rgba(86, 215, 255, 0.28);
  border-right: 1px solid rgba(86, 215, 255, 0.28);
  clip-path: polygon(12px 0%, calc(100% - 12px) 0%, 100% 100%, 0% 100%);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.conduit-zone-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #79d2ff;
  opacity: 0.92;
}

.conduit-zone-sep {
  color: rgba(121, 210, 255, 0.45);
}

.conduit-disk-badge {
  color: #5ef2ff;
}

.conduit-objective-row {
  margin-top: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
}

.conduit-objective-diamond {
  width: 9px;
  height: 9px;
  background: #f5de4c;
  transform: rotate(45deg);
  box-shadow: 0 0 8px rgba(245, 222, 76, 0.8);
  flex-shrink: 0;
}

.conduit-objective-title {
  font-size: clamp(12px, 1.05vw, 15px);
  font-weight: 700;
  color: #f1faff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
}

.conduit-objective-dist {
  font-family: 'Share Tech Mono', 'Consolas', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #f5de4c;
  padding: 1px 6px;
  background: rgba(245, 222, 76, 0.12);
  border: 1px solid rgba(245, 222, 76, 0.42);
  border-radius: 3px;
  flex-shrink: 0;
}

/* ---------- TOP-RIGHT: Weapon Icon & 7-Segment Ammo Counter ---------- */

.conduit-top-right {
  position: absolute;
  top: clamp(16px, 2.2vh, 28px);
  right: clamp(20px, 2.2vw, 36px);
  width: clamp(216px, 17vw, 272px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}

.conduit-weapon-capsule {
  width: 100%;
  padding: 8px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.conduit-weapon-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.conduit-weapon-icon {
  height: 30px;
  width: 108px;
  color: #f0f9ff;
  filter: drop-shadow(0 0 6px rgba(90, 212, 255, 0.4));
}

.conduit-weapon-name {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8ad8ff;
  text-align: right;
}

.conduit-ammo-row {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 10px;
}

.conduit-lcd-box {
  position: relative;
  font-family: 'Share Tech Mono', 'Consolas', 'SF Mono', monospace;
  font-weight: 700;
  line-height: 1;
}

.conduit-lcd-ghost {
  color: rgba(145, 210, 255, 0.14);
}

.conduit-lcd-live {
  position: absolute;
  right: 0;
  top: 0;
  color: #eefaff;
  text-shadow: 0 0 10px rgba(105, 220, 255, 0.65);
}

.conduit-ammo-mag {
  font-size: clamp(24px, 2.1vw, 30px);
}

.conduit-ammo-mag.low .conduit-lcd-live {
  color: #ff5656;
  text-shadow: 0 0 12px rgba(255, 65, 65, 0.8);
}

.conduit-ammo-reserve-pill {
  padding: 3px 8px;
  border: 1px solid rgba(176, 228, 255, 0.55);
  background: rgba(10, 24, 38, 0.72);
  transform: skewX(-12deg);
}

.conduit-ammo-reserve {
  font-size: clamp(16px, 1.35vw, 20px);
  transform: skewX(12deg);
}

.conduit-ammo-reserve .conduit-lcd-live {
  color: #a8dcff;
}

.conduit-reload-bar-track {
  width: 100%;
  height: 4px;
  background: rgba(20, 46, 68, 0.75);
  border-radius: 2px;
  overflow: hidden;
  opacity: 0;
  transition: opacity 0.12s ease;
}

.conduit-reload-bar-track.active {
  opacity: 1;
}

.conduit-reload-bar-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #27b9ff, #8df8ff);
  box-shadow: 0 0 8px rgba(84, 225, 255, 0.8);
}

.conduit-weapon-subrow {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: rgba(155, 215, 250, 0.72);
  padding: 0 4px;
}

.conduit-reload-alert {
  color: #ff6262;
  font-weight: 700;
  animation: conduitBlink 0.75s ease-in-out infinite;
}

@keyframes conduitBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

/* ---------- BOTTOM-LEFT: Circular Motion/Threat Radar ---------- */

.conduit-radar-wrap {
  position: absolute;
  bottom: clamp(18px, 2.5vh, 30px);
  left: clamp(20px, 2.2vw, 36px);
  width: clamp(138px, 11.8vw, 174px);
  height: clamp(138px, 11.8vw, 174px);
  z-index: 6;
  border-radius: 50%;
  background: radial-gradient(circle at center, rgba(8, 22, 36, 0.82) 0%, rgba(4, 11, 20, 0.92) 100%);
  border: 2px solid rgba(118, 222, 255, 0.62);
  box-shadow:
    0 0 18px rgba(34, 186, 255, 0.25),
    inset 0 0 22px rgba(24, 150, 220, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
}

.conduit-radar-canvas {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: block;
}

.conduit-radar-label {
  position: absolute;
  bottom: -18px;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'Share Tech Mono', 'Consolas', monospace;
  font-size: 10px;
  color: rgba(132, 214, 255, 0.82);
  letter-spacing: 0.14em;
  white-space: nowrap;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
}

/* ---------- BOTTOM-CENTER: Radio Comms & Subtitles ---------- */

.conduit-comms-wrap {
  position: absolute;
  bottom: clamp(20px, 2.6vh, 32px);
  left: 50%;
  transform: translateX(-50%);
  width: min(620px, 52vw);
  z-index: 7;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.conduit-comms-wrap.visible {
  opacity: 1;
}

.conduit-comms-box {
  display: flex;
  align-items: stretch;
  gap: 12px;
  padding: 10px 14px;
  background: linear-gradient(135deg, rgba(6, 17, 30, 0.92) 0%, rgba(4, 10, 20, 0.94) 100%);
  border: 1.5px solid rgba(92, 214, 255, 0.65);
  border-left: 4px solid #35d4ff;
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));
  box-shadow: 0 6px 26px rgba(0, 0, 0, 0.55), 0 0 16px rgba(32, 188, 255, 0.2);
}

.conduit-comms-box.urgent {
  border-color: rgba(255, 176, 62, 0.8);
  border-left-color: #ffaa2b;
}

.conduit-comms-portrait {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border: 1px solid rgba(114, 216, 255, 0.55);
  background: radial-gradient(circle at 50% 35%, rgba(36, 120, 170, 0.45), rgba(6, 18, 32, 0.95));
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.conduit-comms-portrait::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(110, 230, 255, 0.1) 0px,
    rgba(110, 230, 255, 0.1) 1px,
    transparent 1px,
    transparent 3px
  );
}

.conduit-comms-portrait svg {
  width: 38px;
  height: 38px;
  position: relative;
  z-index: 1;
}

.conduit-comms-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.conduit-comms-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.conduit-comms-speaker-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.conduit-comms-speaker {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: #5ee2ff;
}

.conduit-comms-role {
  font-size: 10px;
  color: rgba(154, 212, 245, 0.72);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.conduit-comms-waveform {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 16px;
  flex-shrink: 0;
}

.conduit-wave-bar {
  width: 2.5px;
  height: 4px;
  background: #4ce3ff;
  border-radius: 1px;
  box-shadow: 0 0 6px rgba(76, 227, 255, 0.65);
  transition: height 0.08s ease;
}

.conduit-comms-text {
  font-size: clamp(12.5px, 1.08vw, 14.5px);
  line-height: 1.38;
  color: #edf8ff;
  font-weight: 500;
  letter-spacing: 0.015em;
}

/* ---------- CENTER: Crosshair, Deadzone Box, Hitmarker, Damage Arcs, ASE ---------- */

.conduit-deadzone-box {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  border: 1px dashed rgba(82, 218, 255, 0.28);
  box-shadow: inset 0 0 18px rgba(48, 190, 255, 0.05);
  border-radius: 6px;
  z-index: 4;
  pointer-events: none;
  display: none;
}

.conduit-deadzone-box.visible {
  display: block;
}

.conduit-deadzone-tag {
  position: absolute;
  top: -16px;
  right: 4px;
  font-family: 'Share Tech Mono', monospace;
  font-size: 9px;
  letter-spacing: 0.14em;
  color: rgba(96, 218, 255, 0.62);
}

.conduit-reticle-anchor {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 8;
  pointer-events: none;
  will-change: left, top;
}

.conduit-crosshair {
  position: relative;
  width: 84px;
  height: 84px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.conduit-ch-ring {
  position: absolute;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1.5px solid rgba(235, 248, 255, 0.72);
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.75);
  transition: width 0.05s linear, height 0.05s linear, border-color 0.12s ease;
}

.conduit-ch-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.9), 0 0 6px rgba(120, 232, 255, 0.7);
}

.conduit-ch-tick {
  position: absolute;
  background: rgba(242, 250, 255, 0.92);
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.85);
}

.conduit-ch-tick.top { width: 2px; height: 9px; top: 50%; left: 50%; margin-left: -1px; }
.conduit-ch-tick.bottom { width: 2px; height: 9px; top: 50%; left: 50%; margin-left: -1px; }
.conduit-ch-tick.left { width: 9px; height: 2px; top: 50%; left: 50%; margin-top: -1px; }
.conduit-ch-tick.right { width: 9px; height: 2px; top: 50%; left: 50%; margin-top: -1px; }

/* Hitmarker X */
.conduit-hitmarker {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 34px;
  height: 34px;
  transform: translate(-50%, -50%) scale(0.8);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.08s ease, transform 0.08s ease;
}

.conduit-hitmarker.active {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1.05);
}

.conduit-hitmarker.headshot {
  transform: translate(-50%, -50%) scale(1.25);
}

.conduit-headshot-label {
  position: absolute;
  left: 50%;
  top: calc(50% + 26px);
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: #ffcf4d;
  text-shadow: 0 0 10px rgba(255, 72, 48, 0.9), 0 1px 3px #000;
  opacity: 0;
  white-space: nowrap;
  transition: opacity 0.15s ease;
}

.conduit-headshot-label.active {
  opacity: 1;
}

/* Directional Damage Arc Ring */
.conduit-damage-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 240px;
  height: 240px;
  transform: translate(-50%, -50%);
  z-index: 7;
  pointer-events: none;
}

.conduit-damage-arc {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* ASE Lock-On Box & Progress Reticle */
.conduit-ase-reticle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 156px;
  height: 156px;
  transform: translate(-50%, -50%);
  display: none;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  pointer-events: none;
}

.conduit-ase-reticle.visible {
  display: flex;
}

.conduit-ase-lockbox {
  position: absolute;
  inset: 14px;
  border: 1.5px solid rgba(64, 236, 255, 0.45);
  box-shadow: 0 0 18px rgba(48, 224, 255, 0.25), inset 0 0 18px rgba(48, 224, 255, 0.12);
  transition: inset 0.16s ease, border-color 0.16s ease;
}

.conduit-ase-reticle.locked .conduit-ase-lockbox {
  inset: 4px;
  border-color: rgba(98, 250, 255, 0.95);
  box-shadow: 0 0 24px rgba(64, 240, 255, 0.5), inset 0 0 20px rgba(64, 240, 255, 0.22);
}

.conduit-ase-svg {
  width: 122px;
  height: 122px;
  filter: drop-shadow(0 0 8px rgba(64, 232, 255, 0.65));
}

.conduit-ase-spin {
  transform-origin: 60px 60px;
  animation: conduitAseSpin 7s linear infinite;
}

@keyframes conduitAseSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.conduit-ase-label {
  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 10px;
  background: rgba(5, 18, 32, 0.88);
  border: 1px solid rgba(72, 232, 255, 0.65);
  font-family: 'Share Tech Mono', monospace;
  font-size: 11px;
  color: #82f3ff;
  letter-spacing: 0.1em;
  white-space: nowrap;
  text-transform: uppercase;
}

.conduit-ase-banner {
  position: absolute;
  bottom: clamp(112px, 14vh, 148px);
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 14px;
  background: rgba(6, 24, 40, 0.82);
  border: 1px solid rgba(74, 234, 255, 0.55);
  font-family: 'Share Tech Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: #6ef0ff;
  z-index: 6;
  display: none;
}

.conduit-hud.ase-active .conduit-ase-banner {
  display: block;
}

/* Interact Prompt */
.conduit-interact-prompt {
  position: absolute;
  bottom: 24%;
  left: 50%;
  transform: translateX(-50%);
  padding: 7px 18px;
  background: rgba(6, 18, 30, 0.88);
  border: 1.5px solid rgba(114, 224, 255, 0.8);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #eefaff;
  text-shadow: 0 0 8px rgba(72, 220, 255, 0.6);
  z-index: 8;
  display: none;
}

.conduit-interact-prompt.visible {
  display: block;
}

/* ============================================================================
   MENUS: Hex Grid Backdrop, Title Screen, Briefing, Pause, Settings, End Screens
   ============================================================================ */

.conduit-overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 35%, rgba(14, 42, 74, 0.68) 0%, rgba(4, 10, 20, 0.88) 72%, rgba(2, 6, 14, 0.95) 100%),
    repeating-linear-gradient(
      30deg,
      rgba(74, 186, 255, 0.045) 0px,
      rgba(74, 186, 255, 0.045) 1px,
      transparent 1px,
      transparent 32px
    ),
    repeating-linear-gradient(
      150deg,
      rgba(74, 186, 255, 0.045) 0px,
      rgba(74, 186, 255, 0.045) 1px,
      transparent 1px,
      transparent 32px
    );
  backdrop-filter: blur(4px);
}

.conduit-overlay.title-backdrop {
  background:
    linear-gradient(90deg, rgba(3, 9, 18, 0.9) 0%, rgba(4, 12, 24, 0.72) 52%, rgba(4, 12, 24, 0.35) 100%),
    repeating-linear-gradient(
      30deg,
      rgba(74, 186, 255, 0.035) 0px,
      rgba(74, 186, 255, 0.035) 1px,
      transparent 1px,
      transparent 34px
    );
  backdrop-filter: blur(2px);
  justify-content: flex-start;
  padding-left: clamp(32px, 6vw, 96px);
}

.conduit-panel {
  width: min(640px, 92vw);
  max-height: 90vh;
  overflow-y: auto;
  background: linear-gradient(180deg, rgba(7, 17, 30, 0.94) 0%, rgba(4, 10, 20, 0.96) 100%);
  border: 1.5px solid rgba(114, 214, 255, 0.62);
  border-top: 3px solid #5ee2ff;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.68), 0 0 28px rgba(34, 182, 255, 0.2);
  padding: clamp(20px, 2.8vh, 32px) clamp(22px, 2.8vw, 36px);
  clip-path: polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 20px 100%, 0 calc(100% - 20px));
}

.conduit-panel.wide {
  width: min(760px, 94vw);
}

.conduit-panel.victory {
  border-top-color: #46f29b;
}

.conduit-panel.gameover {
  border-top-color: #ff444f;
  border-color: rgba(255, 84, 96, 0.65);
}

.conduit-title-block {
  max-width: min(560px, 86vw);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.conduit-eyebrow {
  font-family: 'Share Tech Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.26em;
  color: #5ee2ff;
  text-transform: uppercase;
  display: flex;
  align-items: center;
  gap: 10px;
}

.conduit-eyebrow::before {
  content: '';
  width: 28px;
  height: 2px;
  background: #5ee2ff;
  box-shadow: 0 0 8px #5ee2ff;
}

.conduit-main-title {
  margin: 0;
  font-size: clamp(38px, 5vw, 66px);
  font-weight: 800;
  letter-spacing: 0.14em;
  line-height: 1.02;
  color: #f2fbff;
  text-shadow: 0 0 26px rgba(62, 206, 255, 0.55), 0 2px 6px rgba(0, 0, 0, 0.9);
}

.conduit-subtitle-bar {
  padding: 6px 14px;
  border-left: 3px solid #5ee2ff;
  background: linear-gradient(90deg, rgba(36, 160, 220, 0.22) 0%, rgba(36, 160, 220, 0) 100%);
  font-size: clamp(13px, 1.3vw, 17px);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #bcecff;
}

.conduit-menu-desc {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
  color: rgba(206, 232, 248, 0.86);
  max-width: 490px;
}

.conduit-btn-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(320px, 100%);
  margin-top: 4px;
}

.conduit-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}

.conduit-btn {
  appearance: none;
  cursor: pointer;
  pointer-events: auto;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 12px 22px;
  color: #e8f7ff;
  background: linear-gradient(90deg, rgba(14, 42, 68, 0.88) 0%, rgba(8, 22, 38, 0.92) 100%);
  border: 1.5px solid rgba(112, 214, 255, 0.52);
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
  transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.conduit-btn:hover,
.conduit-btn:focus-visible {
  outline: none;
  background: linear-gradient(90deg, rgba(32, 128, 188, 0.85) 0%, rgba(16, 62, 102, 0.92) 100%);
  border-color: #82efff;
  box-shadow: 0 0 18px rgba(68, 220, 255, 0.35);
  transform: translateX(3px);
}

.conduit-btn.primary {
  background: linear-gradient(90deg, rgba(24, 152, 218, 0.92) 0%, rgba(16, 94, 152, 0.95) 100%);
  border-color: #9af4ff;
  color: #ffffff;
  box-shadow: 0 0 22px rgba(48, 206, 255, 0.32);
}

.conduit-btn.primary:hover {
  background: linear-gradient(90deg, rgba(42, 186, 252, 0.96) 0%, rgba(22, 124, 194, 0.98) 100%);
  box-shadow: 0 0 28px rgba(72, 232, 255, 0.55);
}

.conduit-btn.danger {
  border-color: rgba(255, 92, 104, 0.62);
}

.conduit-btn.danger:hover {
  background: linear-gradient(90deg, rgba(188, 34, 46, 0.85) 0%, rgba(112, 18, 26, 0.92) 100%);
  border-color: #ff8e96;
  box-shadow: 0 0 18px rgba(255, 72, 84, 0.4);
}

.conduit-btn.compact {
  padding: 9px 16px;
  font-size: 12.5px;
  justify-content: center;
  text-align: center;
}

.conduit-controls-strip {
  position: absolute;
  bottom: 20px;
  left: clamp(32px, 6vw, 96px);
  right: 32px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  font-family: 'Share Tech Mono', monospace;
  font-size: 11px;
  color: rgba(166, 220, 248, 0.8);
}

.conduit-controls-strip span b {
  color: #6ee9ff;
  font-weight: 700;
}

/* ---------- Panel Headers, Stats Grid & Briefing ---------- */

.conduit-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(102, 204, 255, 0.28);
  padding-bottom: 12px;
  margin-bottom: 16px;
}

.conduit-panel-title {
  margin: 0;
  font-size: clamp(20px, 2.2vw, 28px);
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #eefaff;
}

.conduit-panel-tag {
  font-family: 'Share Tech Mono', monospace;
  font-size: 11px;
  color: #5ee2ff;
  letter-spacing: 0.12em;
}

.conduit-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 16px 0;
}

.conduit-stat-card {
  padding: 12px 14px;
  background: rgba(10, 26, 44, 0.72);
  border: 1px solid rgba(102, 204, 255, 0.3);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.conduit-stat-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(154, 214, 248, 0.75);
}

.conduit-stat-val {
  font-family: 'Share Tech Mono', monospace;
  font-size: 22px;
  font-weight: 700;
  color: #f0fbff;
}

.conduit-briefing-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
  padding: 12px 14px;
  background: rgba(10, 26, 44, 0.65);
  border: 1px solid rgba(98, 206, 255, 0.28);
  margin-bottom: 14px;
  font-size: 12px;
}

.conduit-briefing-meta strong {
  color: #6ce8ff;
  letter-spacing: 0.08em;
}

.conduit-briefing-list {
  margin: 8px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  line-height: 1.45;
  color: #d9f1ff;
}

/* ---------- Settings Controls ---------- */

.conduit-settings-sections {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.conduit-settings-group {
  padding: 12px 14px;
  background: rgba(8, 22, 38, 0.65);
  border: 1px solid rgba(98, 204, 255, 0.25);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.conduit-settings-group-title {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #68e4ff;
  border-bottom: 1px solid rgba(98, 204, 255, 0.2);
  padding-bottom: 6px;
}

.conduit-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  font-size: 13px;
}

.conduit-setting-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.conduit-setting-hint {
  font-size: 11px;
  color: rgba(162, 214, 245, 0.66);
}

.conduit-setting-control {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 210px;
  justify-content: flex-end;
}

.conduit-slider {
  width: 145px;
  accent-color: #46dcff;
  cursor: pointer;
}

.conduit-slider-val {
  font-family: 'Share Tech Mono', monospace;
  font-size: 12px;
  min-width: 44px;
  text-align: right;
  color: #9beeff;
}

.conduit-seg-group {
  display: inline-flex;
  border: 1px solid rgba(102, 208, 255, 0.45);
  background: rgba(5, 14, 26, 0.9);
}

.conduit-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: rgba(182, 226, 250, 0.78);
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 6px 11px;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.conduit-seg-btn.active {
  background: rgba(42, 178, 242, 0.85);
  color: #ffffff;
}

.conduit-toggle {
  position: relative;
  width: 44px;
  height: 22px;
  appearance: none;
  background: rgba(16, 36, 56, 0.95);
  border: 1px solid rgba(110, 210, 255, 0.48);
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.conduit-toggle::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #a4d8f2;
  transition: transform 0.15s ease, background 0.15s ease;
}

.conduit-toggle:checked {
  background: rgba(32, 174, 236, 0.85);
  border-color: #94f4ff;
}

.conduit-toggle:checked::after {
  transform: translateX(22px);
  background: #ffffff;
}

.conduit-setting-row.dimmed {
  opacity: 0.48;
}
`;

export function injectConduitStyles(): () => void {
  if (typeof document === 'undefined') return () => {};
  let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    styleEl.textContent = CONDUIT_UI_CSS;
    document.head.appendChild(styleEl);
  }
  return () => {
    const existing = document.getElementById(STYLE_ELEMENT_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
  };
}
