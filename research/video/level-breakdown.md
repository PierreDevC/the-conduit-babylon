# The Conduit (Wii) — Frame-by-Frame Video & Level Breakdown

- **Source Video:** `https://youtu.be/yNjN8nYmVcI?si=OujbVTD4MMVQwi6P`
- **Video Title:** *The Conduit - Wii Gameplay 1080p (Dolphin GC/Wii Emulator)* (Uploader: John GodGames, 2014-01-04)
- **Downloaded Copy:** `research/video/gameplay.mp4` (1280×720, 30 fps, 17:40 / 1060s)
- **Captions / Dialogue:** `research/video/gameplay.en.vtt`
- **Overview Contact Sheets:** `research/video/sheets/sheet_01.jpg` – `sheet_17.jpg` (5×5 grids, 2.5s intervals covering 00:00–17:40)
- **High-Res Keyframes (720p PNG):** `research/video/frames/` (65 verified frames; exact filenames cited throughout)

---

## 1. Exact Mission Identity & Video Structure

The 17:40 gameplay video contains **two consecutive campaign missions** (confirmed on the Profile Select screen at `00:21`, frame `02_00m21s_profile_select_missions.png`):

| Segment | Time Range | Campaign Mission | Setting & Protagonist Attire | Key Value for Our Babylon.js Build |
|---|---|---|---|---|
| Menus | `00:00–00:31` | Title / Profile Select / Main Menu | Dark blue-grey hex/conspiracy backdrop (`01_00m18s_title_screen.png`, `02_00m21s_profile_select_missions.png`) | Visual motif for title screen & hex-grid UI (`29b_08m48s_m2_opening_cutscene_hands.png`). |
| **Part 1** | `00:32–08:47` | **Mission 01: Threshold** *(Prologue / Flash-forward)* | **Washington, D.C. Metro (Union Station — Red Line)**; Ford wears blue-lit tactical **Trust Exo-Suit** (`03_00m36s_m1_intro_ase_pickup.png`, `07_01m26s_m1_shotgun_reload_suit_arm.png`). | Primary reference for **DC Metro architecture, Union Station coffered vault, Metro train interior/exterior, ASE scanner UI/beam, SCAR scope, explosive red gas cylinders, and ammo supply crates**. |
| **Part 2** | `08:48–17:40` | **Mission 02: Contagion** *(Flashback — 5 days earlier)* | **Ronald Reagan Washington National Airport** *(Terminal Concourse → Security → Metro Station)*; Ford wears a **dark business suit + silver wristwatch** (`30_08m56s_m2_airport_start_usp45_kiosk.png`, `41_11m08s_m2_main_concourse_mid_combat.png`). | Primary reference for **Reagan National Airport level layout, architecture, signage, lighting, Trust Agents & Armored Troopers, USP45 & MP5KA4 weapons, mezzanine snipers, and Metro exit chase**. |

> **Architectural Synergy Note for `@level-builder` & `@assets-vfx`:** Because the video ends at `17:34` just as Michael Ford sprints through the Airport Security checkpoint toward the `M Metro Station` exit (`54_17m33s_m2_metro_exit_sprint_overhead_sign.png`), **Mission 01 (`02:54–06:25`) provides the exact authentic Washington Metro station & train car reference** needed to build the underground Metro station & train finale seamlessly after the Airport Security/Escalator descent!

---

## 2. Full Room-by-Room Walkthrough Map

### PART A — Mission 02: Contagion (Reagan National Airport, `08:48–17:40`)

#### Room M2-1: Arrival / Check-In Concourse Lobby (`08:48–09:34`)
- **Reference Frames:** `30_08m56s_m2_airport_start_usp45_kiosk.png`, `31_09m03s_m2_arrival_lobby_aero_evac.png`, `32_09m10s_m2_lobby_firefight_suited_agent.png`, `33_09m20s_m2_usp45_reload_animation.png`
- **Dimensions & Proportions:** ~22m wide × 28m deep, ceiling height ~7.5m with recessed warm-white clerestory skylight bays flanked by dark steel roof ribs.
- **Architectural Landmarks:**
  - Symmetrical **Check-In / Departures** (left) and **Check-In / Arrivals** (right) ticket counters with illuminated white-on-brown signs (`30_08m56s`).
  - Central ceiling-suspended angled **Flight Information Monitor cluster** (3 green/yellow/blue LCD banks).
  - Overhead directional beam: `Information | ^ Terminal 1 2 / Shops / (red circle) Security | ^ Courtesy Telephones / [M] Metro Station` (`32_09m10s`).
  - Hanging banners: `you need to escape... let us take you away! Aero-Evac Inc.` (white/blue with helicopter art) and `Washington D.C. welcomes the National Guard's 276th MP Battalion` (`30_08m56s`, `32_09m10s`).
  - Vertical pillar banners: `feel secure? RGS` (`30_08m56s`).
  - Far rear exit corridor features a **walk-through security metal detector arch** beneath a glowing red security beacon (`32_09m10s`, `33_09m20s`), with a glowing red `GATE 1` sign on the left wall (`33_09m20s`).
- **Cover Placement:**
  - Center backlit double-sided ad kiosks: **Abraham Lincoln hedge-fund ad** (`who is managing your hedge funds? do you trust them? berconi&escher`, `30_08m56s`), **blue Washington Monument theater ad** (`BOULEVARD 7 / THE CUNEO / WARNER THEATRE / WASHINGTON, D.C.`, `sheet_09` row 5), and **WELCOME TO WASHINGTON DC** (`sheet_09` row 4).
  - Rows of dark metal airport waiting chairs along right wall, scattered rolling black/grey hard-shell suitcases, upturned luggage cart/crate near rear doorway.
- **Lighting & Palette:** Cool slate-grey terrazzo/carpet floor (`#3D464E`) with painted floor markings and subtle metallic reflection; dark charcoal walls (`#2B3033`); warm overhead skylight glow (`#E8DFC0`) contrasted against cool cyan/blue emissive kiosks (`#2EA8FF`) and crisp white Lincoln kiosk glow (`#E6EEF2`).

