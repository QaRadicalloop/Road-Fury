// Produce a lightweight first frame from the same local source artwork.
// The original textures, HDR and models remain in the Pages deployment.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import sharp from "sharp";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { FloatType, DataUtils } from "three";
const dir = "dist/start";
await mkdir(dir, { recursive: true });
let bytes = 0;
for (const file of [
  "day.png",
  "sky.png",
  "pine.png",
  "asphalt_02_diff_2k.jpg",
  "asphalt_02_arm_2k.jpg",
  "asphalt_02_nor_gl_2k.jpg",
  "grass.jpg",
]) {
  const { size } = await sharp("public/assets/" + file)
    .resize({ width: file === "sky.png" ? 960 : 512, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(dir + "/" + file.split(".")[0] + ".webp");
  bytes += size;
}
const file = await readFile("public/assets/venice_sunset_1k.hdr");
const { width, height, data } = new HDRLoader()
  .setDataType(FloatType)
  .parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const pixels = new Uint16Array(128 * 64 * 4);
const stride = width / 128;
if (!Number.isInteger(stride) || height !== 64 * stride)
  throw Error("Unexpected environment size");
for (let y = 0; y < 64; y++)
  for (let x = 0; x < 128; x++)
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let j = 0; j < stride; j++)
        for (let i = 0; i < stride; i++)
          sum += data[((y * stride + j) * width + x * stride + i) * 4 + c];
      pixels[(y * 128 + x) * 4 + c] = DataUtils.toHalfFloat(
        sum / (stride * stride),
      );
    }
await writeFile(dir + "/light.bin", pixels);
console.log("First-load texture bytes", bytes + pixels.byteLength);

// Version downloads by their contents so unchanged assets survive later releases.
const manifest = {};
const version = (data) =>
  createHash("sha256").update(data).digest("hex").slice(0, 16);
for (const file of await readdir(dir)) {
  const name = "start/" + file;
  manifest[name] = name + "?v=" + version(await readFile("dist/" + name));
}
const assets = await readdir("dist/assets");
for (const file of assets.filter((f) => f.endsWith(".glb"))) {
  const original = await readFile("dist/assets/" + file);
  const packed = gzipSync(original, { level: 9 });
  const url = "start/" + file + "." + version(packed) + ".bin";
  await writeFile("dist/" + url, packed);
  manifest["assets/" + file] = url;
}
const scene = assets.find((f) => /^Scene-.*\.js$/.test(f));
const hints = [
  "light.bin",
  "sky.webp",
  "asphalt_02_diff_2k.webp",
  "asphalt_02_arm_2k.webp",
  "asphalt_02_nor_gl_2k.webp",
].map(
  (file) =>
    '<link rel="preload" as="fetch" crossorigin href="./' +
    manifest["start/" + file] +
    '">',
);
if (scene)
  hints.unshift(
    '<link rel="modulepreload" crossorigin href="./assets/' + scene + '">',
  );
hints.push(
  '<script type="application/json" id="startup-files">' +
    JSON.stringify(manifest) +
    "</script>",
);
const html = await readFile("dist/index.html", "utf8");
await writeFile(
  "dist/index.html",
  html.replace("</head>", hints.join("\n") + "\n</head>"),
);
