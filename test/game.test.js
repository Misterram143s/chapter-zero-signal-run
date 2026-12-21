import test from "node:test";
import assert from "node:assert/strict";
import { Run, RULES, ARENA, makeRng, movePlayer, spawnShards, collect, clampToArena } from "../src/game.js";

test("a fresh run has the right number of shards and hazards", () => {
  const r = new Run({ seed: 3 });
  assert.equal(r.shards.length, RULES.shards);
  assert.equal(r.hazards.length, RULES.hazards);
  assert.equal(r.state, "playing");
});

test("shards never spawn on top of each other or the player", () => {
  const shards = spawnShards(8, makeRng(42), [{ x: 0, z: 0 }]);
  assert.equal(shards.length, 8);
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

test("collecting every shard wins the run", () => {
  const r = new Run({ seed: 9 });
  r.hazards = [];
  for (const s of r.shards) {
    r.player = { x: s.x, z: s.z };
    r.tick(0.016, { x: 0, z: 0 });
  }
  assert.equal(r.collected, RULES.shards);
  assert.equal(r.state, "won");
});

test("the clock runs out into timeup", () => {
  const r = new Run({ seed: 5 });
  r.hazards = [];
  r.player = { x: 0, z: 0 };
  r.shards.forEach((s) => (s.x = 99)); // park them out of reach
  for (let i = 0; i < 100; i++) r.tick(1, { x: 0, z: 0 });
  assert.equal(r.timeLeft, 0);
  assert.equal(r.state, "timeup");
});

test("a hazard sends the player back to the middle and counts a hit", () => {
  const r = new Run({ seed: 2 });
  r.hazards = [{ x: 1, z: 0 }];
  r.player = { x: 0.6, z: 0 };
  r.tick(0.016, { x: 0, z: 0 });
  assert.equal(r.hits, 1);
  assert.deepEqual(r.player, { x: 0, z: 0 });
});

test("a finished run stops moving", () => {
  const r = new Run({ seed: 4 });
  r.state = "won";
  const before = { ...r.player };
  r.tick(1, { x: 1, z: 0 });
  assert.deepEqual(r.player, before);
});
