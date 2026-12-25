import * as THREE from "three";
import { Run, RULES, ARENA } from "./game.js";
import { loadModels } from "./assets.js";

const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const hitsEl = document.getElementById("hits");
const sectorEl = document.getElementById("sector");
const overlay = document.getElementById("overlay");
const titleEl = document.getElementById("title");
const subEl = document.getElementById("sub");
const againBtn = document.getElementById("again");
const errEl = document.getElementById("err");

// A phone GPU does not need 500k faces, three textures and a shadow map to
// draw one drone. On touch devices the game runs the primitive rig, skips the
// GLB download entirely and drops the expensive renderer settings - a black
// canvas on a phone is worse than a simpler scene.
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
const lowPower = isTouch || Math.min(innerWidth, innerHeight) < 560;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: "high-performance" });
} catch (e) {
  errEl.textContent = "This browser could not start WebGL, so the 3D scene cannot run here.";
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !lowPower;
document.body.appendChild(renderer.domElement);
renderer.domElement.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  errEl.textContent = "Graphics context lost. Reload the page to restart the run.";
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060c);
scene.fog = new THREE.Fog(0x05060c, 18, 42);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 14, 16);

// lights: one cool key, one warm rim, a dim ambient so the ground reads
scene.add(new THREE.HemisphereLight(0x8fb3ff, 0x101426, 0.55));
const key = new THREE.DirectionalLight(0xdfe8ff, 1.15);
key.position.set(6, 14, 8);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -14; key.shadow.camera.right = 14;
key.shadow.camera.top = 14; key.shadow.camera.bottom = -14;
scene.add(key);
const rim = new THREE.PointLight(0xff7a59, 24, 40, 2);
rim.position.set(-8, 6, -8);
scene.add(rim);

// ground + arena edge
const groundGeo = new THREE.PlaneGeometry(ARENA.maxX - ARENA.minX + 4, ARENA.maxZ - ARENA.minZ + 4, 24, 24);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x11162a, roughness: 0.9, metalness: 0.1 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(ARENA.maxX - ARENA.minX + 4, 22, 0x2a3558, 0x1a2138);
grid.position.y = 0.01;
scene.add(grid);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x1b2444, roughness: 0.7 });
const wallH = 0.7;
const walls = [
  [0, ARENA.minZ - 1.2, (ARENA.maxX - ARENA.minX) + 4, 0.6],
  [0, ARENA.maxZ + 1.2, (ARENA.maxX - ARENA.minX) + 4, 0.6],
  [ARENA.minX - 1.2, 0, 0.6, (ARENA.maxZ - ARENA.minZ) + 4],
  [ARENA.maxX + 1.2, 0, 0.6, (ARENA.maxZ - ARENA.minZ) + 4],
];
for (const [x, z, w, d] of walls) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
  m.position.set(x, wallH / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}

// player: a small drone. Swapped for the Tripo model when assets/drone.glb exists.
const playerGroup = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7ea2ff, roughness: 0.35, metalness: 0.5 });
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.4, 6, 12), bodyMat);
body.castShadow = true;
playerGroup.add(body);
const glow = new THREE.PointLight(0x7ea2ff, 6, 6, 2);
glow.position.y = 0.2;
playerGroup.add(glow);
scene.add(playerGroup);

let shardMeshes = [];
let hazardMeshes = [];
let run = new Run({ seed: Date.now() % 100000 });
let models = {};

function disposeGroup(list) {
  for (const m of list) { scene.remove(m); m.geometry?.dispose?.(); m.material?.dispose?.(); }
  return [];
}

function buildShards(snap) {
  shardMeshes = disposeGroup(shardMeshes);
  const geo = new THREE.OctahedronGeometry(0.42, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8affd0, emissive: 0x2bd6a0, emissiveIntensity: 1.4, roughness: 0.3 });
  for (const s of snap.shards) {
    const m = models.shard ? models.shard.clone() : new THREE.Mesh(geo, mat);
    m.position.set(s.x, 0.85, s.z);
    m.castShadow = true;
    scene.add(m);
    shardMeshes.push(m);
  }
}