#### Room M2-2: Missing Persons Memorial Corridor (`09:35–09:49`)
- **Reference Frames:** `34b_09m40s_m2_portrait_gallery_corridor.png`, `sheet_10` row 2
- **Dimensions & Proportions:** ~4.5m wide × 18m long, flat ceiling ~3.4m high (tight choke transition).
- **Landmarks:** Both dark charcoal walls are plastered with dozens of **MISSING PERSON** paper flyers (red header bar + mugshot portrait + text) depicting the D.C. abduction/contagion panic (`34b_09m40s`). Floor has dark carpet center runner bordered by subtle magenta/yellow floor trim stripes.
- **Cover:** Open sightline with minimal cover (one small wheeled suitcase on far right near exit); forces close-quarters pistol/SMG reaction against an ambushing agent at ~6m.
- **Lighting & Palette:** Dim overhead fluorescent wash (`#4C555C`) opening into warm golden-amber daylight ahead (`#D9B46C`).

#### Room M2-3: Curved Checkerboard Panoramic Concourse (`09:50–10:12`)
- **Reference Frames:** `35b_09m54s_m2_curved_checkerboard_sunset.png`, `37b_10m01s_m2_green_flash_check.png`, `sheet_10` rows 3–4
- **Dimensions & Proportions:** ~7m wide × ~32m sweeping left-hand curve (~65° arc), vaulted glass-and-steel roof height ~6.5m with overhead arched trusses and angled roof skylights.
- **Landmarks:**
  - Iconic **diagonal black-and-white checkered floor tiles** (`#1B1F22` / `#D8DCE0`) with high glossy specular reflection (signature Quantum3 normal/gloss showcase).
  - Floor-to-ceiling **curved curtain-wall windows** on the outer (right) wall with dark steel vertical mullions, revealing an overcast **golden-hour sunset airport tarmac** with parked **white-and-turquoise airliners** and terminal buildings (`35b_09m54s`, `37b_10m01s`).
  - Inner (left) curved wall with cylindrical grey structural columns wrapped with vertical `feel secure? RGS` banners and overhead `Aero-Evac Inc.` banner.
- **Cover Placement:** Low white rectangular HVAC/radiator units hugging the glass window base (~0.9m high), inner structural pillars (~0.5m diameter), stacked cardboard shipping boxes, rolling luggage bags.
- **Lighting & Palette:** Dramatic warm amber/gold sunset rim light (`#F0B654`) pouring from right windows across cool blue-grey interior shadows (`#364B57`).

#### Room M2-4: DHS Threat Advisory & Security Connector Hall (`10:13–10:21`)
- **Reference Frames:** `38b_10m14s_m2_threat_advisory_shieldwave.png`, `35_10m18s_m2_curved_checkerboard_concourse.png` *(actually flight-board portal at 10:18)*
- **Dimensions & Proportions:** ~4.5m wide × 12m L-shaped dogleg corridor, ceiling ~3.5m high.
- **Landmarks:**
  - Right wall: `shieldwave — protect your internet identity` dark red/grey ad poster.
  - Far wall (facing turn): **Homeland Security 5-Tier Threat Advisory chart** (`Understand the threat. Your life depends on it.` with horizontal rainbow bars: `severe` red, `high` orange, `elevated` yellow, `guarded` blue, `low` green — `38b_10m14s`).
  - Left wall: `National Guard's 276th MP Battalion` flag poster.
  - Exits directly around a double-sided bank of **12 Departure/Arrival Flight Information Monitors** + blue **Visual Paging Messages** screen (`35_10m18s`) into the Main Concourse.
- **Lighting & Palette:** Dark muted charcoal walls (`#222629`) lit primarily by neon-green (`#44FF55`), bright yellow (`#FFE033`), and electric blue (`#2080FF`) flight-board bloom.

#### Room M2-5: Reagan National Airport — Main Grand Concourse ("National Hall") (`10:22–16:18`)
- **Reference Frames:** `36_10m25s_m2_mp5ka4_reload_and_windows.png` *(wide concourse combat)*, `38_10m41s_m2_security_threat_advisory_hall.png` *(Courtesy Telephones bank)*, `39_10m45s_m2_flight_boards_courtesy_phones.png`, `40_10m52s_m2_main_concourse_wide_flags.png`, `41_11m08s_m2_main_concourse_mid_combat.png`, `42_11m25s_m2_main_concourse_mezzanine_balcony.png`, `43_11m46s_m2_main_concourse_gates_seating.png`, `44_11m58s_m2_floor_emblem_baggage_cart.png`, `45_12m36s_m2_trust_trooper_armor_close.png`, `46_13m23s_m2_visual_paging_monitor_close.png`, `47_15m32s_m2_gate_desk_sunset_tarmac.png`, `48_15m44s_m2_trust_trooper_visor_closeup.png`, `48b_15m47s_m2_trust_trooper_visor_clear.png`, `49_16m17s_m2_ammo_crate_open_airport.png`
- **Dimensions & Proportions:** Massive **~36m wide × 52m long** two-story vaulted arena, **~15m central ceiling height** with arched dark-steel lattice roof trusses modeled directly on **Reagan National Airport's Terminal B/C National Hall**.
- **Architectural Landmarks:**
  - **Grand Arched Clerestory Windows** at both ends of the hall with a **giant vertical American Flag** suspended inside each arch (`36_10m25s`, `39_10m45s`, `54_17m33s`).
  - **Two Elevated Mezzanine Balconies** (Height: ~5.2m above main floor) running along both long flanks/ends, with brushed steel safety railings, recessed warm ceiling downlights, `Understand the threat` DHS sign mounted on the upper wall, and doorways where **Mezzanine Snipers / Trust Troopers** emerge (`41_11m08s`, `42_11m25s`, `43_11m46s`, `48b_15m47s`).
  - **Center Floor Inlay:** Large circular **red/white/blue spoked airport emblem** inlaid into the dark slate-blue terrazzo floor (`42_11m25s`, `48b_15m47s`).
  - **Gate Alcoves (Left/West Wing):** Square structural columns topped with glowing red LED signs (`GATE 16`, `GATE 2`, `GATE 3`), dark-blue padded metal waiting bench rows (`48_15m44s`), gate check-in desks with angled blue `Destination / Arrival / Information` monitors, and tall tarmac windows showing a parked **white/turquoise airliner + airport control tower** against golden overcast dusk (`47_15m32s`).
  - **Courtesy Telephones Wall & Flight Monitor Banks (Right/East Wing):** Recessed bank of 4 stainless-steel payphones labeled `Courtesy Telephones` with a central flight screen (`38_10m41s`, `40_10m52s`), adjacent to freestanding double-sided Departure/Arrival LCD walls (`44_11m58s`).
  - **Overhead Directional Signboards:** Dark brown/grey backlit bars with arrows and color icons: `<- Gates / Information | ^ Terminal 2 / Shops / (red) Security | ^ Courtesy Telephones / [M] Metro Station` (`36_10m25s`, `48b_15m47s`).
  - **Banners & Ad Kiosks:** `Aero-Evac Inc.`, `National Guard's 276th MP Battalion`, `shieldwave`, `feel secure? RGS`, plus freestanding backlit kiosks (`BOULEVARD 7`, `berconi&escher`, `WELCOME TO WASHINGTON DC`).
