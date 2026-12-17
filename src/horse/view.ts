import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { colors, Horse, track } from "./race";
import { course } from "./course";
const ball = new T.SphereGeometry(1, 16, 12);
function jockey(body: T.Object3D, i: number) {
  const black = "#211e25",
    white = "#f9f6eb",
    skin = "#b37651",
    silk = colors[i];
  const anchor = new T.Group();
  body.getObjectByName("Spine")!.add(anchor);
  const upper = new T.Group();
  anchor.add(upper);
  const materials = new Map<string, T.MeshStandardMaterial>();
  function shape(
    parent: T.Group,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: color === black ? 0.3 : 0.63,
        }),
      );
    const m = new T.Mesh(ball, materials.get(color));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.x = tilt;
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  // Saddle origin relative to the animated spine
  anchor.position.set(0, 0.355, 0.04);
  shape(anchor, white, 0, 0.036, 0, 0.168, 0.115, 0.15);
  shape(upper, silk, 0, 0.19, 0.136, 0.188, 0.31, 0.127, 0.77);
  shape(upper, white, 0, 0.23, 0.175, 0.193, 0.046, 0.133, 0.77);
  shape(upper, silk, 0, 0.34, 0.276, 0.218, 0.13, 0.122, 0.65);
  shape(upper, skin, 0, 0.45, 0.36, 0.08, 0.12, 0.08, 0.78);
  shape(upper, skin, 0, 0.506, 0.464, 0.106, 0.137, 0.105, 0.36);
  shape(upper, silk, 0, 0.57, 0.448, 0.139, 0.124, 0.149, 0.23);
  shape(upper, white, 0, 0.575, 0.449, 0.051, 0.125, 0.151, 0.23);
  shape(upper, black, 0, 0.563, 0.55, 0.141, 0.018, 0.123, 0.16);
  shape(upper, black, 0, 0.51, 0.479, 0.12, 0.049, 0.108, 0.2);
  shape(upper, skin, 0, 0.465, 0.557, 0.026, 0.03, 0.032, 0.2);
  shape(upper, "#763f36", 0, 0.431, 0.534, 0.034, 0.006, 0.016);
  const reins: (() => void)[] = [];
  const head = body.getObjectByName("Head")!;
  const up = new T.Vector3(0, 1, 0);
  for (const s of [-1, 1]) {
    shape(upper, skin, s * 0.102, 0.48, 0.44, 0.018, 0.034, 0.025);
    shape(upper, black, s * 0.097, 0.445, 0.46, 0.01, 0.075, 0.013, -0.59);
    shape(upper, "#455669", s * 0.056, 0.51, 0.564, 0.058, 0.038, 0.019, 0.16);
    const leather = new T.Mesh(
      new T.CylinderGeometry(0.009, 0.009, 1, 6),
      materials.get(black),
    );
    body.add(leather);
    const start = new T.Vector3(),
      end = new T.Vector3(),
      direction = new T.Vector3();
    reins.push(() => {
      body.worldToLocal(upper.localToWorld(start.set(s * 0.178, 0.149, 0.54)));
      body.worldToLocal(head.localToWorld(end.set(s * 0.123, -0.335, 0.387)));
      direction.subVectors(end, start);
      leather.position.lerpVectors(start, end, 0.5);
      leather.scale.y = direction.length();
      leather.quaternion.setFromUnitVectors(up, direction.normalize());
    });
    shape(
      anchor,
      white,
      s * 0.234,
      -0.094,
      0.13,
      0.097,
      0.246,
      0.105,
      -0.76,
    ).rotation.z = s * 0.45;
    shape(anchor, white, s * 0.315, -0.226, 0.26, 0.081, 0.087, 0.085);
    shape(anchor, black, s * 0.33, -0.354, 0.19, 0.065, 0.186, 0.075, 0.54);
    shape(anchor, black, s * 0.33, -0.26, 0.245, 0.069, 0.045, 0.085, 0.54);
    shape(anchor, black, s * 0.33, -0.51, 0.156, 0.067, 0.067, 0.14, -0.18);
    shape(anchor, "#9f9a88", s * 0.33, -0.564, 0.2, 0.073, 0.011, 0.065);
    shape(upper, silk, s * 0.212, 0.213, 0.246, 0.071, 0.171, 0.074, 0.21);
    shape(upper, white, s * 0.212, 0.2, 0.243, 0.074, 0.04, 0.076, 0.21);
    shape(upper, silk, s * 0.199, 0.103, 0.378, 0.064, 0.059, 0.172, -0.27);
    shape(upper, black, s * 0.178, 0.149, 0.54, 0.059, 0.062, 0.074);
  }
  return { upper, reins };
}
export async function createView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.06, 530);
  const sun = course(scene);
  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35, 1600 / innerWidth));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);
  const model = await new GLTFLoader().loadAsync("./assets/horse.glb");
  const make = (i: number) => {
    const body = clone(model.scene),
      mixer = new T.AnimationMixer(body);
    body.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        if (o.material.name === "Number") o.visible = false;
        if (o.material.name === "Coat" || o.material.name === "Hair") {
          o.material = o.material.clone();
          o.material.color.set(
            ["#ffffff", "#695e60", "#ffa661", "#997669", "#ecba9b", "#eddfce"][
              i
            ],
          );
        } else if (o.material.name === "Cloth_Blue") {
          o.material = o.material.clone();
          o.material.color.set(colors[i]);
        }
      }
    });
    const { upper: top, reins } = jockey(body, i);
    const clips = ["Idle", "Walk", "Trot", "Gallop"].map((name) =>
      mixer.clipAction(T.AnimationClip.findByName(model.animations, name)!),
    );
    let action = clips[0].play();
    scene.add(body);
    let runoff = 0,
      dist = 0,
      lane = 0;
    return (
      h: Horse,
      dt: number,
      preview: boolean,
      reset: boolean,
      me: number,
    ) => {
      body.visible = !h.out && (!preview || i === 0);
      if (!body.visible) return;
      const a = reset || preview ? 1 : 1 - Math.exp(-dt * 18);
      runoff = h.finish ? Math.min(2.4, runoff + dt) : 0;
      const slowing = 1 - runoff / 2.4;
      dist +=
        ((preview ? 85 : h.s + h.v * runoff * (1 + slowing) * 0.5) - dist) * a;
      lane +=
        ((preview ? 0 : h.lane * slowing + (i - 2.5) * 1.95 * (1 - slowing)) -
          lane) *
        a;
      const { x, z, t } = track(dist, lane);
      body.position.set(x, 0, z);
      body.rotation.y = t;
      const speed = preview ? 0 : h.v * slowing;
      const clip = clips[speed < 0.5 ? 0 : speed < 4 ? 1 : speed < 8 ? 2 : 3];
      if (clip !== action) {
        action.fadeOut(0.18);
        action = clip.reset().fadeIn(0.18).play();
      }
      action.timeScale = speed > 8 ? 0.72 + speed * 0.022 : 1;
      mixer.update(dt);
      top.rotation.x =
        speed > 1
          ? Math.sin((action.time * 2 * Math.PI) / action.getClip().duration) *
              0.083 +
            (h.sprint ? 0.14 : 0)
          : -0.13;
      for (const update of reins) update();
      if (i === me) {
        sun.target.position.set(x, 0, z);
        sun.position.set(x + (preview ? 18 : -14), 21, z + 12);
        const angle = preview
          ? 1.14 + 0.22 * Math.sin(performance.now() * 0.00033)
          : t + Math.PI;
        const zoom = preview ? 4.8 : 6.4 + speed * 0.059;
        const offset = preview ? -1.29 : 0;
        camera.position.set(
          x + Math.sin(angle) * zoom + Math.cos(angle) * offset,
          preview ? 1.54 : 3.25,
          z + Math.cos(angle) * zoom - Math.sin(angle) * offset,
        );
        camera.lookAt(
          x + Math.cos(angle) * offset + (preview ? 0 : Math.sin(t) * 4),
          preview ? 1.31 : 1.15,
          z - Math.sin(angle) * offset + (preview ? 0 : Math.cos(t) * 4),
        );
      }
    };
  };
  const riders = colors.map((_, i) => make(i));
  let last = -1;
  return (pack: Horse[], me: number, dt: number, preview: boolean) => {
    const focus = preview ? 0 : me;
    riders.forEach((fn, i) =>
      fn(pack[i], dt, preview, focus !== last || pack[me].s === 0, focus),
    );
    last = focus;
    renderer.render(scene, camera);
  };
}
