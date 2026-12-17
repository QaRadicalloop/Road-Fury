import * as T from "three";
import { track } from "./race";
export function canvasMap(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function surface(c: CanvasRenderingContext2D) {
  const gradient = c.createLinearGradient(0, 0, 1024, 0);
  for (const [i, v] of [
    0.48, 0.05, 0.01, 0.06, 0.01, 0.08, 0.02, 0.06, 0.02, 0.05, 0.48,
  ].entries())
    gradient.addColorStop(i / 10, "rgba(58,29,10," + v + ")");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1024, 1024);
  for (let x = 0; x < 1024; x += 4) {
    c.fillStyle = x % 8 ? "#ffe3ad20" : "#291f1620";
    c.fillRect(x, 0, 1.7, 1024);
  }
  for (let i = 0; i < 1700; i++) {
    const x = Math.random() * 1024,
      y = Math.random() * 1024;
    c.strokeStyle = "#351c103f";
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(x, y, 3 + Math.random() * 2, 0.2, Math.PI - 0.1);
    c.stroke();
    c.strokeStyle = "#ffe1b428";
    c.stroke();
  }
  for (let i = 0; i < 12000; i++) {
    c.fillStyle = i % 2 ? "#27150b69" : "#ffeece55";
    c.fillRect(Math.random() * 1024, Math.random() * 1024, 1, 1.7);
  }
}
export function grounds(scene: T.Scene) {
  const plane = new T.PlaneGeometry(1, 1);
  const sign = (text: string, bg: string, fg: string) =>
    new T.MeshStandardMaterial({
      map: canvasMap(1024, 160, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 1024, 160);
        c.fillStyle = fg;
        c.fillRect(0, 6, 1024, 5);
        c.fillRect(0, 149, 1024, 5);
        c.font = "italic bold 80px Georgia";
        c.textAlign = "center";
        c.fillText(text, 512, 107);
      }),
      side: T.DoubleSide,
    });
  const signs = [
    sign("EMERALD  PARK", "#08433e", "#f6e9b7"),
    sign("THE  GOLD  CUP", "#842938", "#ffe8c4"),
    sign("TURF  •  800", "#122c46", "#f7dc91"),
  ];
  const boards = signs.map((m) => new T.InstancedMesh(plane, m, 34));
  const dummy = new T.Object3D();
  for (let i = 0; i < 100; i++) {
    const p = track(i * 8, -8);
    dummy.position.set(p.x, 0.68, p.z);
    dummy.rotation.y = p.t + Math.PI / 2;
    dummy.scale.set(7.94, 1.23, 1);
    dummy.updateMatrix();
    boards[i % 3].setMatrixAt(Math.floor(i / 3), dummy.matrix);
  }
  boards[1].count = boards[2].count = 33;
  scene.add(...boards);
  const banner = new T.Mesh(
    plane,
    sign("EMERALD  PARK    •    FINISH", "#082c2b", "#ffdf90"),
  );
  banner.position.set(0, 5.9, 0);
  banner.rotation.y = Math.PI;
  banner.scale.set(14, 1.42, 1);
  scene.add(banner);
  for (const x of [-6.92, 6.92]) {
    const post = new T.Mesh(
      new T.CylinderGeometry(0.11, 0.16, 6.8, 12),
      new T.MeshStandardMaterial({ color: "#ffda78" }),
    );
    post.position.set(x, 3.4, 0);
    post.castShadow = true;
    scene.add(post);
  }
  const flags = new T.InstancedMesh(
    new T.PlaneGeometry(2.3, 1.24, 12, 2).translate(1.15, 0, 0),
    new T.MeshStandardMaterial({ side: T.DoubleSide }),
    40,
  );
  const poles = new T.InstancedMesh(
    new T.CylinderGeometry(0.04, 0.055, 6, 6),
    new T.MeshStandardMaterial({ color: "#ddd9cc" }),
    40,
  );
  for (let i = 0; i < 40; i++) {
    const p = track(i * 20 + 8, 10);
    dummy.position.set(p.x, 3, p.z);
    dummy.scale.setScalar(1);
    dummy.rotation.y = 0.38;
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 5.38;
    dummy.updateMatrix();
    flags.setMatrixAt(i, dummy.matrix);
    flags.setColorAt(
      i,
      new T.Color(["#9e1732", "#f7c053", "#085e51", "#f9f9ed"][i % 4]),
    );
  }
  scene.add(flags, poles);
  const ridge = new T.PlaneGeometry(940, 940, 170, 170);
  ridge.rotateX(-Math.PI / 2);
  const v = ridge.attributes.position,
    shades = [];
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i);
    const k = T.MathUtils.smoothstep(Math.hypot(x, z * 0.63), 135, 300);
    shades.push(0.19 + 0.065 * k, 0.265 + 0.07 * k, 0.31 + 0.12 * k);
    v.setY(
      i,
      -4 +
        k *
          (60 +
            26 * Math.sin(x * 0.042 + z * 0.05) +
            17 * Math.cos(z * 0.092) +
            Math.random() * 13),
    );
  }
  ridge.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  ridge.computeVertexNormals();
  const hills = new T.Mesh(
    ridge,
    new T.MeshStandardMaterial({
      vertexColors: true,
      fog: false,
      roughness: 1,
    }),
  );
  hills.position.set(64, 0, 100);
  scene.add(hills);
  const f = flags.geometry.attributes.position;
  let time = 0;
  return (dt: number) => {
    time += dt;
    for (let i = 0; i < f.count; i++) {
      const x = f.getX(i);
      f.setZ(i, x * 0.105 * Math.sin(x * 4 - time * 5 + f.getY(i)));
    }
    f.needsUpdate = true;
    flags.geometry.computeVertexNormals();
  };
}
const puff = canvasMap(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.48, "#ffffff72");
  g.addColorStop(1, "#ffffff00");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});
export function dust(scene: T.Scene, body: T.Object3D) {
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.45, 3.45),
    new T.MeshBasicMaterial({
      map: puff,
      color: "#321608",
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  body.add(shadow);
  const hooves = [
    "Hind_Hoof_L",
    "Hind_Hoof_R",
    "Front_Hoof_L",
    "Front_Hoof_R",
  ].map((n) => body.getObjectByName(n)!);
  const spots = Array.from({ length: 12 }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: puff,
        color: 0xeac08e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    s.visible = false;
    scene.add(s);
    return s;
  });
  const pos = new T.Vector3(),
    down = hooves.map(() => false);
  let n = 0;
  return (dt: number, speed: number, reset: boolean) => {
    for (const s of spots) {
      if (!s.visible) continue;
      s.position.y += dt * 0.62;
      s.material.opacity -= dt * 0.57;
      s.scale.addScalar(dt * 1.1);
      if (reset || s.material.opacity <= 0) s.visible = false;
    }
    if (speed < 4) return;
    hooves.forEach((bone, i) => {
      bone.getWorldPosition(pos);
      if (pos.y < 0.165 && !down[i]) {
        const s = spots[n++ % spots.length];
        s.position.copy(pos);
        s.position.y = 0.095;
        s.visible = true;
        s.material.opacity = 0.16 + speed * 0.009;
        s.scale.setScalar(0.28);
      }
      down[i] = pos.y < 0.165;
    });
  };
}