- **Cover Placement (Tactical Arena Layout):**
  - Central **WTI Airlines blue-and-white electric baggage tug + trailer** (`42_11m25s`, `53_17m29s`) — primary mid-hall waist/chest cover.
  - Backlit freestanding ad kiosks (full-height hard cover blocking mezzanine snipers).
  - Double-sided flight monitor islands (`44_11m58s`) — hard flanking cover with an **openable yellow-striped Ammo Supply Crate** tucked at the base (`43_11m46s`, `49_16m17s`).
  - Rows of steel/vinyl gate seating benches (`48_15m44s`) and check-in counters (`47_15m32s`) — crouch/waist cover.
  - Luggage carts, stainless cylindrical trash bins, stacked suitcases, and **red wheeled explosive gas/oxygen cylinders** (`53_17m29s`, `54_17m33s`).
- **Lighting & Palette:** High-contrast dusk airport mood — cool steel-blue ambient shadow (`#2B3540`), warm golden-amber clerestory/sunset window spill (`#E8C67A`), vibrant emissive accents from cyan-blue kiosks (`#1E90FF`), neon green/yellow flight boards (`#50FF60` / `#FFE640`), red LED gate headers (`#FF2222`), and overhead warm downlights (`#FFF2D6`).

#### Room M2-6: Second Curved Panoramic Concourse & Flank Loop (`16:19–17:20`)
- **Reference Frames:** `50_16m36s_m2_second_curved_concourse_combat.png`, `50b_16m41s_m2_green_flash_check2.png`, `51b_16m58s_m2_second_concourse_trooper_attack.png`, `51c_16m53s_m2_trooper_closeup_corridor.png`, `52_17m21s_m2_cutscene_prometheus_cloaked.png` *(exit through monitor passage)*
- **Dimensions & Proportions:** Entered via a side corridor (`National Guard's 276th MP Battalion` archway, `sheet_16` row 5 tile 1) into a mirror/adjacent curved checkerboard panoramic concourse (~7m wide × 36m arc, ~6.5m ceiling) packed with cargo carts, cardboard crate stacks, and luggage barricades (`50_16m36s`, `50b_16m41s`), looping back through a security doorway facing a **Flight Information Monitor wall** (`52_17m21s`) into the far Security/Metro end of the Main Concourse.
- **Cover Placement:** Hand-truck dollies loaded with cardboard boxes, tall rolling cargo bins, baggage tug parked inside the curve (`sheet_17` row 2 tile 2), structural pillars, and window-base HVAC boxes.

#### Room M2-7: Security Checkpoint & Metro Station Exit (`17:21–17:40`)
- **Reference Frames:** `53_17m29s_m2_metro_station_sign_exit.png`, `54_17m33s_m2_metro_exit_sprint_overhead_sign.png`
- **Dimensions & Proportions:** Far end of the vaulted Main Concourse (~24m wide × 20m deep) narrowing into a **Security Checkpoint vestibule** (~12m wide) lined with **walk-through metal detector arches**, baggage X-ray belts/dividers, and overhead sign `<- Escalators | (red) Security | ^ [M] Metro Station` (`53_17m29s`).
- **Landmarks:**
  - Right flank: Full-height angled glass curtain wall with steel columns.
  - Left flank: `GATE 3` red pillar signs, `WELCOME TO WASHINGTON DC` and `BOULEVARD 7` kiosks.
  - Center: `WTI Airlines` baggage cart flanked by **two tall red wheeled explosive canisters** (one on each side, `53_17m29s`, `54_17m33s`).
  - Through the Security metal detector arches lies the descent to the **Escalators & Underground Metro Station** (objective diamond reads `195.67m`, `54_17m33s`).

---

### PART B — Mission 01: Threshold (DC Metro Subway & Union Station Reference, `00:32–08:47`)

*Documented in full both for completeness of the video breakdown and as the direct architectural/visual reference for our underground **Metro Station & Metro Train Car Finale**.*

1. **Room M1-1: Collapsed Subway Tunnel — Suit Calibration (`00:32–01:28`)** — `03_00m36s_m1_intro_ase_pickup.png`, `04_00m56s_m1_tunnel_start_hud.png`, `05_01m11s_m1_vent_drudge_drone.png`, `07_01m26s_m1_shotgun_reload_suit_arm.png`.
   - Arched ribbed concrete subway bore (~7m wide × 35m long, ~5.5m high) blocked by a collapsed ceiling crater with a **crashed police cruiser** nose-down in rubble, red/blue flashing roof lightbar, and fiery orange surface glow (`07_01m26s`). Sickly teal-green fluorescent tunnel palette (`#2D524E`).
2. **Room M1-2: Maintenance Corridor & Hatchery Room (`01:29–02:47`)** — `08_01m35s_m1_service_corridor_melee.png`, `09_01m52s_m1_hatchery_egg_sac.png`, `10_02m02s_m1_hatchery_room_overview.png`, `11_02m22s_m1_organic_door_lock.png`, `12_02m35s_m1_ase_scanner_charging_node.png`.
   - Industrial cinderblock/concrete utility rooms (~12m × 14m, ~4m ceiling) with cool cyan-green fluorescent tube fixtures (`#70FFEE`), rust-red stair handrails, electrical switchgear cabinets (`DANGER HIGH VOLTAGE`), wall ventilation grates, and an **ASE Organic Lock door** unlocked by scanning/charging 2 wall glyph nodes (`11_02m22s`, `12_02m35s`).
