# The Conduit (2009) | 1-to-1 Console-to-PC UI & Menu Blueprint

This blueprint documents the authentic retail **The Conduit (2009, High Voltage Software)** frontend menus, typography, slanted metallic geometry, All-Seeing Eye (ASE) visual motif, loading screen, pause/settings architecture, and in-game HUD, measured directly from captured 1280x720 Wii gameplay frames and adapted cleanly for a **PC-First (Keyboard + Mouse and Gamepad)** release.

## 1. Strict Phase 2 Compliance Rules

1. **Zero em-dashes anywhere** in HTML titles, menus, buttons, objectives, subtitles, or tooltips. Use clean separators (`|`, `:`, `/`, or simple line breaks).
2. **Zero bottom controls legend on the Main Menu.** All Keyboard/Mouse and Gamepad bindings live exclusively inside `SETTINGS > CONTROLS`.
3. **Zero Wii controls or Wii deadzone UI.** Remove all Wii Remote, Nunchuk, and bounding-box deadzone controls, icons, and settings. Show PC Mouse/Keyboard and standard Gamepad options only.
4. **Authentic Console Game Aesthetic (No Web Cards).** Every screen must use full-bleed framing, 45-degree chamfered metallic circuit lines, translucent hexagonal honeycomb fills, brushed steel-blue gradients, and dark nocturnal navy depth rather than rounded SaaS cards or browser borders.

---

## 2. Verified Reference Image Inventory (`research/ui-reference/`)

All frames captured at `1280x720` from `research/video/gameplay.mp4` (companion ROM UI captures live in `research/ui-reference/rom-ui/`):

| File | Timestamp | UI Surface Documented |
|---|---|---|
| `ref_01_title_screen.png` | `00:16.0` | Retail Title Screen: Giant engraved All-Seeing Eye seal, rotating blue technical reticle, `THE CONDUIT` metallic serif wordmark, subtle blue horizontal cipher band. |
| `ref_02_profile_select.png` | `00:21.0` | Submenu architecture: Top-right header + double hairline + white bevel tab, 45-degree chamfered dark-navy horizontal row bars, metallic slate top-right corner wedges, bronze pyramid icons, brushed steel active selection fill. |
| `ref_03_profile_keyboard.png` | `00:25.0` | Metallic brushed tile button shading (cool silver-blue default tiles `#6E85AD -> #35476B`, warm metallic bronze confirm button `#D49C6A -> #8A5834`). |
| `ref_04a_giant_eye_backdrop.png` | `00:28.5` | Full-frame deep sapphire-indigo engraved All-Seeing Eye / Eye of Providence medallion with radial sunburst rays. |
| `ref_05_main_menu.png` | `00:31.2` | Retail Main Menu: Upper-right slanted circuit-rail stack (`New Game`, `Mission Select`, `Multiplayer`, `Options`, `Extras`) with hex honeycomb strips, rotating ASE reticle on left, `THE CONDUIT` logo bottom-center-right, single clean bottom-left description line. |
| `ref_04_ase_eye_backdrop.png` | `00:30.5` | Main Menu hover state comparison showing bright white active rail + 3-pointed tri-star cursor (`Mission Select` active). |
| `ref_06_loading_screen.png` | `00:34.5` | Conspiracy dossier loading sequence (monochrome satellite/aerial surveillance photo + timestamped desk notes). |
| `ref_07_mission_completed.png` | `08:47.5` | Mission Completed screen: Cool slate-grey translucent hexagonal honeycomb grid with cyan-blue hex cell outlines and crisp white geometric header. |
| `ref_08_hud_pistol_combat.png` | `09:08.0` | In-game HUD default state (USP45 `6/126`, MP5 secondary, green health bar, grenade tray, top-left event feed). |
| `ref_09_hud_mp5_target_lock.png` | `10:52.0` | In-game HUD combat state (MP5KA4 firing bloom reticle, vertical green target health bar, white lock-on corner brackets, distance readout `29.97m`). |
| `ref_10_hud_low_hp_red.png` | `12:36.0` | Critical low health state (health bar turns bright red `<15%`, bottom-center swap prompt, target lock brackets). |
| `ref_11_hud_scar_scope.png` | `03:11.0` | SCAR ADS sniper scope overlay (blurred vignette periphery, crisp black mil-dot stadia lines, center box, left rangefinder arcs, off-screen amber `<` objective chevron). |
| `ref_12_hud_ase_mode.png` | `04:32.0` | ASE active HUD (top-right weapon box transforms into white Eye-inside-cogwheel icon + charge track). |
| `ref_13_hud_visor_zoom.png` | `13:23.0` | Visor tactical zoom mask (chamfered octagonal translucent blue-slate viewport border). |

