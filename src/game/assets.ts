import { batchMotorcycle } from "./batching";
import { roadFinish } from "./weather";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { pagesLoader, runQueue } from "./pagesLoader";
import { set, state } from "./store";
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
export async function assets(gl: T.WebGLRenderer, scene: T.Scene) {
  const base = import.meta.env.BASE_URL;
  const embedded = (window as Window & { roadAssets?: Record<string, string> })
    .roadAssets;
  if (embedded)
    T.DefaultLoadingManager.setURLModifier((url) => embedded[url] || url);
  const hosted = base === "/Road-Fury/";
  const selected = state().data.selected;
  const fetchStart = pagesLoader(13);
  const tex = new T.TextureLoader(),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const kt = new KTX2Loader()
    .setTranscoderPath(base + "basis/")
    .setWorkerLimit(2)
    .detectSupport(gl);
  shade = gradient("#000000");
  glow = gradient("#ffffff");
  const hdr = async () => {
    const t = await new HDRLoader().loadAsync(
      base + "assets/venice_sunset_1k.hdr",
    );
    t.mapping = T.EquirectangularReflectionMapping;
    return t;
  };
  async function lighting() {
    if (!hosted) {
      env = await hdr();
      return;
    }
    const bytes = await (await fetchStart("start/light.bin")).arrayBuffer();
    const light = new T.DataTexture(
      new Uint16Array(bytes),
      128,
      64,
      T.RGBAFormat,
      T.HalfFloatType,
    );
    light.flipY = true;
    light.minFilter = light.magFilter = T.LinearFilter;
    light.mapping = T.EquirectangularReflectionMapping;
    light.needsUpdate = true;
    env = light;
  }
  async function image(name: string, preview: boolean) {
    if (!preview) return tex.loadAsync(base + "assets/" + name + ".png");
    const url = URL.createObjectURL(
      await fetchStart("start/" + name + ".webp"),
    );
    try {
      return await tex.loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function ground(name: string, srgb: boolean, preview: boolean) {
    const t = preview
      ? await image(name, true)
      : await kt
          .loadAsync(base + "assets/" + name + ".ktx2")
          .catch(() => tex.loadAsync(base + "assets/" + name + ".jpg"));
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    return t;
  }
  async function bike(i: number, initial = false) {
    const path = "assets/bike" + (i % 4) + (i > 3 ? "-lod" : "") + ".glb";
    const g = (
      hosted
        ? await loader.parseAsync(
            await (await fetchStart(path, !initial)).arrayBuffer(),
            base,
          )
        : await loader.loadAsync(base + path)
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
  }
  const maps = [
    "asphalt_02_diff_2k",
    "asphalt_02_arm_2k",
    "asphalt_02_nor_gl_2k",
    "grass",
  ];
  // Only the showroom floor, sky, lighting and featured bike are visible
  // on the menu. Load traffic and terrain while the player chooses a race.
  const featured = selected || 7;
  const menu = [
    lighting,
    async () => {
      sky = await image("sky", hosted);
      sky.colorSpace = T.SRGBColorSpace;
    },
    async () => {
      tar = await ground(maps[0], true, hosted);
    },
    async () => {
      arm = await ground(maps[1], false, hosted);
    },
    async () => {
      normal = await ground(maps[2], false, hosted);
    },
    () => bike(featured, true),
  ];
  const raceFiles = [
    async () => {
      pine = await image("pine", hosted);
      pine.colorSpace = T.SRGBColorSpace;
      pine.anisotropy = 4;
    },
    async () => {
      day = await image("day", hosted);
      day.colorSpace = T.SRGBColorSpace;
    },
    ...[4, 5, 6, 7, ...(hosted ? [selected] : [0, 1, 2, 3])]
      .filter((i) => i !== featured)
      .map((i) => () => bike(i, true)),
    async () => {
      grass = await ground(maps[3], true, hosted);
    },
  ];
  if (!hosted) {
    const tasks = [...menu, ...raceFiles, initPhysics];
    let done = 0;
    await Promise.all(
      tasks.map(async (load) => {
        await load();
        set({ progress: Math.round((100 * ++done) / tasks.length) });
      }),
    );
    kt.dispose();
    return;
  }
  await runQueue(menu, 4);
  if (featured === 7) models[3] = models[7];
  set({ preparingRace: true });
  void finishRaceAssets().catch((error) => {
    kt.dispose();
    set({ error: String(error) });
  });
  async function finishRaceAssets() {
    await runQueue(raceFiles, 3);
    const remaining = [3, 0, 1, 2].filter((i) => i !== selected);
    for (const i of remaining) models[i] = models[i + 4];
    set({ progress: 100, preparingRace: false });
    // Original assets are optional upgrades. A failed transfer never removes
    // the working texture or prevents entering a race.
    const upgrades: Array<() => Promise<unknown>> = [
      ...remaining.map((i) => () => bike(i)),
      initPhysics,
      async () => {
        const high = await hdr(),
          old = env;
        scene.environment = env = high;
        old.dispose();
      },
      ...(["sky", "pine", "day"] as const).map((name) => async () => {
        const high = await image(name, false);
        const current = { sky, pine, day }[name];
        current.dispose();
        current.image = high.image;
        current.needsUpdate = true;
      }),
      ...maps.map((name, i) => async () => {
        const high = await ground(name, i === 0 || i === 3, false);
        const old = [tar, arm, normal, grass][i];
        if (i === 0) tar = high;
        if (i === 1) arm = high;
        if (i === 2) normal = high;
        if (i === 3) grass = high;
        scene.traverse((o) => {
          if (
            !(o instanceof T.Mesh) ||
            !(o.material instanceof T.MeshStandardMaterial)
          )
            return;
          for (const slot of [
            "map",
            "normalMap",
            "roughnessMap",
            "aoMap",
          ] as const)
            if (o.material[slot] === old) o.material[slot] = high;
        });
        old.dispose();
      }),
    ];
    window.setTimeout(() => {
      void runQueue(
        upgrades.map((load) => async () => {
          try {
            await load();
          } catch {
            console.warn(
              "Full detail download unavailable. Keeping the loaded asset.",
            );
          }
        }),
        2,
      ).finally(() => kt.dispose());
    }, 1000);
  }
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
