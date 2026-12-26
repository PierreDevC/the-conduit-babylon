# *The Conduit* (Reagan National Airport — Mission 2: *Contagion*) — Research Verification & Unified Source-of-Truth Audit Report

**Auditor:** `@research-verifier`
**Status:** **PASS — ALL RESEARCH STREAMS VERIFIED & RECONCILED**
**Audited Deliverables:**
- Video Analysis (`@video-analyst`, #26 & #28): [level-breakdown.md](file:///Volumes/crucial/TheConduit/research/video/level-breakdown.md) + 65 keyframes in `research/video/frames/` + [gameplay.en.vtt](file:///Volumes/crucial/TheConduit/research/video/gameplay.en.vtt)
- Gameplay & Physics Spec (`@lore-mechanics`, #20): [game-design-spec.md](file:///Volumes/crucial/TheConduit/research/spec/game-design-spec.md) + [physics-tuning.json](file:///Volumes/crucial/TheConduit/research/spec/physics-tuning.json)
- Wii ROM Extraction & Manifest (`@rom-analyst`, #31): [rom-manifest.md](file:///Volumes/crucial/TheConduit/research/rom/rom-manifest.md) + [disc-filelist.txt](file:///Volumes/crucial/TheConduit/research/rom/disc-filelist.txt) + [unpack_quantum3.py](file:///Volumes/crucial/TheConduit/research/rom/unpack_quantum3.py) + 59 local extracted files in `public/assets/extracted/`

---

## 1. Automated & Visual Verification Summary

| Check | Result | Verification Details |
| --- | --- | --- |
| **JSON Validity (All 6 JSON files)** | **PASS** | `physics-tuning.json`, `audio-manifest.json` (49 entries), `cdgame-config.json` (2 sections), `levels-catalog.json` (141 zones), `ui-strings.json` (39 keys), `mission2-dialogue.json` (75 keys) all parsed cleanly via Python `json.load`. |
| **Video Frame Integrity** | **PASS** | All 65 extracted 720p PNG keyframes exist in `research/video/frames/`; 60/60 full-filename citations and 53/53 short-prefix citations in `level-breakdown.md` resolve with **0 missing files**. |
| **Visual Frame Audit** | **PASS** | Visually audited 17 high/medium-res frames (`30`, `31`, `32`, `33`, `34b`, `35b`, `41`, `42`, `43`, `45`, `49`, `53`, `54`, `14`, `16`, `19b`, `23b`) + decoded TPL textures (`savebanner.png`, `saveicon_0.png`). |
| **Extracted Audio Integrity** | **PASS** | 49/49 MP3 files referenced in `public/assets/extracted/audio/audio-manifest.json` exist on disk and match exact manifest byte sizes (`0` missing, `0` size mismatches; 4.3 MB total across 59 files). |
| **Gitignore & Copyright Hygiene** | **PASS** | Verified via `git status --untracked-files=all research/` and `.gitignore`: all `.gcz`, `.iso`, `.mp4`, `extracted_disc/`, `research/video/frames/`, `research/video/sheets/`, and `public/assets/extracted/` are strictly ignored. Only clean text/JSON/Python docs are trackable. |
| **TypeScript Contract Alignment** | **PASS** | Cross-checked against [src/core/types.ts](file:///Volumes/crucial/TheConduit/src/core/types.ts): all `WeaponId`, `EnemyArchetype`, `EnemyAIState`, `AudioEventId`, `VfxEventType`, `AseTargetKind`, and `DEFAULT_SETTINGS` constants align (see Section 3.2 for exact JSON-to-TS key mapping). |

---

## 2. Discrepancies Caught & Reconciled

1. **USP45 Magazine & Reserve Capacity — RESOLVED (#27 → #28):**
   - *Initial mismatch:* `level-breakdown.md` listed `12 / 120` while `physics-tuning.json` listed `18 / 126`.
   - *Empirical proof:* Frame `32_09m10s` shows `6 / 126` and `33_09m20s` shows `13 / 108` (`13 > 12`, `126 - 18 = 108`).
   - *Resolution:* `@video-analyst` updated `level-breakdown.md` to **`18 / 126`** (`7` spare mags). Both documents now agree 100%.
2. **MP5KA4 Starting Loadout & M2-1 Metal Detector — RESOLVED (#27 → #28):**
   - *Initial mismatch:* `level-breakdown.md` initially stated MP5KA4 was unlocked in M2-2, whereas `32_09m10s` and `33_09m20s` show MP5KA4 already holstered in the secondary slot from the start of Room M2-1 (plus a walk-through metal detector arch under the red beacon exiting M2-1).
   - *Resolution:* `@video-analyst` updated Section 2 and Section 5 (M2-E2) to match both the frames and `game-design-spec.md`.
3. **Max Frag Grenades — RESOLVED (#27 → #28):**
   - *Initial mismatch:* `level-breakdown.md` listed `5–6` / `Up to 6`, whereas `49_16m17s` (`"Grenade stock currently at maximum."`) shows `1` active + `4` reserve icons = **`5` max grenades**.
   - *Resolution:* `@video-analyst` updated Sections 3 & 4 to **`5` max Frags**, matching `physics-tuning.json` (`maxGrenades: 5`). Note: Mission 2 starts with `2` Frags in the video (`32_09m10s`) and `3` Frags in `physics-tuning.json` (`startingGrenades: 3` is approved for smoother single-level pacing).
4. **Radio Line Attribution (`09:06`) — RECONCILED VIA ROM SCRIPT:**
   - `game-design-spec.md` Beat 1 paraphrased `"Your men are firing on me!"` to Michael Ford; `level-breakdown.md` transcribed `"Our men are firing on you!"` to John Adams.
   - **Verbatim ROM Ground Truth** (`public/assets/extracted/text/mission2-dialogue.json`, `2Contagion-VO-28`): **John Adams** speaks `"My men are firing on you?! What the hell is going on here?"`, immediately followed by `2Contagion-VO-18`: `"If these men are attacking you, they must be working for Prometheus, and you'll have to eliminate them."`
5. **HUD Bracket & Health Bar Visual Styling — RECONCILED VIA KEYFRAMES:**
   - `game-design-spec.md` Sec. 11 describes curved cyan/slate brackets and green→amber→red HP bar; actual Wii frames (`04_00m56s`, `32_09m10s`, `45_12m36s`, `49_16m17s`) feature **chamfered dark slate translucent frames with crisp thin white tech-corner brackets**, emerald-green HP bar shifting red below ~15%, **7-segment digital `MAG / RESERVE`** (yellow on low/empty mag), holstered secondary weapon silhouette, and no native minimap. Combining authentic white/cyan Conduit framing with our tactical corner radar and bottom comms bar gives the sharpest web presentation.

---

## 3. Unified Source of Truth for Implementation Teams

### 3.1 Canonical Level & Zone Mapping (`@level-builder`, `@assets-vfx`, `@enemies-mission`)

Maps the authentic Reagan National Airport & D.C. Metro setpieces from the video (`level-breakdown.md`) and Wii ROM (`02_01..10`) onto the `src/core/types.ts` mission zones (`game-design-spec.md` Sec. 10):

| Canonical `zoneId` | Video / ROM Reference | Key Visual Landmarks & Cover | Lighting & Palette |
| --- | --- | --- | --- |
| `briefing_room` | M2-1 Arrival Lobby (`30_08m56s`, `32_09m10s`, `02_01`) | Symmetrical Check-In Departures/Arrivals counters, hanging Flight Monitors, `berconi&escher` Lincoln & `BOULEVARD 7` backlit kiosks, `Aero-Evac Inc.` / `276th MP Battalion` banners, hidden **Trust Data Disk #1** (ASE). | Cool slate terrazzo `#3D464E`, warm skylight bays `#E8DFC0`, cyan kiosk glow `#1E90FF`. |
| `security_checkpoint` | M2-1 Exit Arch / M2-2 Corridor / M2-7 Arches (`33_09m20s`, `34b_09m40s`, `53_17m29s`, `02_03`) | Walk-through **metal detector arches** (red beacon + alarm trigger), X-ray baggage belts, `MISSING PERSON` wall flyers, red wheeled explosive O₂ canister. | Dim charcoal walls `#2B3033`, pulsing red alarm strobe `#FF2A2A`. |
| `ticket_hall` | M2-3 Curved Checkerboard Concourse & M2-4 DHS Hall (`35b_09m54s`, `38b_10m14s`, `02_02`/`02_04`) | Glossy **diagonal black-and-white checkered floor** (`#1A1E22`/`#D8DCE0`), curved sunset tarmac windows, DHS 5-tier Threat Advisory wall, 12-screen Flight Monitor bank, yellow-striped **Ammo Supply Crate** + `health_large`. | Warm golden-hour sunset spill `#E8B85C` vs cool shadow `#364B57`, neon green/yellow flight boards. |
| `main_concourse` | M2-5 Reagan National Hall (`36_10m25s`–`49_16m17s`, `02_05`–`02_07`) | Two-story vaulted arena (`~15m` trusses), **giant hanging American Flags**, dual **5.2m upper sniper mezzanines**, central circular red/white/blue floor emblem, **WTI Airlines baggage tug**, gate benches (`GATE 16/2/3`), Courtesy Telephones, 3× O₂ canisters, rappel skylight, hidden **Trust Data Disk #2** (ASE). | Cool ambient `#2B3540`, golden clerestory `#E8C67A`, red gate LEDs `#FF2020`, cyan trooper visors `#38FFE8`. |
| `escalator_corridor` | M2-7 Exit Descent (`53_17m29s`, `54_17m33s`, `02_08`) | Overhead `Escalators / Security / [M] Metro Station` signage, smooth anti-snag ramp colliders (`<= 35°`), lower landing flanked by 2× chain-reactive O₂ canisters. | Emerald-tinted utility fluorescent haze `#38E89A` transitioning underground. |
| `metro_station` | M1-6 Union Station Red Line (`23b_05m55s`, `24_06m03s`, `02_09`) | Iconic **Harry Weese brutalist waffle-coffered arched concrete vault** (`#5E5C57`), **terracotta hex platform tiles** (`#7A462B`), granite curb with flush amber warning lights (`#FFDC7A`), black vertical `Red Line / Union Station` Metro pylon, hidden **Trust Data Disk #3** (ASE). | Indirect warm concrete uplighting + amber curb markers + dark recessed track bed. |
| `metro_train` | M1-3 Walk-Through Metro Car (`13_02m56s`, `14_03m01s`, `02_10`) | Brushed silver exterior (`#B8BEC4`) + wide burgundy stripe (`#6E2428`), cream interior (`#D4CBB8`) with ochre (`#B88A1E`) & burgundy (`#9E1F28`) vinyl seats, `DO NOT CROSS` steel end-door, boarding trigger → TPC overload blast climax & Victory screen. | Warm fluorescent cabin strips → orange spark overload → blinding whiteout flash. |

### 3.2 Physics, Weapons & TypeScript Mapping (`@player-weapons`, `@enemies-mission`, `@architect`)

All concrete constants live in [physics-tuning.json](file:///Volumes/crucial/TheConduit/research/spec/physics-tuning.json) (`schemaVersion: "1.0.0"`). Implementers should apply these exact key mappings to [src/core/types.ts](file:///Volumes/crucial/TheConduit/src/core/types.ts):

- **Player Physics:** `walkSpeed: 5.2`, `sprintSpeed: 7.8`, `crouchSpeed: 2.6`, `jumpVelocity: 5.6`, `gravity: -18.0`, `playerEyeHeight: 1.68` (`crouch: 1.02`), `playerRadius: 0.42`, `maxSlopeAngleDeg: 45`, `downhillStickVelocity: -4.0` (escalator anti-bounce).
- **Aiming (`DEFAULT_SETTINGS` matches 1:1):** PC mouse-look (`0.0022 rad/px`, `±85°` pitch clamp, `350 px` spike sanitizer) + live-toggleable **Wii Bounding-Box Deadzone** (`deadzoneWidth: 0.34`, `deadzoneHeight: 0.28`, `wiiTurnSpeed: 2.6 rad/s`, off-center `scene.createPickingRay`).
- **Weapon Stats (`physics-tuning.json` → `WeaponDef`):**
  - Map `reloadSec` → `reloadSeconds`.
  - Starting loadout: **`usp45`** (`18/90`, max `126`, semi, `28` dmg, `2.0x` HS) + **`mp5`** (`32/128`, max `224`, auto `750` RPM, `17` dmg) + `3` Frag Grenades (max `5`) + **`ase`** (`E`/`Tab`).
  - Pickups: **`scar`** (`36/108`, max `252`, 3-rd burst + `32°` ADS scope, `24` dmg, `2.2x` HS), **`shotgun`** (`8/24`, max `56`, `16×8` pellets), **`sniper`** (`6/18`, max `36`, `85` dmg, `2.5x` HS, `22°` scope), **`deatomizer`** (`18/54`, max `90`, `65 m/s` plasma).
  - **Slot Disambiguation Note:** `physics-tuning.json` assigns `slot: 4` to `shotgun`, `sniper`, and `deatomizer` (representing a single special-weapon slot). If `@player-weapons` allows carrying more than one special weapon simultaneously, bind keys `4`/`5`/`6` (or cycle slot 4) cleanly so weapons never shadow each other, keeping `E`/`Tab` dedicated to `ase`.
- **Health & Hazards:** Authentic Mission 2 **medkit-only default** (`healthRegen: false`; `health_small: +25`, `health_large: +50`, full-HP no-consume guard, low-HP `<45` drop boost `0.65`) with optional Settings toggle (`healthRegen: true` → `5.0 s` delay, `14 HP/s`). Explosive O₂ canisters: `35` HP, `<=15` HP triggers `0.35 s` hiss/spark cook-off, `6.0 m` blast, `180` enemy dmg (`0.55x` player), `0.18 s` chain-reaction stagger.
- **Enemy AI (`physics-tuning.json` → `EnemyConfig`):**
  - Map `hp` → `maxHp`, `speed` → `moveSpeed`, `headshotMult` → `headshotMultiplier`, and `trust_heavy.dropChances.weapon_scar` → `{ type: 'weapon', weaponId: 'scar', chance: 1.0, amount: 1 }`.
  - Max `3` concurrent shooters (`maxConcurrentShooters: 3`), `+0.10 rad` first-shot grace, `0.85 s` laser telegraph for `balcony_sniper`, `5.5 m/s` vertical descent for `rappel_commando`, and `10 s` stuck-enemy teleport anti-softlock failsafe.

### 3.3 Verbatim Mission 2 Objectives & Radio Comms (`@enemies-mission`, `@hud-audio`)

Verified from `public/assets/extracted/text/mission2-dialogue.json` (ROM) & `gameplay.en.vtt`:
- **Canonical Objectives:**
  1. `Apprehend Prometheus and recover the prototype.` (`2Contagion-Objectives-9`)
  2. `Proceed through the airport and capture Prometheus.` (`2Contagion-Objectives-8`)
  3. `Follow Prometheus to the subway terminal under the airport.` (`2Contagion-Objectives-2`)
  4. `Advance through the subway cars.` (`2Contagion-Objectives-5`)
- **Key Verbatim Radio Lines:**
  - Intro: **John Adams:** *"Remember, everything you see and hear will be relayed to us via the Visor we provided you."* → **Michael Ford:** *"Hold on a minute, you still haven't explained what's going on here."* → **John Adams:** *"I don't know, Mr. Ford, something's wrong. I can't get in contact with my other agents. Be careful!"*
  - First Ambush: **John Adams:** *"My men are firing on you?! What the hell is going on here? If these men are attacking you, they must be working for Prometheus, and you'll have to eliminate them."*
  - Ticket Hall: **John Adams:** *"Somehow, Prometheus has turned our own men against us. I don't like this anymore than you do, Mr. Ford, but you'll have to defend yourself if you're going to catch up with Prometheus."*
  - Concourse Clear: **John Adams:** *"Keep going, Prometheus is heading for the subway terminal under the airport!"*
  - Metro Platform: **John Adams:** *"Prometheus and his men are on the subway! You have to get onboard that train!"*
  - Mission Complete: **John Adams:** *"Good work, Mr. Ford. Unfortunately, Prometheus himself was not on board that train. He was relying on his men to complete this operation."* / *"That's the ASE. The experimental prototype Prometheus stole from our research facility. Keep it safe, I'll need you to deliver that to me soon."*

### 3.4 Asset Sourcing & Deployment Policy (`@assets-vfx`, `@hud-audio`, `@devops-deployer`)

- **Default / Production Build (GitHub + Cloudflare Workers):** 100% procedural Babylon.js PBR materials/meshes (`src/assets/`, #29) and procedural Web Audio synthesizer (`src/audio/`, #30). Zero copyrighted retail Wii binaries in git or `dist/`.
- **Optional Local-Only Extracted Audio:** `public/assets/extracted/audio/` (49 verified MP3s, gitignored) is available strictly for local personal testing behind graceful 404 fallback; disabled by default in production builds so deployed browsers log **0 network 404s**.

---

## 4. Phase 2 Audit Addendum: AAA 3D Assets, Photographic PBR, IBL & 1-to-1 Conduit UI Reference

**Phase 2 Verdict:** **PASS (0 ERRORS ACROSS ALL 37 PUBLIC ASSETS & BOTH UI SPECS)**

### 4.1 Real 3D Models, Photographic PBR & IBL Audit (`@model-hunter`, #65)

Programmatically verified every file referenced in [public/models/manifest.json](file:///Volumes/crucial/TheConduit/public/models/manifest.json) against `src/core/AssetRegistry.ts` (`preloadFromManifest`):

| Category | Verified Count | Total Size | License | Binary & Schema Verification |
| --- | ---: | ---: | --- | --- |
| **Prefiltered IBL `.env`** | 2 (`airport_sunset`, `airport_interior`) | 1.16 MB | CC-BY 4.0 (BabylonJS/Assets) | Valid Babylon `.env` magic (`86168796f6d69636`) + version JSON header; `airport_sunset.env` auto-loaded as `scene_ibl` (`intensity: 0.85`). |
| **Photographic PBR Sets** | 7 sets (21 JPGs) | 5.23 MB | CC0 1.0 (Poly Haven) | All 21 files verified `FF D8 FF` JPEG `1024x1024` (`albedo`, `normal`, `arm` for `airport_terrazzo`, `airport_concrete`, `brushed_metal`, `airport_carpet`, `metro_tile`, `dark_metal`, `wood_panel`). Exact byte-size match. |
| **Rigged Characters (`.glb`)** | 2 (`trust_trooper`, `trust_operative`) | 5.79 MB | MIT (`Mugen87/dive`, `mrdoob/three.js`) | Valid glTF 2.0 binary headers, 1 skin each, all declared Mixamo bones (`rightHandBone`, `headBone`), materials (`Vanguard_VisorMat`/`VanguardBodyMat`), and animation clips (`8` on `trust_trooper`, `7` on `trust_operative`) verified present in GLB JSON. |
| **Firearms (`.glb`)** | 6 (`usp45`, `mp5`, `scar`, `shotgun`, `sniper`, `deatomizer`) | 2.53 MB | CC0 1.0 / MIT | Valid glTF 2.0 binary headers, all meshes & rigged weapon bones (`Slide`, `Bolt`, `Magazine`, `Trigger`, `Attach_Scope`) verified present; exact `forwardYawRad` (`PI` on `usp45`/`mp5`/`sniper`, `0` on `scar`/`shotgun`/`deatomizer`) documented. |
| **Airport & Industrial Props (`.glb`)** | 6 (`gas_canister`, `tactical_crate`, `airport_chair`, `luggage_suitcase`, `fire_extinguisher`, `health_pack`) | 2.71 MB | CC0 1.0 (Poly Haven) / MIT | Valid glTF 2.0 binary headers, embedded textures, scale-to-meters & `groundOffsetY` verified. |
| **TOTAL PUBLIC ASSETS** | **37 files** (+ `manifest.json`) | **17.42 MB** | **100% CC0 / MIT / CC-BY 4.0** | **0 missing files, 0 size mismatches, 0 orphaned files, largest file 2.99 MB (< 10 MB Cloudflare limit), 0 copyrighted ROM binaries in `public/`.** |

**Critical Babylon.js Integration Notes for `@assets-vfx`, `@level-builder`, `@enemies-mission`:**
- **Poly Haven ARM Packing (`arm.jpg`):** Channels are `R = AO`, `G = Roughness`, `B = Metallic`. Wire on `PBRMaterial` with `useAmbientOcclusionFromMetallicTextureRed = true`, `useRoughnessFromMetallicTextureGreen = true`, `useMetallicFromMetallicTextureBlue = true`, `useRoughnessFromMetallicTextureAlpha = false`.
- **Rigged Character Animation Clips:**
  - `trust_trooper`: `soldier_idle`, `soldier_forward`, `soldier_backward`, `soldier_left`, `soldier_right`, `soldier_death1`, `soldier_death2`, `soldier_tpose` (hand bone: `Armature_mixamorig:RightHand`, head: `Armature_mixamorig:Head`).
  - `trust_operative`: `idle`, `walk`, `run`, `sneak_pose`, `agree`, `headShake`, `sad_pose` (hand bone: `mixamorig:RightHand`, head: `mixamorig:Head`).

### 4.2 1-to-1 Conduit UI Reference Audit (`@video-analyst` #61, `@rom-analyst` #63)

- [research/ui-reference/ui-blueprint.md](file:///Volumes/crucial/TheConduit/research/ui-reference/ui-blueprint.md): Verified **0 em-dashes**, **0 en-dashes**, **0 Wii deadzone settings**, **0 Main Menu bottom controls legend**, and all 14 `1280x720` reference PNGs (`ref_01`..`ref_13`, `ref_04a`) exist and visually match the documented slanted circuit-rail geometry, hex honeycomb strips, metallic serif `THE CONDUIT` wordmark + cipher band, and beveled HUD capsules.
- [research/ui-reference/rom-ui/rom-ui-spec.md](file:///Volumes/crucial/TheConduit/research/ui-reference/rom-ui/rom-ui-spec.md): Verified **0 em-dashes**, **0 en-dashes**, 18 decoded ROM reference PNGs strictly gitignored under `research/ui-reference/rom-ui/` (never shipped to `public/`), providing exact retail Scaleform `Modaerne` typography cues and 3-state brushed metallic slate-blue / burnt amber-orange chrome hex values.
- **Gitignore Action Item (`@architect`):** Add `research/ui-reference/*.png` to `.gitignore` alongside `research/ui-reference/rom-ui/` so the 14 video capture PNGs (~6.5 MB) stay local-only while `ui-blueprint.md` remains tracked.
