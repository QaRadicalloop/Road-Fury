import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(120000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(String(e));
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(0, 200));
      console.log(errors.at(-1));
    }
  });
  if (process.env.PROFILE)
    await p.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      let target = false,
        stats = [0, 0, 0, 0, 0, 0],
        begin = 0;
      window.records = [];
      for (const method of [
        "bindFramebuffer",
        "drawElements",
        "drawArrays",
        "drawElementsInstanced",
        "drawArraysInstanced",
      ]) {
        const original = proto[method];
        proto[method] = function (...a) {
          if (method === "bindFramebuffer") target = !!a[1];
          else {
            if (!begin) begin = performance.now();
            stats[target ? 0 : 1]++;
            stats[target ? 2 : 3] +=
              ((method.includes("Elements") ? a[1] : a[2]) *
                (method.includes("Instanced") ? a.at(-1) : 1)) /
              3;
          }
          return original.apply(this, a);
        };
      }
      let t = 0;
      function sample() {
        const now = performance.now();
        if (begin)
          window.records.push([...stats.slice(0, 4), now - begin, now - t]);
        t = now;
        begin = 0;
        stats.fill(0);
        requestAnimationFrame(sample);
      }
      sample();
    });
  await p.goto("http://127.0.0.1:5180/?qa=1", { waitUntil: "commit" });
  await p.waitForSelector("nav");
  const data = [];
  for (const from of [0, 6200]) {
    await p.evaluate((from) => {
      const a = window.qa;
      a.configure({ quality: 2, resolution: 100, adaptive: false, weather: 1 });
      a.start();
      const r = a.state().race;
      r.countdown = 0;
      r.player.s = r.player.prev = from;
      r.player.v = 27;
      r.player.protect = 60;
      r.press("w");
      r.ai.forEach((o) => {
        o.prev = o.s += from;
        o.v = 27;
      });
      r.traffic.forEach((o) => (o.s += from));
      r.update = () => {};
    }, from);
    await p.waitForTimeout(3500);
    await p.screenshot({
      path: "reports/" + process.argv[2] + "-" + from + ".png",
    });
    const result = await p.evaluate(async () => {
      const cv = document.querySelector("canvas"),
        gl = cv.getContext("webgl2"),
        r = window.qa.state().race;
      delete r.update;
      let prev = performance.now(),
        start = prev,
        ds = [],
        long = [],
        cross = [],
        chunk = Math.floor(r.player.s / 120);
      while (prev - start < 9300) {
        await new Promise(requestAnimationFrame);
        const now = performance.now(),
          dt = now - prev;
        if (dt > 50) long.push([Math.round(r.player.s), Math.round(dt)]);
        if (chunk !== Math.floor(r.player.s / 120)) {
          cross.push(Math.round(dt));
          chunk = Math.floor(r.player.s / 120);
        }
        ds.push(dt);
        prev = now;
      }
      ds.sort((a, b) => a - b);
      return {
        renderer: gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        ),
        buffer: [cv.width, cv.height],
        end: r.player.s,
        frames: ds.length,
        fps: +((ds.length * 1000) / (prev - start)).toFixed(2),
        median: ds[Math.floor(ds.length * 0.5)],
        p95: ds[Math.floor(ds.length * 0.95)],
        max: ds.at(-1),
        over50: long.length,
        cross,
        long,
      };
    });
    if (process.env.PROFILE)
      console.log(
        "median shadow/main draws, shadow/main triangles, render-to-next-callback ms, interval ms",
        await p.evaluate(() => {
          const rows = window.records.slice(-100);
          return rows[0].map((_, i) =>
            Math.round(
              rows.map((r) => r[i]).sort((a, b) => a - b)[
                Math.floor(rows.length / 2)
              ],
            ),
          );
        }),
      );
    console.log({ ...result, long: result.long.slice(0, 3) });
    data.push(result);
  }
  if (errors.length) throw Error(errors[0]);
  writeFileSync(
    "reports/" + process.argv[2] + ".json",
    JSON.stringify(data, null, 2),
  );
} finally {
  await b.close();
}
