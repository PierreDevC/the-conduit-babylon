# The Conduit (2009) - 1-to-1 Weapon Visual, Animation & Mechanics Specification

> **Primary Source:** Official Conduit Wiki (`https://conduit.fandom.com/wiki/Category:The_Conduit_weapons`), cross-verified against official High Voltage Software weapon renders, first-person gameplay screenshots (`research/spec/weapon-refs/`), and 720p Dolphin gameplay footage (`research/video/gameplay.mp4`).
> **Purpose:** Authoritative visual, mechanical, and animation blueprint for `@assets-vfx`, `@player-weapons`, and Tripo 3D (`tripo_image_to_3d`) model generation.
> **Companion Files:** [`research/spec/physics-tuning.json`](file:///Volumes/crucial/TheConduit/research/spec/physics-tuning.json) | [`research/spec/game-design-spec.md`](file:///Volumes/crucial/TheConduit/research/spec/game-design-spec.md)

---

## 1. Tripo 3D Reference Image Inventory (`research/spec/weapon-refs/`, gitignored)

All files below were downloaded directly from `conduit.fandom.com` with `format=original` (verified genuine lossless PNG / baseline JPEG, zero WebP containers).

| Weapon | Primary Tripo 3D Input (Isolated Render) | Resolution & Format | First-Person / Scope Reference(s) | Tripo 3D Notes |
| --- | --- | --- | --- | --- |
| **USP45 Tactical** | `research/spec/weapon-refs/usp45_render.png` | `490x382` PNG (RGB) | `usp45_fp.jpg` (`640x448`) | Clean 3/4 left-profile render on blue hex backdrop; note in-game FP slide has brushed chrome/silver specular sheen (`usp45_fp.jpg`). |
| **MP5KA4** | `research/spec/weapon-refs/mp5ka4_render.png` | `510x377` PNG (RGB) | `mp5ka4_fp.jpg` (`640x448`) | Clean side-profile render showing vertical foregrip, curved silver mag, red/white fire-selector pictograms, and ring front sight. |
| **SCAR** | `research/spec/weapon-refs/scar_render.png` | `652x300` PNG (RGB) | `scar_fp.jpg` (`640x448`), `scar_scoped.jpg` (`640x448`) | Clean full-length matte-black FN SCAR-L with vertical foregrip, Rangerplate STANAG mag, and top 40mm Aimpoint scope. |
| **SPAS-12** | `research/spec/weapon-refs/spas12_render.png` | `704x239` PNG (RGB) | `gameplay.mp4` (`sheet_01`, `sheet_03`) | Clean full-length black/silver pump shotgun with ribbed forend, vented heatshield, chrome muzzle choke, and folded stock. |
| **Strike Rifle** | `research/spec/weapon-refs/strike_rifle_render.jpg` | `563x168` JPEG | `strike_rifle_fp.jpg` (`640x398`) | Clean full-length side render showing organic chitin body, glowing orange central bio-mass orb, 3-prong barrel wires, and U-grip. |
| **Deatomizer Mk4** | `research/spec/weapon-refs/deatomizer_mk4_render.png` | `299x130` PNG (RGB) | `deatomizer_mk4_fp.jpg` (`640x448`), `deatomizer_mk4_scoped.jpg` (`640x448`) | Isolated pure-white background render of KRISS Vector silhouette with blue LED accents and vertical foregrip. |
| **All-Seeing Eye (ASE)** | `research/spec/weapon-refs/ase_orb_crop.png` (isolated crop) & `ase_render.png` | `475x385` PNG (RGBA) / `1223x856` PNG | `ase_fp.jpg` (`640x448`), `ase_special_edition.jpg` (`400x400`) | High-res open-petal metallic orb with glowing amber-gold iris, 3-dot side emitter, and purple ventral lens. |

---

## 2. Detailed 1-to-1 Weapon Specifications

### 2.1 USP45 Tactical (`usp45`) - Human Conventional Sidearm

- **Lore & Origin:** Standard-issue U.S. Secret Service sidearm carried by Michael Ford from the opening of Mission 2 (*Contagion*). Modeled directly on the Heckler & Koch USP45 Tactical (`.45 ACP`), complete with `"HK USP TACTICAL"` stamped on the left slide and a threaded muzzle.
- **Visual Silhouette & Proportions:**
  - Compact rectangular slab-sided slide (`~0.22 m` overall length, `0.145 m` height).
  - Protruding black **threaded barrel tip** extending `~18 mm` beyond the slide nose.
  - Tall suppressed-height **raised front blade post** and **adjustable rectangular rear notch sight** with a **single small white center alignment dot** on the rear sight blade.
  - Underslung proprietary rail groove ahead of the squared-off oversized trigger guard; angled stippled polymer grip with extended flat magazine baseplate; rear-left thumb safety/decocker with white `S` and red `F` indicators; exposed spur hammer at rear of slide; diagonal rear slide serrations (8 grooves).
- **Colors & PBR Materials:**
  - **Slide:** In official menu renders (`usp45_render.png`), dark charcoal parkerized steel (`#3A3E44`, metallic `0.78`, roughness `0.32`). In first-person gameplay (`usp45_fp.jpg` & `gameplay.mp4`), distinctly **brushed chrome / satin stainless steel** (`#B8C0C8`, metallic `0.88`, roughness `0.24`) that catches strong Quantum3 specular highlights from overhead airport fluorescents. **Use satin brushed silver-chrome on the slide top/bevels with matte black ejection port (`#1A1C1F`) for authentic in-game look.**
  - **Frame & Grip:** Matte textured black polymer (`#1B1D21`, metallic `0.05`, roughness `0.78`) with coarse stipple bump map on grip panels.
- **First-Person Hand Grip:**
  - Two-handed Secret Service thumbs-forward combat grip (`usp45_fp.jpg`). In Mission 2 (*Contagion*), bare hands emerging from **white dress-shirt cuffs and black tailored suit sleeves**.
  - Centered slightly right-of-center at hip (`x: +0.08`, `y: -0.14`, `z: +0.34`), barrel angled straight downrange.
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Semi-automatic (in original Wii *The Conduit*, fire rate was uncapped trigger speed; PC port caps cleanly at `360 RPM` / `0.167 s` per shot matching Conduit 2's tuned cap).
  - **Ammo:** `18` rounds per magazine / `126` max reserve (`7` spare mags; `90` starting reserve in Mission 2).
  - **Effective Range & Role:** Close-to-medium precision headshot sidearm (`28` dmg, `2.0x` headshot).
- **Recoil Pattern:**
  - Crisp upward muzzle flip (`+0.022 rad` pitch, `±0.006 rad` yaw), rapid slide blowback (`-0.032 m` along local Z over `0.045 s`, snapping forward in `0.065 s`), brass `.45 ACP` casing ejected upper-right from the black ejection port, compact orange-gold starburst muzzle flash.
- **ADS / Zoom Behavior:**
  - Original Wii *The Conduit* used `VISOR Binoculars 3.0` (`D-Pad Down`), while *Conduit 2* and our PC port use **true center-screen iron sights**: weapon glides to center (`x: 0.0`, `y: -0.052`, `z: +0.28`), aligning the black front post directly over the rear white-dot notch (`adsFov: 62 deg`).
- **Reload Sequence (`1.35 s` total) - Authentic Conduit Dual-Style:**
  - **Phase 1 (0.00 - 0.30 s) Tilt & Eject:** Rotate pistol `~35 deg` counter-clockwise (roll left) and flick sharply downward/left so the spent magazine drops free.
  - **Phase 2 (0.30 - 0.85 s) Mag Insert:** Left hand brings fresh magazine up from off-screen bottom-left and seats it cleanly into the magwell with an upward bump (`+0.015 m` vertical recoil tap).
  - **Phase 3 (0.85 - 1.15 s) Slide Rack:** Left hand reaches over the top of the chrome slide, pulls slide back `-0.035 m` and releases (`clack`).
  - **Phase 4 (1.15 - 1.35 s) Return:** Settle smoothly back to idle ready pose.
- **Melee Animation (`0.60 s`):**
  - Canonical wiki choreography: Ford swings the pistol forward/downward in a crisp **pistol-whip strike with the magazine butt**, followed by a quick stylish **forward wrist spin/twirl** returning the pistol into the two-handed grip.

---

### 2.2 MP5KA4 (`mp5`) - Human Conventional Submachine Gun

- **Lore & Origin:** Compact 9mm Heckler & Koch MP5K-A4 submachine gun, carried holstered as Michael Ford's starting secondary weapon in Mission 2 (*Contagion*) and wielded by hostile Trust operatives.
- **Visual Silhouette & Proportions:**
  - Ultra-compact, stockless receiver (`~0.34 m` length, `0.22 m` height) with **flat buttcap** (no rear shoulder stock).
  - Prominent **vertical front grip** directly beneath the short ribbed handguard, complete with a front **finger-stop lip** protruding under the stubby barrel muzzle.
  - Classic H&K **hooded circular ring front sight** rising tall above the muzzle (`mp5ka4_fp.jpg`) paired with a **rotary rear drum diopter sight**.
  - **Curved steel magazine** jutting downward between the vertical foregrip and trigger guard (visually modeled as a compact 15/20-rd length curved mag, functionally holding 32 rounds).
  - Left-side **recessed charging handle tube** above the barrel; lower trigger group featuring iconic **red and white bullet-pictogram fire selector markings** (single white bullet, single red bullet, row of red full-auto bullets) and a brushed **silver curved trigger**.
- **Colors & PBR Materials:**
  - **Upper Receiver & Shroud:** Weathered matte dark gunmetal steel (`#25292E`, metallic `0.68`, roughness `0.42`) with worn lighter metallic edge highlights (`#5A6068`) along the top welding seam and charging tube (`mp5ka4_fp.jpg`).
  - **Curved Magazine:** Satin brushed gunmetal/silver steel (`#788088`, metallic `0.85`, roughness `0.30`) with vertical side stiffening ribs.
  - **Grips & Lower Housing:** Matte black polymer (`#1A1C20`, metallic `0.06`, roughness `0.74`).
  - **Selector Markings:** Emissive-free crisp red (`#C93434`) & white (`#E6E8EC`) paint decals.
- **First-Person Hand Grip:**
  - Right hand on ergonomic contoured rear pistol grip; left hand wrapped firmly around the **vertical foregrip**. Held lower-right (`x: +0.11`, `y: -0.15`, `z: +0.36`) with the tall hooded ring front sight clearly silhouetted against the room.
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Fully automatic (no 3-round burst selector in *The Conduit*). High rate of fire (`750 RPM` tuned for balanced TTK; Conduit 2 MP used `857 RPM`).
  - **Ammo:** `32` rounds per magazine / `224` max reserve (`7` spare mags; `128` starting reserve).
  - **Effective Range & Role:** Close-quarters room sweeper (`17` dmg, `2.0x` headshot); spread blooms rapidly under sustained automatic fire, rewarding short bursts past `18 m`.
- **Recoil Pattern:**
  - High-frequency tight vibration (`+0.014 rad` pitch, `±0.009 rad` alternating horizontal chatter), rapid 9mm brass ejection right, large bright orange muzzle flash illuminating surrounding walls.
- **ADS / Zoom Behavior:**
  - Original Wii *The Conduit* used `VISOR Binoculars 3.0`; our PC port uses **Conduit 2 / CoD center-screen ring iron sights**: centers the tall **circular front hood ring** cleanly inside the rear diopter aperture (`adsFov: 58 deg`).
- **Reload Sequence (`1.85 s` total) - Authentic Conduit H&K Sequence:**
  - **Phase 1 (0.00 - 0.35 s) Lock Charging Handle:** Left hand leaves foregrip, pulls the forward-left charging handle straight back and hooks it up into the locking notch (`click`).
  - **Phase 2 (0.35 - 0.85 s) Mag Out:** Left hand grips the curved silver magazine, depresses paddle release, and sweeps it downward out of the magwell.
  - **Phase 3 (0.85 - 1.35 s) Mag In:** Left hand inserts fresh curved silver magazine upward with a crisp rock-and-lock thump.
  - **Phase 4 (1.35 - 1.65 s) H&K Slap / Bolt Release:** Left palm slaps the forward charging handle downward (`clack!`), jolting the gun slightly down-right.
  - **Phase 5 (1.65 - 1.85 s) Return:** Left hand returns to vertical foregrip, settles into idle stance.
- **Melee Animation (`0.60 s`):**
  - Canonical wiki choreography: Ford thrusts the compact SMG straight forward, driving the receiver/buttcap frame into the target with a tight horizontal punch and snappy pullback.

---

### 2.3 SCAR (`scar`) - Human Conventional Scoped Assault Rifle

- **Lore & Origin:** U.S. Special Operations Forces Combat Assault Rifle (FN SCAR-L, `5.56mm NATO`), carried by armored Trust Enforcers and Rappel Commandos in Mission 2 (*Contagion*) and dropped as the premier mid-to-long-range rifle pickup.
- **Visual Silhouette & Proportions:**
  - Long angular monolithic upper receiver (`~0.76 m` length) with exposed **silver/stainless heavy barrel** (`~0.24 m` protruding ahead of the handguard) tipped with a slotted black **3-prong birdcage flash hider**.
  - Tall flip-up **ring-topped front iron sight post** at the front gas block (clearly visible in `scar_fp.jpg` even next to the optic).
  - Full-length top and side **Picatinny rails**, chunky textured **vertical foregrip** mounted forward of the magwell, angled black pistol grip, and signature **boot-shaped folding polymer buttstock** with cheek riser.
  - Curved black **STANAG 5.56 magazine** fitted with a **looped bottom Rangerplate** pull-tab.
  - Top-mounted **Target Scope 4.5x** (visually modeled on a chunky **40mm Aimpoint tubular red-dot / ACOG optic** with bulky lens hood and dark emerald-green / reflective violet-blue objective glass: blue tint in 3rd-person, reflective green/violet in 1st-person).
- **Colors & PBR Materials:**
  - **Upper/Lower Receiver, Stock & Scope Body:** Matte tactical black / graphite charcoal (`#1C1F24` to `#282C32`, metallic `0.38`, roughness `0.48`) — note that unlike the tan real-world SCAR-L, *The Conduit*'s SCAR is **entirely matte black with a bright silver barrel** (`scar_render.png`).
  - **Barrel:** Brushed stainless silver steel (`#A8B0B8`, metallic `0.90`, roughness `0.26`).
  - **Scope Lens:** Glossy reflective optical glass (`#1E4A3E` with subtle violet/emerald specular sheen `#4A3870`, roughness `0.06`, metallic `0.2`).
- **First-Person Hand Grip:**
  - Right hand on pistol grip, left hand gripping the forward vertical foregrip; chunky cylindrical top scope sits prominently in the lower-right foreground (`scar_fp.jpg`) with the ringed front sight post silhouetted to its left.
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Authentic *The Conduit* **3-Round Burst** (`680 RPM` intra-burst / `0.088 s` between shots, `0.24 s` inter-burst delay).
  - **Ammo:** `36` rounds per magazine / `252` max reserve (`7` spare mags; `108` starting reserve).
  - **Effective Range & Role:** Precision medium-to-long range tactical rifle & counter-sniper weapon (`24` dmg/round = `72` per burst, `2.2x` headshot = instant kill on a clean head burst).
- **Recoil Pattern:**
  - Crisp 3-pulse upward climb (`+0.018 rad` pitch per round, minimal `±0.005 rad` horizontal drift) that resets cleanly during the `0.24 s` burst gap; bright orange flash + right-side 5.56 brass ejection.
- **ADS / Zoom Behavior (`scar_scoped.jpg`):**
  - Enters **Target Scope 4.5x** full-screen optical overlay (`adsFov: 32 deg`): crisp black thin-line crosshair spanning full screen with **central hollow target square box** around the intersection, subtle circular lens vignette, and twin top metallic bracket notches (`scar_scoped.jpg`).
- **Reload Sequence (`2.15 s` total):**
  - **Phase 1 (0.00 - 0.30 s) Cant Rifle:** Tilt rifle `~18 deg` counter-clockwise to expose magwell and left-side reciprocating charging handle.
  - **Phase 2 (0.30 - 0.85 s) Mag Out:** Left hand grabs the Rangerplate loop and pulls the curved black STANAG mag downward.
  - **Phase 3 (0.85 - 1.45 s) Mag In:** Left hand inserts fresh magazine firmly upward until seated (`thump-click`).
  - **Phase 4 (1.45 - 1.85 s) Charging Lever Pull:** Left hand pulls the side charging handle straight back and lets it snap forward (`ka-chak`).
  - **Phase 5 (1.85 - 2.15 s) Re-Shoulder:** Level rifle smoothly back to ready aim.
- **Melee Animation (`0.60 s`):**
  - Canonical wiki choreography: Ford swings the rifle horizontally across from right-to-left, slamming the **boot-shaped buttstock** into the enemy before snapping back on target.

---

### 2.4 SPAS-12 (`shotgun`) - Human Conventional Combat Shotgun

- **Lore & Origin:** Franchi SPAS-12 12-gauge pump-action combat shotgun, the very first weapon Ford wields in Mission 1 (*Threshold*) and available as a close-quarters power pickup in our Mission 2 sandbox.
- **Visual Silhouette & Proportions:**
  - Long, aggressive industrial silhouette (`~0.88 m` length) featuring the unmistakable **twin parallel tubes**: upper steel barrel + lower underbarrel magazine tube.
  - Distinctive **chrome/silver knurled muzzle choke** at the barrel tip with a tall **silver rectangular blade front sight**; silver retaining ring + sling loop clamping the lower tube.
  - Chunky **deeply ribbed matte-black sliding pump forend** wrapping the underside of the barrel, beneath the iconic **perforated rectangular-slot barrel heatshield** along the upper spine.
  - Squared black steel receiver with small top **rear ghost-ring aperture sight**, silver cross-pins, silver curved trigger, and deeply ribbed black angled pistol grip.
  - Signature folding steel stock is **folded flat atop the receiver** in *The Conduit* (preserving a clean, compact rear receiver profile).
- **Colors & PBR Materials:**
  - **Receiver, Heatshield & Tubes:** Satin matte black blued steel (`#1E2126`, metallic `0.62`, roughness `0.44`).
  - **Muzzle Choke, Front Sight Blade, Retaining Collar & Pins:** Polished brushed chrome/silver steel (`#C4CCD4`, metallic `0.92`, roughness `0.22`).
  - **Ribbed Pump Forend & Pistol Grip:** Matte textured black polymer (`#15171A`, metallic `0.05`, roughness `0.80`) with strong vertical groove normal map.
- **First-Person Hand Grip:**
  - Right hand on ribbed pistol grip; left hand cupping the chunky ribbed pump forend (`sheet_01`, `sheet_03`), clearly displaying the slotted upper heatshield running forward toward the bright silver front sight.
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Pump-action (`75 RPM` / `0.80 s` cycle including pump). Fires `8` fragmenting pellets (`16` dmg each = `128` point-blank, `1.5x` headshot) with steep range falloff past `10 m` (useless past `28 m`).
  - **Ammo:** `8` shells in internal tube / `56` max reserve (`7` full tubes; `24` starting reserve).
- **Recoil & Pump-Cycle Pattern:**
  - Heavy upward kick (`+0.055 rad` pitch, `±0.014 rad` yaw) + strong backward push (`-0.065 m` Z).
  - Immediately after firing (`0.18 - 0.58 s`), left hand **racks the ribbed pump forend sharply rearward and forward**, ejecting a red/brass 12-gauge hull out the top-right ejection port (`chk-chk!`).
- **ADS / Zoom Behavior:**
  - Original Wii *The Conduit* used `VISOR Binoculars 3.0`; our PC port adopts *Conduit 2*'s **Accuracy Focus / Tight Iron-Sight ADS**: lifts shotgun to center aligning the bright silver front blade in the rear aperture (`adsFov: 64 deg`) and tightens pellet spread (`0.068 -> 0.048 rad`).
- **Reload Sequence (Interruptible Shell-by-Shell: `0.45 s` per shell / `2.60 s` full):**
  - **Phase 1 (0.00 - 0.28 s) Roll & Expose Port:** Roll shotgun `~40 deg` clockwise/upward to expose the bottom loading gate.
  - **Phase 2 (Repeating `0.45 s`/shell) Shell Insertion:** Left hand feeds bright red-and-brass 12-gauge shells one at a time up into the bottom loading port (firing mid-reload with `>= 1` shell immediately aborts to Phase 3!).
  - **Phase 3 (0.35 s) Final Pump & Level:** Left hand returns to forend, cycles pump once if chamber was empty (`chk-chk`), and snaps weapon back to level.
- **Melee Animation (`0.60 s`):**
  - Canonical wiki choreography: Ford rolls the shotgun onto its side and **jerks it forcefully forward**, bashing the enemy with the broad underside/forend before rolling upright.

---

### 2.5 Strike Rifle (`strike_rifle` / Drudge Energy Rifle Reference)

- **Lore & Origin:** Signature **Drudge** bio-organic rifle wielded by Drones in Mission 1 (*Threshold*) and Mission 3+ (*Enemy*). Included in our 1-to-1 spec as an iconic *The Conduit* sci-fi weapon reference alongside Mission 2's arsenal.
- **Visual Silhouette & Proportions:**
  - Elongated **predatory crocodile-snout organic chassis** (`~0.85 m` length) sculpted from ribbed, dark insectoid chitin plates.
  - **Three-prong split muzzle / barrel array** at the front connected by thin **glowing orange bio-conduit wires/tendons** arching over the top and bottom barrel struts (`strike_rifle_render.jpg`).
  - Central bulbous **glowing molten-orange Bio-Mass Orb** nestled inside the flared midsection cavity (visible both from the side and glowing brightly at bottom-center in first person, `strike_rifle_fp.jpg`).
  - Rear **organic U-shaped thumbhole grip/stock** connected to the core by curved orange nerve cables; small curved dorsal crest fin above the orb and 3 tiny glowing orange status nodes on the rear dorsal ridge (`strike_rifle_fp.jpg`).
  - **Living Idle Detail:** Like all Drudge weapons, the Strike Rifle subtly **"breathes"** when held (gentle `0.6 Hz` rhythmic expansion/contraction of the bio-mass orb + slight organic sway).
- **Colors & PBR Materials:**
  - **Chitin Shell:** Dark brownish-olive / mottled obsidian organic armor (`#2A2622` with subtle sickly olive `#4A4E38` dry-brushed specular ridges, metallic `0.25`, roughness `0.48`, high-detail organic scale bump map).
  - **Bio-Mass Core & Cables:** Intense molten orange-amber emissive (`#FF6A10` core fading to `#FFCC33` center, emissive intensity `2.6`, subtle pulse synced to breathing).
- **First-Person Hand Grip:**
  - Right hand through the rear U-shaped organic handle; left hand cradling the serrated underside just forward of the glowing bio-mass cavity (`strike_rifle_fp.jpg`).
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Dual-mode **Semi-Automatic / Hold-to-Charge Beam**:
    - *Tap Fire:* Fires **3 glowing orange plasma bolts simultaneously in a tight triangular pattern** (matching the 3 barrel prongs, `strike_rifle_fp.jpg`).
    - *Hold Fire (`1.5 s` charge):* Bio-mass orb flares white-orange, tendrils buzz, releasing a high-velocity **devastating charged beam** (equivalent to `6x` standard shot; disintegrates killed enemies into glowing orange embers).
  - **Ammo:** `36` bio-mass units per orb / `144` max reserve (`4` spare orbs).
- **ADS / Zoom Behavior:**
  - **Bio-Neural Target Scope `5.0x`:** Links directly to the user's optic nerve rather than mechanical glass, morphing the viewport with an organic amber-tinted high-magnification reticle (`adsFov: 26 deg`).
- **Reload Sequence (`2.20 s` total):**
  - **Phase 1 (0.00 - 0.50 s) Unfold Chassis:** The chitin upper crest hinges/unfolds open vertically like jaws, exposing the depleted dark-crusted bio-mass sphere.
  - **Phase 2 (0.50 - 1.00 s) Remove Spent Orb:** Left hand plucks out the dimmed bio-mass orb and discards it.
  - **Phase 3 (1.00 - 1.65 s) Insert Fresh Bio-Mass:** Left hand drops a bright pulsing molten-orange bio-mass orb into the glowing cavity.
  - **Phase 4 (1.65 - 2.20 s) Fold & Seal:** The organic jaws clamp shut around the orb with a wet hydraulic hiss; emissive wires light back up front-to-back.
- **Melee Animation (`0.60 s`):**
  - Canonical *The Conduit* choreography: Ford jerks the rifle forcefully forward, striking the target with the serrated lower chitin spine.

---

### 2.6 Deatomizer Mk4 (`deatomizer`) - Trust Energy Prototype Rifle

- **Lore & Origin:** High-tech **The Trust** covert energy rifle ("bolo gun") firing high-energy cyan-blue plasma bolts that break down atomic bonds. Visually inspired by the real-world **KRISS Vector (TDI Super V)** submachine gun with futuristic Trust casing and glowing blue energy channels.
- **Visual Silhouette & Proportions:**
  - Compact, unmistakably **forward-heavy angular KRISS Vector body** (`~0.62 m` length): deep chamfered forward receiver housing dropping cleanly down in front of the trigger guard.
  - Slanted forward-raked **Trust Power Cell magazine** protruding from the bottom of the angled receiver chute, showing **two bright cobalt-blue LED charge bars** on its lower sides (`deatomizer_mk4_render.png`).
  - Stubby **vertical ribbed foregrip** with front finger-stop hook mounted right under the short recessed twin-port emitter muzzle.
  - **High-mounted skeletal folding buttstock** extending straight back from the top receiver spine (above the trigger/grip axis, classic Vector geometry) and a sleek rear angled pistol grip connected by a bottom guard strut to the mag housing.
  - Top-mounted sleek futuristic housing with **cobalt-blue status light strips** along the upper rail and a **rear glowing pale-green/cyan square optical HUD screen** visible in first person (`deatomizer_mk4_fp.jpg`) that doubles as the Target Scope 4.5x mount.
- **Colors & PBR Materials:**
  - **Upper Spine, Stock & Foregrip:** Deep matte tactical obsidian black (`#16191E`, metallic `0.42`, roughness `0.38`).
  - **Lower Angular Receiver & Grip Shroud:** Dark slate charcoal polymer/composite (`#343940`, metallic `0.28`, roughness `0.50`) with recessed hexagonal socket bolts (`#808892`).
  - **Trust Energy Accents:** Electric cobalt-blue / cyan emissive strips (`#1B7BFF` idle -> `#5CE8FF` bright white-blue plasma bloom when charging, `deatomizer_mk4_fp.jpg`).
- **First-Person Hand Grip:**
  - Right hand on angled rear grip, left hand gripping the stubby vertical foregrip (`deatomizer_mk4_fp.jpg`); the chamfered black top housing and glowing square rear optic indicator dominate the lower-right view.
- **Canonical Stats & Firing Mode:**
  - **Fire Mode:** Dual-mode **Semi-Automatic / Charge Salvo**:
    - *Tap Fire:* Fires rapid bright cyan-blue plasma bolts (`projectileSpeed: 65 m/s`, `240 RPM` semi-auto).
    - *Hold Fire (`1.1 s` charge):* Intense electric-blue plasma arcs flare laterally from the emitter sides (`deatomizer_mk4_fp.jpg`, accompanied by a rising sci-fi whine). Releasing unleashes a **6-bolt plasma cluster** (consuming `6` cells); if any bolt impacts a target, the companion bolts converge/home onto that impact point for massive explosive splash damage (warning: self-damage if fired point-blank!).
  - **Ammo:** Canonical Wii *The Conduit* holds **`30` Trust Power Cells per mag / `150` max reserve** (`5` spare mags; note `physics-tuning.json` currently sets `18 / 90` for sandbox balance—implementers can use either `30/150` canonical or `18/90` balanced, noted cleanly below).
- **ADS / Zoom Behavior (`deatomizer_mk4_scoped.jpg`):**
  - **Target Scope 4.5x** (`adsFov: 34 deg`): Clean circular optical mask with thin dark hairlines, **central 3-prong glowing blue-white tri-spoke Trust reticle** with a bright green center pip, and a digital **rangefinder readout (`6.22m`)** angled at lower-right of the inner ring (`deatomizer_mk4_scoped.jpg`).
- **Reload Sequence (`2.00 s` total):**
  - **Phase 1 (0.00 - 0.35 s) Vent & Tilt:** Slight roll right; top blue LEDs dim as spent Trust Power Cell unlocks with a crisp pneumatic hiss.
  - **Phase 2 (0.35 - 0.90 s) Cell Out:** Left hand pulls the slanted black-and-blue power cell down-forward out of the angled Vector chute.
  - **Phase 3 (0.90 - 1.45 s) Cell In:** Left hand slides a fresh glowing blue power cell straight up into the chute (`magnetic lock chime`).
  - **Phase 4 (1.45 - 1.80 s) Pull Charging Lever:** Left hand pulls the forward-left metallic charging tab rearward and releases (`electronic power-up hum`), re-illuminating the blue rail LEDs.
  - **Phase 5 (1.80 - 2.00 s) Return:** Snap cleanly back to ready pose.
- **Melee Animation (`0.60 s`):**
  - Canonical wiki choreography: Ford jerks the weapon forward, striking the opponent cleanly with the high-mounted skeletal buttstock/receiver frame.

---

### 2.7 All-Seeing Eye / ASE (`ase`) - Universal Cipher & Scanner Device

- **Lore & Origin:** Mysterious floating spherical artifact ("Eye of Tiamat"), officially stolen from a Trust facility and recovered by Michael Ford at the climax of Mission 2 (*Contagion*), and used throughout the game to expose hidden Trust Data Disks, decode Drudge wall glyphs, override organic/security locks, detect Ghost Mines, and guide the player to objectives.
- **Visual Silhouette & Proportions (`ase_orb_crop.png` & `ase_render.png`):**
  - Compact floating **metallic sphere (`~0.16 m` diameter)** hovering roughly `5-8 cm` above Michael Ford's upturned palm.
  - **Outer Shell (4 Articulated Armored Petals):** Curved, beveled titanium/dark-gunmetal spherical shell segments etched with fine geometric circuit seams and micro-notched edges. When **dormant/stowed**, the petals close into a smooth silver-grey metallic sphere (`sheet_01` row 4). When **active/scanning**, the 4 petals **peel and splay smoothly outward** (`~22-30 deg`), exposing the blazing inner core!
  - **Central Radiant Iris ("The Eye"):** Recessed circular golden-amber glowing eye lens (`#FFB830` outer ring -> `#FFF6CC` white-hot pupil core) surrounded by a jagged serrated metallic bezel and a bright glowing golden-white halo ring, with luminous circuit fissures radiating outward across the inner sphere.
  - **Secondary Hardware Nodes:**
    - Left-flank protruding cylindrical projector barrel capped with **3 tiny triangular glowing amber pinholes** (`ase_orb_crop.png`).
    - Upper recessed dark polished sensor dome.
    - Lower-ventral **glowing violet/indigo energy emitter socket** (`#7A3BFF`) casting soft purple bounce onto Ford's upturned palm!
  - **Projected Light Beam:** Emits a bright **volumetric translucent conical beam** (white-gold / pale cyan) that projects the iconic **"All-Seeing Eye" concentric circular cipher watermark** onto whatever wall, door lock, or hidden disk it illuminates (`ase_render.png`, `ase_fp.jpg`)!
- **Colors & PBR Materials:**
  - **Outer Petals:** Brushed dark titanium / slate gunmetal (`#4E575E`, metallic `0.86`, roughness `0.28`) with fine panel-line normal map and faint warm edge reflection.
  - **Inner Core & Circuit Seams:** High-bloom molten gold-amber emissive (`#FFD466` / `#FF9420`, emissive intensity `3.2`).
  - **Ventral Emitter:** Deep electric violet emissive (`#8B4DFF`, intensity `2.0`).
  - **Projected Cipher Cone:** Additive translucent beam (`#E8F6FF` core with subtle `#FFE2A0` rim, `alpha: 0.22`), dynamically illuminating dark rooms (`PointLight`/`SpotLight` range `12 m`).
- **First-Person Hand Grip:**
  - Held in **open palm-up cupping pose** at lower-right (`ase_render.png`, `ase_fp.jpg`): fingers slightly spread underneath the levitating orb, which bobs gently (`±0.008 m` at `1.8 Hz`) and slowly counter-rotates its inner core while tracking the aim point!
- **Canonical Behavior & Animations:**
  - **Equip (`0.25 s`):** Hand rises from bottom-right with closed metallic sphere; sphere levitates `6 cm` off palm while all 4 outer petals splay open with a harmonic metallic chime (`ase_toggle`) and the golden eye ignites.
  - **Idle / Proximity Reveal:** Continuous soft sci-fi hum (`ase_hum`); HUD weapon icon swaps to the **Eye-in-Gear silhouette** with segmented vertical charge/proximity bars (`ase_fp.jpg`). Hidden objects within `22 m` shimmer and emit periodic reveal pulses.
  - **Active Scan (`Hold Left Mouse`):** Petals open an extra `10 deg`, inner core accelerates spin (`180 deg/s`), volumetric cone widens and locks onto target, projecting rotating concentric All-Seeing Eye cipher rings onto the target surface while rising harmonic ticks (`ase_scan_tick`) build to completion chime (`ase_scan_complete`).
  - **Objective Path Guide (`Right Mouse`):** Fires a bright golden sonar/guide pulse toward the active mission waypoint.
  - **Melee While Holding ASE (`0.55 s`):** Canonical wiki confirmed: Ford can still melee with the ASE active—the orb briefly hovers aside/tucks while Ford executes a crisp backhand/palm strike, then glides right back over his palm.

---

## 3. Canonical Notes on Grenade & Melee Visuals

- **Fragmentation Grenade (`G`):** Classic olive-drab green (`#3B4A32`) tennis-ball-sized spherical military frag grenade with metallic top spoon lever and pull-pin ring. In original *The Conduit*, frags detonate on impact with an enemy OR on the **2nd terrain bounce / fuse expiry** (`2.6 s` fuse tuned for PC clarity).
- **Weapon-Specific Melee Signatures (Summary for `@assets-vfx` / `@player-weapons`):**
  - `usp45`: Downward pistol-butt whip + stylish forward wrist spin.
  - `mp5`: Straight forward horizontal receiver thrust.
  - `scar`: Right-to-left horizontal buttstock sweep.
  - `shotgun`: Sideways roll + forward underside forend slam.
  - `strike_rifle`: Forward lower-chitin thrust.
  - `deatomizer`: Forward high-stock/frame jab.
  - `ase`: Quick forward hand thrust while orb hovers aside.

---

## 4. Discrepancy & Tuning Alignment Notes

1. **Deatomizer Mk4 Capacity:** Official *The Conduit* (2009) wiki infobox lists `30` mag / `150` max reserve, whereas `research/spec/physics-tuning.json` uses `18` / `90` (6-cell charge = 3 charged shots per mag vs 5). Both values are clean; `@player-weapons` should check `@rom-analyst`'s upcoming `weapon-engine-spec.json` if we want strict ROM-extracted 1-to-1 ammo (`30/150`).
2. **ADS Mode Evolution (Wii 2009 -> PC Port):** On Wii, `USP45`, `MP5KA4`, and `SPAS-12` used full-screen `VISOR Binoculars 3.0`, whereas `SCAR` (`4.5x`), `Deatomizer Mk4` (`4.5x`), and `Strike Rifle` (`5.0x`) had dedicated optical scopes. Per Phase 2 directive (#49, CoD PC-port feel), `USP45`, `MP5KA4`, and `SPAS-12` use **true center-screen 3D iron sights** (just like *Conduit 2*), while `SCAR`, `HVS-45/Sniper`, and `Deatomizer Mk4` retain authentic **full-screen Conduit optical scope overlays** (`scar_scoped.jpg`, `deatomizer_mk4_scoped.jpg`).
3. **USP45 Finish:** Use **brushed silver-chrome slide + black polymer frame** in first-person gameplay (`usp45_fp.jpg` & `gameplay.mp4`), even though the pre-release wiki promo render (`usp45_render.png`) shows a darker charcoal slide.
