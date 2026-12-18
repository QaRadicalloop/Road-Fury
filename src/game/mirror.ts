import * as T from "three";
import type { Track } from "./track";
// Single, horizontally reflected feed. Reuse its target between refreshes.
export class Mirror {
  private target = new T.WebGLRenderTarget(408, 120, { type: T.HalfFloatType });
  private quad = new T.Scene();
  private ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private image = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: this.target.texture }),
  );
  private age = 1;
  private last = -1;
  constructor(gl: T.WebGLRenderer) {
    if (!gl.extensions.has("EXT_color_buffer_float"))
      this.target.texture.type = T.UnsignedByteType;
    this.target.texture.repeat.x = -1;
    this.target.texture.offset.x = 1;
    this.image.position.z = -1;
    this.quad.add(this.image);
  }
  render(track: Track, gl: T.WebGLRenderer, w: number, h: number, dt: number) {
    const { scene, rear, sun, r, budget } = track;
    this.age += dt;
    if (this.last !== r.mirror || this.age >= 1 / (budget ? 18 : 30)) {
      this.age = 0;
      this.last = r.mirror;
      sun.shadow.needsUpdate = false;
      scene.matrixWorldAutoUpdate = false;
      for (const root of track.mirrorOnly) {
        root.visible = true;
        root.updateMatrixWorld(true);
      }
      gl.setRenderTarget(this.target);
      try {
        gl.render(scene, rear);
      } finally {
        for (const root of track.mirrorOnly) root.visible = false;
        scene.matrixWorldAutoUpdate = true;
        gl.setRenderTarget(null);
      }
    }
    const mw = Math.round(Math.min(w * 0.215, h * 0.41)),
      mh = Math.round(mw / 3.4);
    const left = Math.round(w * 0.692 - mw / 2),
      bottom = h - Math.round(h * 0.025) - mh;
    gl.setScissorTest(true);
    gl.setViewport(left, bottom, mw, mh);
    gl.setScissor(left, bottom, mw, mh);
    try {
      gl.render(this.quad, this.ortho);
    } finally {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, w, h);
    }
  }
  dispose() {
    this.target.dispose();
    this.image.material.dispose();
    this.image.geometry.dispose();
  }
}
