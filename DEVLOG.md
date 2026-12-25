# Devlog - Chapter Zero: Signal Run

Tripothon S1.5 Game Jam: Chapter Zero. Track: Action & Adventure.

## Starting point (declared)

The jam asks for new work and a declared starting point. This entry started from an empty
repository on 22 Dec 2026. The only pre-existing pieces are open-source libraries: three.js
from a CDN, and the tools used to build and check the game (Node's test runner, headless
Chrome for screenshots, ffmpeg for the video). No previous game of ours was reused, and no
third-party art is in the build.

## Stage 1 - rules first, renderer second (22 Dec)

`src/game.js` holds the whole game as data: arena bounds, seeded shard and hazard placement,
movement, pickup radius, hazard reset, the 75-second clock, win and time-up states. It imports
nothing, which is why eight tests can run it in plain Node with no browser.

`src/main.js` is the rendering layer. It reads a snapshot of that state each frame and draws it.

Why split it that way: a jam build that only works when a browser is open cannot be tested at
2am. This way every rule has a test, and the renderer stays thin enough to eyeball.

## Stage 2 - the Tripo asset (22 Dec)

The drone is the only thing on screen for the whole run, so it was the one asset worth
generating properly.

1. Drew a reference image of a quadcopter with plain Python drawing calls (no third-party art).
2. Generated the model in Tripo Studio: H3.5, image-to-3D. Studio asset:
 https://studio.tripo3d.ai/3d-model/3b3e1697-0c11-4504-ad3c-9b35fef5388e
3. The first export was 499k faces and 37 MB - too heavy for a browser game. Simplified to
 about 20% of the faces, resized the textures, re-compressed with meshopt: 5.9 MB.
4. Wired `MeshoptDecoder` into the loader and swapped the primitive capsule for the model in
 `src/main.js`. The primitive stays as the fallback when the GLB is missing.

The shard and hazard are still primitives. The jam allows assets from other sources, and the
build is honest about which parts are Tripo and which are code-drawn geometry.

## AI disclosure

An AI agent wrote the code, drew the reference image, ran the tests and produced the video,
under Parsika Jampanna's direction: he set the goal, the scope and the rules the build had to
meet. The Tripo model was generated in his own Studio account with his own credits (80 credits,
nothing purchased). Where the build is weak - two of three assets are primitives, the arena is
one room - that is stated rather than hidden.

## What is next

- Generate the shard and hazard in Tripo so all three read as one art direction.
- A second room and a reason to go back through the first one.
- Sound.

## Gameplay video (public)

https://youtu.be/enZsREjVTI4 - 53 seconds of play from the live build: the arena, the first
shards, one red-ring reset, and the win state. Public on YouTube, which the jam asks for.
