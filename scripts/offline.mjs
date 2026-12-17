// Single-file build for double-click playback. The normal web build remains unchanged.
import { build } from "vite";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
const output = await build({
  build: {
    write: false,
    assetsInlineLimit: 120000,
    rollupOptions: { input: "index.html", output: { inlineDynamicImports: true } },
  },
});
const files = output.output;
const js = files.find((f) => f.type === "chunk").code;
const css = files.find((f) => f.fileName.endsWith(".css")).source;
const map = {};
for (const dir of ["assets", "basis"]) {
  for (const filename of readdirSync("public/" + dir)) {
    const mime = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".wasm": "application/wasm",
      ".js": "text/javascript",
      ".ktx2": "image/ktx2",
      ".hdr": "application/octet-stream",
      ".glb": "model/gltf-binary",
    }[extname(filename)];
    if (!mime) continue;
    const path = "/" + dir + "/" + filename;
    map[path] = [mime, readFileSync("public" + path).toString("base64")];
  }
}
const notices = readdirSync("public/notices")
  .map((f) => readFileSync("public/notices/" + f, "utf8"))
  .join("\n");
const head = readFileSync("index.html", "utf8").split("</head>")[0];
const html =
  head +
  "<style>" +
  css +
  '</style></head><body><div id="root">Loading Road Fury 3D…</div><script>window.roadAssets={};for(const [url,[type,data]] of Object.entries(' +
  JSON.stringify(map) +
  ')){const binary=atob(data);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);window.roadAssets[url]=URL.createObjectURL(new Blob([bytes],{type}))}</script><script type="module">' +
  js.replaceAll("</script", "<\\/script") +
  "</script><pre hidden>" +
  notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
  "</pre></body></html>";
writeFileSync("Road-Fury-3D.html", html);
console.log("Offline file ready", Math.round(html.length / 1e6), "MB");