function buildHazards(snap) {
  hazardMeshes = disposeGroup(hazardMeshes);
  const geo = new THREE.TorusGeometry(RULES.hazardRadius, 0.1, 8, 32);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff5d5d, emissive: 0x8a1414, emissiveIntensity: 1.1, roughness: 0.4 });
  for (const h of snap.hazards) {
    const g = new THREE.Group();
    const ring = models.hazard ? models.hazard.clone() : new THREE.Mesh(geo, mat);
    ring.position.y = 0.9;
    g.add(ring);
    g.position.set(h.x, 0, h.z);
    scene.add(g);
    hazardMeshes.push(g);
  }
}

// Each sector gets its own tint so a player can feel the change before reading
// the HUD: the rim light and the floor pick up the sector colour.
function applyPalette(snap) {
  const c = new THREE.Color(snap.palette);
  rim.color.copy(c);
  groundMat.color.copy(c).multiplyScalar(0.085);
}

let stateSince = performance.now();
let lastState = "playing";

function loadSector(snap) {
  overlay.classList.remove("on");
  buildShards(snap);
  buildHazards(snap);
  applyPalette(snap);
  playerGroup.position.set(snap.player.x, 0.9, snap.player.z);
  renderHud(snap);
  lastState = snap.state;
  stateSince = performance.now();
}

function newRun() {
  run = new Run({ seed: Math.floor(Math.random() * 100000) });
  loadSector(run.snapshot());
}

function nextSector() {
  const snap = run.nextSector();
  loadSector(snap);
}

function retrySector() {
  const snap = run.retrySector();
  loadSector(snap);
}

function renderHud(snap) {
  if (sectorEl) sectorEl.textContent = `${snap.sector} / ${snap.sectors}`;
  scoreEl.textContent = `${snap.collected} / ${snap.total}`;
  timeEl.textContent = snap.timeLeft.toFixed(1);
  hitsEl.textContent = String(snap.hits);
}

const keys = new Set();
addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

// touch: drag anywhere on the canvas and the drone moves that way, measured
// from where the finger went down. The dead zone keeps a tap from drifting.
let touchDir = { x: 0, z: 0 };
let touchStart = null;
const canvasEl = renderer.domElement;
canvasEl.addEventListener("pointerdown", (e) => { touchStart = { x: e.clientX, y: e.clientY }; });
canvasEl.addEventListener("pointermove", (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  const len = Math.hypot(dx, dy);
  touchDir = len < 12 ? { x: 0, z: 0 } : { x: dx / len, z: dy / len };
});
const endTouch = () => { touchStart = null; touchDir = { x: 0, z: 0 }; };
canvasEl.addEventListener("pointerup", endTouch);
canvasEl.addEventListener("pointercancel", endTouch);
canvasEl.addEventListener("pointerleave", endTouch);

// On-screen d-pad for phones: shown only on touch devices, and it drives the
// same key set the keyboard uses, so there is one movement path to reason about.
if (isTouch) {
  document.body.classList.add("touch");
  const hint = document.getElementById("hint");
  if (hint) hint.textContent = "Drag anywhere or use the arrows · collect every signal shard before the clock runs out · the red rings reset you";
  document.querySelectorAll("#pad button").forEach((btn) => {
    const key = btn.dataset.k;
    const press = (e) => { e.preventDefault(); keys.add(key); btn.classList.add("on"); };
    const release = (e) => { if (e) e.preventDefault(); keys.delete(key); btn.classList.remove("on"); };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });
}

