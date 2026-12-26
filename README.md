# THE CONDUIT | Reagan National Airport (Babylon.js)

A playable 3D PC web recreation of **The Conduit** (High Voltage Software, 2009), Mission 2: Contagion (Reagan National Airport), built with TypeScript, Vite, and Babylon.js.

## Features

- **AAA Console Rendering Pipeline**: Babylon.js PBR with real photographic CC0 textures, IBL environment reflections, SSAO2 ambient occlusion, ACES Filmic tone mapping, restrained bloom, sharpening, and sunset atmospheric lighting.
- **Reagan National Airport Mission**: Arrival Lobby, Missing Persons Hallway, Security Checkpoint with working metal detectors, Ticket Hall, National Hall Concourse with upper sniper mezzanines and rappel squads, Escalator descent, and Underground Metro Station finale.
- **PC + Gamepad Controls**: Crisp Call of Duty style mouse-and-keyboard FPS controls with full Gamepad API controller support, weighted movement, tactical sprint, crouch-slide, true center-screen iron-sight and optic ADS, and multi-stage animated reloads.
- **Full Combat Sandbox**: USP45 pistol, MP5KA4 SMG, SCAR burst rifle, SPAS-12 shotgun, melee bash, frag grenades, explosive canisters, and the **All-Seeing Eye (ASE)** scanner.
- **Authentic Conduit UI & Procedural Web Audio**: Console-styled menus, visor HUD, motion radar, radio comms subtitles, and layered procedural Web Audio synthesis.

## Controls

| Action | Keyboard / Mouse | Gamepad |
| --- | --- | --- |
| Move | `W A S D` | Left Stick |
| Look | Mouse | Right Stick |
| Fire / ASE Scan | Left Click | `RT` |
| Aim Down Sights (ADS) | Right Click | `LT` |
| Tactical Sprint | `Shift` | `L3` |
| Crouch / Slide | `C` or `Ctrl` | `B` / `R3` |
| Jump | `Space` | `A` |
| Reload | `R` | `X` |
| Switch Weapons | `1-4`, `Q`, or Scroll Wheel | `Y` / `LB` |
| Melee Bash | `V` or `F` | Right Stick Click |
| Frag Grenade | `G` | `RB` |
| All-Seeing Eye (ASE) | `E` or `Tab` | `D-Pad Up` |
| Pause | `Esc` | `Start` |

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
