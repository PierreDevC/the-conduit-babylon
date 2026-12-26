# The Conduit (Wii) — ROM Inspection & Quantum3 Asset Manifest

> [!IMPORTANT]
> **Licensing & Copyright Notice (Personal / Local Experimentation Only)**
> All binary disc data in `research/rom/` and all extracted audio, textures, and verbatim dialogue strings in `public/assets/extracted/` originate from the user's legally purchased Nintendo Wii copy of *The Conduit* (© 2009 High Voltage Software / SEGA).
> - **Raw ROMs & unpacked disc files** (`research/rom/*.gcz`, `*.iso`, `*.wbfs`, `*.bin`, `research/rom/extracted_disc/`, `research/rom/tools/`) MUST remain gitignored and MUST NEVER be pushed to GitHub or deployed publicly.
> - **Extracted assets** in `public/assets/extracted/` are strictly for **personal/local experimentation**. Any public GitHub push or Cloudflare Workers deployment MUST exclude copyrighted retail audio/textures, and the web game (`AudioManager.ts` / `AssetRegistry.ts`) MUST seamlessly fall back to procedural Web Audio (`SfxSynth.ts`) and procedural Babylon.js PBR materials when `/assets/extracted/` is absent.

---

## 1. ROM Acquisition & Wii Disc Extraction Summary

