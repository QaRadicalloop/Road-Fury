import * as T from "three";
import { bikes } from "./config";
import { Rider } from "./physics";
import { models, shadow, glow } from "./assets";
import { commitment, tireLift } from "./corner";
import { Suit } from "./suit";

// A curved number panel follows the rake of each sports screen.
const up = new T.Vector3(0, 1, 0);
const labels = new Map<number, T.MeshStandardMaterial>();
const screen = new T.PlaneGeometry(0.242, 0.154, 12, 6);
const coords = screen.getAttribute("position");
for (let i = 0; i < coords.count; i++) {
  const y = coords.getY(i),
    z = -coords.getX(i);
  coords.setXYZ(i, 0.611 - y * 1.64 - z * z * 1.58, 1.067 + y, z);
}
screen.computeVertexNormals();
function numberPlate(num: number) {
  if (!labels.has(num)) {
    const cv = document.createElement("canvas");
    cv.width = 320;
    cv.height = 240;
    const ctx = cv.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(320, 0);
    ctx.lineTo(278, 219);
    ctx.lineTo(160, 240);
    ctx.lineTo(42, 219);
    ctx.closePath();
    ctx.fillStyle = "#da190e";
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = "#e8eef5";
    ctx.fillRect(13, 12, 294, 209);
    ctx.fillStyle = "#0d131f";
    ctx.fillRect(14, 10, 292, 34);
    ctx.font = "italic 900 181px Arial";
    ctx.textAlign = "center";
    ctx.fillText(String(num), 160, 195, 210);
    ctx.fillStyle = "#f7f9fe";
    ctx.font = "italic 900 24px Arial";
    ctx.fillText("FURY  RACING", 160, 36, 197);
    for (const x of [27, 293, 61, 259]) {
      const y = x === 27 || x === 293 ? 27 : 206;
      ctx.fillStyle = "#444958";
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bec6cc";
      ctx.fillRect(x - 4, y - 2, 8, 3);
    }
    const map = new T.CanvasTexture(cv);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    labels.set(
      num,
      new T.MeshStandardMaterial({
        map,
        roughness: 0.32,
        alphaTest: 0.42,
        side: T.DoubleSide,
      }),
    );
  }
  return new T.Mesh(screen, labels.get(num));
}
// Hidden rigs are replaced by a single distant mesh. Recompute all child
// transforms when a moving rig returns to view.
class PoseGroup extends T.Group {
  override updateMatrixWorld(force?: boolean) {
    if (this.visible) super.updateMatrixWorld(force);
  }
}
export class Mount {
  finish?: T.MeshPhysicalMaterial;
  shade = shadow();
  sliderShade?: ReturnType<typeof shadow>;
  root = new PoseGroup();
  body = new PoseGroup();
  rider: Suit;
  front: T.Object3D;
  rear: T.Object3D;
  tail = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      blending: T.AdditiveBlending,
      color: 0xff1b08,
      transparent: true,
      depthWrite: false,
    }),
  );
  flame = new T.Sprite(
    new T.SpriteMaterial({
      color: 0x36c8ff,
      map: glow,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  constructor(
    public index: number,
    color: number,
    low = false,
    num = 70,
    look?: import("./look").Look,
  ) {
    const model = models[index + (low ? 4 : 0)].clone();
    this.rider = new Suit(color, num, low, look);
    if (index) this.body.add(numberPlate(num));
    this.body.add(model, this.rider.root, this.flame, this.tail);
    this.root.add(this.body, this.shade);
    this.front = model.getObjectByName("frontWheel")!;
    this.rear = model.getObjectByName("rearWheel")!;
    this.tail.position.set(
      ...([
        [-0.89, 0.68, 0],
        [-0.94, 0.945, 0],
        [-0.94, 1.014, 0],
        [-1.01, 0.965, 0],
      ][index] as [number, number, number]),
    );
    if (!low) {
      this.sliderShade = shadow();
      this.sliderShade.scale.set(0.107, 0.245, 1);
      this.root.add(this.sliderShade);
    }
    if (!low)
      model.traverse((o) => {
        if (o instanceof T.Mesh && o.material.name === "Lacquer")
          this.finish = o.material = o.material.clone();
      });
  }
  pose(q: Rider, first = false, wheelie = 0, win: boolean | number = false) {
    const b = bikes[this.index],
      lean = -q.lean,
      fall = q.crash ? Math.min(1, (2.6 - q.crash) * 3, q.crash * 2) : 0;
    const angle =
      lean * (1 - fall) + fall * 1.39 + Math.sin(q.hit * 34) * q.hit * 0.37;
    const frontLift = tireLift(angle, this.index ? 0.068 : 0.045);
    const rearLift = tireLift(angle, [0.045, 0.101, 0.101, 0.123][this.index]);
    const pitch =
      (frontLift - rearLift) / (2 * b.base * Math.max(0.45, Math.cos(angle)));
    const lift = (frontLift + rearLift) * 0.5;
    this.body.rotation.set(angle, 0, pitch + wheelie - q.braking * 0.017);
    this.body.rotateOnWorldAxis(up, -q.slide * 0.355);
    this.body.position.y =
      lift +
      fall * 0.22 +
      (Math.sin(wheelie) * b.base - 0.32 * (1 - Math.cos(wheelie))) *
        Math.cos(angle) -
      q.braking * 0.011;
    this.shade.position.z = Math.sin(angle) * 0.2;
    this.shade.scale.y = 1 + Math.abs(angle) * 0.54;
    this.front.rotation.z = this.rear.rotation.z = -q.s / 0.32;
    this.front.rotation.y = lean * 0.043 + q.slide * 0.19;
    this.front.position.y = 0.32 + q.braking * 0.023;
    if (this.finish) {
      this.finish.roughness = 0.22 + (100 - q.health) * 0.006;
      this.finish.clearcoat = q.health / 100;
    }
    this.tail.material.opacity = 0.51 + q.braking * 0.49;
    this.tail.scale.set(0.38 + q.braking * 0.24, 0.135 + q.braking * 0.13, 1);
    this.flame.visible = q.boost;
    this.flame.position.set(-0.85, 0.314, -0.21);
    this.flame.scale.set(0.69, 0.31, 1);
    const tilt =
      (this.index ? 0.815 : 0.47) -
      wheelie * 0.35 +
      commitment(lean) * (this.index ? -0.055 : 0.207) +
      Math.min(q.v * 0.005, 0.16) -
      q.braking * 0.145 +
      (q.boost ? 0.068 : 0);
    this.rider.pose(
      b.seat,
      b.bar,
      Math.max(-0.88, Math.min(0.88, angle)) * (1 - fall),
      lift,
      tilt,
      q.attack,
      Math.sin(
        Math.PI * Math.min(1, q.anim / (Math.abs(q.attack) === 1 ? 0.2 : 0.46)),
      ),
      q.batSide,
      Math.abs(q.attack) === 1 ? 1 - q.anim / 0.2 : 0,
      fall,
      win,
      first,
    );
    const shadow = this.sliderShade;
    if (shadow) {
      const side = angle > 0 ? 1 : 0;
      const slider = this.rider.sides[side][8];
      shadow.visible = !first && !fall && Math.abs(angle) > 0.45;
      if (shadow.visible) {
        this.body.updateMatrix();
        const v = shadow.position
          .copy(slider.position)
          .add(this.rider.root.position)
          .applyMatrix4(this.body.matrix);
        shadow.material.opacity = 0.74 * Math.max(0, 1 - v.y / 0.22);
        v.y = 0.012;
      }
    }
  }
  dispose() {
    this.finish?.dispose();
    this.sliderShade?.geometry.dispose();
    this.sliderShade?.material.dispose();
    this.shade.material.dispose();
    this.shade.geometry.dispose();
    this.flame.material.dispose();
    this.tail.material.dispose();
  }
}