---

## 3. Master Color Palette & Material Tokens

Directly sampled from `ref_01`, `ref_02`, `ref_03`, `ref_05`, `ref_07`, `ref_08`, and `ref_10`:

| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-conspiracy-deep` | `#090D18` | Base nocturnal navy vignette & shadow backdrop |
| `--bg-conspiracy-mid` | `#161E36` | Engraved All-Seeing Eye seal midtone (`ref_05`) |
| `--bg-reticle-blue` | `#4E74B8` | Rotating ASE technical radar rings & crosshair `+` ticks |
| `--rail-line-idle` | `#3B5585` | Inactive slanted menu circuit line (`1.2px`) |
| `--rail-line-active` | `#E8F0FF` | Active/focused slanted menu circuit line (`1.8px`, subtle glow) |
| `--rail-text-idle` | `#5B82C8` | Inactive menu item text (cool steel-periwinkle blue) |
| `--rail-text-active` | `#FFFFFF` | Active/hovered menu item text + soft `0 0 12px rgba(170,210,255,0.65)` |
| `--hex-fill-idle` | `rgba(45, 76, 134, 0.24)` | Subtle hex honeycomb strip along menu rails |
| `--hex-fill-active` | `rgba(110, 165, 245, 0.38)` | Brightened hex strip on hovered/active rail |
| `--panel-bg` | `rgba(7, 11, 20, 0.86)` | Chamfered submenu / settings / briefing container fill (`ref_02`) |
| `--panel-border` | `#526A94` | 1.5px crisp steel-blue bevel outline |
| `--panel-wedge` | `#6D82A8` | Thick 45-degree angled metallic corner bar on top-right of panels (`ref_02`) |
| `--accent-bronze` | `#C48952` | Metallic Illuminati pyramid icon & primary confirm CTA (`DEPLOY`, `APPLY`) |
| `--accent-bronze-dark` | `#7E4F2C` | Bottom stop of bronze gradient button (`ref_03`) |
| `--btn-steel-top` | `#8FA4C8` | Top stop of brushed metallic selected row / slider fill |
| `--btn-steel-bot` | `#3B4D6E` | Bottom stop of brushed metallic selected row / slider fill |
| `--hud-frame-bg` | `rgba(10, 14, 18, 0.76)` | In-game HUD beveled dark glass capsule background |
| `--hud-frame-stroke` | `rgba(235, 242, 250, 0.90)` | Crisp 1.5px white corner-bracket HUD outline |
| `--hud-hp-green` | `#5AFF63` | Healthy HP bar core (`#1EBC36` outer edge, `ref_08`) |
| `--hud-hp-amber` | `#F5B82E` | Mid/warning HP transition (`25%..45%`) |
| `--hud-hp-red` | `#FF2626` | Critical HP (`<25%`) & empty track tint `rgba(90, 22, 22, 0.55)` |
| `--hud-ammo-low` | `#F5E842` | 7-segment magazine digits when low/empty (`<=20%` mag) |
| `--hud-log-objective` | `#F5E842` | Top-left feed: `Objective Added` / `Objective Updated` / `Objective Completed` |
| `--hud-log-checkpoint` | `#6CB4FF` | Top-left feed: `Checkpoint Reached` |
| `--hud-chevron-amber` | `#D88A40` | Off-screen objective `<` / `>` screen-edge indicator |
| `--debrief-hex-bg` | `rgba(22, 32, 42, 0.90)` | Mission Completed / Failed backdrop with `#4A8AA8` hex strokes (`ref_07`) |

