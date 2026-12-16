import { batchMotorcycle } from "./batching";
import { roadFinish } from "./weather";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { set } from "./store";
import { initPhysics } from "./physics";
export const models: T.Group[] = [];
export let pine: T.Texture,
  day: T.Texture,
  sky: T.Texture,
  env: T.Texture,
  tar: T.Texture,
  arm: T.Texture,
  normal: T.Texture,
  grass: T.Texture;
export function gradient(c: string) {
  let cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  let ctx = cv.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  g.addColorStop(0, c);
  g.addColorStop(0.38, c + "aa");
  g.addColorStop(1, c + "00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(cv);
}
export const shadow = () => {
  const o = new T.Mesh(
    new T.PlaneGeometry(3.1, 1.04),
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    }),
  );
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.013;
  return o;
};
export let shade: T.Texture, glow: T.Texture;
export async function assets(gl: T.WebGLRenderer) {
  const base = import.meta.env.BASE_URL;
  const embedded = (window as Window & { roadAssets?: Record<string, string> })
    .roadAssets;
  if (embedded)
    T.DefaultLoadingManager.setURLModifier((url) => embedded[url] || url);
  let count = 0;
  const ready = () => set({ progress: Math.round((++count / 17) * 100) });
  const tex = new T.TextureLoader(),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const kt = new KTX2Loader()
    .setTranscoderPath(base + "basis/")
    .setWorkerLimit(2)
    .detectSupport(gl);
  const texture = async (name: string, srgb = false) => {
    const t = await kt
      .loadAsync(base + "assets/" + name + ".ktx2")
      .catch(() => tex.loadAsync(base + "assets/" + name + ".jpg"));
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    ready();
    return t;
  };
  shade = gradient("#000000");
  glow = gradient("#ffffff");
  const downloads: Array<() => Promise<unknown>> = [
    () => initPhysics().then(ready),
    () =>
      tex.loadAsync(base + "assets/pine.png").then((t) => {
        pine = t;
        pine.colorSpace = T.SRGBColorSpace;
        pine.anisotropy = 4;
        ready();
      }),
    () =>
      tex.loadAsync(base + "assets/day.png").then((t) => {
        day = t;
        day.colorSpace = T.SRGBColorSpace;
        ready();
      }),
    () =>
      tex.loadAsync(base + "assets/sky.png").then((t) => {
        sky = t;
        sky.colorSpace = T.SRGBColorSpace;
        ready();
      }),
    () =>
      new HDRLoader()
        .loadAsync(base + "assets/venice_sunset_1k.hdr")
        .then((t) => {
          env = t;
          env.mapping = T.EquirectangularReflectionMapping;
          ready();
        }),
    ...Array.from({ length: 8 }, (_, i) => async () => {
      let g = (
        await loader.loadAsync(
          base + "assets/bike" + (i % 4) + (i > 3 ? "-lod" : "") + ".glb",
        )
      ).scene;
      g.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          const m = o.material;
          if (m.name === "LED") m.emissiveIntensity = 0.78;
          if (m.name === "Tail") m.emissiveIntensity = 2.2;
          if (m.name === "Lacquer" && i < 4) {
            o.material = new T.MeshPhysicalMaterial({
              name: m.name,
              color: m.color,
              roughness: 0.22,
              metalness: 0.32,
              clearcoat: 1,
              clearcoatRoughness: 0.12,
              side: T.DoubleSide,
            });
          }
        }
      });
      batchMotorcycle(g);
      models[i] = g;
      ready();
    }),
    () => texture("asphalt_02_diff_2k", true).then((t) => (tar = t)),
    () => texture("asphalt_02_arm_2k").then((t) => (arm = t)),
    () => texture("asphalt_02_nor_gl_2k").then((t) => (normal = t)),
    () => texture("grass", true).then((t) => (grass = t)),
  ];
  // Limit contention on slow connections to the public project site.
  // Local and embedded builds keep their fully parallel startup.
  const hosted = base === "/Road-Fury/";
  let cursor = 0;
  async function worker() {
    while (cursor < downloads.length) {
      const load = downloads[cursor++];
      for (let attempt = 0; ; attempt++) {
        try {
          await load();
          break;
        } catch (error) {
          if (!hosted || attempt >= 2) {
            if (
              error instanceof Event &&
              error.target instanceof HTMLImageElement
            )
              throw new Error(
                "Download interrupted: " + error.target.src.split("/").pop(),
              );
            throw error;
          }
          await new Promise((resolve) =>
            setTimeout(resolve, 1000 * (attempt + 1)),
          );
        }
      }
    }
  }
  await Promise.all(
    Array.from({ length: hosted ? 2 : downloads.length }, worker),
  );
  kt.dispose();
}
export function asphalt(menu = false) {
  const material = new T.MeshStandardMaterial({
    map: tar,
    aoMap: arm,
    aoMapIntensity: 1.1,
    roughnessMap: arm,
    normalMap: normal,
    normalScale: new T.Vector2(0.48, 0.48),
    roughness: menu ? 0.54 : 0.85,
    metalness: menu ? 0.35 : 0.06,
    color: menu ? 0x787784 : 0x8b8d92,
  });
  return menu ? material : roadFinish(material);
}
export function release(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Sprite) {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh) o.geometry.dispose();
      for (let m of [o.material].flat()) {
        if (m.map?.userData.local) m.map.dispose();
        m.dispose();
      }
    }
  });
}