3. **Room M1-3: Blocked Metro Tunnel & Walk-Through Metro Train Car (`02:48–03:37`)** — `13_02m56s_m1_metro_train_platform.png`, `14_03m01s_m1_metro_train_interior.png`, `15_03m08s_m1_scar_rifle_tunnel.png`, `16_03m11s_m1_scar_scope_ads.png`.
   - **Exact DC Metro Train Car Design:** Brushed aluminum silver exterior with signature **wide burgundy/brown horizontal window stripe**, sliding biparting glass doors, square `M METRO` station sign (`13_02m56s`). Interior (`14_03m01s`): Warm cream/beige paneled walls, brushed steel end-door with `DO NOT CROSS` sign and `No Smoking` decal, paired **mustard-ochre & burgundy-red vinyl seats** with chrome grab handles, ribbed dark rubber center aisle runner, warm yellow overhead strip lighting!
4. **Room M1-4: Conduit Portal Utility Room & ASE Invisible Mine Room (`03:38–04:50`)** — `17_03m47s_m1_conduit_portal_spawn.png`, `18_03m54s_m1_conduit_room_grenade_hud.png`, `19_04m26s_m1_ase_invisible_path_room.png`, `19b_04m32s_m1_ase_active_hud_orb.png`.
   - Utility room with twin **red explosive gas cylinders in a floor cage** (`18_03m54s`), swirling orange-gold **Drudge Conduit** portal, followed by an alien-infested room where the ASE reveals invisible floating orange proximity mines & hidden path glyphs (`19b_04m32s`).
5. **Room M1-5: Long Metro Tunnel Firefight (`04:51–05:49`)** — `20_04m56s_m1_subway_tunnel_cover.png`, `21_05m17s_m1_strike_rifle_firing.png`, `22_05m42s_m1_ammo_supply_crate.png`.
   - Straight arched concrete subway tunnel (~8m wide × 90m long) with concrete utility boxes/pillars as crouch cover (`20_04m56s`) and a **bright yellow-striped Military Ammo Supply Crate** along the right track wall (`22_05m42s`) that flips open to show 4 black ammo cases inside (`Human weapon restocked.`).
6. **Room M1-6: Union Station (Red Line) Metro Platform Concourse (`05:50–06:24`)** — `23_05m58s_m1_union_station_metro_concourse.png`, `23b_05m55s_m1_union_station_wide_tracks.png`, `24_06m03s_m1_union_station_pylon_kiosk.png`.
   - **Exact DC Metro Station Architecture:** Iconic Harry Weese **brutalist waffle-coffered concrete arched barrel vault** (~18m span × 45m long × ~10m peak height) with recessed square coffers and indirect warm uplighting along the side parapets.
   - **Floor:** Signature **terracotta/brown hexagonal quarry tile** (`#7A462B`) along elevated side platforms bordered by grey granite safety curbs studded with **flush-mounted glowing circular amber/white warning lights** (`23b_05m55s`).
   - **Tracks & Landmarks:** Recessed double train track bed (~1.2m below platform) with a parked silver-and-burgundy Metro train car at the far tunnel mouth, black rectangular **Metro Pylon** with top beacon light, red circle icon, and vertical white text `Red Line / Union Station` (`23b_05m55s`), plus freestanding backlit ad kiosks (`BOULEVARD 7`, `berconi&escher`).
7. **Room M1-7: Upper Mezzanine — Giant Conduit Portal Hall (`06:25–08:47`)** — `25_06m26s_m1_giant_conduit_room_entry.png`, `26_06m33s_m1_giant_conduit_room_wide.png`, `27_07m47s_m1_giant_conduit_ad_kiosks.png`, `28_08m32s_m1_entering_portal_transition.png`.
   - Accessed via dual concrete stairs from Union Station platform (`sheet_07` row 1 tiles 3–4). Wide vaulted stone-block ticketing concourse (~28m × 30m, terracotta hex floor, arched station entrances, backlit ad kiosks and black ticket turnstile blocks as cover) dominated by a massive 8m-tall swirling amber-gold **Giant Conduit Portal** ringed by dark metallic-organic tentacles (`26_06m33s`). Stepping into the portal flashes pure white-gold (`28_08m32s`) into the grey hex-grid **Mission Completed** screen (`29b_08m48s_m2_opening_cutscene_hands.png`).

---

## 3. Exact HUD Layout & Visor UI

Verified across `04_00m56s`, `16_03m11s`, `18_03m54s`, `19b_04m32s`, `24_06m03s`, `32_09m10s`, `39_10m45s`, `41_11m08s`, `45_12m36s`, `46_13m23s`.

