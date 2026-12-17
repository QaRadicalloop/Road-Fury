import { cadence } from "./race";
import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import "@fontsource/anton/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "./style.css";
import { createView } from "./view";
import { colors, Derby, order } from "./race";
import { Room, code, clean } from "./room";
const invite = location.hash.slice(1).toUpperCase();
let mode = invite ? "rooms" : "menu",
  race = new Derby([]),
  room: Room | undefined,
  ready = false,
  message = "",
  keys = 0,
  paused = false,
  muted = false,
  best = 0;
try {
  best = Number(localStorage.getItem("turf.best")) || 0;
} catch {}
let refresh = () => {},
  audio: AudioContext | undefined;
function enable() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  void audio.resume();
}
function thump(hz: number, duration = 0.085) {
  if (!audio || muted) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(hz * 0.42, t + duration);
  g.gain.value = 0.12;
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + duration);
}
function menu(next = "menu", msg = "") {
  room?.close();
  room = undefined;
  paused = false;
  keys = 0;
  message = msg;
  mode = next;
  race = new Derby([]);
  if (location.hash)
    history.replaceState(null, "", location.pathname + location.search);
  refresh();
}
function run() {
  enable();
  race = new Derby(["You"]);
  mode = "race";
  keys = 0;
  paused = false;
  refresh();
}
function connect(name: string, key?: string) {
  enable();
  message = "";
  const session = (room = new Room(
    clean(name),
    key || code(),
    !key,
    () => {
      if (room !== session) return;
      if (session.race && mode === "rooms") {
        race = session.race;
        mode = "race";
        keys = 0;
      }
      refresh();
    },
    (s) => menu("rooms", s),
  ));
  void session.open();
  refresh();
}
function pause() {
  if (mode === "race" && !room) {
    paused = !paused;
    keys = 0;
    refresh();
  }
}
function rear() {
  if (paused || mode !== "race" || race.time < 0 || race.done) return;
  if (room && !room.host) room.hostLink?.send({ rear: true });
  else keys |= 16;
}
const controls: Record<string, number> = {
  w: 1,
  arrowup: 1,
  a: 2,
  arrowleft: 2,
  d: 4,
  arrowright: 4,
  shift: 8,
  " ": 8,
};
window.onkeydown = (e) => {
  if (mode !== "race") return;
  if (e.key === "Escape" && !e.repeat) pause();
  if (e.key.toLowerCase() === "u" && !e.repeat) rear();
  const k = controls[e.key.toLowerCase()];
  if (k) {
    e.preventDefault();
    keys |= k;
  }
};
window.onkeyup = (e) => {
  keys &= ~controls[e.key.toLowerCase()];
};
window.onblur = () => {
  keys = 0;
  if (!room && mode === "race") {
    paused = true;
    refresh();
  }
};
window.onpagehide = () => room?.close();
function pad(label: string, k: number) {
  return (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        if (k === 16) rear();
        else keys |= k;
      }}
      onLostPointerCapture={() => {
        if (k !== 16) keys &= ~k;
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}
function App() {
  const [, set] = useState(0),
    [name, rename] = useState(""),
    [entry, enter] = useState(invite),
    [copied, copy] = useState(false);
  refresh = () => set((n) => n + 1);
  useEffect(() => {
    start().catch((e) => {
      console.error(e);
      message = "Unable to load 3D assets. Check WebGL and reload.";
      refresh();
    });
  }, []);
  const me = room?.index || 0,
    h = race.horses[me],
    rank = [...race.horses].sort(order);
  const preview = mode === "menu" || mode === "rooms";
  return (
    <>
      <canvas id="turf" />
      <header>
        <button
          onClick={() =>
            preview && mode === "menu" ? location.assign("./") : menu()
          }
        >
          ← {mode === "menu" ? "Motorcycles" : "Horse menu"}
        </button>
        <div>
          <button
            onClick={() => {
              muted = !muted;
              enable();
              refresh();
            }}
          >
            {muted ? "Sound off" : "Sound on"}
          </button>
          {mode === "race" && !room && (
            <button onClick={pause}>{paused ? "Resume" : "Pause"}</button>
          )}
        </div>
      </header>
      {preview && (
        <section>
          <small>ROAD FURY　/　EQUESTRIAN</small>
          <h1>
            HORSE
            <br />
            <em>RACING</em>
          </h1>
          <p>Emerald Park　·　800 m dirt oval</p>
          {message && <p role="alert">{message}</p>}
          {!ready ? (
            <button disabled={!message} onClick={() => location.reload()}>
              {message ? "Reload" : "Loading horse…"}
            </button>
          ) : mode === "menu" ? (
            <>
              <button className="gold" onClick={run}>
                Single player　→
              </button>
              <button onClick={() => menu("rooms")}>Multiplayer</button>
              <p>
                W / ↑　Gallop　 ·　 A D　Steer
                <br />
                Shift to sprint　 ·　 U to rear
              </p>
              {best > 0 && <small>BEST　{best.toFixed(2)} s</small>}
            </>
          ) : room ? (
            <>
              {room.lobby ? (
                <>
                  <small>HORSE ROOM</small>
                  <h2>{room.key}</h2>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          location.href.split("#")[0] + "#" + room!.key,
                        );
                        copy(true);
                      } catch {
                        message = "Share the six characters above.";
                        refresh();
                      }
                    }}
                  >
                    {copied ? "Copied" : "Copy invite"}
                  </button>
                  <p>
                    {room.roster.join("　·　")} ({room.roster.length}/6)
                  </p>
                  {room.host ? (
                    <button
                      className="gold"
                      disabled={room.roster.length < 2}
                      onClick={() => room?.start()}
                    >
                      Start race
                    </button>
                  ) : (
                    <p>Waiting for the host…</p>
                  )}
                </>
              ) : (
                <p>Connecting to PeerJS…</p>
              )}
              <button
                onClick={() => {
                  copy(false);
                  menu("rooms");
                }}
              >
                Leave room
              </button>
            </>
          ) : (
            <>
              <input
                placeholder="Jockey name"
                value={name}
                maxLength={14}
                onChange={(e) => rename(e.target.value)}
              />
              <button
                className="gold"
                disabled={!name.trim()}
                onClick={() => connect(name)}
              >
                Create room
              </button>
              <input
                placeholder="Horse room code"
                maxLength={6}
                value={entry}
                onChange={(e) =>
                  enter(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))
                }
              />
              <button
                disabled={!name.trim() || entry.length !== 6}
                onClick={() => connect(name, entry)}
              >
                Join room
              </button>
              <p>
                2–6 riders · AI fills open spots. Keep the host tab active.
                Share only with friends. Peers can see network addresses.
              </p>
            </>
          )}
        </section>
      )}
      {preview && <aside>Race Horse · vinish.dev · CC BY 4.0</aside>}
      {mode === "race" && (
        <>
          <div id="hud">
            <b>{rank.indexOf(h) + 1} / 6</b>
            <span>{Math.ceil(800 - h.s)} m left</span>
            <span>{Math.max(0, race.time).toFixed(1)} s</span>
          </div>
          <div id="meter">
            <b>{Math.round(h.v * 3.6)} km/h</b>　
            {h.rear > 0 || h.stopping
              ? "Rearing"
              : h.sprint
                ? "Sprint"
                : h.draft
                  ? "Draft"
                  : "Stamina"}{" "}
            <progress max="100" value={h.energy} />
          </div>
          <div id="pads">
            <div>
              {pad("◀", 2)}
              {pad("▶", 4)}
              {pad("Rear", 16)}
            </div>
            <div>
              {pad("Sprint", 8)}
              {pad("Gallop", 1)}
            </div>
          </div>
          {race.time < 0 ? (
            <strong>{Math.ceil(-race.time)}</strong>
          ) : race.time < 0.75 ? (
            <strong>GO</strong>
          ) : paused ? (
            <strong>Paused</strong>
          ) : h.finish > 0 ? (
            <strong>Finished · {h.finish.toFixed(2)} s</strong>
          ) : (
            !h.rear &&
            !h.stopping &&
            h.v < 1 &&
            race.time < 5 && <label>Hold W or Gallop to run</label>
          )}
        </>
      )}
      {mode === "results" && (
        <article>
          <small>EMERALD PARK　/　800 M</small>
          <h2>Race results</h2>
          {rank.map((o, i) => (
            <div className={o === h ? "mine" : ""} key={i}>
              <i style={{ background: colors[race.horses.indexOf(o)] }} />
              {i + 1}　{o.name}
              <span>{o.finish ? o.finish.toFixed(2) + " s" : "DNF"}</span>
            </div>
          ))}
          <button
            className="gold"
            onClick={() => (room ? menu("rooms") : run())}
          >
            {room ? "Multiplayer" : "Race again"}
          </button>
          <button onClick={() => menu()}>Horse menu</button>
        </article>
      )}
    </>
  );
}
async function start() {
  const draw = await createView(document.querySelector("canvas")!);
  ready = true;
  refresh();
  let last = performance.now(),
    acc = 0,
    ui = 0,
    beat = 0;
  function frame(now: number) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (mode === "rooms") room?.sync(now, 0);
    const me = room?.index || 0;
    if (mode === "race" && !paused) {
      const input = room?.inputs || [keys];
      input[0] = keys;
      if (!room || room.host) {
        acc += dt;
        while (acc >= 1 / 60) {
          race.tick(input);
          keys &= 15;
          for (let n = 0; n < input.length; n++) input[n] &= 15;
          acc -= 1 / 60;
        }
      }
      room?.sync(now, keys);
      const horse = race.horses[me];
      if (!horse.finish && horse.v > 1) {
        const next = beat + dt * cadence(horse.v);
        for (const f of [0, 0.19, 0.41, 0.61])
          if (Math.floor(next - f) > Math.floor(beat - f)) thump(f ? 113 : 84);
        beat = next;
      }
      if (race.done) {
        mode = "results";
        keys = 0;
        thump(720, 0.54);
        if (!room && horse.finish && (!best || horse.finish < best)) {
          best = horse.finish;
          try {
            localStorage.setItem("turf.best", String(best));
          } catch {}
        }
        refresh();
      } else if (now - ui > 75) {
        ui = now;
        refresh();
      }
    }
    draw(race.horses, me, paused ? 0 : dt, mode === "rooms" || mode === "menu");
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
createRoot(document.getElementById("root")!).render(<App />);
