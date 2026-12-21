// Chapter Zero: Signal Run - game rules, kept free of three.js so they can be
// tested without a browser.
export const ARENA = { minX: -9, maxX: 9, minZ: -9, maxZ: 9 };
export const RULES = {
  shards: 8,
  seconds: 75,
  playerRadius: 0.55,
  shardRadius: 0.6,
  speed: 6.2,
  hazards: 4,
  hazardRadius: 1.1,
};

export function makeRng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function spawnShards(count, rng = makeRng(7), taken = []) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 5000) {
    const p = {
      x: ARENA.minX + rng() * (ARENA.maxX - ARENA.minX),
      z: ARENA.minZ + rng() * (ARENA.maxZ - ARENA.minZ),
    };
    const far = (q) => Math.hypot(q.x - p.x, q.z - p.z) > 2.6;
    if (out.every(far) && taken.every(far)) out.push({ ...p, taken: false });
  }
  return out;
}

export function clampToArena(pos, pad = RULES.playerRadius) {
  return {
    x: Math.min(ARENA.maxX - pad, Math.max(ARENA.minX + pad, pos.x)),
    z: Math.min(ARENA.maxZ - pad, Math.max(ARENA.minZ + pad, pos.z)),
  };
}

export function movePlayer(pos, dir, dt, speed = RULES.speed) {
  const len = Math.hypot(dir.x, dir.z);
  if (len < 1e-6) return { ...pos };
  const nx = pos.x + (dir.x / len) * speed * dt;
  const nz = pos.z + (dir.z / len) * speed * dt;
  return clampToArena({ x: nx, z: nz });
}

export function collect(pos, shards, radius = RULES.shardRadius) {
  let got = 0;
  for (const s of shards) {
    if (s.taken) continue;
    if (Math.hypot(s.x - pos.x, s.z - pos.z) <= radius + RULES.playerRadius) {
      s.taken = true;
      got++;
    }
  }
  return got;
}

export function touchesHazard(pos, hazards, radius = RULES.hazardRadius) {
  return hazards.some((h) => Math.hypot(h.x - pos.x, h.z - pos.z) <= radius + RULES.playerRadius);
}

export function spawnHazards(count, rng = makeRng(11), avoid = { x: 0, z: 0 }) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 5000) {
    const p = {
      x: ARENA.minX + 1 + rng() * (ARENA.maxX - ARENA.minX - 2),
      z: ARENA.minZ + 1 + rng() * (ARENA.maxZ - ARENA.minZ - 2),
    };
    if (Math.hypot(p.x - avoid.x, p.z - avoid.z) < 3.5) continue;
    if (out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 3)) out.push(p);
  }
  return out;
}

export class Run {
  constructor({ seed = 1, rng } = {}) {
    this.rng = rng ?? makeRng(seed);
    this.player = { x: 0, z: 0 };
    this.shards = spawnShards(RULES.shards, this.rng, [this.player]);
    this.hazards = spawnHazards(RULES.hazards, this.rng, this.player);
    this.timeLeft = RULES.seconds;
    this.collected = 0;
    this.hits = 0;
    this.state = "playing"; // playing | won | lost | timeup
  }

  tick(dt, dir) {
    if (this.state !== "playing") return this.snapshot();
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.player = movePlayer(this.player, dir, dt);
    this.collected += collect(this.player, this.shards);
    if (touchesHazard(this.player, this.hazards)) {
      this.hits++;
      // bounce the player back to the middle of the arena, keep the clock running
      this.player = { x: 0, z: 0 };
    }
    if (this.collected >= RULES.shards) this.state = "won";
    else if (this.timeLeft <= 0) this.state = "timeup";
    return this.snapshot();
  }

  snapshot() {
    return {
      player: { ...this.player },
      shards: this.shards.map((s) => ({ ...s })),
      hazards: this.hazards.map((h) => ({ ...h })),
      collected: this.collected,
      total: RULES.shards,
      hits: this.hits,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      state: this.state,
    };
  }
}
