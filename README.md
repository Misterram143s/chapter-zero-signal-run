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
| Tripo-generated models | Not yet. The three slots are empty and the game draws primitives. |

The models are the part the jam is about, so the next step is generating them in Tripo Studio
and dropping the GLBs into `assets/`. The loader needs no code change for that.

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