| Property | Value |
|---|---|
| Source Archive | `Conduit, The (USA) (En,Fr,Es).nkit.gcz` (downloaded cleanly via Google Drive large-file confirm token) |
| Local File | `research/rom/Conduit.nkit.gcz` (2,567,850,000 bytes / 2.44 GB, gitignored) |
| Container Format | NKit GCZ (`magic=0xB10BC001`, 16,384-byte blocks, 170,212 zlib blocks -> 2,788,753,408-byte unencrypted NKit ISO) |
| Wii Title / Game ID | **The Conduit** / `RCJE8P` (`0001000052434A45`), Disc 1, Revision 0 (USA: En/Fr/Es/De/It) |
| Engine / Build Dates | Quantum3 Engine (`Tue May 26 14:03:20 -0500 2009`), Game (`Fri May 29 23:12:48 -0500 2009`) |
| Disc Partitions | Partition 0: Update (`160 MiB`, 33 IOS/System WADs); Partition 1: Data (`2.44 GiB`, 354 files) |
| Unpacking Pipeline | Custom Python GCZ decompressor (handles NKit 16KB block size rejected by `nodtool`'s 32KB sector check) -> `nodtool` v2.0.0-alpha.12 (`extract`) -> `research/rom/extracted_disc/` |

Full 389-line disc listing is archived at [disc-filelist.txt](file:///Volumes/crucial/TheConduit/research/rom/disc-filelist.txt).

---

## 2. Disc Filesystem Catalog

The Data partition (`research/rom/extracted_disc/files/`) contains 316 top-level entries plus `HomeButton2/` and `Movies/`:

| Category | Path Pattern | Count | Notes |
|---|---|---|---|
| **Engine Config & Level Index** | `CDGame.txt`, `levels.txt` | 2 | Plain-text Quantum3 engine config (collision surface IDs, heap sizes, Scaleform/Diesel audio settings) and 141-zone level catalog. |
| **Mission 1: Threshold** | `01_01..04.{gcm,gcs}`, `01_99.gcs` | 9 | Washington D.C. subway intro (`01_99.gcs` = 20.6 MB). |
| **Mission 2: Contagion (TARGET)** | `02_01..10.{gcm,gcs}`, `02_99.gcs` | 21 | **Reagan National Airport + Metro finale** (`02_99.gcs` = 58.6 MB level WAD with all Mission 2 audio, VO, scripts, and strings). |
| **Missions 3–9** | `03_*` .. `09_*` | 183 | Enemy (`03`), Trust / Library of Congress (`04`), Gridlock (`05`), Pentagon (`06`), Homeland (`07`), Checkmate (`08`), Closure (`09`). |
| **Multiplayer** | `70_00..99.{gcm,gcs}` | 45 | 8 MP maps (`Bunker`, `Pentagon`, `Training Complex`, `Lobby`, `Medical Facility`, `Sutter and Belmont`, `Sewers`) + weapon sets. |
| **Global Audio & UI** | `99_80..85.gcs`, `99_90..99.gcs` | 12 | `99_98.gcs` (332 MB global music, ambience, shared combat/pickup SFX); `99_99.gcs` (global UI strings, weapon/enemy tables, Scaleform `.gfx`); `99_90..92.gcs` (front-end Scaleform UI & menu music). |
| **FMV Cutscenes** | `Movies/*.bik` | 22 | Bink Video (640x448, 44.1kHz stereo Bink Audio), including `LevelIntro02.bik` (86.7s, 65 MB) and `TitleMenuBackground.bik` (103 MB). |
| **Wii System Graphics** | `savebanner.tpl`, `saveicons.tpl`, `opening.bnr`, `HomeButton2/*` | 18 | Standard Nintendo Wii TPL RGB5A3 textures (logo + 4x ASE icons) and Wii Home Button U8 archives. |
| **PowerPC Executable** | `sys/main.dol` | 1 | 6.07 MB Wii main executable. |

### Mission 2: Contagion (`02_*`) Zone Breakdown

Each mission is split into `.gcm` (compiled geometry/textures/lightmaps) and `.gcs` (Strat WAD: scripts, entities, breakables, audio) pairs, plus a master `02_99.gcs` archive:

| Zone | `.gcm` (raw / decomp) | `.gcs` (raw / decomp) | Key Entities & Role Identified in ROM |
|---|---|---|---|
| `02_01` | 2.49 MB / 4.24 MB | 229 KB / 370 KB | Opening room / intro (`pistol_event_intro`, `glock_event_intro`, `TV_Flatscreen03`) |
| `02_02` | 2.06 MB / 3.47 MB | 295 KB / 334 KB | Terminal hall / exterior view (`lvl02_airport_flyby2`, `XBlackhawk`, `Light_Warning`, `PickupHealthSpawner`) |
| `02_03` | 3.47 MB / 5.79 MB | 229 KB / 439 KB | Security / baggage area (`AmmoCrate_Human`, `Gas_cylinder`, `Gastank_cage`, `Scorch_Med_*`) |
| `02_04` | 2.52 MB / 4.30 MB | 98 KB / 205 KB | Corridor / glass panels (`ExplodingGasClusterMultistageBreakable`, `SubwayInteriorGlassMultistageBreakable`, `CoverPoint`) |
| `02_05` | 3.38 MB / 5.51 MB | 164 KB / 284 KB | Main airport concourse (`ExplodingGasTankMultistageBreakable`, `GasTank_Leak`, `DynamicSpinningLight`) |
| `02_06` | 1.77 MB / 2.85 MB | 295 KB / 334 KB | Concourse mid-checkpoint (`lvl02_airport_flyby4`, `Checkpoint`, `XBlackhawk`) |
| `02_07` | 2.72 MB / 4.30 MB | 524 KB / 762 KB | Concourse/escalator arena (`AmmoCrate_Human`, `XBlackhawk`, `Gas_cylinder`) |
| `02_08` | 1.51 MB / 2.49 MB | 33 KB / 12 KB | Descent corridor (`FallbackPoint`, `CoverPoint`, `PlayerSpawner`) |
| `02_09` | 164 KB / 184 KB | 16.97 MB / 12.87 MB | Metro station platform & cutscene (`vo_guard_6..11`, `vo_puppet_1..5`, `subway`) |
| `02_10` | 2.16 MB / 2.85 MB | 66 KB / 55 KB | Metro train car & climax (`SubwayWarpPoint`, `SparkHazard`, `FireHazardLarge`, `SmokeArea`, `TurretWaveManager`) |
| `02_99` | — | 58.62 MB / 9.67 MB + 52.3 MB audio | Master Mission 2 pack: 447 `WAVS` streams (VO/ambient), 168 `WAVE` SFX, 40 `AMPC` cues, 75 localized `2Contagion-*` strings, AI state strings |

---

## 3. Reverse-Engineered Quantum3 `BGIB` Format

Implemented in [unpack_quantum3.py](file:///Volumes/crucial/TheConduit/research/rom/unpack_quantum3.py):

1. **Header (`0x000..0x1FF`, Big-Endian):**
   - `0x00`: Magic `"BGIB"`, `0x04`: `0x000001F0`, `0x08`: version `0xA3`, `0x11`: archive label (`<Strat Wad>` or `Level2_1`), `0x51`: author (`edfedermeyer`), `0x94`: compiler flags (`-wii -quiet ... Maps\02_99.ent`).
   - `0x7C`: `s7c` (resident `WAVE` SFX DSP ADPCM bank size), `0x80`: `s80` (streaming `WAVS` DSP ADPCM bank size).
   - `0x84`: `u0` (`dump00` uncompressed size), `0x88`: `u1` (`dump01` relocation table uncompressed size), `0x8C`: `c0` (`dump00` compressed size), `0x90`: `c1` (`dump01` compressed size).
   - `0x1F8`: `u1f8` (intermediate aligned block size between `dump01` and `s7c`).
2. **Custom LZSS + RLE Compression (`dump00` @ `0x200`, `dump01` @ `0x200 + c0`):**
   - `cmd < 0x40`: copy `cmd + 1` literal bytes.
   - `0x40 <= cmd < 0x80`: repeat next byte `(cmd - 0x40) + 2` times.
   - `cmd >= 0x80`: 2-byte BE back-reference `word = (cmd << 8) | b2`, `dist = (0x1000 - (word >> 4)) + 1`, `length = (word & 0x0F) + 2`.
   - Verified byte-for-byte exact (`len(out) == u0` and `u1`) on every archive tested.
3. **2048-Byte (`0x800`) DVD Sector Alignment for Audio Banks:**
   - `off_mid = align_up(0x200 + c0 + c1, 0x800)`
   - `off7c   = align_up(off_mid + u1f8, 0x800)` (resident `WAVE` SFX bank)
   - `off80   = align_up(off7c + s7c, 0x800)` (streaming `WAVS` bank)
4. **Diesel Audio `RIFF WAVE` / `RIFF WAVS` Containers:**
   - Embedded inside `dump00` with subchunks `guid`, `name`, `fmt ` (codec `0x0666` = Nintendo GC/Wii 4-bit DSP ADPCM), `fact` (sample count), `ngcc` (48 bytes/channel: 16 BE `int16` predictor coefficients + initial `ps` byte at `+34`), and `strm` (`offset`, `size`).
   - Stereo `WAVS` tracks are **non-interleaved** (Channel L in `[0 : size/2]`, Channel R in `[size/2 : size]`). Verified 49/49 exact initial predictor byte (`psL`/`psR`) matches + audible inspection.

---

## 4. Extracted Web-Ready Asset Inventory (`public/assets/extracted/`)

Total extracted payload: **~4.1 MB** (49 MP3 audio files + 5 PNG textures + 4 JSON data files + 1 audio manifest).

### 4.1 Configs & Localized Text (`public/assets/extracted/configs/` & `text/`)
- [cdgame-config.json](file:///Volumes/crucial/TheConduit/public/assets/extracted/configs/cdgame-config.json) — Parsed `CDGame.txt` including official collision surface IDs (`No-Climb`, `Grass`, `Gravel`, `Wood Rough/Polished`, `Stone`, `Metal Solid/Hollow`, `Glass`).
- [levels-catalog.json](file:///Volumes/crucial/TheConduit/public/assets/extracted/configs/levels-catalog.json) — All 141 zones from `levels.txt`.
- [mission2-dialogue.json](file:///Volumes/crucial/TheConduit/public/assets/extracted/text/mission2-dialogue.json) — All 75 canonical Mission 2 (`2Contagion-*`) English objectives, John Adams / Michael Ford radio comms, Trust Agent barks, Airport PSA / EAS bulletins, and Gordon Welles broadcasts.
- [ui-strings.json](file:///Volumes/crucial/TheConduit/public/assets/extracted/text/ui-strings.json) — Official weapon names (`USP45`, `MP5KA4`, `SCAR`, `SPAS 12`, `SMAW`, `Deatomizer Mk4/Mk9`, `Strike Rifle`, `Warp Pistol`, `Frag/Flash/Radiation Grenades`), enemy names (`Puppet Humans`, `Trust Humans`, `Drones`, etc.), and all 9 mission titles (`Threshold (01)` .. `Closure (09)`).

### 4.2 Decoded UI Textures (`public/assets/extracted/textures/`)
Decoded from Nintendo Wii `TPL` (Format 5 `RGB5A3`, 4x4 tiled):
- [savebanner.png](file:///Volumes/crucial/TheConduit/public/assets/extracted/textures/savebanner.png) — 192×64 *The Conduit* title logo banner (visually verified).
- [saveicon_0.png](file:///Volumes/crucial/TheConduit/public/assets/extracted/textures/saveicon_0.png) .. `saveicon_3.png` — 48×48 All-Seeing Eye (ASE) rotating icon frames (visually verified).

### 4.3 Decoded Web-Ready Audio (`public/assets/extracted/audio/`, 49 MP3s, 4.04 MB total)
Machine-readable manifest: [audio-manifest.json](file:///Volumes/crucial/TheConduit/public/assets/extracted/audio/audio-manifest.json). All 49 tracks passed exact `psL`/`psR` alignment assertions and were resampled to 44.1 kHz 96 kbps MP3 for universal browser compatibility (Chrome, Safari, Firefox).

| Category | Extracted Path (`/assets/extracted/audio/...`) | Source (`archive:name`) | Duration |
|---|---|---|---|
| **Weapons** | `sfx/weapons/usp45_fire.mp3`, `usp45_reload.mp3` | `02_99.gcs:GlockNew.wav`, `Glock_Reload02.wav` | 0.58s, 1.21s |
| **Weapons** | `sfx/weapons/mp5_fire.mp3`, `mp5_reload.mp3` | `02_99.gcs:singleMP.wav`, `SMG_reload2.wav` | 0.44s, 0.61s |
| **Weapons** | `sfx/weapons/scar_fire.mp3`, `scar_reload.mp3` | `02_99.gcs:SCARnewMAX.wav`, `SCAR_reload.wav` | 0.65s, 1.95s |
| **Weapons** | `sfx/weapons/deatomizer_fire.mp3`, `empty_click.mp3`, `melee_swing.mp3`, `scope_in.mp3`, `scope_out.mp3` | `02_99.gcs` & `99_98.gcs` | 0.09s–0.99s |
| **Combat / Env** | `sfx/env/metal_detector.mp3` | `02_99.gcs:metalDetector.wav` | 1.44s |
| **Combat / Env** | `sfx/env/grenade_bounce.mp3`, `grenade_explode.mp3`, `tank_explode.mp3` | `02_99.gcs:Grenade1.wav`, `Explo_GrenadeNEW.wav`, `tankexplode1.wav` | 2.00s–2.28s |
| **Combat / Env** | `sfx/env/glass_break.mp3`, `impact_metal.mp3`, `impact_flesh.mp3`, `headshot.mp3` | `02_99.gcs` & `99_98.gcs` | 0.45s–1.57s |
| **Combat / Env** | `sfx/env/pickup_health.mp3`, `pickup_ammo.mp3`, `pickup_grenade.mp3`, `pickup_disk.mp3` | `99_98.gcs` & `02_99.gcs` | 0.42s–1.26s |
| **Combat / Env** | `sfx/env/radio_click.mp3`, `radio_static.mp3`, `subway_door.mp3`, `subway_crash.mp3` | `02_99.gcs` | 0.27s–33.30s |
| **ASE Scanner** | `sfx/ase/ase_hum.mp3`, `ase_sonar.mp3`, `ase_charge.mp3`, `ase_discovery.mp3`, `ase_unlock.mp3` | `02_99.gcs:ASEdrone.wav`, `Sonar3.wav`, `ASEcharge.wav`, `ASEdiscovery.wav`, `ASE_DoorUnlockSFX3.wav` | 0.61s–33.58s |
| **Music / Stings** | `music/airport_ambient.mp3`, `airport_tension.mp3`, `airport_combat.mp3` | `99_98.gcs:2_1.wav`, `2_4.wav`, `2_10.wav` | 24.9s, 46.3s, 98.3s |
| **Music / Stings** | `music/mission_complete.mp3`, `player_death.mp3` | `99_98.gcs:MissionComplete1NEW.wav`, `deathSting1edit.wav` | 2.99s, 4.60s |
| **Radio VO** | `vo/john_21_visor.mp3`, `john_22_agents_lost.mp3`, `john_28_firing_on_you.mp3`, `john_03_turned_men.mp3`, `john_18_eliminate.mp3`, `john_19_subway_terminal.mp3`, `john_17_get_onboard.mp3`, `john_07_ase_prototype.mp3`, `john_02_mission_complete.mp3` | `02_99.gcs:2_vo_john_*.wav` | 2.65s–11.31s |
| **Radio VO / PSA** | `vo/ford_37_whats_going_on.mp3`, `psa_30_airport.mp3`, `psa_31_airport.mp3` | `02_99.gcs:2_vo_ford_37.wav`, `2_vo_psa_30..31.wav` | 2.61s–11.07s |

### Canonical Mission 2 Objectives & Radio Sequence (from `mission2-dialogue.json`)
1. **Objective 1 (`2Contagion-Objectives-9`)**: *"Apprehend Prometheus and recover the prototype."*
2. **Objective 2 (`2Contagion-Objectives-8`)**: *"Proceed through the airport and capture Prometheus."*
3. **Objective 3 (`2Contagion-Objectives-2`)**: *"Follow Prometheus to the subway terminal under the airport."*
4. **Objective 4 (`2Contagion-Objectives-5`)**: *"Advance through the subway cars."*

---

## 5. Explicit Fallback Recommendations for Quantum3 Binary Meshes & Textures

1. **Level Geometry & 3D Character/Weapon Meshes (`02_01..10.gcm`) — USE PROCEDURAL / CUSTOM BABYLON.JS MESHES:**
   - Inside `.gcm` archives, Quantum3 stores geometry as Wii PowerPC **GX Hardware Display Lists** referenced via Big-Endian pointer-relocated tables (`dump01.bin`, e.g., 7,154 relocations in `02_01.gcm`), split into 10 streaming portals with custom bone/skinning chunks and pre-baked Wii vertex lighting.
   - Extracting raw Wii GX display lists into WebGL requires reverse-engineering every GX vertex attribute descriptor (`GX_VTXFMT`), matrix palette skinning table, and portal BSP transform—and still yields low-poly 2009 Wii meshes with no collision hulls or PBR UV setups.
   - **Recommendation:** `@level-builder` and `@assets-vfx` MUST build clean, modular **custom Babylon.js meshes** for Reagan National Airport (matching the exact 10-zone flow from `02_01`..`02_10` and `@video-analyst`'s visual breakdown), weapons (`USP45`, `MP5KA4`, `SCAR`, `ASE`), Trust Agents, and props (`Gas_cylinder` / `Gastank_cage`, `AmmoCrate_Human`, metal detectors, baggage scanners, Metro train cars).
2. **Environment Textures — USE PROCEDURAL PBR TEXTURES (`DynamicTexture` / Canvas PBR):**
   - Embedded Quantum3 textures inside `.gcm` (e.g., 79 textures / 1.55 MB in `02_01.gcm`) are Wii-native tiled `CMPR` (DXT1) and `I8`/`IA8` textures at 128×128–256×256 resolution with Quantum3 TEV specular/bump maps rather than standard metallic-roughness PBR maps, and are copyrighted retail assets.
   - **Recommendation:** `@assets-vfx` MUST generate crisp high-res (512×512 / 1024×1024) procedural PBR albedo + normal + roughness textures in `src/assets/` (polished terrazzo airport tiles, brushed steel, warning stripes, backlit Reagan National signage, glass reflections) so the build looks sharp at 1080p and deploys cleanly to Cloudflare Workers without copyrighted texture binaries.
3. **Audio (`src/audio/AudioManager.ts`) — HYBRID OPTIONAL EXTRACTED + PROCEDURAL FALLBACK:**
   - `@hud-audio` MUST build a complete, punchy procedural Web Audio engine (`SfxSynth.ts`) as the zero-dependency default (guaranteed to work on public GitHub / Cloudflare deployments where copyrighted retail assets are excluded).
   - Optionally, `AudioManager.ts` may attempt a quiet `fetch('/assets/extracted/audio/...')` when running locally and seamlessly fall back to `SfxSynth.ts` on 404/network error with zero console errors.
