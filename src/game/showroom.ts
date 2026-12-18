import * as T from "three";
import { models, asphalt, glow, shadow, sky, release } from "./assets";
import { skyline } from "./city";
import { previewRider, type Look } from "./look";
import { Mount } from "./rider";
import { fighter } from "./physics";
import { orbit, state } from "./store";
import { hash } from "./route";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
export class Display {
  room = new T.Group();
  bike = new T.Group();
  last = -1;
  lastLook?: Look;
  lastModel?: T.Group;
  mount?: Mount;
  garage = false;
  t = 0;
  reflector?: Reflector;
  dust = new T.Group();
  constructor(
    public scene: T.Scene,
    public cam: T.PerspectiveCamera,
    public sun: T.DirectionalLight,
  ) {
    scene.add(this.room, this.bike);
    this.build(false);
  }
  build(garage: boolean) {
    this.last = -1;
    this.garage = garage;
    this.reflector?.dispose();
    release(this.room);
    this.room.clear();
    this.dust = new T.Group();
    this.room.add(this.dust);
    orbit.angle = 0;
    orbit.zoom = 1;
    const scene = this.scene;
    scene.background = garage ? new T.Color(0x15171b) : sky;
    scene.fog = garage ? new T.FogExp2(0x11141b, 0.058) : null;
    const add = (
      geo: T.BufferGeometry,
      mat: T.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      let o = new T.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.receiveShadow = true;
      this.room.add(o);
      return o;
    };
    const bar = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      c: number,
      lit = 0,
    ) =>
      add(
        new T.BoxGeometry(w, h, d),
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.66,
          roughness: 0.39,
          emissive: c,
          emissiveIntensity: lit,
        }),
        x,
        y,
        z,
      );
    this.sun.position.set(-3, 4, -4);
    this.sun.color.set(garage ? 0xd9eaff : 0xffba74);
    this.sun.intensity = garage ? 3 : 3.1;
    this.sun.target.position.set(0, 0, 0);
    const key = new T.DirectionalLight(0xfff5ea, garage ? 2.5 : 0.91);
    key.position.set(2, 4, 3);
    this.room.add(key);
    const fill = new T.DirectionalLight(0x9ec6ff, 0.63);
    fill.position.set(-3, 1, 2);
    this.room.add(fill);
    const rim = new T.PointLight(
      garage ? 0xddeeff : 0xff711e,
      garage ? 13 : 9,
      7,
    );
    rim.position.set(-1, 1.55, -1.9);
    this.room.add(rim);
    scene.environmentIntensity = garage ? 0.87 : 0.62;
    const floor = new T.PlaneGeometry(44, 12);
    const uv = floor.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 3);
    add(floor, asphalt(true), 0, -0.012, 0).rotation.x = -Math.PI / 2;
    if (garage) {
      for (let i = -6; i <= 6; i++) {
        bar(i * 1.45, 2, -5, 1.42, 5, 0.2, 0x292c33);
        bar(i * 1.45, 2, -4.88, 0.016, 4, 0.03, i % 2 ? 0xff4100 : 0xccccff, 2);
        bar(i * 1.45, 3.7, 0, 0.13, 0.08, 9, 0xffffff, 4);
        bar(i * 1.45, 0.52, -4.8, 1.41, 0.08, 0.3, 0xfb450d, 1);
      }
      add(
        new T.CylinderGeometry(1.78, 1.84, 0.12, 96),
        new T.MeshStandardMaterial({ color: 0x373b42, metalness: 0.8 }),
        0,
        -0.064,
        0,
      );
      this.reflector = new Reflector(new T.CircleGeometry(1.77, 96), {
        textureWidth: 512,
        textureHeight: 512,
        color: 0x555864,
      });
      this.reflector.rotation.x = -Math.PI / 2;
      this.room.add(this.reflector);
      for (let r of [1.58, 1.72])
        add(
          new T.TorusGeometry(r, 0.008, 6, 100),
          new T.MeshBasicMaterial({ color: 0xff5216 }),
          0,
          0.001,
          0,
        ).rotation.x = Math.PI / 2;
    } else {
      skyline(this.room);
      // Cantilevered deck overlooking the city at golden hour.
      const deck = new Reflector(new T.PlaneGeometry(18, 9), {
        textureWidth: 768,
        textureHeight: 448,
        color: 0x535367,
      });
      deck.rotation.x = -Math.PI / 2;
      deck.position.y = -0.002;
      this.reflector = deck;
      this.room.add(deck);
      for (const k of [1.44, 1.49, 1.67]) {
        add(
          new T.TorusGeometry(k, k === 1.49 ? 0.012 : 0.004, 6, 144),
          new T.MeshBasicMaterial({
            color: k === 1.49 ? 0xff901a : 0x73ecff,
            toneMapped: false,
          }),
          0,
          0.001,
          0,
        ).rotation.x = Math.PI / 2;
      }
      for (let x = -9; x <= 9; x += 1.95) {
        bar(x, 0.31, -3.6, 0.065, 0.65, 0.083, 0x0c1628);
        bar(x, 3.95, -3.6, 0.082, 0.16, 11, 0x18334d);
        bar(x, 3.86, -3.5, 0.025, 0.035, 10, 0x94edff, 3);
      }
      bar(0, 0.06, -3.61, 18, 0.15, 0.26, 0x101628);
      bar(0, 0.15, -3.55, 18, 0.024, 0.05, 0x36efff, 3);
      bar(0, 0.54, -3.61, 18, 0.038, 0.07, 0x142039);
      bar(0, 0.558, -3.59, 18, 0.009, 0.055, 0xff9227, 2);
      for (const side of [-1, 1]) {
        bar(side * 2.29, 0.001, 0, 0.025, 0.002, 9, 0x53efff, 2.5);
        bar(side * 3.55, 1.65, -2.64, 0.25, 4, 0.35, 0x101c28).rotation.z =
          side * -0.28;
        bar(side * 3.41, 1.65, -2.45, 0.034, 4, 0.03, 0xff8d1b, 2).rotation.z =
          side * -0.28;
      }
      for (let i = 0; i < 68; i++) {
        const s = new T.Sprite(
          new T.SpriteMaterial({
            map: glow,
            color: 0xff772b,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        );
        s.scale.setScalar(0.003 + hash(i) * 0.018);
        s.position.set(
          (hash(i + 10) - 0.5) * 6,
          hash(i + 84) * 1.2,
          -0.85 + hash(i + 6) * 2,
        );
        this.dust.add(s);
      }
    }
    const contact = new T.Group();
    contact.name = "contact";
    contact.add(shadow());
    this.room.add(contact);
    for (let x of [-0.72, 0.72]) {
      let s = shadow();
      s.position.x = x;
      s.scale.set(0.34, 0.58, 1);
      contact.add(s);
    }
  }
  frame(dt: number) {
    const { page, preview, data } = state(),
      garage = page === "garage";
    if (this.garage !== garage) this.build(garage);
    const look = page === "online" ? previewRider.look : undefined;
    const i =
      look && models[previewRider.bike]
        ? previewRider.bike
        : garage
          ? preview
          : data.selected || 3;
    if (
      this.lastLook !== look ||
      this.last !== i ||
      this.lastModel !== models[i]
    ) {
      this.lastLook = look;
      this.lastModel = models[i];
      this.last = i;
      this.clearBike();
      if (garage) this.bike.add(models[i].clone());
      else {
        this.mount = new Mount(
          i,
          i === 1 ? 0x0949e9 : 0xc40612,
          false,
          70,
          look,
        );
        this.mount.shade.visible = false;
        this.mount.pose({ ...fighter(0, 0), v: 26, lean: 0.16 });
        if (look) this.mount.rider.bat.visible = false;
        this.bike.add(this.mount.root);
      }
      if (i) {
        for (let s of [-1, 1]) {
          const sprite = new T.Sprite(
            new T.SpriteMaterial({
              map: glow,
              transparent: true,
              color: 0xbdeaff,
              opacity: 0.55,
              depthWrite: false,
              blending: T.AdditiveBlending,
            }),
          );
          sprite.position.set(i === 3 ? 0.865 : 0.82, 0.899, s * 0.155);
          sprite.scale.set(0.36, 0.15, 1);
          this.bike.add(sprite);
        }
      }
    }
    this.t += Math.min(0.05, dt);
    if (garage && !orbit.drag) orbit.angle += dt * 0.145;
    this.bike.rotation.y = look
      ? this.t * 0.56
      : garage
        ? -2.39 + orbit.angle
        : -2.58 + Math.sin(this.t * 0.28) * 0.18;
    this.room.getObjectByName("contact")!.rotation.y = this.bike.rotation.y;
    this.dust.children.forEach((o, i) => {
      o.position.y = (o.position.y + dt * 0.043) % 1.3;
      o.position.x += dt * 0.027;
      (o as T.Sprite).material.opacity = 0.46 + 0.44 * Math.sin(this.t + i);
    });
    const c = this.cam,
      a = c.aspect,
      small = a < 1.16;
    c.fov = garage ? 33 : 31;
    let dist =
      ((garage ? 3.38 : 4.23) * Math.max(1, 1.64 / a)) /
      (garage ? orbit.zoom : 1);
    if (look) dist = 3.9 * Math.max(1, 1.9 / a);
    c.position.set(0, garage ? 1.16 : 1.19, dist);
    c.lookAt(0, garage ? 0.54 : 0.716, 0);
    c.setViewOffset(
      a * 1000,
      1000,
      (look ? (a < 1 ? 0 : -0.24) : small ? -0.126 : garage ? -0.148 : -0.175) *
        a *
        1000,
      look ? (a < 1 ? 265 : 0) : small ? 55 : garage ? 0 : -12,
      a * 1000,
      1000,
    );
    c.updateProjectionMatrix();
  }
  clearBike() {
    this.mount?.dispose();
    this.mount = undefined;
    this.bike.children.forEach((o) => {
      if (o instanceof T.Sprite) o.material.dispose();
    });
    this.bike.clear();
  }
  dispose() {
    this.clearBike();
    this.scene.remove(this.room, this.bike);
    this.reflector?.dispose();
    release(this.room);
    this.cam.clearViewOffset();
  }
}