---

## 4. Typography & Iconic `THE CONDUIT` Wordmark

Zero external webfont URLs (instant offline/Cloudflare load):

- **Logo Wordmark (`THE CONDUIT`):** Render as a crisp inline **SVG** reproducing `ref_01_title_screen.png` & `ref_05_main_menu.png`:
  - Classical flared uppercase serif (`'Cinzel', 'Trajan Pro', 'Palatino Linotype', 'Georgia', serif`) with vertical brushed-silver linear gradient (`#FFFFFF` at 0%, `#BCC8DC` at 42%, `#7E8DA6` at 55%, `#E6EDF8` at 100%) and crisp black drop-shadow.
  - Small wide-tracked `T  H  E` centered above `O N D U I`, flanked left and right by thin `1.5px` silver horizontal lines.
  - Outer letters **`C`** and **`T`** scaled `1.32x` taller than inner `O N D U I`; thin silver horizontal rule underlines `O N D U I` between the `C` and `T`.
  - Signature translucent slate-blue **horizontal cipher band** (`height: 16px`, `#1A2B52` with faint double hairlines `#4B6DA8` and subtle micro alien ticks) slicing horizontally through the middle of the wordmark, extending `18%` past left and right edges.
  - Small `TM` superscript at top-right of `T`.
- **Console UI Font (Menus, Headers, Labels, HUD Feed):**
  - Stack: `'Eurostile', 'Microgramma D Extended', 'Bank Gothic', 'Orbitron', 'Segoe UI', 'Trebuchet MS', sans-serif`.
  - Characteristic styling: clean geometric proportions, `font-weight: 500..600`, `letter-spacing: 0.05em` (headers `0.08em`), mixed-case on menu rail (`New Campaign`, `Mission Briefing`, `Settings`) or crisp uppercase on section headers (`SETTINGS`, `PAUSED`, `MISSION COMPLETED`).
- **HUD Digital Ammo Counter (`MAG / RESERVE`):**
  - Styled monospace / 7-segment tabular numerals (`font-variant-numeric: tabular-nums; font-family: 'Consolas', 'Menlo', 'Courier New', monospace; font-weight: 700`) with faint dimmed ghost digits (`888` at `rgba(255,255,255,0.12)`) directly behind active digits (`032`) to reproduce the authentic Wii LED display (`ref_08`, `ref_09`).

---

## 5. Screen-by-Screen 1-to-1 Layout Blueprint

### 5.1 Main Menu (`ref_01_title_screen.png`, `ref_04a_giant_eye_backdrop.png`, `ref_05_main_menu.png`)

- **Background Composition:**
  - Full-bleed live 3D Reagan National Airport camera pan (slow cinematic orbit) tinted with a subtle nocturnal conspiracy radial vignette (`rgba(7, 11, 24, 0.58)` around edges, clearer through center-left) so the live 3D engine shines while preserving 1-to-1 Conduit atmosphere.
  - **Left Focal Motif (`x: 2%..28%`, `y: 16%..54%`):** Animated SVG **All-Seeing Eye + Technical Concentric Reticle** (`#5C82C4` at `0.55` opacity): two counter-rotating segmented blueprint arcs, radial tick marks, subtle engraved Eye of Providence iris in the center, and drifting faint hex-grid cells.
