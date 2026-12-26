# THE CONDUIT — Reagan National Airport (Babylon.js)

A playable 3D web recreation of **The Conduit** (High Voltage Software, Wii, 2009) — **Mission 2: Contagion (Reagan National Airport)**, built with TypeScript, Vite, and Babylon.js.

## Features

- **Quantum3-Inspired Visuals**: Babylon.js PBR materials with procedural normal/roughness/emissive maps, bloom, FXAA, tone mapping, and chromatic aberration/vignette.
- **Reagan National Airport Mission**: Briefing room, hallways, security checkpoint with metal detector alarms, ticket counters, expansive concourse arena with upper sniper balconies, escalator descent, and underground Metro station finale.
- **Dual Aiming Controls**: Standard PC FPS pointer-lock mouse-look plus authentic Wii-style bounding-box deadzone aiming toggle.
- **Full Combat Sandbox**: USP45 pistol, MP5 SMG, SCAR rifle, melee bash, frag grenades, explosive canisters, and the **All-Seeing Eye (ASE)** scanner to reveal hidden Trust Data Disks and security nodes.
- **Procedural Web Audio & Sci-Fi Visor HUD**: Curved Conduit HUD, motion radar, radio comms subtitles, and synthesized weapon/ambient audio.

## Controls

| Action | Key / Input |
| --- | --- |
| Move | `W A S D` |
| Sprint / Crouch / Jump | `Shift` / `C` or `Ctrl` / `Space` |
| Aim / Fire | Mouse / Left Click |
| ADS / Zoom | Right Click |
| Reload | `R` |
| Switch Weapons | `1-4` or Scroll Wheel |
| Melee Bash | `V` or `F` |
| Frag Grenade | `G` |
| All-Seeing Eye (ASE) | `E` or `Tab` |
| Pause / Settings | `Esc` |

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run typecheck
npm run build
```
