import test from "node:test";
import assert from "node:assert/strict";
import {
  Run, RULES, ARENA, SECTORS, HAZARD_ORBIT, makeRng, movePlayer, spawnShards, collect,
  clampToArena, makeHazard, stepHazard,
} from "../src/game.js";

test("a fresh run starts in sector 1 with that sector's shards and hazards", () => {
  const r = new Run({ seed: 3 });
  assert.equal(r.shards.length, SECTORS[0].shards);
  assert.equal(r.hazards.length, SECTORS[0].hazards);
  assert.equal(r.timeLeft, SECTORS[0].seconds);
  assert.equal(r.state, "playing");
  assert.equal(r.snapshot().sector, 1);
  assert.equal(r.snapshot().sectors, SECTORS.length);
});

test("every sector is bigger than the one before", () => {
  for (let i = 1; i < SECTORS.length; i++) {
    assert.ok(SECTORS[i].shards > SECTORS[i - 1].shards, `sector ${i + 1} shards`);
    assert.ok(SECTORS[i].hazards >= SECTORS[i - 1].hazards, `sector ${i + 1} hazards`);
  }
});

test("shards never spawn on top of each other or the player", () => {
  const shards = spawnShards(14, makeRng(42), [{ x: 0, z: 0 }]);
  assert.equal(shards.length, 14);
  for (let i = 0; i < shards.length; i++) {
    assert.ok(Math.hypot(shards[i].x, shards[i].z) > 2.6);
    for (let j = i + 1; j < shards.length; j++) {
      assert.ok(Math.hypot(shards[i].x - shards[j].x, shards[i].z - shards[j].z) > 2.6);
    }
  }
});

test("the player cannot leave the arena", () => {
  let p = { x: 0, z: 0 };
  for (let i = 0; i < 200; i++) p = movePlayer(p, { x: 1, z: 1 }, 0.1);
  assert.ok(p.x <= ARENA.maxX && p.z <= ARENA.maxZ);
  const c = clampToArena({ x: 99, z: -99 });
  assert.ok(c.x <= ARENA.maxX && c.z >= ARENA.minZ);
});

test("walking onto a shard collects it once", () => {
  const shards = [{ x: 0.5, z: 0, taken: false }];
  assert.equal(collect({ x: 0.4, z: 0.1 }, shards), 1);
  assert.equal(collect({ x: 0.4, z: 0.1 }, shards), 0);
});

test("clearing a sector wins that sector and hands over the next one", () => {
  const r = new Run({ seed: 9 });
  r.hazards = [];
  for (const s of r.shards) {
    r.player = { x: s.x, z: s.z };
    r.tick(0.016, { x: 0, z: 0 });
  }
  assert.equal(r.state, "sectorWon");
  assert.equal(r.campaignShards, SECTORS[0].shards);
  const snap = r.nextSector();
  assert.equal(snap.state, "playing");
  assert.equal(snap.sector, 2);
  assert.equal(snap.collected, 0);
  assert.equal(snap.total, SECTORS[1].shards);
  assert.equal(snap.timeLeft, SECTORS[1].seconds);
  assert.equal(snap.hazards.length, SECTORS[1].hazards);
});

test("clearing the last sector wins the campaign", () => {
  const r = new Run({ seed: 12 });
  for (let i = 0; i < SECTORS.length; i++) {
    r.hazards = [];
    for (const s of r.shards) {
      r.player = { x: s.x, z: s.z };
      r.tick(0.016, { x: 0, z: 0 });
    }
    if (i < SECTORS.length - 1) {
      assert.equal(r.state, "sectorWon");
      r.nextSector();
    }
  }
  assert.equal(r.state, "campaignWon");
  assert.equal(r.campaignShards, SECTORS.reduce((n, s) => n + s.shards, 0));
  assert.equal(r.nextSector().state, "campaignWon", "no sector past the last one");
});

test("the clock runs out into timeup, and a retry restarts that same sector", () => {
  const r = new Run({ seed: 5 });
  r.hazards = [];
  r.shards.forEach((s) => (s.x = 99)); // park them out of reach
  for (let i = 0; i < 100; i++) r.tick(1, { x: 0, z: 0 });
  assert.equal(r.timeLeft, 0);
  assert.equal(r.state, "timeup");
  const snap = r.retrySector();
  assert.equal(snap.state, "playing");
  assert.equal(snap.sector, 1);
  assert.equal(snap.timeLeft, SECTORS[0].seconds);
  assert.equal(snap.shards.length, SECTORS[0].shards);
  assert.ok(snap.shards.every((s) => s.taken === false));
});

test("a hazard sends the player back to the middle and counts a hit", () => {
  const r = new Run({ seed: 2 });
  r.hazards = [makeHazard({ x: 1, z: 0 }, 0)];
  r.player = { x: 0.6, z: 0 };
  r.tick(0.016, { x: 0, z: 0 });
  assert.equal(r.hits, 1);
  assert.deepEqual(r.player, { x: 0, z: 0 });
});

test("orbiting rings move, stay inside the arena, and keep a fixed radius", () => {
  const h = makeHazard({ x: 0, z: 0 }, 0.75, makeRng(4));
  const start = { x: h.x, z: h.z };
  let movedEarly = false;
  for (let i = 0; i < 2000; i++) {
    stepHazard(h, 1 / 60);
    assert.ok(h.x >= ARENA.minX + 1 && h.x <= ARENA.maxX - 1, `x ${h.x}`);
    assert.ok(h.z >= ARENA.minZ + 1 && h.z <= ARENA.maxZ - 1, `z ${h.z}`);
    assert.ok(Math.abs(Math.hypot(h.x - h.cx, h.z - h.cz) - HAZARD_ORBIT) < 1e-6);
    if (i === 60) movedEarly = Math.hypot(h.x - start.x, h.z - start.z) > 0.5;
  }
  assert.ok(movedEarly, "the ring actually moved after a second");
});

test("a parked ring in sector 1 does not move", () => {
  const h = makeHazard({ x: 3, z: -2 }, 0, makeRng(1));
  const before = { x: h.x, z: h.z };
  for (let i = 0; i < 100; i++) stepHazard(h, 1 / 60);
  assert.deepEqual({ x: h.x, z: h.z }, before);
});

test("a finished run stops moving", () => {
  const r = new Run({ seed: 4 });
  r.state = "sectorWon";
  const before = { ...r.player };
  r.tick(1, { x: 1, z: 0 });
  assert.deepEqual(r.player, before);
});