- **Upper-Right Slanted Circuit-Rail Menu (`x: 58%..100%`, `y: 15%..54%`):**
  - 3 or 4 clean right-aligned items (spaced `58px` vertically at 720p):
    1. `PLAY MISSION` *(or `CAMPAIGN`)*
    2. `MISSION BRIEFING`
    3. `SETTINGS`
  - **Exact SVG/CSS Rail Geometry per Item:**
    - Text right-aligned at `right: 9.5%`, sitting `6px` above the horizontal rail line.
    - Continuous polyline underline beneath each item: starts at `left: 0` of the rail container (`x = 58%`), runs right `14px`, jogs `6px` down at 45 degrees, runs straight across under the text to `x = 90.5%`, then **bends UP at 45 degrees** (`+36px` right, `-36px` up) and extends horizontally to the right viewport edge (`x = 100%`).
    - Directly above the horizontal segment sits a `34px`-tall **hexagonal honeycomb SVG strip** masked with a left-to-right alpha fade (`0%` at left to `100%` behind text).
    - Hover / Keyboard / Gamepad focus highlights the text to pure `#FFFFFF` with subtle outer glow, switches the polyline to bright metallic `#E8F0FF`, adds a small **3-pointed white Conduit cursor pip** beside the label, and plays a crisp metallic console tick SFX.
- **Logo Placement (`x: 34%..89%`, `y: 62%..80%`):**
  - Iconic metallic `THE CONDUIT` SVG wordmark positioned in the lower-center-right band, matching `ref_05_main_menu.png`.
  - Clean subtle mission subtitle directly beneath the horizontal rule: `MISSION 02 | CONTAGION | REAGAN NATIONAL AIRPORT` (`11px`, wide tracking `0.24em`, `#8BA8D6`, zero em-dashes).
- **Bottom-Left Context Description (`left: 5%`, `bottom: 6%`):**
  - Single crisp white sentence describing the currently highlighted menu item (e.g., `Deploy to Reagan National Airport and intercept Prometheus.`).
  - **CRITICAL:** NO keyboard/gamepad controls legend bar at the bottom of the Main Menu!

### 5.2 Loading Screen (`ref_06_loading_screen.png` + ASE Reticle)

- Full-screen nocturnal navy (`#080C17`) with subtle hexagonal honeycomb grid and animated rotating **All-Seeing Eye reticle** centered (`160px` diameter).
- Below reticle: crisp mission header (`MISSION 02: CONTAGION`) and location (`REAGAN NATIONAL AIRPORT | WASHINGTON, D.C.`).
- Sleek `420px x 6px` beveled metallic progress track with glowing cyan-silver fill (`#6FA8FF -> #FFFFFF`), live percentage (`0%..100%`), and asset stage text (`Loading 3D environments...`, `Compiling PBR materials...`).

### 5.3 Mission Briefing Overlay (`ref_02_profile_select.png` Aesthetic)

- **Top-Right Header:** `MISSION BRIEFING` sitting on full-width double hairline with right-aligned white angled bevel tab (`ref_02`).
- **Central Chamfered Dossier Frame (`width: 72%`, max `920px`, centered):**
  - Dark navy fill `rgba(7, 11, 20, 0.88)`, 45-degree clipped bottom-left & top-right corners, `#526A94` border, thick `#6D82A8` top-right bevel wedge, faint hex pattern across bottom edge.
  - Left accent: metallic **bronze Illuminati triangle emblem (`#C48952`)** + `AGENT: MICHAEL FORD | HANDLER: JOHN ADAMS | STATUS: ACTIVE`.
  - Concise intelligence summary (zero em-dashes) + 3 clean mission objectives list.
- **Action Row (Bottom-Right of frame):** Slanted metallic buttons `BACK` (steel-blue) and `DEPLOY` (warm metallic bronze `#C48952 -> #7E4F2C`, matching `ref_03` confirm tile).

### 5.4 Pause Menu

- Live 3D viewport darkened (`rgba(6, 10, 18, 0.68)`) with subtle `backdrop-filter: blur(4px)` and faint blue hex grid overlay.
- **Top-Right Header:** `PAUSED` over the signature full-width Conduit double hairline + white right bevel tab.
- **Right-Aligned Slanted Circuit-Rail Stack (`x: 58%..100%`, `y: 26%..66%`):**
  1. `RESUME`
  2. `RESTART CHECKPOINT`
  3. `SETTINGS`
  4. `QUIT TO MENU`
