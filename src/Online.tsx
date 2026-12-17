import { useRef, useState } from "react";
import { ArrowRight, Copy, Download, Upload, Flag } from "lucide-react";
import { bikes } from "./game/config";
import { routes } from "./game/tour";
import { useStore, persist, go } from "./game/store";
import {
  connectRoom,
  useRoom,
  leaveRoom,
  readyUp,
  startRoom,
  invite,
  chooseRoute,
  codeOK,
} from "./game/room";
import { backup, restore } from "./game/backup";

export function Online() {
  const { data, preparingRace } = useStore();
  const { code, status, id, host, players, notice, route } = useRoom();
  const [name, setName] = useState("");
  const [entry, setEntry] = useState(code);
  const [bike, setBike] = useState(data.selected);
  const [msg, setMsg] = useState("");
  const [joining, join] = useState(!!code);
  const ready = players.find((p) => p.id === id)?.ready;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMsg("Copied!");
    } catch {
      setMsg("Select the code above to copy it manually.");
    }
  }
  return (
    <article className="room">
      <small>INDIAN HIGHWAY &nbsp; / &nbsp; PRIVATE RACE</small>
      <h1>Multiplayer</h1>
      {status === "idle" ? (
        <>
          <div className="mp-actions">
            <button
              className={!joining ? "picked" : ""}
              onClick={() => join(false)}
            >
              Create room
            </button>
            <button
              className={joining ? "picked" : ""}
              onClick={() => join(true)}
            >
              Join room
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMsg("");
              connectRoom(name, bike, joining ? entry : "");
            }}
          >
            <label>
              Rider name
              <input
                required
                maxLength={14}
                placeholder="Your nickname"
                value={name}
                onChange={(e) =>
                  setName(e.target.value.replace(/[^a-zA-Z0-9 _-]/g, ""))
                }
              />
            </label>
            <label>
              Motorcycle
              <select
                value={bike}
                onChange={(e) => setBike(Number(e.target.value))}
              >
                {data.owned.map((i) => (
                  <option key={i} value={i}>
                    {bikes[i].name}
                  </option>
                ))}
              </select>
            </label>
            {joining && (
              <label>
                Room code
                <input
                  inputMode="text"
                  autoCapitalize="characters"
                  maxLength={10}
                  value={entry}
                  placeholder="8 characters"
                  onChange={(e) =>
                    setEntry(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 8),
                    )
                  }
                />
              </label>
            )}
            <button
              className="primary"
              disabled={
                preparingRace || !name.trim() || (joining && !codeOK(entry))
              }
            >
              {preparingRace
                ? "Preparing bikes…"
                : joining
                  ? "Connect"
                  : "Open lobby"}{" "}
              <ArrowRight />
            </button>
          </form>
          <p>
            2–12 riders · Direct WebRTC connections via PeerJS matchmaking. No
            account required. Share your code only with trusted friends. Peers
            can see your network address.
          </p>
        </>
      ) : status === "connecting" ? (
        <>
          <h3>Connecting…</h3>
          <button onClick={() => leaveRoom()}>Cancel</button>
        </>
      ) : (
        <>
          <div className="mp-code">
            <strong>{code}</strong>
            <button onClick={() => copy(code)}>
              <Copy />
              Copy code
            </button>
            <button onClick={() => copy(invite())}>Copy link</button>
          </div>
          <label>
            Route{" "}
            {host ? (
              <select
                value={route}
                onChange={(e) => chooseRoute(+e.target.value)}
              >
                {routes.map((r, i) => (
                  <option key={i} value={i}>
                    {r.name} · {(r.to - r.from) / 1000} km
                  </option>
                ))}
              </select>
            ) : (
              <b>{routes[route].name}</b>
            )}
          </label>
          <h3>Riders · {players.length} / 12</h3>
          {players.map((p, i) => (
            <div key={p.id} className="mp-rider">
              <span>
                {p.name} {p.id === id ? "(you)" : ""}
              </span>
              <span>{bikes[p.bike].name}</span>
              <b>{i === 0 ? "Host" : p.ready ? "Ready" : "Waiting"}</b>
            </div>
          ))}
          <p>
            Keep this tab open. No AI, traffic or police. Combat and nitro are
            on. The race ends 45 seconds after the first finish or when everyone
            finishes.
          </p>
          <div className="mp-actions">
            {host ? (
              <button
                className="primary"
                disabled={players.length < 2 || players.some((p) => !p.ready)}
                onClick={startRoom}
              >
                <Flag />
                Start race
              </button>
            ) : (
              <button className="primary" onClick={readyUp}>
                {ready ? "Unready" : "Ready"}
              </button>
            )}
            <button
              onClick={() => {
                leaveRoom();
                go("menu");
              }}
            >
              Leave room
            </button>
          </div>
        </>
      )}
      <p role="status">{notice || msg}</p>
    </article>
  );
}

export function Saves() {
  const { data } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [msg, tell] = useState("");
  const [pending, stage] = useState<ReturnType<typeof restore>>();
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([backup(data)], { type: "application/json" }),
    );
    a.download = "road-fury-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    tell(
      "Keep your JSON file outside the game before uninstalling or clearing site data.",
    );
  }
  async function load(file?: File) {
    stage(undefined);
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error();
      stage(restore(await file.text()));
      tell("");
    } catch {
      tell("Invalid Road Fury backup. Your progress is unchanged.");
    }
  }
  return (
    <section className="saves">
      <h3>Device backup</h3>
      <p>
        Progress is saved in this browser. Export it before uninstalling or
        clearing site data.
      </p>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          void load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="mp-actions">
        <button onClick={save}>
          <Download />
          Export save
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload />
          Import save
        </button>
      </div>
      {pending && (
        <>
          <p>
            Replace all progress and settings with {pending.coins} coins and{" "}
            {pending.owned.length} owned bikes?
          </p>
          <div className="mp-actions">
            <button onClick={() => stage(undefined)}>Cancel</button>
            <button
              onClick={() => {
                persist(pending);
                stage(undefined);
                tell("Save restored.");
              }}
            >
              Replace progress
            </button>
          </div>
        </>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}
