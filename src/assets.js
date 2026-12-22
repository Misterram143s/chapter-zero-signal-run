// Asset pipeline. Every model is optional: if a Tripo export is present in
// assets/<name>.glb it is used, otherwise the caller gets null and draws its
// own primitive. That keeps the game runnable before any model exists and lets
// a Tripo export drop straight in without touching the game code.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// Tripo exports arrive meshopt-compressed, so the loader needs the decoder.
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

export function loadModel(name, base = "./assets/") {
  return new Promise((resolve) => {
    loader.load(
      `${base}${name}.glb`,
      (gltf) => resolve(gltf.scene),
      undefined,
      () => resolve(null),
    );
  });
}

export async function loadModels(names) {
  const pairs = await Promise.all(names.map(async (n) => [n, await loadModel(n)]));
  return Object.fromEntries(pairs);
}