- Bottom-left single-line description of focused option; full `ESC` / `Start` toggle + arrow keys / gamepad D-pad navigation.

### 5.5 Settings Menu (`PC Keyboard/Mouse + Gamepad ONLY`)

Styled directly from `ref_02_profile_select.png` & `ref_03_profile_keyboard.png`:

- **Top-Right Header:** `SETTINGS` on Conduit double hairline + white bevel tab.
- **Horizontal Chamfered Category Tabs (4 tabs, top-left aligned below header):**
  - `CONTROLS` | `DISPLAY` | `AUDIO` | `GAMEPLAY`
  - Inactive tab: dark navy chamfered bar + `#5B82C8` label; Active tab: brushed steel-blue gradient (`#7A90B8 -> #3C4F72`) + `#FFFFFF` text + crisp white top hairline.
- **Tab Contents (Zero Wii Deadzone Settings Anywhere):**
  - **`CONTROLS` Tab:**
    - Sliders/toggles in chamfered rows:
      - `Mouse Sensitivity` (`0.2 .. 3.0`, default `1.0`)
      - `ADS Sensitivity Scale` (`0.25 .. 1.0`, default `0.55`)
      - `Invert Y Axis` (`OFF / ON`)
      - `Gamepad Sensitivity` (`0.4 .. 3.0`, default `1.3`)
      - `Gamepad Stick Deadzone` (`0.05 .. 0.30`, default `0.14`)
    - Clean two-column **Input Bindings Reference** inside the lower half of the `CONTROLS` tab:
      - **Keyboard & Mouse:** `WASD` Move | `Shift` Tactical Sprint | `C / Ctrl` Crouch & Slide | `Space` Jump | `LMB` Fire / ASE Scan | `RMB` Aim Down Sights | `R` Reload | `V / F` Melee | `G` Frag Grenade | `E / Tab` All-Seeing Eye | `1-4 / Wheel / Q` Switch Weapon | `ESC` Pause.
      - **Gamepad / Controller:** `Left Stick` Move | `Right Stick` Look | `L3` Sprint | `B / R3` Crouch | `A` Jump | `RT` Fire | `LT` Aim Down Sights | `X` Reload | `RB` Grenade | `Y / LB` Swap Weapon | `D-Pad Up` ASE | `Start` Pause.
  - **`DISPLAY` Tab:**
    - `Field of View` (`65 .. 95`, default `75`)
    - `Graphics Quality` (`LOW / MEDIUM / HIGH`)
    - `Bloom` (`ON / OFF`)
    - `Ambient Occlusion (SSAO)` (`ON / OFF`)
    - `Subtitles` (`ON / OFF`)
  - **`AUDIO` Tab:**
    - `Master Volume` (`0% .. 100%`)
    - `SFX Volume` (`0% .. 100%`)
    - `Music Volume` (`0% .. 100%`)
  - **`GAMEPLAY` Tab:**
    - `Health Regeneration` (`OFF` default authentic Mission 2 medkits / `ON` optional regen)
- **Bottom-Right Confirm Row:** `RESET DEFAULTS` (steel) and `APPLY & BACK` (metallic bronze `#C48952 -> #7E4F2C`).

---

## 6. In-Game HUD 1-to-1 Pixel Specification (Base `1280x720`, Scales Proportionally)

Measured directly from `ref_08_hud_pistol_combat.png`, `ref_09_hud_mp5_target_lock.png`, `ref_10_hud_low_hp_red.png`, `ref_11_hud_scar_scope.png`, `ref_12_hud_ase_mode.png`:

### 6.1 Top-Left Cluster (`left: 4.5%` / `58px`, `top: 5%` / `36px`)