| Screen Region | Component | Exact Visual Design & Behavior | Frame Citations |
|---|---|---|---|
| **Top-Left (Primary)** | **Health Bar** | Sleek beveled dark translucent capsule (`rgba(12,16,20,0.75)`) with crisp thin white tech-corner brackets (`1.5px`). Inner horizontal bar fills bright emerald green (`#28DC3C`), drains right-to-left leaving dark crimson-tinted empty track (`#401818`). Below ~15% HP, remaining sliver turns **bright red** (`#FF2222`, `45_12m36s`). | `04_00m56s`, `42_11m25s`, `45_12m36s` |
| **Top-Left (Below Health)** | **Grenade Tray** | Matching beveled frame split into 2 cells: **Left cell** shows white silhouette of active grenade type (Frag Grenade pine-cone or Radiation trefoil); **Right cell** shows reserve grenade icons — **max 5 Frag grenades** (`1` active in left cell + `4` reserve icons in right cell, confirmed by `Grenade stock currently at maximum.` in `49_16m17s`; Mission 1 also displays mixed Frag + Radiation icons in the tray, `21_05m17s`). | `18_03m54s`, `21_05m17s`, `49_16m17s` |
| **Top-Left (Below Tray)** | **Status / Objective Event Feed** | Stack of up to 3–4 left-aligned clean futuristic sans-serif lines (`~16px`), color-coded: **Yellow** (`#F5E842`) = `Objective Added` / `Objective Updated` / `Objective Completed`; **Light Blue** (`#6CB4FF`) = `Checkpoint Reached`; **White** (`#FFFFFF`) = `Picked up ammo for MP5KA4.`, `Picked up Frag Grenade.`, `Human weapons restocked.`, `Health currently at maximum.`, `Ammo stock currently at maximum.`, `Out of Ammo`. | `18_03m54s`, `23b_05m55s`, `35b_09m54s`, `sheet_12` row 4 |
| **Top-Right (Primary)** | **Active Weapon & Ammo Box** | Matching beveled dark translucent frame with white corner brackets. Upper half: crisp white side-profile weapon silhouette. Lower half: **7-segment digital LED readout** `MAG / RESERVE` separated by diagonal slash (e.g., `032 / 224`), dimmed leading zeroes (`88`), **turns bright yellow** when magazine is critically low/empty (`000` / `001` in `40_10m52s`, `41_11m08s`). | `04_00m56s`, `32_09m10s`, `40_10m52s` |
| **Top-Right (Sub-box)** | **Holstered Secondary Weapon** | Smaller beveled box docked directly under active weapon showing dimmed grey silhouette of carried 2nd weapon (2-weapon carry limit). | `04_00m56s`, `36_10m25s` |
| **Top-Right (ASE Mode)** | **ASE Scanner Box** | Replaces weapon/ammo box with a single beveled frame showing a crisp white **All-Seeing Eye inside a cogwheel** icon on left + horizontal/vertical charge segments on right when charging a lock node. | `19b_04m32s`, `sheet_03` row 3 |
| **Center (Dynamic)** | **Crosshair / Reticle** | **Human weapons:** White open circle with 4 outer cardinal tick marks; **turns RED** when directly over an enemy hitbox (`34b_09m40s`, `39_10m45s`, `50_16m36s`), expands into 4 wide glowing arcs during full-auto recoil bloom (`35b_09m54s`, `36_10m25s`, `39_10m45s`). **Strike Rifle:** Alien 3-pip radial teardrop + bottom crescent reticle (`21_05m17s`, `24_06m03s`). | `04_00m56s`, `21_05m17s`, `34b_09m40s`, `39_10m45s` |
| **Center (Lock-on / Target Info)** | **Target Health Bar & Brackets** | When aiming at/locking onto an enemy: faint white L-shaped corner brackets frame target, a **vertical green health bar** appears on the left edge of the bracket (draining downward), and exact **distance in meters** (`5.80m`, `17.18m`, `29.97m`) appears underneath. | `23b_05m55s`, `34b_09m40s`, `36_10m25s`, `40_10m52s` |
| **Full-Screen (ADS / Zoom)** | **SCAR Scope & Visor Zoom** | **SCAR Scope (`16_03m11s`):** Blurred outer periphery + sharp black sniper mil-dot crosshairs with center box, vertical/horizontal ticks, and left curved rangefinder arcs. **Visor Binocular Zoom (`46_13m23s`):** Translucent blue-grey chamfered octagon visor mask framing the viewport. | `16_03m11s`, `46_13m23s` |
| **World-Space / Screen Edge** | **3D Objective Waypoint & Directional Chevrons** | Floating translucent white **4-chevron diamond marker** with distance in meters below (`47.06m`, `48.77m`, `195.67m`, `221.58m`). When objective is off-screen, a subtle **amber/orange `<` or `>` chevron** appears on the left/right screen edge (`16_03m11s`, `19b_04m32s`). | `23b_05m55s`, `49_16m17s`, `54_17m33s` |
| **Center Ring** | **Damage Direction Arc** | Thick translucent red curved arc around center screen pointing toward incoming fire direction (`sheet_14` row 1 tile 4, `sheet_17` row 2 tile 5 & row 3 tile 3). | `sheet_14`, `sheet_17` |
| **Bottom-Center** | **Context / Pickup Prompt** | Crisp white sans-serif text with button icon: `Hold [-] to swap for SCAR`, `Hold [-] to swap for Strike Rifle`, `[icon] to reload`, `[icon] to throw a grenade`. | `07_01m26s`, `18_03m54s`, `19_04m26s`, `45_12m36s` |
| **Radar / Radio UI** | **Important Authenticity Note** | **No static minimap/radar appears in the raw Wii HUD** (navigation relies on the 3D distance diamond + edge chevrons + ASE pulse; our Babylon.js HUD may include the requested corner radar as an enhanced tactical element styled in the same dark translucent white-bracket Conduit frame). **Radio comms** play as crisp voice-over with subtle radio filter and **no blocking portrait popup** during live combat (optional non-intrusive bottom subtitle/comms bar fits cleanly without colliding with top-left/top-right HUD boxes). | All gameplay frames |

---

## 4. Weapons & ASE Scanner Inventory

