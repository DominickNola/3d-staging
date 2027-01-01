# 3D Staging — Modular Nightclub Soundstage Engine

A zero-build, iPad & Mac-ready **Three.js 3D soundstage** where the **Venue**, **Camera Rig**, **Lighting Rig**, and **3D Dancers** are completely decoupled—so you can hot-swap entire clubs mid-song without breaking camera paths or missing a beat.

## What’s Inside

- **Shared Soundstage Contract ([`src/stageSpace.js`](src/stageSpace.js))** — Every venue lives inside a normalized coordinate box (`X/Z ∈ [-1, 1]`, `Y ∈ [0, 1]`, backed by a real-world `24m × 10m × 24m` stage) with shared anchors (`DJ_BOOTH`, `DANCE_FLOOR`, `RIG_SOCKETS`) and reserved camera airspace:
  - **Low Lane**: `y ≈ 0.25` (inside `±0.85` X/Z)
  - **High Lane**: `y ≈ 0.78` (inside `±0.85` X/Z)
  - **Central Swoop Atrium**: clear vertical chute connecting low and high lanes for dives and crane drops
- **5 Phrase-Locked Camera Presets ([`src/cameraRig.js`](src/cameraRig.js))** — `BOOTH_PUSH`, `PERIMETER_ORBIT`, `TRUSS_SWOOP`, `CROWD_GLIDE`, and `OVERHEAD_DROP` driven strictly by normalized stage coordinates + deterministic beat clock ([`src/clock.js`](src/clock.js)).
- **3 Hot-Swappable Venues**:
  - **Concrete Bunker** ([`src/venues/bunkerVenue.js`](src/venues/bunkerVenue.js)) — dark brutalist warehouse, overhead steel trusses above `y = 0.88`, concrete DJ monolith, beat-reactive back-wall LED equalizer.
  - **Open-Air Terrace** ([`src/venues/terraceVenue.js`](src/venues/terraceVenue.js)) — Miami rooftop deck, glass perimeter rails, twilight sky dome, distant Miami skyline & swaying palms outside the `±1` box.
  - **Nikki Beach Miami** ([`src/venues/nikkiBeachVenue.js`](src/venues/nikkiBeachVenue.js)) — daytime beach-level South Beach club with turquoise ocean & sun behind the DJ, outdoor cabana bar opposite the DJ, boardwalk dance floor, sandcastles, layout lounge chairs with head-bobbing bikini models, white teepees, swaying palms, drifting clouds, and flapping seagulls.
- **First 3D Character: JNCO Raver Kid ([`src/characters/raverKid.js`](src/characters/raverKid.js))** — articulated 3D raver wearing wide-leg JNCO jeans with glowing cyan outseam piping & cargo pockets, chunky 90s skate sneakers, oversized tee, stacked glowing kandi bracelets, wraparound shades, and a curved fitted baseball cap—plus a Solo / 3-Raver Crew toggle and live Booth DJ.
- **X-Ray Debug Overlay ([`src/debugOverlay.js`](src/debugOverlay.js))** — toggleable visualization of the normalized box, low/high clearance lanes, swoop atrium, anchor gizmos, all 5 camera rails, and an automated geometry clip detector.

## Live Controls (iPad Touch & Keyboard)

| Action | Touch HUD | Keyboard |
| --- | --- | --- |
| Hot-Swap Venue (Bunker ↔ Terrace) | **SWAP CLUB** | `V` |
| Swap Timing (Instant ↔ Beat 1) | **SWAP: INSTANT / BEAT 1** | `Q` |
| Select Camera Presets 1–5 | **BOOTH / ORBIT / SWOOP / CROWD / DROP** | `1`–`5` |
| Bar-Locked Cam Loop (8B → 16B → 32B → 4B) | **LOOP: 8B / 16B / 32B / 4B** | `L` |
| Director Focus (Auto / Raver / Booth) | **AIM: AUTO / RAVER / BOOTH** | `F` |
| Elevation Trim (Auto / Low / High Lane) | **LANE: AUTO / LOW / HIGH** | `E` |
| Distance Trim (Med / Tight / Wide) | **ZOOM: MED / TIGHT / WIDE** | `Z` |
| Cycle Next Camera | — | `C` |
| Auto-Cycle Every Loop | **AUTO: ON/OFF** | `A` |
| Toggle X-Ray Clearance & Rails | **X-RAY** | `D` |
| Snap Downbeat to Beat 1 | **BEAT 1** | `Space` |
| Hide / Show HUD | **HIDE / SHOW HUD** | `H` |

## Running Locally

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in Safari (iPad/Mac) or Chrome.