1. **Health Bar Capsule (`width: 236px` / `18.4%`, `height: 24px`):**
   - Chamfered dark glass polygon (`clip-path` cutting 6px diagonal notches on outer corners) with crisp white corner brackets (`1.5px`) and dark translucent fill `rgba(10, 14, 18, 0.78)`.
   - Inner bar (`height: 7px`, `margin: 0 14px`): vivid `#5AFF63` emerald fill (drains right-to-left exposing dark crimson empty track `rgba(90, 22, 22, 0.55)`). Transitions to `#F5B82E` below `45%` and pulsing `#FF2626` below `25%` (`ref_10`).
   - Low-HP screen vignette: subtle crimson peripheral pulse only when HP `< 30%`.
2. **Grenade Belt Capsule (`width: 236px`, `height: 36px`, `4px` directly below Health):**
   - Matching chamfered dark glass frame with white corner brackets, divided vertically at `26%` width by an angled separator line:
     - **Left cell:** crisp white active Frag Grenade silhouette (`opacity: 1`).
     - **Right cell:** 4 compact reserve Frag icons (`max 5 total = 1 active + 4 reserve`, filled icons `opacity: 0.9`, empty slots `opacity: 0.18`).
3. **Conduit Event Feed (`top: +12px` below Grenade Belt, left-aligned, max 4 lines):**
   - Zero background box (floating text with subtle `0 1px 4px #000` legibility shadow).
   - Yellow `#F5E842` for `Objective Added` / `Objective Updated` / `Objective Completed`; Light Blue `#6CB4FF` for `Checkpoint Reached`; Pure White `#FFFFFF` for pickup/ammo/health lines (`Picked up ammo for MP5KA4.`, `Human weapons restocked.`). Auto-fades after `4.5s`.

### 6.2 Top-Right Cluster (`right: 4.5%` / `58px`, `top: 5%` / `36px`)

1. **Active Weapon & 7-Segment Ammo Capsule (`width: 192px` / `15.0%`, `height: 74px`):**
   - Matching chamfered dark glass polygon with crisp white tech-corner outline (`ref_08`, `ref_09`).
   - **Upper Half (`height: 36px`):** Crisp pure-white SVG side-profile weapon silhouette (`USP45`, `MP5KA4`, `SCAR`, `SPAS-12`, `Sniper`, `Deatomizer`).
   - **Lower Half (`height: 30px`):** Digital 7-segment LED readout `MAG / RESERVE` (e.g., `032 / 224`) with dimmed `888` ghost segments behind numbers and angled `/` divider. Magazine digits switch to bright yellow `#F5E842` when mag `<= 20%` or `0` (`ref_09` low-ammo behavior).
   - **Reload Progress Hairline:** Thin `2px` cyan-white sweep along bottom inner edge during multi-stage reload.
2. **Secondary Holstered Weapon Dock (`width: 112px`, `height: 28px`, docked right-aligned `3px` below active box):**
   - Smaller chamfered dark box displaying dimmed silver-grey (`opacity: 0.55`) silhouette of the holstered secondary weapon (`ref_08`, `ref_09`).
3. **ASE Scanner Mode Override (`ref_12_hud_ase_mode.png`):**
   - When All-Seeing Eye is equipped, top-right swaps cleanly into a single `192px x 46px` beveled capsule displaying the crisp white **All-Seeing Eye inside a cogwheel** emblem on the left and a live cyan-amber segmented scan charge bar on the right.

### 6.3 Top-Center Objective Strip (`top: 4.5%`, centered)

- Ultra-clean minimalist text line (NO heavy boxed web card!):
  - Small uppercase zone tag (`REAGAN NATIONAL AIRPORT | MAIN CONCOURSE`, `10px`, `#8CAAD6`, `letter-spacing: 0.16em`).
  - Concise active objective + live distance (`SECURE THE MAIN CONCOURSE  |  42m`, `13px`, `#FFFFFF`, crisp drop shadow) + subtle Trust Disk counter (`DISKS 1/3` only when ASE active or updated).

### 6.4 Center Viewport Combat Feedback (Call of Duty + The Conduit Fusion)