| Weapon / Device | Missions Seen | Silhouette & Viewmodel Visuals | Mag / Reserve Seen | Fire Rate, Recoil & Reload Timing | Reticle / ADS | Frame Citations |
|---|---|---|---|---|---|---|
| **USP45 (Tactical Pistol)** | Mission 02 (`08:48–17:40`) | Two-tone brushed **stainless-silver slide**, matte black polymer lower frame, glowing white 3-dot rear/front iron sights, held two-handed in black suit sleeves + silver wristwatch (`30_08m56s`, `32_09m10s`). | `18 / 126` (7 spare mags; verified via `6 / 126` in `32_09m10s` and `13 / 108` after one 18-rd reload in `33_09m20s`) | Semi-auto (~4–5 shots/sec tap fire), crisp upward muzzle flip, bright yellow-orange muzzle flash, **~1.4s reload** (slide tilted left, fresh mag slammed upward, slide racked — `45_12m36s`, `sheet_09` row 5 tile 4). | Standard white circle + 4 ticks; turns red on target (`34b_09m40s`). | `30_08m56s`, `32_09m10s`, `33_09m20s`, `34b_09m40s`, `45_12m36s` |
| **MP5KA4 (Compact SMG)** | Mission 02 (`09:50–17:40`) | Compact matte-black receiver with **specular silver top spine**, circular hooded front sight post, chunky rear drum sight, red H&K selector markings on left side of receiver, curved steel mag (`38_10m41s`, `41_11m08s`, `49_16m17s`). | `32 / 224` (7 spare mags) | High full-auto ROF (~750–800 RPM; burns 32 rounds in ~2.5s), large blazing orange-white muzzle flash (`36_10m25s`, `39_10m45s`), moderate steady climb + reticle bloom; **~1.9s reload** (tilt gun right, slap out/in mag, left hand slaps forward charging handle — `41_11m08s`, `49_16m17s`). | Standard circle + 4 ticks; expands into 4 wide bloom arcs while firing (`35b_09m54s`, `39_10m45s`). | `35b_09m54s`, `36_10m25s`, `38_10m41s`, `39_10m45s`, `41_11m08s`, `49_16m17s` |
| **SCAR (Scoped Assault Rifle)** | Mission 01 (`03:00–05:05`), dropped by Trust Troopers in Mission 02 (`12:36`, `16:17`, `16:58`) | Dark tactical rifle with top rail-mounted **green-tinted cylindrical optic scope**, angled stock, blue exo-suit gloved support hand (`15_03m08s`, `sheet_04` row 2). | `36 / 252` (7 spare mags) | Controllable automatic / burst fire (~550–600 RPM), tight grouping, **~2.0s reload** (`sheet_04` row 3 tile 2). | Hipfire: standard circle+ticks; **ADS Scope (`16_03m11s`):** full-screen blurred vignette + sharp black mil-dot sniper reticle with rangefinder arcs. | `15_03m08s`, `16_03m11s`, `45_12m36s` |
| **SPAS-12 (Combat Shotgun)** | Mission 01 (`00:50–05:15`) | Chunky black tactical shotgun with ventilated barrel heatshield, folding top skeleton stock with circular holes, dual tube + barrel profile (`04_00m56s`, `07_01m26s`). | `8 / 56` | Pump/semi-auto (~1.1s between blasts), heavy upward recoil kick (`06_01m17s`), **shell-by-shell reload** (~0.5s/shell, gun tilted up-left showing glowing blue wrist HUD on exo-suit — `07_01m26s`). | Standard circle + 4 ticks (`04_00m56s`). | `04_00m56s`, `06_01m17s`, `07_01m26s`, `14_03m01s` |
| **Strike Rifle (Drudge Bio-Weapon)** | Mission 01 (`05:12–08:30`) | Organic dark chitinous alien rifle housing a **blazing glowing orange-amber plasma core orb** in its belly and 3 orange optic dots on top (`21_05m17s`, `26_06m33s`). | `36 / 144` (bio-mass) | Rapid energy-bolt auto (~500 RPM), fires glowing orange plasma streaks, reload squeezes/pulses bio-core. | Unique alien **3-teardrop + bottom crescent** reticle (`21_05m17s`, `24_06m03s`). | `21_05m17s`, `23b_05m55s`, `24_06m03s`, `26_06m33s` |
| **Frag & Radiation Grenades** | Mission 01 (`03:54+`), Mission 02 (`08:56+`) | Thrown toward reticle (`The grenade will travel to the reticle`, `sheet_04` row 5); Mission 02 starts with 2 Frags (`1` active + `1` reserve, `32_09m10s`) and caps at **5 max Frags** (`1` active + `4` reserve, `49_16m17s`). Mission 1 also uses **Radiation Grenades** (green trefoil HUD icon, `19_04m26s`). | Max `5` Frags (`1` active + `4` reserve) | ~2.5–3s fuse; fiery orange explosion with sparks & debris (`sheet_05` row 1). | Reticle target point. | `18_03m54s`, `19_04m26s`, `49_16m17s` |
| **All-Seeing Eye (ASE)** | Mission 01 (`00:36`, `02:25–02:42`, `04:26–04:45`) | Metallic dark-grey **spherical alien orb** hovering above Ford's outstretched left palm, with glowing **amber-orange concentric iris ring** on its face (`03_00m36s`, `19b_04m32s`, `sheet_03` row 3). | Unlimited (recharging energy) | Equips instantly; casts a **volumetric white conical scanner beam** that projects a circular **concentric radar-eye holographic decal** onto walls (`19b_04m32s`), revealing hidden alien glyphs, **invisible orange floor mines**, and **organic lock charge nodes** (hold fire ~2.5s to charge a node from blue → glowing gold until it unlocks — `12_02m35s`, `sheet_03` row 3). | Beam projection ring + Top-right Eye-Cog HUD icon (`19b_04m32s`). | `03_00m36s`, `12_02m35s`, `19b_04m32s`, `sheet_03` row 3 |

---

## 5. Enemy Encounters, Waves, Hazards & Pickups

### Mission 02: Contagion (Reagan National Airport — `08:48–17:40`)

1. **Encounter M2-E1 — Arrival Lobby Ambush (`09:04–09:34`, `32_09m10s`, `sheet_09` rows 4–5):**
   - **Trigger:** Immediately after John Adams warns *"I can't get in contact with my other agents. Be careful."* and *"These men are firing on you!"*
   - **Enemies:** ~4–5 **Suited Trust / Secret Service Agents** (black business suits, white shirts, dark sunglasses/earpieces, wielding USP45 pistols and MP5s).
   - **Behavior:** Advance out of the rear red-lit doorway and flank around the `berconi&escher` and `BOULEVARD 7` kiosks (`32_09m10s`); yell *"Kill him!"* (`09:31`). Drop glowing white ammo/weapon pickups on death (`32_09m10s` left floor).
2. **Encounter M2-E2 — Missing Persons Hallway Ambush (`09:38–09:47`, `34b_09m40s`):**
   - **Enemies:** 2 Suited Trust Agents popping around the corridor bend at ~6m range. Note: Ford already starts Mission 2 carrying the **MP5KA4** in his holstered secondary slot (`32_09m10s`, `33_09m20s`) and first switches to it at the end of this hallway before entering Room M2-3 (`sheet_10` row 3 tile 1).
3. **Encounter M2-E3 — Curved Checkerboard Concourse Skirmish (`09:51–10:12`, `35b_09m54s`, `37b_10m01s`):**
   - **Trigger:** Checkpoint triggers upon entering curved concourse (`35b_09m54s`).
   - **Enemies:** 4–5 Suited Trust Agents positioned along the curve using structural columns and luggage as cover; advance aggressively down the checkered floor.
   - **Pickups:** Enemies drop **MP5KA4 ammo** (`Picked up ammo for MP5KA4.`) and **green glowing health pickups** (triggers brief emerald-green screen bloom + restores ~35–45% HP, e.g., `37b_10m01s` → `sheet_10` row 4 tile 4 → `38b_10m14s`).
