# Chapter Zero: Signal Run

A small browser game for the Tripothon S1.5 game jam (Chapter Zero). Built with three.js.

You pilot a drone across a dark arena. Eight signal shards are scattered around it and the
clock gives you 75 seconds. Red rings reset you to the middle if you touch them. Collect all
eight to win.

## Run it

```
python3 -m http.server 8080   # then open http://localhost:8080
node --test test/             # 8 tests over the game rules, no browser needed
```

WASD or arrow keys to move. three.js loads from a CDN, so the page needs internet.

## What is real

| Part | Status |
| --- | --- |
| Game rules (`src/game.js`): arena bounds, seeded shard and hazard spawn, movement, pickup, hazard reset, timer, win and time-up states | Tested, 8 tests pass |
| Scene, controls, camera, HUD, win/lose overlay (`src/main.js`) | Runs in a real browser; verified with a headless screenshot |
| Tripo asset slots (`src/assets.js`) | Loads `assets/drone.glb`, `assets/shard.glb`, `assets/hazard.glb` when they exist and falls back to primitives when they do not |
| Tripo-generated drone | Yes - one model, generated 22 Dec 2026 in Tripo Studio (H3.5, image-to-3D) from a reference image the agent drew. 499k faces, simplified and meshopt-compressed to 5.9 MB. |
| Shard and hazard models | Still primitives. Disclosed below. |

## Tripo usage

One asset in this build comes from Tripo Studio, and it is the one you look at the whole time: the drone.

- Studio asset: https://studio.tripo3d.ai/3d-model/3b3e1697-0c11-4504-ad3c-9b35fef5388e
- Settings: H3.5, image-to-3D, 8K PBR source, exported as GLB at 2K textures.
- Input: a reference image of a quadcopter the agent drew with plain Python drawing calls - no third-party art.
- The generated model was then simplified (about 20% of the original faces, error 0.001), texture-resized to 512 and meshopt-compressed, taking it from 37 MB to 5.9 MB so the browser build loads quickly. `src/assets.js` sets `MeshoptDecoder` for that reason.
- Cost: 80 of the account's own Studio credits. Nothing was purchased for this entry.
- Credits for the build itself: an AI agent wrote the code under Parsika Jampanna's direction; the model was generated in his Studio account, the reference image and the integration are the agent's work.

The shard and hazard stay primitives, drawn in code. The jam allows that ("not every asset needs to come from Tripo") and it is stated here rather than implied.

## Why the split

`src/game.js` has no three.js import at all. That means the rules - spawn spacing, arena
clamping, pickup radius, hazard reset, the timer - can be tested with plain Node, and the
rendering layer stays a thin thing that reads a snapshot and draws it.

## Layout

```
index.html      page, HUD, overlay, import map for three.js
src/game.js     rules and state, no rendering
src/main.js     scene, input, camera, HUD wiring
src/assets.js   optional GLB loading with primitive fallback
test/           8 tests
assets/         drop Tripo GLB exports here (drone.glb, shard.glb, hazard.glb)
```
