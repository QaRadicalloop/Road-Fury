import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveEvents } from "@react-three/drei";
import { useEffect, useRef } from "react";
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { assets, env, models } from "./game/assets";
import { Display } from "./game/showroom";
import { Track } from "./game/track";
import { go, state, set, complete, useStore } from "./game/store";
import { step } from "./game/physics";
import { effect, mix } from "./game/audio";
import { hud } from "./game/hud";
class Director {
  display?: Display;
  track?: Track;
  acc = 0;
  frames = 0;
  sum = 0;
  fps = 0;
  factor = 1;
  budget = false;
  idle = 0;
  lastQuality = -1;
  last = "";
  post?: EffectComposer;
  sun = new T.DirectionalLight();
  constructor(
    public scene: T.Scene,
    public camera: T.PerspectiveCamera,
    public gl: T.WebGLRenderer,
  ) {
    scene.environment = env;
    scene.environmentIntensity = 1.28;
    gl.toneMapping = T.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.bias = -0.00036;
    sun.shadow.normalBias = 0.018;
    scene.add(sun, sun.target, new T.HemisphereLight(0xfff7ed, 0x958687, 0.59));
  }
  frame(delta: number, w: number, h: number) {
    const { scene, camera, gl, sun } = this,
      {
        race: r,
        data: { settings: s },
        page,
      } = state(),
      quality = s.quality;
    this.idle += delta;
    if (
      page !== "race" &&
      this.last &&
      this.idle < (page === "garage" || page === "menu" ? 1 / 36 : 1 / 12)
    )
      return;
    let dt = Math.min(0.15, this.idle);
    this.idle = 0;
    if (
      r &&
      (!this.track || this.track.r !== r || this.track.quality !== quality)
    ) {
      this.display?.dispose();
      this.display = undefined;
      this.track?.dispose();
      this.track = new Track(scene, camera, sun, r, quality);
      this.acc = 0;
      this.sum = this.frames = 0;
      r.fx = effect;
    } else if (!r && !this.display) {
      this.track?.dispose();
      this.track = undefined;
      this.display = new Display(scene, camera, sun);
    }
    const playing = page === "race";
    if (this.track && r) {
      if (r.networkFrame) {
        r.networkFrame(dt);
        this.acc = step;
      } else if (playing) {
        this.acc += dt;
        while (this.acc >= step) {
          r.update();
          this.acc -= step;
        }
        if (r.result) complete(r.result);
        else if (r.demo && r.elapsed > 24) {
          go("menu");
          return;
        }
      }
      this.track.budget = quality === 0 || (s.adaptive && this.budget);
      this.track.frame(dt, this.acc / step);
      if (playing && !r.demo) hud(this.track, w, h);
    } else this.display?.frame(dt);
    const fps = document.getElementById("fps");
    this.frames++;
    // Measure actual presentation intervals, including hitches that physics caps.
    this.sum += delta;
    if (this.sum >= 1) {
      this.fps = Math.round(this.frames / this.sum);
      if (fps) fps.textContent = this.fps + " FPS";
      if (playing && this.fps < 35) this.budget = true;
      if (playing && this.fps > 53) this.budget = false;
      if (s.adaptive && playing)
        this.factor = Math.max(
          0.6,
          Math.min(
            1,
            this.factor +
              (this.fps < 26
                ? -0.16
                : this.fps < 38
                  ? -0.07
                  : this.fps > 56
                    ? 0.04
                    : 0),
          ),
        );
      this.frames = this.sum = 0;
    }
    let pixel = Math.max(
      0.45,
      ((Math.min(devicePixelRatio, [0.78, 1, 1.35, 2][quality]) *
        s.resolution) /
        100) *
        (s.adaptive && playing ? this.factor : 1),
    );
    let sig = [w, h, quality, !!r, pixel].join();
    if (sig !== this.last) {
      this.last = sig;
      // Resize the drawing buffer once instead of allocating twice.
      gl.setDrawingBufferSize(w, h, pixel);
      gl.shadowMap.enabled = quality > 0;
      gl.shadowMap.type = T.PCFShadowMap;
      if (this.lastQuality !== quality) {
        this.lastQuality = quality;
        sun.shadow.mapSize.setScalar([512, 768, 1536, 3072][quality]);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.autoUpdate = false;
      let d = r ? 26 : 3.3;
      Object.assign(sun.shadow.camera, {
        left: -d,
        right: d,
        bottom: -d,
        top: d,
        near: 0.1,
        far: 110,
      });
      sun.shadow.camera.updateProjectionMatrix();
      if (this.post) {
        this.post.passes.forEach((p) => p.dispose());
        this.post.dispose();
        this.post = undefined;
      }
      if (quality === 3) {
        const target = new T.WebGLRenderTarget(w * pixel, h * pixel, {
          type: T.HalfFloatType,
          samples: Math.min(4, gl.capabilities.maxSamples),
        });
        let post = (this.post = new EffectComposer(gl, target));
        post.addPass(new RenderPass(scene, camera));
        post.addPass(
          new UnrealBloomPass(new T.Vector2(w, h), 0.17, 0.34, 1.14),
        );
        post.addPass(new OutputPass());
      }
    }
    mix();
    sun.shadow.needsUpdate =
      !this.track?.budget || this.frames % 2 === 0 || !sun.shadow.map;
    if (this.post) this.post.render(dt);
    else gl.render(scene, camera);
    if (playing && !r?.demo && r?.wanted && this.track && w > 950) {
      const mw = Math.round(h * 0.33),
        mh = Math.round(mw / 3.4),
        left = Math.round(w * 0.5 - mw * 0.5),
        bottom = Math.round(h * 0.068);
      gl.setScissorTest(true);
      gl.setViewport(left, bottom, mw, mh);
      gl.setScissor(left, bottom, mw, mh);
      sun.shadow.needsUpdate = false;
      // The mirror shares this frame's transforms and lighting.
      scene.matrixWorldAutoUpdate = false;
      try {
        gl.render(scene, this.track.rear);
      } finally {
        scene.matrixWorldAutoUpdate = true;
      }
      gl.setScissorTest(false);
      gl.setViewport(0, 0, w, h);
    }
  }
}
function Driver() {
  const { gl, scene, camera } = useThree(),
    d = useRef<Director | null>(null);
  useEffect(() => {
    assets(gl, scene)
      .then(() => {
        d.current = new Director(scene, camera as T.PerspectiveCamera, gl);
      })
      .catch((err) => {
        console.error(err);
        set({ error: String(err) });
      });
  }, []);
  useFrame(({ size }, dt) => {
    if (d.current) {
      const { preparingRace, race, page } = state();
      if (
        preparingRace &&
        (race || page === "garage" || !models[state().data.selected || 3])
      )
        return;
      d.current.frame(dt, size.width, size.height);
      if (!state().ready) set({ ready: true });
    }
  }, 1);
  return <AdaptiveEvents />;
}
export default function Scene() {
  return (
    <Canvas
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ near: 0.04, far: 650 }}
      fallback={
        <div>WebGL2 is required. Enable hardware acceleration and reload.</div>
      }
    >
      <Driver />
    </Canvas>
  );
}
