// Chapter Zero: Signal Run - game rules, kept free of three.js so they can be
// tested without a browser.
export const ARENA = { minX: -9, maxX: 9, minZ: -9, maxZ: 9 };
export const RULES = {
  playerRadius: 0.55,
  shardRadius: 0.6,
  speed: 6.2,
  hazardRadius: 1.1,
};

// Four sectors, each one longer and busier than the last. A clean playthrough
// is about five minutes; a player who loses a sector retries it rather than
// starting over, which is what keeps a first run inside the jam's 3-15 minute
// band without padding it with cutscenes.
export const SECTORS = [
  { name: "Sector 1 - Drift", shards: 8, hazards: 4, seconds: 75, ringSpeed: 0, palette: 0x8fb3ff },
  { name: "Sector 2 - Sweep", shards: 10, hazards: 6, seconds: 80, ringSpeed: 0.35, palette: 0x8affd0 },
  { name: "Sector 3 - Cross", shards: 12, hazards: 7, seconds: 85, ringSpeed: 0.55, palette: 0xffc36b },
  { name: "Sector 4 - Lockdown", shards: 14, hazards: 8, seconds: 90, ringSpeed: 0.75, palette: 0xff8fbf },
];

export const HAZARD_ORBIT = 2.2;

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

// A ring that orbits its own spawn point. orbit 0 keeps it parked, which is
// sector 1. The orbit centre is pulled inside the arena far enough that the
// whole circle stays in bounds, so a ring can never drift through a wall.
export function makeHazard(p, orbit = 0, rng = Math.random) {
  const cx = Math.min(ARENA.maxX - HAZARD_ORBIT - 0.4, Math.max(ARENA.minX + HAZARD_ORBIT + 0.4, p.x));
  const cz = Math.min(ARENA.maxZ - HAZARD_ORBIT - 0.4, Math.max(ARENA.minZ + HAZARD_ORBIT + 0.4, p.z));
  const phase = rng() * Math.PI * 2;
  return {
    x: orbit ? cx + Math.cos(phase) * HAZARD_ORBIT : p.x,
    z: orbit ? cz + Math.sin(phase) * HAZARD_ORBIT : p.z,
    cx, cz,
    r: orbit ? HAZARD_ORBIT : 0,
    speed: orbit,
    phase,
    dir: rng() < 0.5 ? -1 : 1,
  };
}

export function stepHazard(h, dt) {
  if (!h.r || !h.speed) return h;
  h.phase += dt * h.speed * h.dir;
  h.x = h.cx + Math.cos(h.phase) * h.r;
  h.z = h.cz + Math.sin(h.phase) * h.r;
  return h;
}

export class Run {
  constructor({ seed = 1, rng } = {}) {
    this.rng = rng ?? makeRng(seed);
    this.sectorIndex = 0;
    this.campaignShards = 0;
    this.campaignHits = 0;
    this.elapsed = 0;
    this.startSector(0);
  }

  startSector(index) {
    this.sectorIndex = index;
    this.def = SECTORS[index];
    this.player = { x: 0, z: 0 };
    this.shards = spawnShards(this.def.shards, this.rng, [this.player]);
    this.hazards = spawnHazards(this.def.hazards, this.rng, this.player)
      .map((p) => makeHazard(p, this.def.ringSpeed, this.rng));
    this.timeLeft = this.def.seconds;
    this.collected = 0;
    this.hits = 0;
    this.state = "playing"; // playing | sectorWon | timeup | campaignWon
    return this.snapshot();
  }

  // Called when the player clears a sector. The last sector rolls straight into
  // campaignWon instead of asking for another one that does not exist.
  nextSector() {
    if (this.state !== "sectorWon") return this.snapshot();
    if (this.sectorIndex + 1 >= SECTORS.length) {
      this.state = "campaignWon";
      return this.snapshot();
    }
    return this.startSector(this.sectorIndex + 1);
  }

  retrySector() {
    if (this.state !== "timeup") return this.snapshot();
    return this.startSector(this.sectorIndex);
  }

  tick(dt, dir) {
    if (this.state !== "playing") return this.snapshot();
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.elapsed += dt;
    this.player = movePlayer(this.player, dir, dt);
    this.collected += collect(this.player, this.shards);
    for (const h of this.hazards) stepHazard(h, dt);
    if (touchesHazard(this.player, this.hazards)) {
      this.hits++;
      // bounce the player back to the middle of the arena, keep the clock running
      this.player = { x: 0, z: 0 };
    }
    if (this.collected >= this.def.shards) {
      this.campaignShards += this.collected;
      this.campaignHits += this.hits;
      this.state = this.sectorIndex + 1 >= SECTORS.length ? "campaignWon" : "sectorWon";
    } else if (this.timeLeft <= 0) {
      this.campaignShards += this.collected;
      this.campaignHits += this.hits;
      this.state = "timeup";
    }
    return this.snapshot();
  }

  snapshot() {
    return {
      player: { ...this.player },
      shards: this.shards.map((s) => ({ ...s })),
      hazards: this.hazards.map((h) => ({ ...h })),
      collected: this.collected,
      total: this.def.shards,
      hits: this.hits,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      state: this.state,
      sector: this.sectorIndex + 1,
      sectors: SECTORS.length,
      sectorName: this.def.name,
      palette: this.def.palette,
      ringSpeed: this.def.ringSpeed,
      campaignShards: this.campaignShards,
      campaignHits: this.campaignHits,
      elapsed: Math.round(this.elapsed * 10) / 10,
    };
  }
}
