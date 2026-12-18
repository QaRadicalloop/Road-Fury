import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
const live = process.argv.includes("--live");
const reverse = process.argv.includes("--reverse");
const relay = process.argv.includes("--relay");
const rematch = process.argv.includes("--rematch");
const longName = "Guest · सवार 🏁".repeat(450);
const finish = rematch || process.argv.includes("--finish");
const server = live
  ? null
  : await createServer({
      server: { port: 4195, host: "127.0.0.1", strictPort: true },
    });
await server?.listen();
const url = live
  ? "https://qaradicalloop.github.io/Road-Fury/"
  : "http://127.0.0.1:4195/?qa=1";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const errors = [];
await mkdir(".temp", { recursive: true });
try {
  const [a, g] = await Promise.all(
    ["Host", "Guest"].map(async (name) => {
      const p = await b.newPage({ viewport: { width: 930, height: 540 } });
      p.setDefaultTimeout(150000);
      if (process.argv.includes("--public-route"))
        await p.addInitScript(() => {
          const send = WebSocket.prototype.send;
          WebSocket.prototype.send = function (data) {
            if (typeof data === "string" && data.includes(" typ host ")) return;
            return send.call(this, data);
          };
        });
      if (reverse && name === "Guest")
        await p.addInitScript(() => {
          // Drop both directions of ICE for guest-initiated offers only.
          const send = WebSocket.prototype.send;
          const outgoing = new Set();
          WebSocket.prototype.send = function (data) {
            if (typeof data === "string" && data.startsWith("{")) {
              const { type, payload } = JSON.parse(data);
              if (type === "OFFER") outgoing.add(payload.connectionId);
              if (type === "CANDIDATE" && outgoing.has(payload.connectionId))
                return;
            }
            return send.call(this, data);
          };
          window.RTCPeerConnection = class extends RTCPeerConnection {
            async addIceCandidate(candidate) {
              if (this.localDescription?.type === "offer") return;
              return super.addIceCandidate(candidate);
            }
            async createAnswer(options) {
              window.returnPath = this;
              return super.createAnswer(options);
            }
          };
        });
      if (relay)
        await p.addInitScript(() => {
          window.RTCPeerConnection = class extends RTCPeerConnection {
            constructor(config) {
              super({ ...config, iceTransportPolicy: "relay" });
              window.testConnection = this;
            }
          };
        });
      if (name === "Guest" && process.argv.includes("--slow-join")) {
        await p.addInitScript(() => {
          const send = RTCDataChannel.prototype.send;
          let attempts = 0;
          RTCDataChannel.prototype.send = function (data) {
            const text =
              typeof data === "string" ? data : new TextDecoder().decode(data);
            if (text.includes('"type":"join"')) {
              // Lose the first request. Deliver the retry after the old 12s deadline.
              if (++attempts === 1) return;
              setTimeout(() => {
                if (this.readyState === "open") send.call(this, data);
              }, 14000);
              return;
            }
            return send.call(this, data);
          };
        });
      }
      p.on("pageerror", (e) => {
        console.log(e.message);
        errors.push(e.message);
      });
      p.on("console", (m) => {
        if (m.type() === "error") console.log(name, m.text().slice(0, 120));
      });
      await p.addInitScript(() =>
        localStorage.setItem(
          "roadFury.v1",
          JSON.stringify({
            version: 1,
            coins: 321,
            owned: [0, 1],
            settings: { quality: 0, resolution: 65, mute: true },
          }),
        ),
      );
      await p.goto(url, { waitUntil: "commit" });
      await p.getByText("Multiplayer", { exact: true }).click();
      await p
        .getByPlaceholder("Your nickname")
        .fill(rematch && name === "Guest" ? longName : name);
      return p;
    }),
  );
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click({ timeout: 120000 });
  await a.locator(".room select").selectOption("1");
  await click(a, "Customize rider");
  for (const [key, value] of Object.entries({
    Character: "1",
    Top: "4",
    Pants: "2",
    Shoes: "1",
    Accessory: "2",
  }))
    await a
      .getByRole("combobox", { name: key, exact: true })
      .selectOption(value, { timeout: 10000 });
  await a.waitForTimeout(900);
  await a.screenshot({ path: ".temp/studio.png" });
  await click(a, "Save outfit");
  if (rematch) {
    assert.equal(await a.locator(".mapPicker button").count(), 5);
    await a.locator(".mapPicker button").nth(2).click();
  }
  await click(a, "Open lobby");
  const code = await a.locator(".mp-code strong").innerText({ timeout: 40000 });
  assert.equal(code.length, 8);
  await click(g, "Join room");
  await g.getByPlaceholder("8 characters").fill(code);
  await click(g, "Connect");
  if (process.argv.includes("--slow-join")) {
    await g.getByText(/Retry 2\/2/).waitFor({ timeout: 50000 });
    console.log("Retry observed after lost join");
  }
  await g
    .getByText("Ready", { exact: true })
    .first()
    .waitFor({ timeout: 60000 });
  if (relay)
    for (const p of [a, g]) {
      const types = await p.evaluate(async () => {
        const stats = await window.testConnection.getStats();
        const transport = [...stats.values()].find(
          (t) => t.type === "transport" && t.selectedCandidatePairId,
        );
        const pair = stats.get(transport?.selectedCandidatePairId);
        return [
          stats.get(pair?.localCandidateId)?.candidateType,
          stats.get(pair?.remoteCandidateId)?.candidateType,
        ];
      });
      assert.deepEqual(types, ["relay", "relay"]);
      console.log("Verified selected TURN route", types);
    }
  if (reverse) {
    assert.equal(
      await g.evaluate(() => window.returnPath?.connectionState),
      "connected",
    );
    console.log("Host-initiated return path connected");
  }
  if (rematch) {
    await g
      .locator(".mapPicker")
      .getByText(/Mountain Road/)
      .waitFor();
    assert(
      (await a.locator(".mp-rider").last().innerText()).includes(longName),
    );
    await a.locator(".mapPicker button").first().click();
    await g
      .locator(".mapPicker")
      .getByText(/City Outskirts/)
      .waitFor();
  }
  await click(g, "Ready");
  await a.getByText("Ready", { exact: true }).waitFor({ timeout: 18000 });
  assert.match(
    await g.locator(".mp-rider").first().innerText(),
    /Female · Ocean team T-shirt/i,
  );
  await g.locator(".inspect").first().click();
  await g.locator(".dressing").waitFor();
  await g.waitForTimeout(800);
  await g.screenshot({ path: ".temp/guest-preview.png" });
  await g.locator(".inspect").first().click();
  await a.screenshot({ path: ".temp/lobby.png" });
  console.log("Two browsers joined and ready");
  await click(a, "Start race");
  await Promise.all([a, g].map((p) => p.waitForSelector("#hud")));
  await a.keyboard.down("w");
  await g.keyboard.down("w");
  await g.waitForTimeout(9500);
  if (!live) {
    for (const p of [a, g]) {
      await p.waitForFunction(
        () => window.qa.state().race?.player.v > 2,
        undefined,
        { timeout: 30000 },
      );
      const stats = await p.evaluate(() => {
        const r = window.qa.state().race;
        return [r.player.s, r.ai[0].s, r.ai[0].name, r.remoteBikes[0], r.rank];
      });
      console.log(stats.slice(0, 2));
      assert(stats[0] > 0 && stats[1] > 0);
    }
  }
  if (rematch) {
    await a.keyboard.press("m");
    await a.locator(".mirrorSwitch").getByText(/Left/i).waitFor();
    await click(a, "Switch mirror");
    await a.locator(".mirrorSwitch").getByText(/Right/i).waitFor();
    await a.keyboard.press("q");
    await a.keyboard.press("e");
    await a.keyboard.press("q");
    assert.equal(await a.locator(".mirrorSwitch").count(), 1);
  }
  await a.screenshot({ path: ".temp/host-racing.png" });
  await g.screenshot({ path: ".temp/guest-racing.png" });
  if (finish) {
    await a.locator(".celebration").waitFor();
    await a.waitForTimeout(2100);
    await a.screenshot({ path: ".temp/celebration.png" });
    assert.equal(await g.locator(".celebration").count(), 0);
    await a.waitForTimeout(5200);
    assert.match(await a.locator(".celebration").innerText(), /still racing/i);
    await g.locator(".celebration").waitFor();
    await Promise.all(
      [a, g].map((p) =>
        p
          .getByText("Room results", { exact: true })
          .waitFor({ timeout: 200000 }),
      ),
    );
    const saves = await Promise.all(
      [a, g].map((p) =>
        p.evaluate(() => JSON.parse(localStorage.getItem("roadFury.v1"))),
      ),
    );
    console.log(
      "finishes",
      saves.map((d) => [d.history[0].rank, d.coins]),
    );
    assert.deepEqual(
      saves.map((d) => d.history[0].rank),
      [1, 2],
    );
    assert(saves.every((d) => d.coins > 321 && d.races === 1));
    await a.screenshot({ path: ".temp/room-results.png" });
  }
  await a.keyboard.up("w");
  await g.keyboard.up("w");
  if (rematch) {
    await click(g, "Rematch");
    await a.getByText(/1 \/ 2 accepted/).waitFor();
    await click(a, "Rematch");
    for (const p of [a, g]) {
      await p.locator("#hud").waitFor();
      await p.keyboard.down("w");
    }
    console.log("Rematch started");
    for (const p of [a, g]) {
      await p
        .getByText("Room results", { exact: true })
        .waitFor({ timeout: 200000 });
      await p.keyboard.up("w");
      const d = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("roadFury.v1")),
      );
      assert.equal(d.races, 2);
      assert.equal(d.history[0].event.route, 0);
      assert.notEqual(d.history[0].id, d.history[1].id);
    }
    await click(g, "Decline");
    await a.getByText(/No other riders remain/).waitFor({ timeout: 25000 });
    console.log("Same route, unique rewards and decline passed");
  }
  if (!finish) await a.keyboard.press("Escape");
  await click(a, "Main Menu");
  if (!finish)
    await g
      .getByText(/host closed|disconnected|Lost contact/i)
      .first()
      .waitFor({ timeout: 40000 });
  await click(a, "Player Statistics");
  const download = a.waitForEvent("download");
  await click(a, "Export save");
  const file = await download;
  const path = await file.path();
  const contents = JSON.parse(await readFile(path, "utf8"));
  if (!finish) assert.equal(contents.data.coins, 321);
  if (!live)
    await a.evaluate(() =>
      window.qa.set({
        data: { ...window.qa.state().data, coins: 0, owned: [0] },
      }),
    );
  await a.locator(".saves input").setInputFiles(path);
  await click(a, "Replace progress");
  const d = await a.evaluate(() =>
    JSON.parse(localStorage.getItem("roadFury.v1")),
  );
  assert.equal(d.coins, contents.data.coins);
  assert.deepEqual(d.owned, [0, 1]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS WebRTC, race, " +
      (finish ? "finish" : "disconnect") +
      ", export, restore",
  );
} catch (e) {
  for (const c of b.contexts())
    for (const p of c.pages())
      console.log(
        (
          await p
            .locator("body")
            .innerText()
            .catch(() => "")
        ).slice(0, 430),
      );
  throw e;
} finally {
  await b.close();
  await server?.close();
}