- **Hipfire Dynamic Crosshair (`adsProgress === 0`):**
  - Authentic Conduit thin white open circle (`18px` base diameter) with 4 crisp outer cardinal ticks (`6px` long, `1.5px` stroke).
  - Expands cleanly with movement/recoil spread (`ref_09`), turns vivid red `#FF2E2E` when over an enemy hitbox (`ref_08`), and **smoothly fades completely to `opacity: 0` when `adsProgress > 0.35`** so true 3D iron sights / holographic optics remain unobstructed!
- **SCAR / Sniper ADS Scope Overlay (`ref_11_hud_scar_scope.png`):**
  - Activates when `adsProgress > 0.75` on scoped weapons (`scar`, `sniper`): radial blurred outer periphery + sharp black mil-dot sniper crosshair with central `108px` box, vertical/horizontal stadia ticks, and concentric curved rangefinder arcs on the left.
- **Hitmarkers & Headshot Feedback:** Crisp angled white `X` hitmarker ticks (`80ms`) on body hit; double golden-red `X` (`120ms`) on headshot kill.
- **Target Lock / Health Indicator (`ref_09`, `ref_10`):** When aiming directly at a live enemy, subtle thin vertical green health sliver + distance in meters (`17.2m`) without obstructing iron sights.
- **Directional Damage Arc:** Curved translucent crimson arc (`#FF2424`) around a `110px` radius centered on screen pointing toward incoming attacker azimuth, fading over `0.65s`.
- **3D Objective Waypoint & Edge Chevrons:** Translucent white 4-chevron diamond marker projected at the active objective position with distance in meters (`47m`) below; when off-screen, displays a clean amber `<` or `>` chevron (`#D88A40`) at the left/right screen edge (`ref_11`, `ref_12`).
- **ASE Scan Ring:** Centered circular holographic scan reticle with radial fill arc (`0%..100%`) and target label (`TRUST DATA DISK`, `SECURITY NODE`) when locking onto a scannable target.
- **Context Prompt (`bottom: 18%`, centered):** Floating white text with clean keycap badge (`[E] RESTOCK AMMO`, `[F] SWAP FOR SCAR`).

### 6.5 Bottom-Left Compact Threat Radar & Bottom-Center Radio Comms

- **Compact Threat Radar (`left: 4.5%`, `bottom: 5%`, `116px` diameter):**
  - Styled to match the top-left/top-right HUD glass language: dark translucent circle (`rgba(8, 12, 20, 0.72)`), faint hex/concentric range rings (`rgba(90, 130, 200, 0.28)`), subtle white corner bracket ticks, player forward wedge, enemy blips (`#FF3B3B`), objective diamond (`#F5E842`), explosive canisters (`#FF8A2B`), and ASE signatures (`#48F0FF`).
- **Radio Comms Subtitle Bar (`bottom: 5%`, centered, max-width `520px`):**
  - Appears ONLY while a radio transmission or PA announcement is active (`opacity` fade `0.2s`), leaving zero clutter during quiet combat.
  - Chamfered dark navy bar (`rgba(8, 12, 20, 0.84)`) with thin left steel-blue accent bar (`#5B82C8` for John Adams, `#5AFF63` for Michael Ford, `#F5B82E` for Security PA), crisp speaker badge + 10-bar animated audio waveform + clean subtitle text (zero em-dashes).

### 6.6 Mission Completed & Game Over Debrief (`ref_07_mission_completed.png`)

- Full-screen translucent cool slate-navy hexagonal honeycomb mesh overlay (`#1A2632` at `0.90` alpha, `#4C829E` hex cell strokes).
- Centered angular uppercase title: `MISSION COMPLETED` (silver-white with cyan glow) or `MISSION FAILED` (silver-white with crimson underline).
- Single sleek chamfered stats strip (inspired by `ref_02`): `TIME`, `ELIMINATIONS`, `HEADSHOTS`, `ACCURACY`, `TRUST DISKS`.
- Right-aligned slanted Conduit action rail (`PLAY AGAIN`, `RELOAD CHECKPOINT`, `MAIN MENU`).
