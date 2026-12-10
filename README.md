# EXPERIMENT: NOX

An Apex Legends-inspired first-person WebGL2 flashlight horror game set inside Caustic's darkened Humbert Labs containment wing. Built with vanilla JavaScript, WebGL2, and procedural Web Audio (zero external assets or build step).

**Play on GitHub Pages:** https://josephdope.github.io/nox_horror/

## Objective

- Locate **4 Security Keycards** (`ALPHA`, `BETA`, `GAMMA`, `OMEGA`)
- Restore **Auxiliary Power** in the generator core
- Breach the **Exit Airlock** and escape — or eliminate the Legends hunting you

## Levels (3-Sector Campaign)

1. **Level 1 — Sector 04: Humbert Labs** — 4 Keycards, 3 Hunters (Caustic, Revenant, Bloodhound), toxic Nox-lit containment corridors.
2. **Level 2 — Sector 09: Surge Conduit** — 4 Keycards, 4 Hunters (**Corrupted Wattson** joins as a roaming hunter with battery-draining Arc Surges), cryo-blue high-voltage turbine ring & central Tesla Core.
3. **Level 3 — Sector 13: Simulacrum Foundry** — 5 Keycards, 4 Elite Hunters at escalated speed, crimson-lit slaughterhouse arena & catacombs.

Completing a level carries your Wingman & remaining ammo into the next sector, or jump into any level directly from the title screen.

## Hunters & Hazards

- **Caustic** — Heavy stalker, Nox gas traps (crouch + `E` to disarm or shoot to destroy)
- **Revenant** — Fast simulacrum stalker, Silence blackout, rigged supply bin ambushes
- **Bloodhound** — Crimson sonar scans & relentless pursuit
- **Wattson** — Live electric corridor fences (disable with `E`, shoot a pylon, or EMP with an Arc Star)

## Combat & Controls

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| `Mouse` (click to lock) / `Arrow Keys` | Look |
| `Shift` | Sprint |
| `C` / `Left Ctrl` | Toggle Crouch |
| `F` | Toggle Flashlight |
| `E` | Interact (Supply Bins, Keycards, Power, Traps, Airlock) |
| `Left Click` / `Space` | Fire **Wingman** (found in Apex Supply Bins with 5 bullets; **2 shots kill** any hunting Legend) |
| `Right Click` / `R` | Throw **Arc Star** (EMP stun & 1 HP damage on direct stick) |
| `X` | **Flashlight UV Strobe** (22% battery — blinds hunters ahead) |
| `V` | **Melee Shove** (20 stamina — knocks back close attackers) |
| `Q` | Use Med Syringe |
| `G` | Throw Sound Decoy |
| `Esc` | Pause |

## Run Locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in a WebGL2-capable browser.
