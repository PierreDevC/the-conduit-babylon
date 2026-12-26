const STYLE_ELEMENT_ID = 'conduit-ui-styles';

export const CONDUIT_UI_CSS = `
/* ============================================================================
   THE CONDUIT (2009) | 1-to-1 Console-to-PC UI & HUD Stylesheet
   Zero external fonts, zero browser cards, zero em-dashes, PC + Gamepad only
   ============================================================================ */

:root {
  --bg-conspiracy-deep: #090D18;
  --bg-conspiracy-mid: #161E36;
  --bg-reticle-blue: #4E74B8;
  --rail-line-idle: #3B5585;
  --rail-line-active: #E8F0FF;
  --rail-text-idle: #6B92D8;
  --rail-text-active: #FFFFFF;
  --panel-bg: rgba(7, 11, 20, 0.88);
  --panel-border: #526A94;
  --panel-wedge: #6D82A8;
  --accent-bronze: #C48952;
  --accent-bronze-dark: #7E4F2C;
  --btn-steel-top: #8FA4C8;
  --btn-steel-bot: #3B4D6E;
  --hud-frame-bg: rgba(10, 14, 18, 0.78);
  --hud-frame-stroke: rgba(235, 242, 250, 0.90);
  --hud-hp-green: #5AFF63;
  --hud-hp-amber: #F5B82E;
  --hud-hp-red: #FF2626;
  --hud-ammo-low: #F5E842;
  --hud-log-objective: #F5E842;
  --hud-log-checkpoint: #6CB4FF;
  --hud-chevron-amber: #D88A40;
}

.conduit-ui-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  font-family: 'Eurostile', 'Microgramma D Extended', 'Bank Gothic', 'Orbitron', 'Segoe UI', 'Trebuchet MS', sans-serif;
  color: #EEF5FF;
  letter-spacing: 0.045em;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.conduit-hidden {
  display: none !important;
}

/* ---------- Animations ---------- */

.conduit-spin-slow {
  transform-origin: 170px 170px;
  animation: conduitSpinCW 42s linear infinite;
}

.conduit-spin-reverse {
  transform-origin: 170px 170px;
  animation: conduitSpinCCW 26s linear infinite;
}

@keyframes conduitSpinCW {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes conduitSpinCCW {
  from { transform: rotate(360deg); }
  to { transform: rotate(0deg); }
}

@keyframes conduitPulseCritical {
  0%, 100% { filter: brightness(0.86); }
  50% { filter: brightness(1.28); }
}

@keyframes conduitFeedIn {
  from { opacity: 0; transform: translateX(-6px); }
  to { opacity: 1; transform: translateX(0); }
}

@keyframes conduitBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

/* ============================================================================
   LOADING SCREEN (ASE Rotating Reticle + Metallic Progress Bar)
   ============================================================================ */

.conduit-loading-screen {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  z-index: 40;
  background:
    radial-gradient(circle at 50% 44%, #15213D 0%, #0A1020 56%, #050811 100%),
    repeating-linear-gradient(
      30deg,
      rgba(90, 134, 212, 0.045) 0px,
      rgba(90, 134, 212, 0.045) 1px,
      transparent 1px,
      transparent 28px
    ),
    repeating-linear-gradient(
      150deg,
      rgba(90, 134, 212, 0.045) 0px,
      rgba(90, 134, 212, 0.045) 1px,
      transparent 1px,
      transparent 28px
    );
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
}

.conduit-loading-title {
  font-size: clamp(18px, 1.9vw, 24px);
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #F4F8FF;
  text-shadow: 0 0 14px rgba(110, 160, 245, 0.55);
}

.conduit-loading-sub {
  font-size: 12px;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: #7D9FD6;
  margin-top: -10px;
}

.conduit-loading-track-wrap {
  width: min(440px, 78vw);
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}

.conduit-loading-track {
  width: 100%;
  height: 7px;
  background: rgba(12, 20, 36, 0.92);
  border: 1px solid #4E6A9E;
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
  overflow: hidden;
}

.conduit-loading-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #4B7DD6 0%, #8BB8FF 68%, #FFFFFF 100%);
  box-shadow: 0 0 12px rgba(120, 178, 255, 0.8);
  transition: width 0.14s ease-out;
}

.conduit-loading-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: 'Consolas', 'Menlo', monospace;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: #96B5E8;
  text-transform: uppercase;
}

/* ============================================================================
   1-TO-1 RETAIL MAIN MENU (ref_01 & ref_05)
   Full-bleed 3D backdrop, left ASE blueprint reticle, upper-right circuit rails,
   lower-center-right silver wordmark, bottom-left single-line description.
   ZERO bottom controls legend.
   ============================================================================ */

.conduit-main-menu {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  z-index: 22;
  background:
    radial-gradient(ellipse at 28% 42%, rgba(22, 34, 68, 0.28) 0%, rgba(9, 13, 24, 0.64) 62%, rgba(5, 8, 16, 0.86) 100%),
    linear-gradient(90deg, rgba(8, 12, 24, 0.42) 0%, rgba(8, 12, 24, 0.24) 48%, rgba(7, 11, 22, 0.72) 100%);
}

.conduit-main-motif {
  position: absolute;
  left: clamp(24px, 4.2vw, 76px);
  top: clamp(72px, 14vh, 148px);
  width: clamp(220px, 24vw, 350px);
  height: clamp(220px, 24vw, 350px);
  opacity: 0.62;
  pointer-events: none;
  filter: drop-shadow(0 0 16px rgba(72, 116, 198, 0.35));
}

.conduit-ase-motif-svg {
  width: 100%;
  height: 100%;
  display: block;
}

/* Upper-Right Slanted Circuit-Rail Menu Stack */
.conduit-rail-menu {
  position: absolute;
  right: 0;
  top: clamp(84px, 15vh, 146px);
  width: clamp(410px, 42vw, 620px);
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1.1vh, 12px);
  pointer-events: auto;
}

.conduit-rail-menu.pause-rails {
  top: clamp(138px, 24vh, 210px);
}

.conduit-rail-item {
  position: relative;
  appearance: none;
  border: none;
  background: transparent;
  padding: 0;
  margin: 0;
  width: 100%;
  height: clamp(48px, 6.8vh, 62px);
  cursor: pointer;
  color: var(--rail-text-idle);
  text-align: right;
  outline: none;
  display: block;
}

.conduit-rail-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.conduit-rail-hex {
  color: rgba(74, 118, 196, 0.42);
  transition: color 0.14s ease, opacity 0.14s ease;
}

.conduit-rail-line {
  stroke: var(--rail-line-idle);
  stroke-width: 1.35;
  transition: stroke 0.14s ease, stroke-width 0.14s ease, filter 0.14s ease;
}

.conduit-rail-label-wrap {
  position: absolute;
  right: 17.5%;
  bottom: 13px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  pointer-events: none;
}

.conduit-rail-label {
  font-size: clamp(18px, 1.85vw, 25px);
  font-weight: 500;
  letter-spacing: 0.07em;
  color: var(--rail-text-idle);
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
  transition: color 0.14s ease, text-shadow 0.14s ease, transform 0.14s ease;
}

.conduit-rail-pip {
  opacity: 0;
  transform: translateX(-6px) scale(0.8);
  transition: opacity 0.14s ease, transform 0.14s ease;
  filter: drop-shadow(0 0 6px rgba(210, 232, 255, 0.85));
}

.conduit-rail-item:hover .conduit-rail-label,
.conduit-rail-item.focused .conduit-rail-label {
  color: var(--rail-text-active);
  text-shadow: 0 0 14px rgba(175, 214, 255, 0.78), 0 2px 6px rgba(0, 0, 0, 0.95);
  transform: translateX(-3px);
}

.conduit-rail-item:hover .conduit-rail-line,
.conduit-rail-item.focused .conduit-rail-line {
  stroke: var(--rail-line-active);
  stroke-width: 1.9;
  filter: drop-shadow(0 0 6px rgba(190, 222, 255, 0.72));
}

.conduit-rail-item:hover .conduit-rail-hex,
.conduit-rail-item.focused .conduit-rail-hex {
  color: rgba(145, 195, 255, 0.72);
}

.conduit-rail-item:hover .conduit-rail-pip,
.conduit-rail-item.focused .conduit-rail-pip {
  opacity: 1;
  transform: translateX(0) scale(1);
}

/* Iconic Wordmark Placement (ref_05: lower-center-right) */
.conduit-wordmark-anchor {
  position: absolute;
  left: 33%;
  right: 8%;
  top: clamp(410px, 60vh, 660px);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}

.conduit-wordmark-svg {
  width: min(640px, 56vw);
  height: auto;
  display: block;
}

.conduit-wordmark-sub {
  margin-top: 2px;
  font-size: clamp(10px, 0.92vw, 12px);
  font-weight: 600;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: #93B2E2;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.95);
}

/* Single Clean Bottom-Left Context Line (ref_05) */
.conduit-context-line {
  position: absolute;
  left: clamp(36px, 5vw, 72px);
  bottom: clamp(28px, 5.2vh, 52px);
  max-width: 64vw;
  font-size: clamp(13px, 1.15vw, 16px);
  font-weight: 500;
  letter-spacing: 0.04em;
  color: #EBF3FF;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.96);
  pointer-events: none;
}

/* ============================================================================
   SUBMENU ARCHITECTURE (ref_02 Profile Select / ref_03 Metallic Tiles)
   Top-right header over full-width double hairline + white right bevel tab
   ============================================================================ */

.conduit-submenu-backdrop {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  z-index: 25;
  background:
    radial-gradient(ellipse at 50% 35%, rgba(18, 28, 54, 0.72) 0%, rgba(7, 11, 22, 0.88) 72%, rgba(4, 7, 15, 0.94) 100%),
    repeating-linear-gradient(
      30deg,
      rgba(80, 122, 198, 0.04) 0px,
      rgba(80, 122, 198, 0.04) 1px,
      transparent 1px,
      transparent 30px
    );
  backdrop-filter: blur(4px);
}

.conduit-page-header {
  position: absolute;
  top: clamp(18px, 3.2vh, 38px);
  left: clamp(32px, 4.5vw, 68px);
  right: clamp(32px, 4.5vw, 68px);
  pointer-events: none;
}

.conduit-page-title-row {
  display: flex;
  justify-content: flex-end;
  padding-right: clamp(46px, 6vw, 88px);
  margin-bottom: 4px;
}

.conduit-page-title {
  margin: 0;
  font-size: clamp(20px, 2.1vw, 30px);
  font-weight: 500;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: #F4F8FF;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9);
}

.conduit-header-rule {
  position: relative;
  height: 7px;
  border-top: 1.5px solid #5B79AD;
  border-bottom: 1px solid rgba(91, 121, 173, 0.45);
}

.conduit-header-tab {
  position: absolute;
  right: 0;
  top: -1px;
  width: clamp(58px, 6.4vw, 92px);
  height: 9px;
  background: #F4F8FF;
  clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
  box-shadow: 0 0 10px rgba(205, 228, 255, 0.7);
}

/* Chamfered Conduit Frame (ref_02 horizontal bar language) */
.conduit-dossier-stage {
  position: absolute;
  top: clamp(70px, 10.6vh, 114px);
  bottom: clamp(22px, 4vh, 52px);
  left: 50%;
  transform: translateX(-50%);
  width: min(960px, 88vw);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.conduit-chamfer-frame {
  position: relative;
  background: var(--panel-bg);
  border: 1.5px solid var(--panel-border);
  clip-path: polygon(0 0, calc(100% - 26px) 0, 100% 26px, 100% 100%, 26px 100%, 0 calc(100% - 26px));
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.65), inset 0 0 24px rgba(56, 86, 142, 0.14);
  padding: clamp(12px, 1.9vh, 22px) clamp(18px, 2.2vw, 28px);
  overflow-y: auto;
}

/* Signature metallic slate top-right wedge (ref_02) */
.conduit-chamfer-frame::after {
  content: '';
  position: absolute;
  top: -2px;
  right: -2px;
  width: 34px;
  height: 34px;
  background: linear-gradient(135deg, transparent 42%, var(--panel-wedge) 42%, var(--panel-wedge) 66%, transparent 66%);
  pointer-events: none;
}

/* Metallic Console Buttons (Steel-Blue & Warm Bronze from ref_03) */
.conduit-action-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: auto;
}

.conduit-metal-btn {
  appearance: none;
  cursor: pointer;
  pointer-events: auto;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 10px 24px;
  color: #F2F7FF;
  background: linear-gradient(180deg, #6E85AD 0%, #3E5278 52%, #2B3B58 100%);
  border: 1px solid #96AED6;
  clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
  transition: filter 0.12s ease, transform 0.12s ease, border-color 0.12s ease;
}

.conduit-metal-btn:hover,
.conduit-metal-btn:focus-visible {
  outline: none;
  filter: brightness(1.2);
  border-color: #FFFFFF;
  transform: translateY(-1px);
}

.conduit-metal-btn.bronze {
  background: linear-gradient(180deg, #D89F6A 0%, #B47944 52%, #7E4F2C 100%);
  border-color: #F0C69B;
  color: #FFFFFF;
}

/* ---------- Mission Briefing Dossier ---------- */

.conduit-briefing-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid rgba(98, 128, 182, 0.35);
}

.conduit-briefing-title {
  margin: 0;
  font-size: clamp(18px, 1.8vw, 24px);
  font-weight: 600;
  letter-spacing: 0.1em;
  color: #F4F8FF;
}

.conduit-briefing-meta {
  font-family: 'Consolas', 'Menlo', monospace;
  font-size: 11.5px;
  letter-spacing: 0.12em;
  color: #8CAAD8;
  margin-top: 3px;
}

.conduit-briefing-body {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.56;
  color: #DDE9FA;
}

.conduit-briefing-objectives {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.conduit-briefing-objectives li {
  padding: 8px 12px;
  background: rgba(16, 26, 46, 0.72);
  border-left: 3px solid var(--accent-bronze);
  font-size: 13px;
  color: #EAF2FF;
}

/* ---------- Settings Category Tabs & Rows (PC + Gamepad ONLY) ---------- */

.conduit-tabs-bar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.conduit-tab-btn {
  appearance: none;
  cursor: pointer;
  pointer-events: auto;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  padding: 9px 22px;
  color: #7E9FD6;
  background: rgba(8, 14, 26, 0.88);
  border: 1px solid #445B84;
  clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
  transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
}

.conduit-tab-btn:hover {
  color: #FFFFFF;
  border-color: #7EA0D6;
}

.conduit-tab-btn.active {
  color: #FFFFFF;
  background: linear-gradient(180deg, #7C94BC 0%, #3E5276 100%);
  border-color: #DCE8FF;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
}

.conduit-settings-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.conduit-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 6px 13px;
  background: rgba(12, 20, 36, 0.78);
  border: 1px solid rgba(82, 106, 148, 0.45);
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px));
}

.conduit-setting-row:hover {
  border-color: #88A8DF;
  background: rgba(24, 38, 66, 0.82);
}

.conduit-setting-name {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #EDF4FF;
}

.conduit-setting-desc {
  font-size: 10.5px;
  color: #84A0CC;
  margin-top: 1px;
}

.conduit-setting-ctrl {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 220px;
  justify-content: flex-end;
}

.conduit-slider {
  width: 152px;
  accent-color: #84A9E8;
  cursor: pointer;
}

.conduit-slider-val {
  font-family: 'Consolas', 'Menlo', monospace;
  font-size: 12px;
  font-weight: 700;
  min-width: 48px;
  text-align: right;
  color: #DCEBFF;
}

.conduit-seg-group {
  display: inline-flex;
  border: 1px solid #59729E;
  background: rgba(6, 10, 18, 0.92);
}

.conduit-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: #7D9DD2;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 5px 12px;
  cursor: pointer;
}

.conduit-seg-btn.active {
  background: linear-gradient(180deg, #869FC9 0%, #3E5278 100%);
  color: #FFFFFF;
}

/* Two-column Input Bindings inside SETTINGS > CONTROLS */
.conduit-bindings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 7px;
  padding-top: 8px;
  border-top: 1px solid rgba(92, 120, 170, 0.32);
}

.conduit-bindings-col {
  background: rgba(9, 15, 28, 0.82);
  border: 1px solid rgba(82, 106, 148, 0.42);
  padding: 8px 12px;
}

.conduit-bindings-title {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--accent-bronze);
  margin-bottom: 6px;
}

.conduit-bind-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3px 14px;
  font-size: 11px;
  line-height: 1.35;
}

.conduit-bind-row {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  color: #C8DAF5;
}

.conduit-bind-key {
  font-family: 'Consolas', 'Menlo', monospace;
  font-weight: 700;
  color: #FFFFFF;
}

/* ---------- Mission Completed / Failed Debrief (ref_07 Hex Grid) ---------- */

.conduit-debrief-overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  z-index: 28;
  background:
    radial-gradient(circle at 50% 42%, rgba(34, 50, 66, 0.88) 0%, rgba(16, 24, 34, 0.95) 100%),
    repeating-linear-gradient(
      30deg,
      rgba(90, 166, 198, 0.12) 0px,
      rgba(90, 166, 198, 0.12) 1px,
      transparent 1px,
      transparent 34px
    ),
    repeating-linear-gradient(
      150deg,
      rgba(90, 166, 198, 0.12) 0px,
      rgba(90, 166, 198, 0.12) 1px,
      transparent 1px,
      transparent 34px
    );
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.conduit-debrief-title {
  margin: 0;
  font-size: clamp(30px, 3.6vw, 48px);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #F4F9FF;
  text-shadow: 0 0 20px rgba(130, 200, 240, 0.5), 0 2px 6px rgba(0, 0, 0, 0.85);
}

.conduit-debrief-title.failed {
  border-bottom: 2px solid #E53935;
  padding-bottom: 6px;
}

.conduit-debrief-sub {
  margin: -10px 0 0;
  font-size: 13.5px;
  color: #C2D8EC;
  letter-spacing: 0.05em;
}

.conduit-debrief-stats {
  width: min(820px, 88vw);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.conduit-debrief-stat {
  background: rgba(8, 14, 24, 0.84);
  border: 1px solid #53729A;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  padding: 12px 10px;
  text-align: center;
}

.conduit-debrief-stat-label {
  display: block;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #8CB0D8;
  margin-bottom: 4px;
}

.conduit-debrief-stat-val {
  font-family: 'Consolas', 'Menlo', monospace;
  font-size: 22px;
  font-weight: 700;
  color: #FFFFFF;
}

.conduit-debrief-actions {
  display: flex;
  gap: 14px;
  margin-top: 8px;
}

/* ============================================================================
   1-TO-1 IN-GAME HUD (ref_08, ref_09, ref_10, ref_11, ref_12)
   ============================================================================ */

/* Low-HP red peripheral pulse (active only <30% HP) */
.conduit-lowhp-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  background: radial-gradient(
    ellipse at center,
    rgba(195, 16, 20, 0) 52%,
    rgba(205, 18, 22, 0.34) 82%,
    rgba(225, 14, 22, 0.72) 100%
  );
  transition: opacity 0.14s ease;
}

.conduit-lowhp-vignette.pulsing {
  animation: conduitPulseCritical 1.05s ease-in-out infinite;
}

/* Subtle ASE spectral tint */
.conduit-ase-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  opacity: 0;
  background: radial-gradient(
    ellipse at center,
    rgba(24, 156, 220, 0) 56%,
    rgba(22, 130, 210, 0.16) 85%,
    rgba(26, 172, 240, 0.34) 100%
  );
  transition: opacity 0.22s ease;
}

.conduit-hud.ase-active .conduit-ase-vignette {
  opacity: 1;
}

/* SCAR / Sniper Mil-Dot Scope Overlay (ref_11_hud_scar_scope.png) */
.conduit-scope-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  opacity: 0;
  background: radial-gradient(
    circle at center,
    rgba(0, 12, 20, 0) 27%,
    rgba(2, 8, 16, 0.56) 33%,
    rgba(1, 4, 10, 0.94) 41%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.12s ease;
}

.conduit-scope-overlay.active {
  opacity: 1;
}

.conduit-scope-overlay svg {
  width: min(74vh, 74vw);
  height: min(74vh, 74vw);
}

/* Shared 1-to-1 Conduit HUD Beveled Dark-Glass Capsule */
.conduit-hud-box {
  position: relative;
  background: var(--hud-frame-bg);
  border: 1.5px solid var(--hud-frame-stroke);
  clip-path: polygon(
    7px 0%,
    calc(100% - 7px) 0%,
    100% 7px,
    100% calc(100% - 7px),
    calc(100% - 7px) 100%,
    7px 100%,
    0% calc(100% - 7px),
    0% 7px
  );
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.55);
}

/* ---------- TOP-LEFT: Health Bar + Grenade Belt + Floating Event Feed ---------- */

.conduit-hud-tl {
  position: absolute;
  left: clamp(28px, 4.4vw, 64px);
  top: clamp(22px, 4.6vh, 42px);
  width: clamp(226px, 18.4vw, 276px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.conduit-hp-capsule {
  height: 24px;
  padding: 0 12px;
  display: flex;
  align-items: center;
}

.conduit-hp-track {
  width: 100%;
  height: 7px;
  background: rgba(90, 22, 22, 0.55);
  border-radius: 1px;
  overflow: hidden;
}

.conduit-hp-fill {
  height: 100%;
  width: 100%;
  background: linear-gradient(180deg, #8AFF90 0%, #5AFF63 45%, #1EBC36 100%);
  box-shadow: 0 0 8px rgba(90, 255, 99, 0.65);
  transition: width 0.1s ease-out, background 0.18s ease;
}

.conduit-hp-fill.warn {
  background: linear-gradient(180deg, #FFE07D 0%, #F5B82E 55%, #C98212 100%);
  box-shadow: 0 0 8px rgba(245, 184, 46, 0.65);
}

.conduit-hp-fill.critical {
  background: linear-gradient(180deg, #FF7878 0%, #FF2626 55%, #B81212 100%);
  box-shadow: 0 0 10px rgba(255, 38, 38, 0.85);
}

.conduit-grenade-capsule {
  height: 36px;
  display: flex;
  align-items: center;
  padding: 0 10px;
}

.conduit-grenade-active {
  width: 26%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1.5px solid rgba(235, 242, 250, 0.72);
  padding-right: 6px;
}

.conduit-grenade-reserve {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding-left: 10px;
}

.conduit-grenade-svg {
  width: 17px;
  height: 21px;
  color: #F4F9FF;
  transition: opacity 0.15s ease;
}

.conduit-grenade-svg.small {
  width: 14px;
  height: 17px;
}

.conduit-grenade-svg.empty {
  opacity: 0.18;
}

.conduit-event-feed {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.conduit-feed-line {
  font-size: clamp(12px, 1.05vw, 14px);
  font-weight: 500;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.96), 0 0 6px rgba(0, 0, 0, 0.85);
  animation: conduitFeedIn 0.18s ease-out;
  transition: opacity 0.35s ease;
}

.conduit-feed-line.objective { color: var(--hud-log-objective); }
.conduit-feed-line.checkpoint { color: var(--hud-log-checkpoint); }
.conduit-feed-line.pickup { color: #FFFFFF; }
.conduit-feed-line.alert { color: #FF5B5B; }

/* ---------- TOP-CENTER: Clean Minimalist Objective Strip (No Heavy Card) ---------- */

.conduit-hud-tc {
  position: absolute;
  top: clamp(20px, 4.2vh, 38px);
  left: 50%;
  transform: translateX(-50%);
  max-width: 44vw;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
  pointer-events: none;
}

.conduit-hud-zone {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #9BB8E4;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.95);
}

.conduit-hud-obj-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: clamp(12px, 1.05vw, 14px);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #FFFFFF;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.95);
}

.conduit-hud-obj-dist {
  font-family: 'Consolas', 'Menlo', monospace;
  color: #F5E842;
}

.conduit-hud-disks {
  font-family: 'Consolas', 'Menlo', monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #6CB4FF;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.95);
}

/* ---------- TOP-RIGHT: Active Weapon + 7-Seg LED + Docked Secondary Slot ---------- */

.conduit-hud-tr {
  position: absolute;
  right: clamp(28px, 4.4vw, 64px);
  top: clamp(22px, 4.6vh, 42px);
  width: clamp(188px, 15.2vw, 224px);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
}

.conduit-weapon-box {
  width: 100%;
  height: 74px;
  padding: 5px 12px 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.conduit-weapon-box.ase-mode {
  height: 48px;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
}

.conduit-weapon-sil {
  height: 32px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #FFFFFF;
}

.conduit-weapon-sil svg {
  height: 30px;
  width: auto;
  max-width: 132px;
}

.conduit-ammo-led-row {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
}

.conduit-led-slot {
  position: relative;
  font-family: 'Consolas', 'Menlo', 'Courier New', monospace;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
}

.conduit-led-ghost {
  color: rgba(255, 255, 255, 0.13);
}

.conduit-led-live {
  position: absolute;
  right: 0;
  top: 0;
  color: #FFFFFF;
}

.conduit-led-mag {
  font-size: 24px;
}

.conduit-led-mag.low .conduit-led-live {
  color: var(--hud-ammo-low);
  text-shadow: 0 0 8px rgba(245, 232, 66, 0.7);
}

.conduit-led-res-pill {
  padding: 2px 7px;
  border: 1px solid rgba(235, 242, 250, 0.65);
  transform: skewX(-14deg);
}

.conduit-led-res {
  font-size: 16px;
  transform: skewX(14deg);
}

.conduit-led-res .conduit-led-live {
  color: #D6E6FA;
}

.conduit-reload-hairline {
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: 2px;
  height: 2.5px;
  background: rgba(255, 255, 255, 0.14);
  opacity: 0;
  transition: opacity 0.1s ease;
}

.conduit-reload-hairline.active {
  opacity: 1;
}

.conduit-reload-hairline-fill {
  height: 100%;
  width: 0%;
  background: #82C8FF;
  box-shadow: 0 0 6px #82C8FF;
}

/* ASE mode charge track inside top-right capsule */
.conduit-ase-bar-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.conduit-ase-bar-label {
  font-family: 'Consolas', monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #82C8FF;
}

.conduit-ase-bar-track {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.conduit-ase-bar-fill {
  height: 100%;
  width: 100%;
  background: linear-gradient(90deg, #5298F0 0%, #94E2FF 100%);
}

/* Secondary Holstered Weapon Dock (ref_08, ref_09) */
.conduit-secondary-dock {
  width: 112px;
  height: 28px;
  padding: 3px 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.conduit-secondary-dock svg {
  height: 20px;
  width: auto;
  max-width: 88px;
  color: rgba(220, 232, 248, 0.56);
}

.conduit-reload-hint {
  font-family: 'Consolas', monospace;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--hud-ammo-low);
  text-shadow: 0 1px 4px #000;
  animation: conduitBlink 0.8s ease-in-out infinite;
}

/* ---------- CENTER: CoD/Conduit Reticle, Hitmarker, Damage Arcs, ASE, Chevrons ---------- */

.conduit-center-anchor {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 7;
  pointer-events: none;
}

.conduit-crosshair {
  position: relative;
  width: 84px;
  height: 84px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.08s linear;
}

.conduit-ch-ring {
  position: absolute;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid rgba(242, 248, 255, 0.82);
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.85);
}

.conduit-ch-tick {
  position: absolute;
  background: rgba(248, 252, 255, 0.94);
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.9);
}

.conduit-ch-tick.top { width: 1.5px; height: 7px; top: 50%; left: 50%; margin-left: -0.75px; }
.conduit-ch-tick.bottom { width: 1.5px; height: 7px; top: 50%; left: 50%; margin-left: -0.75px; }
.conduit-ch-tick.left { width: 7px; height: 1.5px; top: 50%; left: 50%; margin-top: -0.75px; }
.conduit-ch-tick.right { width: 7px; height: 1.5px; top: 50%; left: 50%; margin-top: -0.75px; }

/* Hitmarker X */
.conduit-hitmarker {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 30px;
  height: 30px;
  transform: translate(-50%, -50%) scale(0.82);
  opacity: 0;
  transition: opacity 0.07s ease, transform 0.07s ease;
}

.conduit-hitmarker.active {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1.0);
}

.conduit-hitmarker.headshot {
  transform: translate(-50%, -50%) scale(1.22);
}

.conduit-headshot-tag {
  position: absolute;
  left: 50%;
  top: calc(50% + 22px);
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #FFD65C;
  text-shadow: 0 1px 4px #000;
  opacity: 0;
  white-space: nowrap;
  transition: opacity 0.12s ease;
}

.conduit-headshot-tag.active {
  opacity: 1;
}

/* Directional Damage Arc Ring */
.conduit-damage-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 220px;
  height: 220px;
  transform: translate(-50%, -50%);
  z-index: 6;
  pointer-events: none;
}

.conduit-damage-arc {
  position: absolute;
  inset: 0;
}

/* Off-screen Amber Objective Chevrons (ref_11, ref_12) */
.conduit-edge-chevron {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  font-size: 28px;
  font-weight: 300;
  color: var(--hud-chevron-amber);
  text-shadow: 0 0 8px rgba(216, 138, 64, 0.7), 0 1px 4px #000;
  z-index: 6;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.16s ease;
}

.conduit-edge-chevron.left { left: 26px; }
.conduit-edge-chevron.right { right: 26px; }
.conduit-edge-chevron.visible { opacity: 0.92; }

/* ASE Center Scan Reticle */
.conduit-ase-reticle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 148px;
  height: 148px;
  transform: translate(-50%, -50%);
  display: none;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.conduit-ase-reticle.visible {
  display: flex;
}

.conduit-ase-label {
  position: absolute;
  top: calc(100% + 4px);
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 9px;
  background: rgba(8, 14, 24, 0.85);
  border: 1px solid rgba(114, 180, 255, 0.65);
  font-family: 'Consolas', monospace;
  font-size: 11px;
  letter-spacing: 0.1em;
  color: #D4ECFF;
  white-space: nowrap;
  text-transform: uppercase;
}

/* Context Interact Prompt (bottom 18%, floating clean text) */
.conduit-interact-prompt {
  position: absolute;
  bottom: 18%;
  left: 50%;
  transform: translateX(-50%);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #FFFFFF;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.95), 0 0 10px rgba(0, 0, 0, 0.85);
  z-index: 8;
  display: none;
}

.conduit-interact-prompt.visible {
  display: block;
}

/* ---------- BOTTOM-LEFT: Compact Threat Radar (116px) ---------- */

.conduit-radar-wrap {
  position: absolute;
  left: clamp(28px, 4.4vw, 64px);
  bottom: clamp(22px, 4.6vh, 42px);
  width: 116px;
  height: 116px;
  z-index: 6;
  border-radius: 50%;
  background: radial-gradient(circle at center, rgba(10, 16, 26, 0.72) 0%, rgba(6, 10, 18, 0.86) 100%);
  border: 1.5px solid rgba(215, 232, 250, 0.68);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.55);
}

.conduit-radar-canvas {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: block;
}

/* ---------- BOTTOM-CENTER: Clean Radio Comms Subtitle Bar ---------- */

.conduit-comms-wrap {
  position: absolute;
  bottom: clamp(22px, 4.6vh, 42px);
  left: 50%;
  transform: translateX(-50%);
  width: min(520px, 50vw);
  z-index: 7;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.conduit-comms-wrap.visible {
  opacity: 1;
}

.conduit-comms-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  background: rgba(8, 12, 20, 0.86);
  border: 1px solid rgba(114, 146, 198, 0.55);
  border-left: 3px solid #5B82C8;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.55);
}

.conduit-comms-box.urgent {
  border-color: rgba(245, 184, 46, 0.72);
  border-left-color: #F5B82E;
}

.conduit-comms-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.conduit-comms-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.conduit-comms-speaker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #7AA4E8;
}

.conduit-comms-waveform {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 12px;
}

.conduit-wave-bar {
  width: 2px;
  height: 3px;
  background: #6B97E0;
  transition: height 0.08s ease;
}

.conduit-comms-text {
  font-size: 13px;
  line-height: 1.35;
  color: #F0F6FF;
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
