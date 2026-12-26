# *The Conduit* (Wii, High Voltage Software, 2009) — Authoritative Game Design & Mechanics Specification

> **Target Vertical Slice:** Mission 2 — *Contagion* (Ronald Reagan National Airport → Washington Metro Station) in Babylon.js + TypeScript, with canonical reference notes for Mission 1 — *Threshold* (as shown in the 17:40 reference footage `research/video/gameplay.mp4`).
> **Companion Numeric Reference:** [`research/spec/physics-tuning.json`](file:///Volumes/crucial/TheConduit/research/spec/physics-tuning.json)
> **Engine Interface Alignment:** [`src/core/types.ts`](file:///Volumes/crucial/TheConduit/src/core/types.ts)

---

## 1. Historical & Lore Context

- **Title:** *The Conduit* (High Voltage Software / SEGA, Nintendo Wii, June 2009).
- **Protagonist:** **Michael Ford**, a U.S. Secret Service agent recruited by **John Adams**, director of the clandestine government agency **The Trust**.
- **Video Reference Alignment (`gameplay.mp4`, 17:40):**
  - `00:00 – 08:49`: **Mission 1: Threshold** (*in media res* inside a collapsed Washington Metro tunnel after a massive blast). A mysterious voice (**Prometheus**) guides Ford through visor targeting calibration, fighting alien **Drudge Drones** and **Tear-Mite** egg sacs, unlocking an organic door with the **All-Seeing Eye (ASE)**, scoping down the subway tunnel with a **SCAR**, destroying enemy-spawning **Conduit portals**, and stepping through a giant portal.
  - `08:49 – 17:40`: **Mission 2: Contagion** (*Flashback — Five Days Earlier* at **Ronald Reagan National Airport**). Wearing a Secret Service suit & visor provided by Adams, Ford is ambushed by Trust agents turned hostile by Prometheus's contagion/subversion. Ford battles through security checkpoints, the Aero-Evac ticketing & main concourse hall, down the escalators into the underground Metro station, and boards the fleeing subway train—culminating in the catastrophic Transporter Power Cell (TPC) explosion that sets up Mission 1.
- **Vertical Slice Design Decision (ASE Availability):** In the 2009 Wii campaign, Ford recovers the ASE at the end of Mission 2 (*Contagion*) and uses it from Mission 3 onward (plus Mission 1's flash-forward). To showcase *The Conduit*'s full signature sandbox in this single-level vertical slice, the **ASE** is equipped from the start (toggleable via `E` / `Tab`) to scan hidden **Trust Data Disks (3)**, optional **Security Nodes**, and **Objective Guidance Trails**, while preserving Mission 2's authentic **non-regenerating medkit health system** by default.

---

## 2. Player Movement & Physics Specification

All units are **meters (m)**, **seconds (s)**, and **radians (rad)** (degrees noted explicitly). Coordinate convention: Babylon.js left-handed (`+Y` up, `+Z` forward, `+X` right).

### 2.1 Locomotion Constants & States

| State | Speed (m/s) | Multiplier | Eye Height (m) | Capsule Height (m) | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| Walk (forward) | `5.2` | `1.00x` | `1.68` | `1.82` | Default WASD movement |
| Sprint (`Shift`) | `7.8` | `1.50x` | `1.68` | `1.82` | Forward/diagonal-forward only (`forwardInput > 0.2`); cancels ADS |
| Crouch (`C` / `Ctrl`) | `2.6` | `0.50x` | `1.02` | `1.15` | Reduces bullet spread by `0.65x`; fits behind concourse benches & ticket desks |
| ADS / Scoped Walk | `3.0` | `0.58x` | `1.68` / `1.02` | `1.82` / `1.15` | Applies on top of walk/crouch |
| Backpedal | `4.42` | `0.85x` | — | — | Cannot sprint while moving backward |
| Pure Strafe | `4.94` | `0.95x` | — | — | Normalized diagonal vector (`length <= 1`) so diagonal strafing never exceeds `walkSpeed` |

### 2.2 Collision, Gravity, Jumping & Escalator/Ramp Rules

- **Collision Ellipsoid:** Radius `0.42 m`, standing half-height `0.91 m` (`1.82 m` total), crouched half-height `0.575 m` (`1.15 m` total). Camera eye sits at `y = feetY + eyeHeight` (`1.68 m` standing, `1.02 m` crouched, lerped over `0.16 s`).
- **Crouch Un-Crouch Clearance Rule:** Before transitioning from crouch → stand, cast an upward clearance ray/capsule check from `feetY + 1.15 m` to `feetY + 1.85 m`. If blocked by low geometry (e.g., luggage tunnel or ceiling overhang), remain crouched until headroom clears.
- **Gravity & Jump:**
  - `gravity = -18.0 m/s²`, `jumpVelocity = 5.6 m/s`, `maxFallSpeed = -28.0 m/s`.
  - Peak jump height = `v² / (2|g|) = 0.871 m`; total airtime = `0.622 s`. Clears benches (`0.48 m`) and luggage curbs without allowing out-of-bounds climbs over `2.0 m` concourse guardrails.
  - **Coyote Time:** `0.10 s` after walking off a ledge; **Jump Input Buffer:** `0.10 s` before landing.
  - **Air Control:** Horizontal acceleration reduced to `35%` (`12.0 m/s²` vs `38.0 m/s²` grounded) and capped at launch speed so players cannot bunny-hop accelerate.
  - **Fall Damage:** Triggered only if downward impact speed `|vy| > 13.5 m/s` (~`5.0 m` vertical drop); damage = `(|vy| - 13.5) * 6.0` HP.
- **Escalators, Stairs & Slope Handling (Anti-Snag Guarantee):**
  - `maxSlopeAngleDeg = 45.0°`, `stepOffsetMeters = 0.38 m`.
  - All escalators (`~30°`–`35°`) and staircases must expose smooth invisible ramp colliders (`checkCollisions = true`).
  - When grounded and moving downhill on a slope `<= 45°`, apply a downward stick force (`-4.0 m/s`) so the player never micro-bounces down the escalator into the Metro station.
- **Camera & Weapon Walk Bob:**
  - Sinusoidal vertical bob (`1.85 Hz` walk / `2.65 Hz` sprint, amplitude `0.032 m` / `0.055 m`) and horizontal sway (`0.018 m`), attenuated to `0.15x` during ADS and `0.0` when airborne or stationary.
  - Landing dip: `-0.08 m` camera impulse damped over `0.18 s` (triggers `land` audio when `|vy| > 4.0 m/s`).

---

## 3. Dual Aiming Control System

*The Conduit* was renowned on Wii for the most configurable pointer-aiming engine on console. The web port supports **live runtime switching** between PC mouse-look and authentic Wii bounding-box aiming via `SettingsConfig.aimMode`.

### 3.1 Mode A — Standard PC Mouse-Look (`aimMode: "pc"`, Default)

- Uses browser **Pointer Lock**; reticle stays locked at screen center `(0, 0)`.
- Rotation update per mouse delta `(dx, dy)`:
  - **Spike Sanitizer:** Discard anomalous browser pointer-lock jumps where `|dx| > 350` or `|dy| > 350`.
  - `sens = 0.0022 * mouseSensitivity * (isAds ? adsSensMult : 1.0)`
  - `yaw += dx * sens`
  - `pitch = clamp(pitch + (invertY ? -1 : 1) * dy * sens, -1.4835, +1.4835)` (`±85°`, prevents gimbal flip/NaN).
- **ADS Sensitivity Multipliers:** `0.55` for iron sights/holo (`usp45`, `mp5`, `shotgun`), `0.38` for scoped optics (`scar`, `sniper`).

### 3.2 Mode B — Authentic *The Conduit* Wii Bounding-Box Deadzone (`aimMode: "wii-deadzone"`)

- Reticle coordinates `(rx, ry)` move freely in normalized viewport space `[-0.92, +0.92]` (where `(0, 0)` is center).
- **Cursor Motion:**
  - `rx = clamp(rx + dx * 0.0018 * mouseSensitivity, -0.92, 0.92)`
  - `ry = clamp(ry + (invertY ? -1 : 1) * dy * 0.0018 * mouseSensitivity, -0.92, 0.92)`
- **Configurable Deadzone Box:**
  - Half-width `halfW = settings.deadzoneWidth` (default `0.34`, slider `0.05 – 0.60`).
  - Half-height `halfH = settings.deadzoneHeight` (default `0.28`, slider `0.05 – 0.50`).
  - Visual affordance: faint cyan translucent bracket outline rendered on HUD while in `wii-deadzone` mode.
- **Camera Turn Equation (Outside Deadzone):**
  - Excess normalized deflection:
    ```ts
    const ex = Math.abs(rx) > halfW ? Math.sign(rx) * Math.min(1, (Math.abs(rx) - halfW) / (0.92 - halfW)) : 0;
    const ey = Math.abs(ry) > halfH ? Math.sign(ry) * Math.min(1, (Math.abs(ry) - halfH) / (0.92 - halfH)) : 0;
    ```
  - Smooth quadratic-blended turn rate (eliminates harsh edge snap while allowing snappy 180° turns at max edge):
    ```ts
    yaw   += dt * wiiTurnSpeed * (0.25 * ex + 0.75 * ex * Math.abs(ex));
    pitch  = clamp(pitch + dt * wiiTurnSpeed * 0.65 * (0.25 * ey + 0.75 * ey * Math.abs(ey)), -1.4835, 1.4835);
    ```
  - Default `wiiTurnSpeed = 2.6 rad/s` (~`149°/s`, slider `0.8 – 5.5 rad/s`).
- **Off-Center Shooting & Viewmodel Tracking:**
  - Weapon ballistics raycast through screen pixel `((rx * 0.5 + 0.5) * width, (ry * 0.5 + 0.5) * height)` via `scene.createPickingRay`, so shots always strike the exact reticle even when off-center.
  - First-person viewmodel smoothly yaws/pitches toward `(rx, ry)` by `±14°` horizontal / `±10°` vertical for tactile Wii-pointer feel.
- **Edge Cases:**
  - Holding **ADS** smoothly recenters `(rx, ry) -> (0, 0)` at `8.0 s⁻¹` and shrinks effective deadzone to `0.06` so scoped aiming feels steady.
  - **Quick 180° Turn (`X`, optional homage to Wii D-Pad Up):** Smoothly interpolates `yaw += Math.PI` over `0.22 s` (`0.45 s` cooldown).
  - **Optional Target Lock-On (`Z` hold, homage to Wii Nunchuk Z):** Softly biases yaw toward the closest visible enemy within `6°` of reticle and `<= 35 m`, displaying enemy health bar & range.

### 3.3 Full Keybind Map (PC Default vs Original Wii Mapping)

| Action | PC Binding | Original Wii Conduit Default |
| --- | --- | --- |
| Move | `W A S D` | Nunchuk Analog Stick |
| Aim / Look | Mouse (`PC` or `Wii Deadzone`) | Wii Remote IR Pointer |
| Fire / ASE Scan | `Left Mouse Button` | `B` Trigger |
| ADS / Scope Zoom / ASE Guide Ping | `Right Mouse Button` | `D-Pad Down` |
| Reload | `R` | `Minus (-)` / Wiimote Twist |
| Jump | `Space` | `A` Button |
| Crouch (Hold or Toggle) | `C` / `Left Ctrl` | `C` Button (Nunchuk) |
| Sprint | `Left Shift` | Analog Push / Sprint Config |
| Melee Bash | `V` or `F` | Wii Remote Forward Thrust |
| Throw Frag Grenade | `G` | Nunchuk Flick |
| Toggle All-Seeing Eye (ASE) | `E` or `Tab` | `Plus (+)` Button |
| Switch Weapon | `1–5` / Mouse Wheel / `Q` | `D-Pad Right` |
| Interact / Swap Weapon | `F` (tap near prompt) | Hold `Minus (-)` |
| Pause / Settings | `Esc` | `Home` / `1` |

---

## 4. Weapon Arsenal, Ballistics & Reload Rules

### 4.1 Playable Sandbox Weapon Table (`src/core/types.ts` `WeaponId`)

Magazine capacities and reserve caps match the verified in-game HUD readouts from `gameplay.mp4` (`USP45: 18/126`, `MP5KA4: 32/224`, `SCAR: 36/252`, `SPAS-12: 8/56`).

| `WeaponId` | Display Name | Slot | Mode | Dmg | HS Mult | RPM | Mag | Start / Max Res | Reload (s) | Hip / ADS Spread (rad) | Recoil P / Y (rad) | ADS FOV | Range (m) |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | ---: | ---: |
| `usp45` | **USP45 Tactical** | 1 | `semi` | `28` | `2.0x` | `360` | `18` | `90 / 126` | `1.35` | `0.018 / 0.005` | `0.022 / 0.006` | `62°` | `65` |
| `mp5` | **MP5KA4 SMG** | 2 | `auto` | `17` | `2.0x` | `750` | `32` | `128 / 224` | `1.85` | `0.028 / 0.011` | `0.014 / 0.009` | `58°` | `55` |
| `scar` | **SCAR Assault Rifle** | 3 | `burst` (3) | `24` | `2.2x` | `680`* | `36` | `108 / 252` | `2.15` | `0.020 / 0.003` | `0.018 / 0.005` | `32°` | `120` |
| `shotgun` | **SPAS-12 Shotgun** | 4 | `semi` (`8` pellets) | `16×8` | `1.5x` | `75` | `8` | `24 / 56` | `2.60` | `0.068 / 0.048` | `0.055 / 0.014` | `64°` | `28` |
| `sniper` | **HVS-45 Marksman** | 4 | `semi` | `85` | `2.5x` | `55` | `6` | `18 / 36` | `2.45` | `0.045 / 0.001` | `0.062 / 0.010` | `22°` | `180` |
| `deatomizer` | **Deatomizer Mk4** | 4 | `semi` (proj `65 m/s`) | `32` | `1.8x` | `240` | `18` | `54 / 90` | `2.00` | `0.016 / 0.004` | `0.020 / 0.005` | `56°` | `110` |
| `ase` | **All-Seeing Eye** | 5 | `scan` | `0` | `1.0x` | — | `∞` | `∞` | `0.0` | `0.0 / 0.0` | `0.0 / 0.0` | `68°` | `18` |

*\*SCAR Burst Timing:* 3-round burst fires rounds `0.088 s` apart (`680 RPM` intra-burst), followed by a `0.24 s` inter-burst cooldown (effective sustained rate `~430 RPM`). Clicking mid-burst buffers at most 1 follow-up burst within the last `0.08 s` of cooldown.

### 4.2 Full Original Wii Arsenal Reference (Lore Completeness)

For completeness beyond the airport slice, the full 2009 Wii arsenal spans three factions:
- **Human Conventional:** `USP45` (18/126), `MP5KA4` (32/224), `SCAR` (36/252, 3-rd burst + 4.5x scope), `SPAS-12` (8/56), `SMAW` (1/6, 80mm rocket launcher with 3.5x scope).
- **Trust Prototype / Energy:** `Deatomizer Mk4` (chargeable 6-bolt converging plasma burst) / `Mk9` (auto 3-bolt), `Carbonizer Mk16` (continuous scaling particle beam), `TPC Launcher` (bouncing plasma mortar), `HVS45` (7/42 scoped prototype hand-cannon, `+196%` headshot bonus).
- **Drudge Bio-Organic (Mission 1+):** `Warp Pistol` (ricochet plasma), `Strike Rifle` (36/144 bio-mass scoped rifle with charged beam) / `Striker` (117-rd full-auto), `Hive Cannon` (45/180 explosive insect launcher), `Shrieker` (reticle-guided mortar).

### 4.3 Ballistics, Spread, Recoil & Reload Edge Cases

- **Starting Loadout (Mission 2):** Player starts equipped with **`usp45`** (slot 1, `18/90`) and **`mp5`** (slot 2, `32/128`), plus `3` Frag Grenades and the `ase` gadget. Picking up a dropped **`scar`** (or **`shotgun`** in the security armory / **`sniper`** near the concourse balcony) unlocks slots 3–4 cleanly without deleting the player's sidearm (PC weapon-wheel convenience over Wii's strict 2-slot swap, while keeping weapon pickup prompts functional).
- **Dynamic Spread Formula:**
  - `currentSpread = clamp((isAds ? adsSpread : hipSpread) * stanceMult + bloomAccum, 0, maxSpread)`
  - `stanceMult`: `0.65` crouched, `1.0` standing still, `1.35` walking, `1.85` airborne/sprinting.
  - Each shot adds `spreadPerShot` to `bloomAccum`; `bloomAccum` decays linearly at `0.14 rad/s` after a `0.10 s` post-shot delay.
- **Recoil & Recovery:**
  - Each shot kicks camera pitch upward by `recoilPitch` and yaw by `random(-recoilYaw, +recoilYaw)` (`0.65x` while ADS/crouched).
  - Uncompensated visual kick recovers smoothly toward pre-shot pitch at `6.5 rad/s` once firing pauses.
- **Damage Falloff & Hitbox Multipliers:**
  - Hitbox zones read from `mesh.metadata.hitboxZone` (`src/core/types.ts`):
    - `head`: `weapon.headshotMultiplier` (emits `headshot_ping` + gold/red flash)
    - `torso`: `1.0x`
    - `limb`: `0.75x`
    - `canister`: `1.0x` (applies to barrel HP; ignores limb penalty)
  - Shotgun (`shotgun`): full damage up to `10 m`, linear falloff to `0.30x` at `28 m`. Other ballistic weapons: full damage up to `65%` of `range`, linear falloff to `0.60x` at `range`.
- **Reload Rules:**
  - Pressing `R` when `ammoInMag < magSize && ammoReserve > 0` starts reload.
  - Auto-reload triggers `0.25 s` after clicking fire on an empty mag (`0` in mag, `> 0` reserve); emits `dry_fire` if both mag & reserve are `0`.
  - Ammo transfers at reload completion (`progress >= 1.0`). Switching weapons or performing a melee bash cancels an unfinished reload without losing ammo.
  - **SPAS-12 Shell Interrupt:** Optional firing while reloading interrupts the tube reload if `ammoInMag >= 1`.
  - **Restock Crates:** Walking up to a glowing military ammo crate (`Human weapons restocked.`) refills all carried human weapons to `maxReserve` and restores grenades to `maxGrenades` (one-time per crate or `30 s` cooldown).

---

## 5. Melee Bash & Grenade Mechanics

### 5.1 Melee Bash (`V` / `F`)

- **Damage:** `65` HP frontal; `130` HP stealth/backstab (when player-to-enemy dot product with enemy facing `> 0.35`, i.e., rear `140°` cone—instant takedown matching Mission 1's stealth melee tutorial).
- **Geometry:** Sphere/cone sweep `2.1 m` reach, `±32°` half-angle from camera forward; prioritizes closest enemy in cone.
- **Timing:** `0.08 s` windup → `0.10 s` active hit window → `0.42 s` recovery (`0.60 s` total).
- **Crowd Control:** Applies `0.65 s` `stagger` state (cancels enemy burst) + `4.5 m/s` knockback away from player.
- **Edge Case:** Meleeing an explosive canister deals `20` damage (pushes/sparks it without instantly suiciding the player in 1 hit).

### 5.2 Frag Grenades (`G`)

- **Inventory:** Starts with `3` Frag Grenades, max `5` (matches the 5 HUD grenade pips under the health bar in `gameplay.mp4`).
- **Launch Physics:** Spawns `0.45 m` in front of eye camera, slightly right (`+0.12 m`) to match left/right throw hand.
  - Initial velocity = `cameraForward * 18.5 + Vector3(0, 2.4, 0) + playerVelocity * 0.40`.
  - Gravity `-16.0 m/s²`, collider radius `0.09 m`, bounce restitution `0.42`, tangential bounce friction `0.78`, settles to rest when speed `< 0.55 m/s` on floor.
- **Detonation:**
  - `grenadeFuse = 2.6 s` (starts on release; ticking warning beep speeds up in final `0.8 s`).
  - `grenadeRadius = 6.5 m` (inner full-damage core `2.2 m` = `165` HP; linear falloff to `15%` (`24.75` HP) at `6.5 m`).
  - **Cover Occlusion:** Casts a world-only LoS ray from blast center (`+0.15 m` Y) to each target's center mass; solid cover reduces blast damage by `80%` (prevents unfair blasts through thick airport walls).
  - **Self-Damage:** Scaled by `0.65x` (max `107` HP point-blank).
  - **Canister Synergy:** Any explosive canister within `6.5 m` takes full blast damage and chain-detonates after `0.18 s`.
- **Lore Reference (Additional Conduit Grenade Types):** *Flash Grenade* (`3.5 s` blind/stun in `8.0 m` radius) and *Drudge Radiation Grenade* (`22 DPS` over `6.0 s` in `4.5 m` radius; sticky to surfaces).

---

## 6. All-Seeing Eye (ASE) Mechanics

- **Equip / Holster (`E` or `Tab`):** `0.25 s` equip animation bringing the metallic golden-and-obsidian spinning orb into the right foreground; pressing `1–4`, scroll wheel, or `E`/`Tab` again returns to the previous firearm.
- **Passive Reveal Aura (While Equipped):**
  - Emits a subtle `ase_hum` loop and cyan-gold visor vignette tint.
  - Reveals hidden `AseScanTarget` objects (`hiddenUntilAse: true` — Trust Data Disks, Conduit glyphs, security circuits) within `22.0 m` by ramping their emissive visibility and pulsing an `ase_pulse` ring every `1.8 s`.
  - Updates `HudSnapshot.ase.nearbyHiddenCount` for any unscanned target within `25.0 m` so players know when a secret is close.
- **Active Scanning (Hold `Left Mouse`):**
  - Projects volumetric cyan-gold light cone (`range = 18.0 m`, `coneHalfAngleDeg = 18°`, beam hit radius `0.85 m`).
  - When aimed at an unscanned `AseScanTarget` with clear LoS:
    - Increments `progress` linearly over `target.scanDurationSec` (`1.6 s` Trust Data Disk, `2.2 s` Security Node/Door Lock, `1.2 s` Clue).
    - Plays rhythmic `ase_scan_tick` chimes rising in pitch with progress (`0.85 → 1.45`).
    - Losing aim/LoS decays `progress` smoothly at `0.45 / s` (does not snap to zero).
    - At `progress >= 1.0`: fires `ase_scan_complete`, permanently marks scanned, increments `trustDisksFound` (if `kind === 'trust_disk'`), or unlocks `DoorDef` matching `unlocksId`.
- **Objective Waypoint Pulse (`Right Mouse` while ASE active):**
  - Emits a golden glowing path pulse toward `ObjectiveState.targetPosition` for `3.0 s` (authentic Wii ASE guide mechanic from Mission 1 `04:28`).

---

## 7. Health System: Medkit vs Regeneration Rules

### 7.1 Default Mode — Authentic Mission 2 (*Contagion*) Medkit Rules (`healthRegen: false`)

- `maxHealth = 100`, `startingHealth = 100`.
- **No automatic health regeneration.** Matches *The Conduit*'s Missions 1–3, where Michael Ford wears standard Secret Service/early-Trust gear prior to Mission 4's regenerative combat suit.
- **Healing Sources:**
  - `health_small` (enemy drop pouch): restores `+25` HP.
  - `health_large` (airport medical station / security desk medkit): restores `+50` HP.
  - **Full-HP Guard:** If `health >= maxHealth`, pickups are **not consumed** and HUD emits transient notice `"Health currently at maximum."`
- **Drop Fairness Guarantee:** If player HP is `< 45`, enemy death drop probability for `health_small` dynamically boosts from `0.35` to `0.65` so skilled play never hits an unwinnable attrition wall.

### 7.2 Optional Suit-Upgrade Mode (`healthRegen: true` in Settings)

- Mirrors Mission 4+ Trust Armor upgrade:
  - After `5.0 s` with zero damage taken (`regenDelaySec`), health regenerates at `14.0 HP/s` up to `100` HP.
  - Any incoming damage immediately resets the `5.0 s` timer.

### 7.3 Damage Feedback, Death & Checkpoint Respawn

- **Low-Health Warning (`health <= 30`):** Pulsing crimson vignette (`0.15 → 0.45` alpha at `1.4 Hz`), health bar shifts green (`> 60`) → amber (`31–60`) → pulsing red (`<= 30`).
- **Directional Damage Arc:** Red radial arc on HUD centered on attacker horizontal bearing relative to player yaw; decays over `1.1 s`.
- **Checkpoint Respawn (`health <= 0`):** Plays `player_death`, tilts camera `22°` and lowers eye to `0.45 m` over `1.4 s`, displays Game Over overlay with **Restart Checkpoint** (`100` HP, retains unlocked weapons, tops up active weapon to at least `2` full magazines if empty, resets uncompleted enemies in current zone cleanly).

---

## 8. Explosive Canisters (Airport O₂ / Pressurized Fuel Tanks)

- **Placement:** Positioned tactically in security alcoves, concourse seating clusters, and flanking the lower escalator landing (directly reflecting *Contagion*'s signature tactical traps).
- **Durability & Cook-Off:**
  - `barrelHp = 35` HP.
  - Taking damage down to `1..15` HP triggers a `0.35 s` pressurized hiss + bright orange spark jet (`spark_burst`), then auto-detonates.
  - Reaching `<= 0` HP detonates immediately.
- **Blast Parameters:**
  - `barrelBlastRadius = 6.0 m` (inner core `2.0 m` = `100%` damage; linear falloff to `20%` at `6.0 m`).
  - `barrelDamage = 180` HP to enemies (lethal to all Trust infantry within `4.0 m`).
  - Player blast multiplier: `0.55x` (max `99` HP at point-blank so full-HP players barely survive an accidental close shot).
  - **Chain Reactions:** Nearby canisters inside `6.0 m` receive blast damage and detonate after a staggered `0.18 s` delay (`chainReactionDelaySec`) for dramatic multi-blast cascades.
  - **VFX / Audio:** Emits `canister_blast` (fireball + shockwave ring + scorch decal + dynamic orange light `intensity: 12`, `range: 22 m`) + `explosion_canister` + distance-attenuated `screen_shake` (`intensity: 0.45` at `<= 6 m`, tapering to `0` at `18 m`).

---

## 9. Enemy AI Archetypes, FSM & Anti-Softlock Rules

### 9.1 Archetype Stats (`src/core/types.ts` `EnemyArchetype`)

| Archetype | Display Name | Visual Silhouette | HP | Speed (m/s) | Weapon | Dmg/Shot | RPM | Burst / CD (s) | Acc | Sight / Pref Range (m) | HS Mult |
| --- | --- | --- | ---: | ---: | --- | ---: | ---: | --- | ---: | --- | ---: |
| `trust_trooper` | Trust Field Agent | Black suit, white shirt, sunglasses | `90` | `3.8` | `usp45` | `8` | `240` | `3 / 1.35` | `0.62` | `38 / 14` | `2.0x` |
| `trust_smg` | Trust Operative | Tactical vest, dark helmet, cyan visor | `115` | `4.3` | `mp5` | `6` | `540` | `5 / 1.45` | `0.56` | `40 / 11` | `2.0x` |
| `trust_heavy` | Trust Enforcer | Heavy Trust armor, bright teal visor | `175` | `3.1` | `scar` | `11` | `420` | `3 / 1.65` | `0.68` | `48 / 18` | `2.0x` |
| `balcony_sniper` | Concourse Marksman | Slim recon armor, **red/cyan laser sight** | `85` | `2.8` | `sniper` | `24` | `40` | `1 / 2.40` | `0.84` | `75 / 34` | `2.5x` |
| `rappel_commando` | Rappel Commando | Drop-rig Trust armor, skylight rope entry | `130` | `4.4` | `scar` | `9` | `480` | `4 / 1.35` | `0.65` | `45 / 14` | `2.0x` |

*(Mission 1 Reference Archetypes — not required in Contagion but documented for reference: **Drudge Drone** `110 HP`, **Tear-Mite** `25 HP` fast melee rusher from `60 HP` egg sacs, **Conduit Portal** `140 HP` weak-point bulge that spawns drones every `10 s` until destroyed.)*

### 9.2 Finite State Machine (`EnemyAIState`)

1. `idle`: Stationary or patrolling `PatrolWaypoint` loop. Transitions to `alert` if player enters sight cone (`110°` FOV within `sightRange` with LoS), enters hearing radius (`14 m` on gunfire / `22 m` on explosion / `4.5 m` on sprinting), or enemy takes damage.
2. `rappelling`: (`rappel_commando` only) Descends vertically from `rappelStartY` to floor at `5.5 m/s` with rope + ceiling smoke VFX (`rappel_smoke`). Takes full damage mid-descent (after `0.2 s` spawn grace); on landing, immediately transitions to `alert` → `advance`/`take_cover`.
3. `alert`: `0.35 s` reaction bark & weapon raise (or `0.85 s` visible `sniper_laser` telegraph for `balcony_sniper`). Alerts squadmates within `16 m`.
4. `advance`: Moves toward `preferredRange` or claims the nearest unoccupied `CoverNode` within `12 m` facing the player (`dot(coverNormal, toPlayer) > 0.3`).
5. `take_cover`: Crouches behind claimed `CoverNode` for `1.2 – 2.2 s` (reloading or waiting for shooter token). Vacates cover if player flanks within `5.5 m` or crosses behind cover normal.
6. `peek_shoot`: Steps/stands out of cover, verifies unobstructed eye-to-player LoS raycast, fires `burstCount` rounds at `fireRateRpm`, then returns to `take_cover` for `burstCooldownSec`.
   - **Shooter Token Budget:** Max `3` enemies fire simultaneously (`maxConcurrentShooters: 3`); extras hold cover or transition to `flank`.
   - **First-Shot Grace:** First shot after entering combat adds `+0.10 rad` spread so players always receive fair audio-visual warning before taking heavy hits.
7. `flank`: Triggered by `trust_smg` / `rappel_commando` when player stays behind cover `> 4.5 s`; chooses lateral `CoverNode` `35°–75°` off player's current sightline.
8. `stagger`: Triggered by melee bash (`0.65 s`) or heavy burst/headshot (`>= 45` single hit, `0.35 s`, `2.5 s` internal cooldown so enemies aren't stunlocked indefinitely). Interrupts firing.
9. `dead`: Releases `CoverNode` & shooter token immediately, plays death collapse (`0.6 s`), rolls `dropTable` (`health_small`, `ammo`, `grenade`, or guaranteed `scar` on first `trust_heavy`), fades out after `8.0 s` to keep draw calls lean.

### 9.3 Zero Soft-Lock Guarantee

- **LoS Guard:** Enemies never shoot through level geometry.
- **Bounds & Stall Failsafe:** Every `2.0 s`, `EnemyManager` checks active wave enemies: if `y < -15` or stuck without moving `> 0.3 m` for `10 s` while outside player sightline during a wave-clear objective, teleport to nearest valid zone spawn point; if still unreachable after `20 s` when last enemy alive, auto-highlight on radar + move directly toward player nav path.

---

## 10. Mission 2 (*Contagion*) Progression, Wave Scripting & Radio Comms

| Beat | Zone ID | Trigger | Encounter / Wave Script | Objective Banner | Radio Comms (Verified from `gameplay.mp4` & Script) |
| --- | --- | --- | --- | --- | --- |
| **0. Intro** | `briefing_room` | Mission start | Safe starting atrium; USP45 + MP5KA4 equipped; Optional **Trust Data Disk #1** hidden via ASE on side wall. | *Proceed to Airport Security* | **John Adams:** *"Remember, everything you see and hear will be relayed to us via the visor we provided you."*<br>**Michael Ford:** *"Hold on a minute—you still haven't explained what's going on here."*<br>**John Adams:** *"I don't know, Mr. Ford. Something's wrong. I can't get in contact with my other agents. Be careful."* |
| **1. Security Ambush** | `security_checkpoint` | Cross metal detector arch | `alarm_metal_detector` blares! **Wave 1:** `3x trust_trooper` + `1x trust_smg` behind luggage belts & ad kiosks; `1x` red O₂ canister. | *Eliminate Hostile Agents* | **Michael Ford:** *"Your men are firing on me! What the hell is going on here?!"*<br>**John Adams:** *"If these men are attacking you, they must be working for Prometheus—and you have to eliminate them!"*<br>*(PA background: "Firearms carried as checked baggage must be packed in a locked container and declared at check-in.")* |
| **2. Ticket Hall** | `ticket_hall` | Clear Wave 1 & advance | **Checkpoint 1.** **Wave 2:** `2x trust_trooper` + `2x trust_smg` + `1x trust_heavy` (drops **SCAR**). Human Weapons Restock Crate + `health_large` behind Aero-Evac desk. | *Push Through Ticket Concourse* | **John Adams:** *"Somehow, Prometheus has turned our own men against us. I don't like this any more than you do, Mr. Ford, but you'll have to defend yourself if you're going to catch up with Prometheus."* |
| **3. Main Concourse Battle** | `main_concourse` | Enter main atrium | **Checkpoint 2.** **Wave 3A:** `2x balcony_sniper` on upper walkways + `3x trust_smg` + `2x trust_trooper` among seating rows & `3x` explosive O₂ canisters. Optional **Trust Data Disk #2** via ASE behind pillar. | *Clear Main Terminal Concourse* | *(PA background: "Do not accept any packages to carry for anyone.")*<br>**John Adams:** *"Watch the upper concourse—snipers on the balconies! Use the cover and take them down!"* |
| **4. Rappel Ambush** | `main_concourse` | Cross mid-concourse trigger OR 50% of Wave 3A dead | **Wave 3B (Scripted Rappel):** `3x rappel_commando` descend on ropes from the vaulted ceiling skylight + `1x trust_heavy` enters far gate. Clearing Wave 3 unlocks the Escalator Security Gate (also hackable/previewed via ASE). | *Survive the Rappel Ambush* | **John Adams:** *"Incoming! Armored units dropping from the ceiling!"*<br>*(On clear):* **John Adams:** *"Keep going! Prometheus is heading for the subway terminal under the airport!"* |
| **5. Escalator Ambush** | `escalator_corridor` | Descend toward lower landing | **Checkpoint 3.** Green-tinted utility corridor + escalator ramp. **Wave 4:** `3x trust_trooper` + `2x trust_smg` counter-attack from lower landing flanked by `2x` chain-reactive O₂ canisters. | *Descend to the Metro Station* | **John Adams:** *"Clear the escalator—watch those pressurized canisters on the lower landing!"* |
| **6. Metro Platform** | `metro_station` | Enter vaulted Metro hall | **Checkpoint 4.** Iconic D.C. Metro coffered-arch platform + parked red/silver train. **Wave 5:** `2x trust_smg` + `2x trust_heavy` + `1x balcony_sniper` (mezzanine). Optional **Trust Data Disk #3** via ASE by control booth; `health_large` + ammo crate. | *Secure the Metro Platform* | **John Adams:** *"Prometheus and his men are on the subway! You have to get onboard that train!"* |
| **7. Train Finale** | `metro_train` | Board forward Metro train car (`metroExit` trigger) | Train doors lock/horn sounds (`metro_horn`), TPC power-cell sparks overload -> blinding flash + explosion climax (`explosion_canister` + whiteout + screen shake) -> **Mission Complete** screen with stats (Time, Accuracy, Headshots, Enemies Eliminated, Trust Disks `X/3`) & Restart. | *Board the Forward Metro Car* | **John Adams:** *"Wait—those are Transporter Power Cells! Ford, get down—!"* *(Blast)*<br>**John Adams (Debrief):** *"Mr. Ford, respond! Prometheus wasn't on that train... but the All-Seeing Eye is intact. Secure it and await extraction."* |

---

## 11. Quantum3 Engine Visual Signature (Babylon.js Translation)

High Voltage Software's **Quantum3** engine achieved its distinct 2009 HD-on-Wii aesthetic through multi-pass TEV material depth and punchy post-processing. Our Babylon.js renderer translates those exact pillars into modern PBR + `DefaultRenderingPipeline`:

| Quantum3 Pillar | Original Wii Implementation | Babylon.js Concrete Target |
| --- | --- | --- |
| **Tangent-Space Normal Mapping** | Multi-pass bump mapping with adjustable depth per surface | `PBRMaterial.bumpTexture` on all floors, concrete walls, pillars, weapon slides, and enemy armor (`bumpTexture.level`: `0.75 – 1.15`). |
| **Gloss & Environment Specularity** | Gloss/detail maps + spherical/cube environment reflections | Low roughness (`0.22 – 0.38`) + high metallic (`0.65 – 0.85`) on polished airport terrazzo, brushed steel railings, chrome USP45/MP5 receivers, and glass facades; scene `environmentTexture` (procedural studio/airport IBL) for crisp specular highlights. |
| **Material-Based Bloom** | Full-screen post-process bloom on emissives & bright speculars | `DefaultRenderingPipeline`: `bloomEnabled: true`, `bloomThreshold: 0.68`, `bloomWeight: 0.42`, `bloomKernel: 48`, `bloomScale: 0.5`. Emissive intensities `1.6 – 3.5` on departure boards, backlit ads (`berconi&escher`, `Aero-Evac Inc.`), enemy cyan visors, ASE orb, and muzzle flashes. |
| **Moody High-Contrast Color Palette** | Cool steel-blue airport interiors + emerald corridor haze vs warm twilight sky & hot orange combat flashes | Ambient cool slate `#4A6578`; overcast D.C. amber-gold window directional key `#DFC096` (`intensity: 1.35`); corridor neurotoxin/fluorescent emerald accent `#38E89A`; hot amber muzzle/blast lights `#FF9B30`. |
| **Dynamic Combat Lights** | Real-time per-pixel dynamic lights on weapon fire & gadgets | Pooled short-lived `PointLight`s: Muzzle flash (`intensity: 4.5`, `range: 10 m`, `0.06 s`), Explosion (`intensity: 12.0`, `range: 22 m`, `0.35 s`), ASE beam (`intensity: 3.2`, `range: 12 m`, `#38E4FF`), Metal detector alarm strobe (`#FF2A2A` at `4 Hz`). |
| **HUD Visor Style** | Curved translucent cyan/slate visor brackets (top-left HP + 5 grenade pips, top-right weapon silhouette + mag/res, center distance diamond) | Crisp vector/canvas HUD matching `gameplay.mp4`: top-left angled dark slate bracket with green→amber→red HP bar + 5 grenade icons; top-right weapon silhouette + `mag / reserve`; dynamic 4-tick crosshair turning `#FF3838` on enemies; corner threat radar; radio subtitle bar with speaker badge & waveform. |
| **Target Performance** | Locked `30 FPS` on Wii 480p | Locked `60 FPS` at `1280×720` and `1920×1080` in WebGL2 (`fxaaEnabled: true`, ACES tone mapping, `graphicsQuality` toggles shadow map size `512/1024/2048` & bloom). |

---

## 12. Difficulty Scaling Reference (Homeland Security Advisory Tiers)

Honoring *The Conduit*'s five Homeland Security tiers (**Low**, **Guarded [Default]**, **Elevated**, **High**, **Severe**), base numeric values in `physics-tuning.json` represent **Guarded (Normal)** (`1.0x`), with optional scaling table (`enemyDamageMult`, `enemyHpMult`, `enemyAccuracyMult`, `pickupHealMult`) included in `physics-tuning.json` for clean extensibility.