function inputDir() {
  let x = 0, z = 0;
  if (touchDir.x || touchDir.z) { x += touchDir.x; z += touchDir.z; }
  if (keys.has("a") || keys.has("arrowleft")) x -= 1;
  if (keys.has("d") || keys.has("arrowright")) x += 1;
  if (keys.has("w") || keys.has("arrowup")) z -= 1;
  if (keys.has("s") || keys.has("arrowdown")) z += 1;
  return { x, z };
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

againBtn.addEventListener("click", () => {
  const state = run.snapshot().state;
  if (state === "sectorWon") nextSector();
  else if (state === "timeup") retrySector();
  else newRun();
});

const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const snap = run.tick(dt, inputDir());

  playerGroup.position.x += (snap.player.x - playerGroup.position.x) * Math.min(1, dt * 18);
  playerGroup.position.z += (snap.player.z - playerGroup.position.z) * Math.min(1, dt * 18);
  body.rotation.y += dt * 1.6;

  for (let i = 0; i < shardMeshes.length; i++) {
    const s = snap.shards[i];
    shardMeshes[i].visible = !s.taken;
    shardMeshes[i].rotation.y += dt * 2.2;
    shardMeshes[i].position.y = 0.85 + Math.sin(performance.now() / 480 + i) * 0.12;
  }
  for (let i = 0; i < hazardMeshes.length; i++) {
    const h = snap.hazards[i];
    if (!h) continue;
    hazardMeshes[i].position.x = h.x;
    hazardMeshes[i].position.z = h.z;
    hazardMeshes[i].children[0].rotation.z += dt * 0.9;
  }

  // camera trails the player without ever losing the arena
  const targetX = snap.player.x * 0.55;
  const targetZ = snap.player.z * 0.55 + 15;
  camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 3);
  camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 3);
  camera.position.y += (13.5 - camera.position.y) * Math.min(1, dt * 3);
  camera.lookAt(snap.player.x * 0.6, 0.6, snap.player.z * 0.6);

  renderHud(snap);

  if (snap.state !== lastState) {
    lastState = snap.state;
    stateSince = performance.now();
  }

  if (snap.state !== "playing" && !overlay.classList.contains("on")) {
    if (snap.state === "sectorWon") {
      titleEl.textContent = "Sector cleared";
      subEl.textContent = `All ${snap.total} shards with ${snap.hits} hits. Next: sector ${snap.sector + 1} of ${snap.sectors}, and the rings start moving.`;
      againBtn.textContent = "Next sector";
    } else if (snap.state === "campaignWon") {
      titleEl.textContent = "All four sectors locked";
      subEl.textContent = `${snap.campaignShards} shards across ${snap.sectors} sectors in ${Math.round(snap.elapsed)}s, ${snap.campaignHits} hits.`;
      againBtn.textContent = "Run it again";
    } else {
      titleEl.textContent = "Signal lost";
      subEl.textContent = `You collected ${snap.collected} of ${snap.total} in sector ${snap.sector}. The sector restarts, not the whole run.`;
      againBtn.textContent = "Retry sector";
    }
    overlay.classList.add("on");
  }

  // A cleared sector moves on by itself, so an unattended run keeps going;
  // the button is there for anyone who wants to drive it.
  if (snap.state === "sectorWon" && performance.now() - stateSince > 2600) nextSector();

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

loadModels(lowPower ? [] : ["drone", "shard", "hazard"]).then((m) => {
  models = m;
  // The Tripo export replaces the primitive capsule. Scale is baked from the
  // export (about 1 m long); the capsule is hidden rather than removed so the
  // point light and shadow rig stay put.
  if (m.drone) {
    const drone = m.drone.clone();
    drone.scale.setScalar(1.4);
    drone.rotation.y = Math.PI;
    drone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    playerGroup.add(drone);
    body.visible = false;
  }
  newRun();
  requestAnimationFrame(frame);
}).catch((err) => {
  errEl.textContent = `asset load failed: ${err.message}`;
  newRun();
  requestAnimationFrame(frame);
});