4. **Encounter M2-E4 — Main Grand Concourse Multi-Wave Battle (`10:22–16:05`, `36_10m25s`–`49_16m17s`):**
   - **Trigger:** Entering National Hall past the Flight Information Monitor bank.
   - **Wave 1 (`10:22–11:15`, `36_10m25s`, `39_10m45s`, `40_10m52s`):**
     - Ground level: 4–5 Suited Trust Agents positioned behind the `WTI Airlines` baggage tug, gate benches, and ad kiosks (`20–30m` engagement distance).
     - Upper Mezzanine (Left/West above `National Guard's 276th MP Battalion` banner): **2 Elevated Balcony Troopers/Snipers** firing down from behind the steel railing (`40_10m52s`, `41_11m08s`).
   - **Wave 2 — Armored Trust Troopers & Opposite Mezzanine (`11:16–12:42` & replay `13:20–16:00`, `43_11m46s`, `45_12m36s`, `48b_15m47s`):**
     - **New Archetype — Armored Trust Trooper (`45_12m36s`, `sheet_15` row 2 tile 2, `sheet_17` row 2 tile 5):** Heavy olive-drab/charcoal segmented combat armor, knee pads, ammo pouches, full helmet with **bright glowing cyan-green visor/goggles**, wielding **SCAR assault rifles** (can be swapped via `Hold - to swap for SCAR`). Noticeably higher HP than suited agents (takes ~12–18 MP5 body hits or rapid headshots) and aggressive flanking pushes!
     - **Flankers:** Trust Troopers flank right up behind the Flight Monitor wall (`45_12m36s`, `sheet_15` row 2 tile 2 — killed the player on attempt 1 at `12:42`!).
     - **Opposite Mezzanine Snipers (`43_11m46s`):** 2 additional riflemen appear on the far elevated balcony above the `shieldwave` banner (`27.48m` range), forcing player to use gate seating rows (`48_15m44s`) and check-in counters (`47_15m32s`) as cover.
   - **Hazards & Pickups in Main Concourse:**
     - **Ammo Supply Crate (`43_11m46s`, `49_16m17s`):** Yellow-striped tactical footlocker positioned at the base of the flight information monitor wall; walking up opens its lid and prints `Human weapons restocked.` (refills USP45 + MP5KA4 to full!).
     - **Red Wheeled Explosive Canisters (`53_17m29s`, `54_17m33s`):** Tall red pressurized cylinders on hand-trucks near the `WTI Airlines` baggage cart and ad kiosks.
     - **Enemy Drops:** MP5KA4 ammo, Frag Grenades, dropped SCAR rifles, and emerald-green health pickups (`sheet_16` row 1 tile 2).
5. **Encounter M2-E5 — Second Curved Concourse Ambush (`16:28–17:18`, `50_16m36s`, `50b_16m41s`, `51b_16m58s`, `51c_16m53s`):**
   - **Trigger:** Checkpoint + Objective Update (*"heading for the subway terminal under the airport"* — `16:04`) upon taking the side corridor (`National Guard's 276th MP Battalion`) into the second curved panoramic concourse.
   - **Enemies:** Tightly packed squad of **4 Suited Agents** (`50b_16m41s`) immediately followed by **4–5 Armored Trust Troopers** with glowing cyan visors advancing down the curve behind cargo carts (`51b_16m58s`, `sheet_17` rows 2–3).
