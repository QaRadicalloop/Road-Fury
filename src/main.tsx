import { createRoot } from "react-dom/client";
import { useState, useEffect, CSSProperties } from "react";
import {
  Video,
  Gamepad2,
  Star,
  ArrowRight,
  CircleHelp,
  ChevronsRight,
  ChevronRight,
  ChevronLeft,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ArrowLeft,
  LockKeyhole,
  RotateCcw,
  Pause,
  Camera,
  Play,
  Home,
  Plus,
  Minus,
  Zap,
  Check,
  Settings,
  Footprints,
} from "lucide-react";
import "@fontsource/anton/latin-400.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-900-italic.css";
import "@fontsource/barlow/latin-600.css";
import "./style.css";
import "./online.css";
import { Online, Saves, Rematch } from "./Online";
import { openInvite, leaveRoom } from "./game/room";
import "./tour.css";
import { Events } from "./Events";
import { stages, nextStage, stars, targetTime } from "./game/tour";
import { launch } from "./game/store";
import { Component, lazy, Suspense } from "react";
const Scene = lazy(() => import("./Scene"));
import {
  state,
  set,
  useStore,
  start,
  back,
  go,
  buy,
  select,
  configure,
  reset,
  Settings as Prefs,
  orbit,
} from "./game/store";
import {
  sections,
  bikes,
  clamp,
  qualities,
  difficulties,
  time,
} from "./game/config";
import { weatherNames } from "./game/weather";
import { bind, inputs } from "./game/input";
import { effect } from "./game/audio";
bind();
openInvite();
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
function Logo() {
  return (
    <div className="logo" aria-label="Road Fury 3D">
      <span>ROAD</span>
      <span>
        FURY<em>3D</em>
      </span>
    </div>
  );
}
function Coin({ amount }: { amount: number }) {
  return (
    <span className="coin">
      <i>ϟ</i>
      {fmt(amount)}
    </span>
  );
}
function Helmet() {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor">
      <path d="M5 28Q2 8 21 5Q39 3 43 20L30 17 16 19 23 29 42 31 40 38 15 42 6 34Z" />
      <path d="M21 21 31 20 44 23 43 28 25 26Z" />
      <path d="m12 29 6 3-1 4-6-3Z" fill="#191a20" />
    </svg>
  );
}
function Top() {
  const { data, page } = useStore(),
    s = data.settings,
    [full, fullscreen] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => fullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  return (
    <header>
      {page === "menu" ? (
        <button
          className="brand"
          aria-label="Rider profile"
          onClick={() => go("stats")}
        >
          <b>
            <Helmet />
          </b>
          ROAD <em>FURY</em>
          <i>3D</i>
        </button>
      ) : (
        <button className="back" onClick={back}>
          <ArrowLeft /> BACK
        </button>
      )}
      <div className="tools">
        <span className="stars">
          <Star fill="currentColor" />
          {data.stars.reduce((a, b) => a + b, 0)} <b>/ 15</b>
        </span>
        <Coin amount={data.coins} />
        <button
          title={s.mute ? "Unmute" : "Mute"}
          onClick={() => configure({ mute: !s.mute })}
        >
          {s.mute ? <VolumeX /> : <Volume2 />}
        </button>
        {document.fullscreenEnabled && (
          <button
            title="Fullscreen"
            onClick={() => {
              (full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => {});
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
    </header>
  );
}
function Menu() {
  const { data } = useStore(),
    stage = nextStage(data.stars),
    i = data.selected || 3;
  useEffect(() => {
    function arrows(e: KeyboardEvent) {
      if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      const list = Array.from(
        document.querySelectorAll<HTMLButtonElement>("main nav button"),
      );
      const cur = list.indexOf(document.activeElement as HTMLButtonElement);
      list[
        (cur + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length
      ].focus();
    }
    document.addEventListener("keydown", arrows);
    return () => document.removeEventListener("keydown", arrows);
  }, []);
  return (
    <div className="menu">
      <main>
        <div className="tourTitle">
          <i /> Indian highway <span>/</span> Mountain Pass
        </div>
        <nav>
          <button
            className="careerBtn"
            onClick={() => go("career")}
            aria-label="Career"
          >
            <span>
              Career
              <small>
                Stage 0{stage + 1} &nbsp; · &nbsp; {stages[stage].name}
              </small>
            </span>
            <ChevronsRight />
          </button>
          <button onClick={() => go("quick")}>Quick Race</button>
          <button className="onlineBtn" onClick={() => go("online")}>
            Multiplayer
          </button>
          <button onClick={() => go("garage")}>Garage</button>
          <button onClick={() => go("settings")}>Settings</button>
          <button onClick={() => go("stats")}>Player Statistics</button>
        </nav>
      </main>
      <footer>
        <div className="shortcuts">
          <button
            onClick={() => launch({ mode: "demo", route: 0, weather: 1 }, 0, 3)}
          >
            <Video />
            Watch Demo
          </button>
          <button onClick={() => go("help")}>
            <Gamepad2 />
            How to Play
          </button>
          <button onClick={start}>
            <Play />
            Play Race
          </button>
        </div>
        <button className="featured" onClick={() => go("garage", i)}>
          <small>{data.owned.includes(i) ? "Selected" : "Featured"}</small>
          {bikes[i].name}
          <ChevronRight />
        </button>
      </footer>
    </div>
  );
}
function Garage() {
  const { preview: i, data } = useStore(),
    b = bikes[i],
    owned = data.owned.includes(i);
  const move = (d: number) => {
    set({ preview: (i + d + 4) % 4 });
    orbit.angle = 0;
    orbit.zoom = 1;
  };
  return (
    <div className="garage">
      <div
        className="viewer"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          orbit.drag = true;
        }}
        onPointerMove={(e) => {
          if (orbit.drag) orbit.angle += e.movementX * 0.012;
        }}
        onLostPointerCapture={() => (orbit.drag = false)}
        onWheel={(e) =>
          (orbit.zoom = clamp(orbit.zoom - e.deltaY * 0.001, 0.76, 1.48))
        }
      ></div>
      <aside>
        <small>GARAGE &nbsp; / &nbsp; 0{i + 1} — 04</small>
        <h1>{b.name}</h1>
        <h4>{b.type}</h4>
        <div className="speed">
          {b.max} <small>KM/H</small>
        </div>
        {(["acc", "handling", "brake", "hp"] as const).map((k, j) => (
          <div className="attribute" key={k}>
            <strong>
              {["Acceleration", "Handling", "Braking", "Durability"][j]}
            </strong>
            <b>{b[k]}</b>
            <div>
              <i style={{ width: b[k] + "%" }} />
            </div>
          </div>
        ))}
        <div className="price">
          {owned ? (
            <>
              <Check size={18} />
              {i === 0 ? "Free  /  Owned" : "Owned"}
            </>
          ) : (
            <>
              <LockKeyhole size={16} />
              <Coin amount={b.price} />
            </>
          )}
        </div>
        {owned ? (
          data.selected === i ? (
            <button className="primary" onClick={start}>
              <Play />
              Play Race
            </button>
          ) : (
            <button className="primary" onClick={() => select(i)}>
              Select Bike
            </button>
          )
        ) : (
          <button
            className="primary"
            disabled={data.coins < b.price}
            onClick={() => buy(i)}
          >
            Unlock Bike
          </button>
        )}
      </aside>
      <div className="paging">
        <button title="Previous bike" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        {bikes.map((b, j) => (
          <button
            key={j}
            aria-label={b.name}
            className={j === i ? "chosen" : ""}
            onClick={() => move(j - i)}
          >
            0{j + 1}
          </button>
        ))}
        <button title="Next bike" onClick={() => move(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="zoom">
        <button
          title="Zoom in"
          onClick={() => (orbit.zoom = Math.min(1.48, orbit.zoom + 0.1))}
        >
          <Plus />
        </button>
        <button
          title="Zoom out"
          onClick={() => (orbit.zoom = Math.max(0.76, orbit.zoom - 0.1))}
        >
          <Minus />
        </button>
      </div>
    </div>
  );
}
const controls = [
  ["W   /   ↑", "Accelerate"],
  ["S   /   ↓", "Brake"],
  ["A D   /   ← →", "Steer"],
  ["SPACE", "Hard brake"],
  ["SHIFT", "Nitro"],
  ["F + A / D", "Drift above 22 km/h"],
  ["U", "Wheelie + speed boost"],
  ["Q   /   E", "Swing bat left / right"],
  ["M", "Switch mirror · Rear / Left / Right"],
  ["Z   /   X", "Kick left / right"],
  ["C / V", "Camera / hold for front view"],
  ["R", "Recover"],
  ["H", "Horn"],
  [",   /   .", "Shift down / up"],
  ["ESC", "Pause / resume"],
];
function Help() {
  return (
    <>
      <h1>How to Play</h1>
      <p>
        Beat 11 rivals across 12 km. Stay left to follow traffic. Pass cleanly
        and collect blue crystals to recharge nitro. Steer into mountain bends
        to counter drift.
      </p>
      <div className="grid">
        {controls.map(([a, b]) => (
          <div key={a}>
            <kbd>{a}</kbd>
            {b}
          </div>
        ))}
      </div>
      <p>
        Strike when a rival is alongside you. Kicks reach farther and take
        longer to recover. Collisions, hits and dangerous riding attract police.
        Escape or take a brief slowdown. Your third wreck ends the race.
      </p>
      <p>
        On touchscreens, hold multiple buttons at once. Set difficulty, manual
        gears and tilt steering in Settings.
      </p>
    </>
  );
}
function Stats() {
  const { data: d } = useStore();
  return (
    <>
      <h1>Player Statistics</h1>
      <div className="grid">
        {[
          ["Races", d.races],
          ["Wins", d.wins],
          ["Top speed", Math.round(d.top) + " KM/H"],
          ["Best full sprint", d.best ? time(d.best) : "—"],
          ["Bikes owned", d.owned.length + " / 4"],
          ["Coins", fmt(d.coins)],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <Saves />
      <h3>Race history</h3>
      {!d.history.length ? (
        <p>Complete your first race to record a time.</p>
      ) : (
        d.history.map((r) => (
          <div key={r.id} className="entry">
            <span>
              {!r.rank ? "DNF" : r.event?.mode === "solo" ? "TT" : "#" + r.rank}
            </span>
            <span>
              {bikes[r.bike].name} ·{" "}
              {r.event?.mode === "career"
                ? "Stage " + (r.event.route + 1)
                : r.event?.mode === "solo"
                  ? "Trial"
                  : r.event?.mode === "online"
                    ? "Multiplayer"
                    : "Sprint"}
            </span>
            <span>{time(r.time)}</span>
            <Coin amount={r.earned} />
          </div>
        ))
      )}
    </>
  );
}
function Preferences() {
  const {
      data: { settings: s },
      race,
    } = useStore(),
    [tab, change] = useState(0),
    [confirm, ask] = useState(false),
    [tiltError, warn] = useState(false);
  const choice = (key: keyof Prefs, name: string, items: string[]) => (
    <label>
      {name}
      <span>
        {items.map((v, i) => (
          <button
            aria-label={v}
            key={v}
            className={s[key] === i ? "chosen" : ""}
            onClick={() => configure({ [key]: i })}
          >
            {v}
          </button>
        ))}
      </span>
    </label>
  );
  const toggle = (key: keyof Prefs, name: string) => (
    <label>
      {name}
      <button
        role="switch"
        aria-checked={!!s[key]}
        className={s[key] ? "chosen" : ""}
        onClick={async () => {
          if (key === "tilt" && !s.tilt) {
            const request = (window.DeviceOrientationEvent as any)
              ?.requestPermission;
            if (
              !window.DeviceOrientationEvent ||
              (request &&
                (await request.call(DeviceOrientationEvent)) !== "granted")
            ) {
              warn(true);
              return;
            }
          }
          configure({ [key]: !s[key] });
          if (race && key === "manual") race.manual = !s.manual;
        }}
      >
        {s[key] ? "On" : "Off"}
      </button>
    </label>
  );
  const range = (key: keyof Prefs, name: string, min = 0, max = 100) => (
    <label>
      {name}
      <span>
        <input
          aria-label={name}
          type="range"
          min={min}
          max={max}
          value={Number(s[key])}
          onChange={(e) => configure({ [key]: +e.target.value })}
        />
        {s[key]}%
      </span>
    </label>
  );
  return (
    <>
      <h1>Settings</h1>
      <div className="tabs">
        {["Gameplay", "Graphics", "Audio", "Controls"].map((x, i) => (
          <button
            key={i}
            className={i === tab ? "chosen" : ""}
            onClick={() => change(i)}
          >
            {x}
          </button>
        ))}
      </div>
      {!tab && (
        <>
          {choice("difficulty", "Difficulty · next race", difficulties)}
          {toggle("manual", "Manual gears")}
          {toggle("shake", "Camera shake")}
          {toggle("speedFx", "Speed effects")}
          {!race && (
            <div className="reset">
              {!confirm ? (
                <button onClick={() => ask(true)}>Reset progress</button>
              ) : (
                <>
                  Erase all progress and settings?
                  <button onClick={() => ask(false)}>Cancel</button>
                  <button onClick={reset}>Erase</button>
                </>
              )}
            </div>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          {choice("quality", "Preset", qualities)}
          {choice("weather", "Weather", weatherNames)}
          {range("resolution", "Resolution scale", 50, 150)}
          {toggle("adaptive", "Adaptive scenery scheduling")}
          {toggle("fps", "Show FPS")}
        </>
      )}
      {tab === 2 && (
        <>
          {toggle("mute", "Mute all")}
          {range("master", "Master")}
          {range("music", "Music")}
          {range("engine", "Engine")}
          {range("effects", "Sound effects")}
        </>
      )}
      {tab === 3 && (
        <>
          {toggle("touch", "Always show touch controls")}
          {toggle("tilt", "Tilt steering")}
          {tiltError && <p>Motion permission unavailable.</p>}
          {range("size", "Button size", 60, 150)}
          {range("opacity", "Button opacity", 20, 100)}
        </>
      )}
    </>
  );
}
function BatIcon() {
  return (
    <svg
      aria-hidden="true"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="M3 18l1.1 1.1L10 12l6.6-9a3.2 3.2 0 0 1 4.5 4.5L12 14l-7 6 1 1-1.6 1.6-3-3z" />
    </svg>
  );
}
function Touch() {
  const {
    race: r,
    data: { settings: s },
  } = useStore();
  if (!r) return null;
  const touch = s.touch || navigator.maxTouchPoints > 0;
  function btn(key: string, title: string, icon: React.ReactNode) {
    return (
      <button
        key={key}
        aria-label={title}
        data-key={key}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          inputs.set(e.pointerId, key);
          r!.press(key);
        }}
        onLostPointerCapture={(e) => {
          inputs.delete(e.pointerId);
          if (![...inputs.values()].includes(key)) r!.keys.delete(key);
        }}
      >
        {icon}
      </button>
    );
  }
  return (
    <>
      <button
        className="mirrorSwitch"
        aria-label="Switch mirror"
        title="Change mirror (M)"
        onClick={() => r.press("m")}
      >
        <span>Rear · M</span>
      </button>
      <div className={"stunts" + (touch ? " mobileMoves" : "")}>
        {btn("f", "Drift", "Drift · F")}
        {btn("u", "Wheelie", "Wheelie · U")}
      </div>
      {touch && (
        <div
          className="touch"
          style={
            { "--sz": s.size / 100, opacity: s.opacity / 100 } as CSSProperties
          }
        >
          <div>
            {btn("q", "Swing bat left", <BatIcon />)}
            {btn("z", "Left kick", <Footprints />)}
            {btn("a", "Left", <ChevronLeft />)}
            {btn("d", "Right", <ChevronRight />)}
          </div>
          <div>
            {btn("x", "Right kick", <Footprints />)}
            {btn("e", "Swing bat right", <BatIcon />)}
            {btn("s", "Brake", "BRK")}
            {btn("w", "Throttle", "GAS")}
            {btn("shift", "Nitro", <Zap />)}
          </div>
          <section>
            {btn("c", "Camera", <Camera />)}
            {btn("r", "Recover", <RotateCcw />)}
            {s.manual && (
              <>
                {btn(",", "Downshift", "−")}
                {btn(".", "Upshift", "+")}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
function Summary() {
  const r = state().race!.result!;
  const id = r.event?.route ?? 4,
    career = r.event?.mode === "career",
    solo = r.event?.mode === "solo",
    n = stars(r);
  return (
    <>
      <small>
        INDIAN HIGHWAY &nbsp; / &nbsp;{" "}
        {id === 4 ? "Mountain Pass" : sections[id]}
      </small>
      <h1>
        {!r.rank
          ? "Did not finish"
          : solo
            ? r.time <= targetTime(id, r.bike)
              ? "Target beaten"
              : "Trial complete"
            : "Finish  #" + r.rank}
      </h1>
      {career && (
        <h4>
          {"★".repeat(n) + "☆".repeat(3 - n)} &nbsp;
          {n
            ? stages[id].name +
              " · Cleared" +
              (r.stageBonus ? " +" + r.stageBonus : "")
            : "Finish in the top " + stages[id].goal + " to clear"}
        </h4>
      )}
      {r.rank > 0 && (!r.previous || r.previous > r.time) && (
        <h4>★ New personal record</h4>
      )}
      <div className="grid">
        {[
          ["Time", time(r.time)],
          ["Previous best", r.previous ? time(r.previous) : "—"],
          ["Top speed", fmt(r.top) + " KM/H"],
          ["Average speed", fmt(r.avg) + " KM/H"],
          ["Clean overtakes", r.passes],
          ["Hits", r.hits],
          ["Crashes", r.crashes],
          ["Coins earned", <Coin amount={r.earned} />],
        ].map(([k, v]) => (
          <div key={String(k)}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {r.event?.mode === "online" && (
        <section>
          <Rematch />
          <h3>Room results</h3>
          {state().race!.standings.map((p, i) => (
            <div className="mp-rider" key={i}>
              <b>{p.rank ? "#" + p.rank : "DNF"}</b>
              <span>{p.name}</span>
              <span>{p.rank ? time(p.time) : "—"}</span>
            </div>
          ))}
        </section>
      )}
      <div className="actions">
        <button
          className="primary"
          onClick={
            r.event?.mode === "online"
              ? () => {
                  leaveRoom();
                  go("online");
                }
              : start
          }
        >
          {r.event?.mode === "online" ? "New room" : "Race Again"}
        </button>
        {career ? (
          <button onClick={() => go("career")}>Career tour</button>
        ) : (
          <button onClick={() => go("garage")}>Garage</button>
        )}
        <button onClick={() => go("menu")}>Main Menu</button>
      </div>
    </>
  );
}
class GraphicsBoundary extends Component<{ children: React.ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    set({
      ready: false,
      error:
        "Could not start the 3D renderer. Enable graphics acceleration in Chrome or Edge and reload. " +
        error.message,
    });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function App() {
  const { page, ready, progress, error, data, saveError, preparingRace, race } =
    useStore();
  const waiting = preparingRace && (page === "garage" || !!race);
  return (
    <>
      <div id="scene">
        <GraphicsBoundary>
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </GraphicsBoundary>
      </div>
      {!ready || waiting || error ? (
        <div id="load">
          <Logo />
          {error ? (
            <>
              <p style={{ maxWidth: "70vw" }}>{error}</p>
              <button className="primary" onClick={() => location.reload()}>
                Reload
              </button>
            </>
          ) : (
            <>
              <progress value={progress} max={100} />
              <small>
                {progress === 0
                  ? "Starting 3D engine…"
                  : progress === 100
                    ? "Preparing the grid…"
                    : "Loading · " + progress + "%"}
              </small>
            </>
          )}
        </div>
      ) : (
        <div
          className={"ui " + page}
          key={page}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button")) effect("click");
          }}
        >
          {page !== "race" && page !== "pause" && page !== "result" && <Top />}
          {page === "online" ? (
            <Online />
          ) : page === "menu" ? (
            <Menu />
          ) : page === "career" || page === "quick" ? (
            <Events career={page === "career"} />
          ) : page === "garage" ? (
            <Garage />
          ) : page === "race" ? (
            <>
              {race?.celebration ? (
                <div className="celebration">
                  <strong>#{race.celebration.rank} &nbsp; Finish</strong>
                  <span role="status">
                    {race.celebration.remaining
                      ? "Still racing · " + race.celebration.remaining
                      : "All riders accounted for"}
                  </span>
                </div>
              ) : (
                <canvas id="hud" />
              )}
              {race?.celebration ? null : state().race?.demo ? (
                <div className="demoBar">
                  <b>SHOWCASE &nbsp; / &nbsp; VELOCE V12</b>
                  <button onClick={back}>
                    Exit Demo <ArrowRight />
                  </button>
                </div>
              ) : (
                <>
                  <div className="raceTools">
                    <button
                      title={data.settings.mute ? "Unmute" : "Mute"}
                      onClick={() => configure({ mute: !data.settings.mute })}
                    >
                      {data.settings.mute ? <VolumeX /> : <Volume2 />}
                    </button>
                    <button
                      title="Switch camera"
                      onClick={() => {
                        const r = state().race!;
                        r.camera = (r.camera + 1) % 5;
                      }}
                    >
                      <Camera />
                    </button>
                    <button title="Pause" onClick={back}>
                      <Pause />
                    </button>
                  </div>
                  <Touch />
                </>
              )}
            </>
          ) : (
            <article className={page === "pause" ? "narrow" : ""}>
              {page === "help" ? (
                <Help />
              ) : page === "stats" ? (
                <Stats />
              ) : page === "settings" ? (
                <Preferences />
              ) : page === "result" ? (
                <Summary />
              ) : (
                <>
                  <h1>
                    {race?.networkFrame ? "Race continues online" : "Paused"}
                  </h1>
                  <nav>
                    <button className="primary" onClick={back}>
                      <Play />
                      Resume
                    </button>
                    {!race?.networkFrame && (
                      <button onClick={start}>
                        <RotateCcw />
                        Restart
                      </button>
                    )}
                    <button onClick={() => go("settings")}>
                      <Settings />
                      Settings
                    </button>
                    <button onClick={() => go("help")}>
                      <CircleHelp />
                      How to Play
                    </button>
                    <button onClick={() => go("menu")}>
                      <Home />
                      Main Menu
                    </button>
                  </nav>
                </>
              )}
            </article>
          )}
        </div>
      )}
      {data.settings.fps && <div id="fps" />}
      {saveError && (
        <div id="warning">Storage unavailable · progress is temporary</div>
      )}
      <div id="rotate">Rotate your phone to landscape</div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.DEV && location.search.includes("qa=1"))
  (window as any).qa = { state, set, start, configure };
