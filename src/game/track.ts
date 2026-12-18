import * as T from "three";
import { RigInstances } from "./rigInstances";
import { distant } from "./lod";
import { clipDuration } from "./match";
import { Race } from "./race";
import { Mount } from "./rider";
import { World } from "./world";
import { road, xyz, width } from "./route";
import { car } from "./vehicles";
import { vehicle } from "./traffic";
import { Weather } from "./weather";
import { day, sky, glow } from "./assets";
import { state } from "./store";
import { clamp } from "./config";
import { Rider } from "./physics";
function releaseInstances(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose();
  });
}
function align(
  o: T.Object3D,
  s: number,
  x: number,
  reverse = false,
  bike = false,
) {
  const a = road(s);
  o.position.set(
    a.c.x + x * Math.cos(a.angle),
    a.c.y + 0.012 + x * a.bank,
    a.c.z - x * Math.sin(a.angle),
  );
  o.rotation.set(a.grade, a.angle, a.bank, "YXZ");
  if (reverse) o.rotateY(Math.PI);
  if (bike) o.rotateY(Math.PI / 2);
}
export class Track {
  group = new T.Group();
  mounts: Mount[];
  private roots: T.Object3D[] = [];
  private beacons: { red: T.Object3D; blue: T.Object3D }[] = [];
  rigs: RigInstances[] = [];
  simple: T.Mesh[] = [];
  budget = false;
  world: World;
  weather: Weather;
  cars: T.Group[] = [];
  police: T.Group[] = [];
  nitro: T.Mesh[] = [];
  sparks: T.Sprite[] = [];
  mirrorOnly: T.Group[] = [];
  labels: { x: number; y: number; hp: number; name: string }[] = [];
  fresh = true;
  lane = 0;
  lift = 0;
  rear = new T.PerspectiveCamera(29, 3.4, 0.15, 115);
  constructor(
    public scene: T.Scene,
    public camera: T.PerspectiveCamera,
    public sun: T.DirectionalLight,
    public r: Race,
    public quality: number,
  ) {
    this.world = new World(quality, r.from, r.to);
    this.weather = new Weather(this.group, sky, day, glow, quality);
    this.group.add(this.world.root);
    this.mounts = [
      new Mount(
        r.bike,
        [0xd70e19, 0x0949e9, 0xb91119, 0xdd0e12][r.bike],
        false,
        70,
        r.look,
      ),
      ...r.ai.map(
        (q, i) =>
          new Mount(
            r.remoteBikes[i] ?? (i + 1) % 4,
            [0xf4c12b, 0x22c7dd, 0x9e40ed, 0xe0232c, 0x38c16a, 0xffffff][i % 6],
            true,
            12 + i * 7,
            r.remoteLooks[i],
          ),
      ),
    ];
    this.mounts.forEach((m, i) => {
      this.roots.push(m.root);
      this.group.add(m.root);
      if (i) {
        const mesh = distant(m);
        mesh.visible = false;
        this.simple[i] = mesh;
        m.root.add(mesh);
      }
      this.rigs.push(new RigInstances(m.rider.root));
    });
    r.traffic.forEach(() => {
      let g = new T.Group();
      this.cars.push(g);
      this.group.add(g);
    });
    for (let i = 0; i < 2; i++) {
      const g = car({ ...vehicle(0, 0), k: i ? 6 : 1, w: 1, len: 2.3 }, true);
      this.beacons.push({
        red: g.getObjectByName("red")!,
        blue: g.getObjectByName("blue")!,
      });
      this.police.push(g);
      this.group.add(g);
      const o = new T.Mesh(
        new T.OctahedronGeometry(0.51),
        new T.MeshStandardMaterial({
          color: 0x37e1ff,
          emissive: 0x07cfff,
          emissiveIntensity: 2,
          wireframe: false,
        }),
      );
      this.nitro.push(o);
      this.group.add(o);
    }
    for (let i = 0; i < 36; i++) {
      const o = new T.Sprite(
        new T.SpriteMaterial({
          map: glow,
          transparent: true,
          depthWrite: false,
        }),
      );
      this.sparks.push(o);
      this.group.add(o);
    }
    scene.environmentIntensity = 0.65;
    scene.add(this.group);
    scene.fog = new T.FogExp2(0xc19d84, 0.00485);
    scene.background = null;
    sun.color.set(0xffc48a);
    sun.intensity = 3.1;
  }
  frame(dt: number, alpha: number) {
    const { r, camera: c, sun } = this,
      settings = state().data.settings,
      clip = r.celebration,
      t = clip ? clip.time / clipDuration : 0,
      ease = t * t * (3 - 2 * t),
      distance = r.to - 4 + 19 * t * (2 - t),
      wheelie = 0.59 * Math.sin(Math.PI * Math.min(1, t * 1.24)) ** 2,
      // Animate a local double. Never write stunt positions to the simulation.
      p = clip
        ? {
            ...r.player,
            s: distance,
            prev: distance,
            x: 0,
            px: 0,
            lean: 0,
            slide: 0,
            attack: 0,
            hit: 0,
            braking: 0,
            boost: false,
            v: 32 * (1 - t),
          }
        : r.player,
      s = p.prev + (p.s - p.prev) * alpha,
      x = p.px + (p.x - p.px) * alpha;
    const a = road(s);
    // Spread the same work over the full 120 m approach on slower devices.
    const stagingMs = settings.adaptive && dt > 0.018 && p.v < 60 ? 0.35 : 0.9;
    this.world.frame(s, r.elapsed, this.budget, stagingMs);
    sun.target.position.copy(a.c);

    const view = clip ? 0 : r.keys.has("v") ? 4 : r.camera,
      first = view === 1;
    this.labels.length = 0;
    this.mirrorOnly.length = 0;
    const pose = (q: Rider, i: number) => {
      let m = this.mounts[i],
        l = q.prev + (q.s - q.prev) * alpha;
      m.root.visible =
        i === 0 ||
        (!clip &&
          l - s > -65 &&
          l - s < (this.budget ? 82 : this.quality ? 160 : 100));
      if (
        i > 0 &&
        view !== 4 &&
        l < s &&
        l > s - (first ? 0.26 : view === 2 ? 3.2 : 5.25) &&
        Math.abs(q.x - x) < 0.81
      )
        this.mirrorOnly.push(m.root);
      if (
        i > 0 &&
        view === 4 &&
        l > s + 1.4 &&
        l < s + 5 &&
        Math.abs(q.x - x - ((x > 3 ? -1.31 : 1.31) * (l - s)) / 4.3) < 0.8
      )
        m.root.visible = false;
      if (!m.root.visible) return;
      align(m.root, l, q.px + (q.x - q.px) * alpha, false, true);
      if (i) {
        const lod = this.simple[i];
        lod.visible = Math.abs(l - s) > (this.budget ? 8 : 18);
        m.body.visible = !lod.visible;
        if (lod.visible) {
          lod.rotation.x = -q.lean;
          return;
        }
      }
      m.pose(
        q,
        !i && first,
        i ? (r.remoteLift[i - 1] ?? 0) : clip ? wheelie : r.wheelie,
        clip ? clamp((t - 0.56) * 5) : !i && r.result?.rank === 1,
      );
      if (clip) m.rider.bat.visible = false;
      this.rigs[i].sync();
    };
    pose(p, 0);
    r.ai.forEach((q, i) => pose(q, i + 1));
    for (const root of this.mirrorOnly) root.visible = false;
    let staged = false;
    r.traffic.forEach((q, i) => {
      const g = this.cars[i];
      g.visible = q.s - s > -65 && q.s - s < (this.budget ? 155 : 270);
      // Prepare at most one replacement per frame before it enters view.
      if (!g.visible && (staged || g.userData.id === q.id)) return;
      if (g.userData.id !== q.id) {
        staged = true;
        releaseInstances(g);
        g.clear();
        g.add(car(q, false, this.quality));
        g.userData.id = q.id;
      }
      align(g, q.s, q.x, q.dir < 0);
    });
    this.police.forEach((o, i) => {
      o.visible = r.wanted > i;
      if (!o.visible) return;
      align(o, r.cops[i].s, r.cops[i].x);
      this.beacons[i].red.visible = r.elapsed % 0.35 < 0.18;
      this.beacons[i].blue.visible = r.elapsed % 0.35 >= 0.18;
    });
    this.nitro.forEach((o) => (o.visible = false));
    let n = 0;
    for (let b of r.pickups)
      if (!clip && !b.taken && b.s > s - 8 && b.s < s + 320) {
        const o = this.nitro[n++];
        o.visible = true;
        o.position.copy(xyz(b.s, b.x, 1));
        o.rotation.y = r.elapsed * 3;
      }
    const spark = p.hit > 0,
      smoke =
        Math.abs(p.slide) > 0.14 ||
        p.health < 32 ||
        (p.braking > 0.85 && p.v > 9) ||
        Math.abs(x) > width(s),
      boost = p.boost;
    this.sparks.forEach((o, i) => {
      o.visible = !clip && (spark || smoke || boost || i < 4);
      if (!o.visible) return;
      let t = (i * 0.083 + r.elapsed * (spark ? 2.5 : 1.7)) % 1;
      let size = spark ? 0.065 : smoke ? 0.82 : boost ? 0.38 : 0.17;
      o.position.copy(
        xyz(
          s - 0.7 - t * (smoke || boost ? 3 : 1.3),
          x + Math.sin(i * 213) * t * (spark ? 1.7 : 0.39) - 0.16,
          0.24 + t * (spark ? 1.05 : smoke ? 0.78 : 0.19),
        ),
      );
      o.material.color.set(
        spark ? 0xff8e15 : boost ? 0x36baff : smoke ? 0x99928a : 0xddddee,
      );
      o.material.opacity =
        (1 - t) * (spark || boost ? 0.86 : smoke ? 0.29 : 0.15);
      o.scale.setScalar(size * (0.6 + t));
    });
    const speed = p.v / 65,
      follow = 1 - Math.exp(-dt * 10);
    this.lane += (x - this.lane) * (this.fresh || first ? 1 : follow);
    let z = first
      ? 0.14
      : view === 2
        ? 3.29
        : view === 3
          ? 8.6
          : 3.96 + speed * 0.6;
    let h = first
      ? 1.296
      : view === 2
        ? 1.52
        : view === 3
          ? 3.66
          : 1.62 + speed * 0.22;
    let extra = 0;
    if (!first)
      for (const q of r.traffic) {
        if (q.s < s && s - q.s < z + 2 && Math.abs(q.x - x) < 1.4)
          extra = Math.max(extra, (q.k >= 2 && q.k <= 3 ? 5.02 : 3.3) - h);
      }
    this.lift += (extra - this.lift) * (extra > this.lift ? 0.59 : follow);
    if (!first) h += this.lift;
    const side = [0, -1, 1][r.mirror];
    this.rear.position.copy(xyz(s - (side ? 0.2 : 1.1), x + side * 0.56, 1.55));
    this.rear.lookAt(xyz(s - (side ? 10 : 20), x + side * 11, 0.64));
    const eye = xyz(
      s - z,
      first
        ? x
        : clamp(
            this.lane - p.lean * (view === 2 ? 1.39 : 0.83),
            -width(s),
            width(s),
          ),
      h,
    );
    if (first)
      eye.addScaledVector(
        new T.Vector3(Math.cos(a.angle), 0, -Math.sin(a.angle)),
        -p.lean * 0.42,
      );
    if (settings.shake) eye.y += p.hit * Math.sin(r.elapsed * 97) * 0.18;
    c.position.copy(eye);
    const bank = Math.sin(a.bank - p.lean * (first ? 0.26 : 0.058));
    c.up.set(-bank * Math.cos(a.angle), 1, bank * Math.sin(a.angle));
    c.lookAt(
      xyz(
        s + (first ? 21 : 13),
        x * 0.92 + (view === 2 ? 1.34 : 0) * p.lean,
        first ? 1.07 : view === 2 ? -0.84 : -0.1,
      ),
    );
    c.fov +=
      ((first ? 76 : view === 2 ? 55 : 58) +
        (settings.speedFx ? (p.boost ? 10 : 0) + speed * 6 : 0) -
        c.fov) *
      (this.fresh ? 1 : follow);
    if (view === 4) {
      const offset = clamp(-1.32 * p.lean, -width(s) - x, width(s) - x);
      const banked = Math.abs(p.lean);
      c.position.copy(xyz(s + 4.18, x + offset, 1.04 + 0.145 * banked));
      c.lookAt(xyz(s, x - 0.62 * p.lean, 0.82 - 0.18 * banked));
      c.fov = 35 - 8 * banked;
    }
    // Ease from an offset grid shot into chase without extending the countdown.
    if (r.countdown && view === 0) {
      const t = clamp((r.countdown - 0.16) / 2.84),
        k = t * t * (3 - 2 * t);
      c.position.lerp(xyz(s - 6.2, x + 2.7, 3.9), k);
      c.lookAt(xyz(s + 13 - 10 * k, x * 0.92, -0.1 + 0.64 * k));
    }
    if (clip) {
      const angle = 2.45 - 2.05 * ease,
        radius = 4.65 - 0.65 * Math.sin(t * Math.PI);
      c.up.set(0, 1, 0);
      c.position.copy(
        xyz(
          s + radius * Math.cos(angle),
          radius * Math.sin(angle),
          1.34 - 0.9 * Math.sin(Math.PI * t),
        ),
      );
      c.lookAt(xyz(s, 0, 0.85 + 0.38 * wheelie + 0.1 * ease));
      c.fov = 37 + Math.max(0, 1.2 - c.aspect) * 34;
    }
    this.weather.frame(
      c,
      this.scene,
      sun,
      r.event.weather ?? settings.weather,
      s,
      r.elapsed + 3 - r.countdown,
      p.v,
      this.roots,
      p.braking,
    );
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.fresh = false;
    r.ai.forEach((q) => {
      if (
        view !== 4 &&
        q.s - s > (r.networkFrame ? -2 : 0.2) &&
        q.s - s < (r.networkFrame ? 35 : 9)
      ) {
        const u = xyz(q.s, q.x, 2.12).project(c);
        if (u.z < 1 && Math.abs(u.x) < 1)
          this.labels.push({ x: u.x, y: u.y, hp: q.health, name: q.name });
      }
    });
  }
  dispose() {
    this.scene.remove(this.group);
    this.cars.forEach(releaseInstances);
    this.police.forEach(releaseInstances);
    this.world.dispose();
    this.weather.dispose();
    this.rigs.forEach((r) => r.dispose());
    if (this.r.look) this.simple.forEach((mesh) => mesh.geometry.dispose());
    this.mounts.forEach((m) => m.dispose());
    this.camera.up.set(0, 1, 0);
    this.sparks.forEach((o) => o.material.dispose());
    this.nitro.forEach((o) => {
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
  }
}