6. **Encounter M2-E6 — Cutscene & Metro Exit Sprint (`17:21–17:40`, `53_17m29s`, `54_17m33s`):**
   - **Scripted Event (`17:21–17:29`, `53_17m29s`):** Letterboxed in-engine cutscene shows a suited figure (Prometheus's operative / affected agent) shimmering with **swirling orange/amber bio-energy** rising beside the `WTI Airlines` baggage cart while Prometheus / target flees ahead through the **Security metal detector checkpoint** under the `M Metro Station` sign!
   - **Combat Finale (`17:30–17:36`, `54_17m33s`):** Player regains control facing the Security checkpoint (`195.67m` waypoint), twin red explosive canisters flanking the baggage cart, and Trust Agents firing from the Security arches.

### Mission 01: Threshold (DC Metro — Reference Encounters `00:32–08:47`)
- **Drudge Mites / Drones (`01:11`, `05_01m11s`, `08_01m35s`):** Spidery grey-blue alien crawlers dropping from wall vents and hatching from **glowing red-dotted egg sacs** (`09_01m52s`). Low HP; melee one-hit kills (`08_01m35s`).
- **Drudge Scarabs / Soldiers (`03:47`, `05:55`, `18_03m54s`, `23b_05m55s`, `24_06m03s`):** Bipedal armored alien troopers with glowing red/orange chest/head cores spawning continuously from swirling orange **Conduit Portals** (`17_03m47s`, `18_03m54s`) until the Conduit is destroyed by grenades/gunfire.
- **Explosive Red Gas Cylinders (`03:54`, `18_03m54s`):** Twin red industrial cylinders inside a metal frame standing beside the Conduit — shoot to detonate in a massive fiery shockwave.

---

## 6. Health & Regen Mechanics Observed in Video

A key empirical finding from frame-by-frame inspection of the top-left health bar:
- **Health Pickups (Primary Restoration):** Enemies drop glowing **emerald-green health pickups**; walking over one flashes a brief **emerald-green screen bloom** (`sheet_10` row 4 tile 4, `51c_16m53s`, `sheet_16` row 1 tile 2) and immediately restores ~35–45% HP. Walking over one at 100% HP prints `Health currently at maximum.` in the top-left feed (`19b_04m32s`, `23b_05m55s`, `35b_09m54s`).
- **Partial / No Passive Full Regen in Combat:** Between `11:25` (`42_11m25s`, ~35% HP) and `12:36` (`45_12m36s`, ~5% red HP), Ford took cover behind the flight boards for >10s stretches without health automatically regenerating back to 100% (unlike Halo/CoD), making **health pack drops and tactical cover** decisive for survival. (Checkpoints also restore/preserve health on respawn; cross-verify exact Wii difficulty/regen rules with `@lore-mechanics`).

---

## 7. Audio Cues, Music Mood, Radio Dialogue & Scripted Events

### Radio Dialogue & PA Announcements (from `gameplay.en.vtt` & video inspection)

#### Mission 01: Threshold (Prometheus guiding Michael Ford)
- `00:32` — Narrator: *"It all begins with a simple question..."*
- `00:39–01:05` — Prometheus: *"Michael, are you all right? The blast has disrupted the circuitry in your suit. We'll need to recalibrate before moving on... Look at the fuse box on the wall... Now do the same thing to the sign on your left. Targeting is online. Now I'll reroute the ASE bio-sensors to your suit."*
- `01:06–01:10` — *"I'm detecting several Drudge nearby... There's one coming in from the vent."*
- `01:20` — *"Make sure you reload your weapon before we move on."*
- `01:32` — *"Looks like you got the drop on this one. Use a melee attack to take it out."*
- `01:47–02:03` — *"Wait, they're using the room ahead as a hatchery. Take out the egg sacks... Remember, you'll have a better shot if you lock on to enemies. You need to clear out this entire nest or they'll just rebuild it."*
- `02:19–02:38` — *"It's an organic lock like the one at the bunker. There should be matching trigger points on the walls in this room. Use the ASE to find and charge them up."*
- `02:55–03:07` — *"The tunnel isn't completely blocked. You might be able to use the subway car. There's something down the tunnel. Switch to your SCAR... Use the weapon scope to check out the area ahead."*
- `03:49–03:53` — *"They're reinforcing this position through those Conduits. You'll need to take them out before we move on."*
- `04:22–04:29` — *"Hold on. There are strange readings coming from ahead... Bring out your ASE to see the path to your objective."*
- `04:57–05:03` — *"Your suit will stop some incoming damage, but you'll still need to crouch and use cover."*
- `06:26–06:40` — *"This is it. This is what we've been looking for... Save your ammo. You won't be able to damage a Conduit that size."*
- `08:19–08:36` — *"That should be the last of them for now. Give me a second to calibrate your suit so you can pass through the portal. Calibration is complete, Michael. Step through whenever you're ready."* / Ford: *"What is happening to me?"* / *"Hold on tight."*

#### Mission 02: Contagion (John Adams & Michael Ford at Reagan National Airport)
- `08:49–08:53` — **John Adams (radio):** *"...will be relayed to us via the visor we have provided you."*
- `08:54–08:55` — **Michael Ford:** *"Hold on a minute. You still haven't explained what's going on here."*
- `08:56–09:02` — **John Adams:** *"I don't know, Mr. Ford. Something's wrong. I can't get in contact with my other agents. Be careful."*
- `09:06–09:14` — **John Adams:** *"Our men are firing on you! What the hell is going on here? If these men are attacking you, they must be working for Prometheus — and you have to eliminate them."*
- `09:31` — **Hostile Agent bark:** *"Kill him!"*
- `09:44–09:53` — **John Adams:** *"Somehow Prometheus has turned our own men against us. I don't like this any more than you do, Mr. Ford, but you'll have to defend yourself if you're going to catch up with Prometheus."*
- `10:56–11:02` — **Airport PA System (ambient echoing female voice):** *"Firearms carried as checked baggage must be packed in a locked container and declared to the airline at check-in."*
- `12:43` — **Hostile Trooper bark:** *"Target eliminated."* (plays on player death)
- `14:02–14:04` — **Airport PA System:** *"Do not accept any packages to carry for anyone..."*
- `16:04–16:05` — **John Adams (radio):** *"[Prometheus] is heading for the subway terminal under the airport!"*
- `16:55–17:15` — **Background radio/TV conspiracy broadcast (concourse speakers):** *"This is only the first stage, mark my words... The Department of the Interior... government wants to access it..."*

### Music Mood & SFX Signature
- **Menu / Intro (`00:06–00:31`):** Moody sci-fi conspiracy synth drone + pulsing minor-key orchestral strings & percussive electronics.
- **Exploration / Tension (`00:40`, `02:40`, `09:50`, `10:30`):** Low brooding electronic bass pulse + subtle metallic ambient reverb; in the airport, layered under distant echoing **TSA/airport PA announcements** and conspiracy TV/radio broadcasts.
- **Combat (`03:05`, `06:06`, `10:49`, `11:28`, `15:15`, `16:07`):** Driving high-tempo industrial percussion + urgent staccato synth/string ostinato that swells dynamically on enemy wave triggers and tapers off when a room is cleared.
- **Key SFX:** Punchy dry crack for USP45; rapid tight metallic chatter for MP5KA4; crisp mechanical mag-click + charging-handle slap on reload; deep booming bass thump for SPAS-12 and explosive canisters/grenades; ethereal sci-fi resonant hum + rising harmonic chime when charging an ASE node; subtle radio static squelch framing John Adams's transmissions; distinct electronic chime on `Objective Added` / `Checkpoint Reached`.

---

## 8. Key Palette & Engineering Summary for Implementation Teams

- **Airport Dusk Palette (Mission 02 — Reagan National Airport):**
  - Terrazzo / Concourse Floor: `#323C46` (cool slate blue-grey with specular reflection), Checkered Concourse Tiles: `#1A1E22` / `#D8DCE0`
  - Structural Steel Trusses & Mullions: `#23272B` (metallic brushed steel)
  - Airport Walls & Columns: `#4A5054` / `#2E3337`
  - Golden-Hour Sunset Sky / Tarmac Spill: `#E8B85C` → `#FFE5A0`
  - Emissive Accents: Blue Kiosks `#1E90FF`, Flight Boards `#44FF55` / `#FFE033`, Gate LED `#FF2020`, Health Pickup Bloom `#28EE48`, Trust Trooper Visor `#38FFE8`, Explosive Canister `#C8241C`
- **Underground Metro Palette (Mission 01 — Union Station & Train Finale):**
  - Coffered Concrete Vault: `#5E5C57` (warm brutalist grey concrete)
  - Platform Floor: `#7A462B` (terracotta hex tiles) + `#888682` granite curb with `#FFDC7A` flush edge warning lights
  - Metro Pylon: `#141618` monolith + `#D92020` Red Line dot + white vertical typography
  - Metro Train Livery: Brushed silver `#B8BEC4` exterior + burgundy `#6E2428` stripe; warm cream `#D4CBB8` interior + ochre `#B88A1E` / red `#9E1F28` seats
- **All 65 Keyframes Located At:** `research/video/frames/` (see filenames cited above; overview grids in `research/video/sheets/sheet_01.jpg`–`sheet_17.jpg`).
