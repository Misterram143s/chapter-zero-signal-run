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

## Stage 3 - from one loop to four sectors (25 Dec)

The first build was one arena and a seventy-five second clock. The jam asks for a 3-15 minute
experience, so the game became a campaign rather than a single loop.

- Four sectors: Drift (8 shards, 4 rings, 75s), Sweep (10, 6, 80s), Cross (12, 7, 85s),
  Lockdown (14, 8, 90s). A clean run is about five minutes; losing a sector retries that
  sector rather than the whole run, which is what keeps a first-timer inside the band without
  padding the game with cutscenes.
- From sector 2 the red rings orbit their spawn point instead of sitting still. Each orbit
  centre is clamped inside the arena, so a ring can never drift through a wall.
- The HUD leads with the sector counter, and each sector tints the floor and rim light, so the
  change registers before you read the number.
- A cleared sector advances itself after about two and a half seconds, so an unattended run
  keeps going; the button does the same thing by hand.

Tests went from eight to twelve: sector progression, campaign completion, retry keeping the
sector, rings orbiting inside bounds at a fixed radius, parked rings in sector 1 staying
parked, and the earlier rules tests. `node --test test/game.test.js`.

## Stage 4 - the drone was too heavy (25 Dec)

The Tripo export was about one million triangles. Fine on a GPU, wrong for a browser game: on
a software renderer it drew at one frame every eight seconds, which also made the gameplay
capture impossible.

`gltf-transform` simplified and recompressed it: 5.94 MB and about 1M triangles down to 368 KB
and about 20k triangles, textures at 512. The drone still reads correctly at gameplay distance,
and the model now loads in a fraction of the time on a weak laptop or a phone.

## Gameplay video (public)

https://youtu.be/pxkV1CkJiG4 - one minute twenty-one, covering all four sectors and ending on
the campaign totals. Public on YouTube, which the jam asks for. The play in the footage is the
real build, steered by a small script so the capture is repeatable.

## Beyond Chapter Zero trailer (public)

https://youtu.be/fQ-i4UYi52M - 61 seconds. What is in the build now (sectors 2, 3 and 4 in play),
then what comes next as a labelled concept card: a second arena, rings that chase instead of
orbit, and sound. None of the concept items exist in the game today, and the card says so.
