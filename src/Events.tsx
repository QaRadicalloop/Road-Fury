import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flag,
  LockKeyhole,
  MapPin,
} from "lucide-react";
import { bikes, difficulties, time } from "./game/config";
import { useStore, launch } from "./game/store";
import { stages, routes, targetTime, nextStage } from "./game/tour";
import { weatherNames } from "./game/weather";
import { profile } from "./game/tour";

function Dial({
  title,
  options,
  value,
  change,
}: {
  title: string;
  options: string[];
  value: number;
  change: (v: number) => void;
}) {
  const turn = (d: number) =>
    change((value + d + options.length) % options.length);
  return (
    <div className="dial">
      <button aria-label={"Previous " + title} onClick={() => turn(-1)}>
        <ChevronLeft />
      </button>
      <span>{title}</span>
      <button onClick={() => turn(1)} aria-label={"Next " + title}>
        {options[value]}
        <ChevronRight />
      </button>
    </div>
  );
}
function Course({ id }: { id: number }) {
  const path = profile(id);
  const line = path.map((p) => p.join(",")).join(" ");
  return (
    <svg aria-label="Route profile" viewBox="0 0 500 162" className="course">
      <polyline
        points={line}
        fill="none"
        stroke="#040f22"
        strokeWidth="15"
        strokeLinejoin="round"
      />
      <polyline
        points={line}
        fill="none"
        stroke="#ffb122"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {path.map(([x, y], i) =>
        i % 50 === 0 ? (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 200 ? 5 : 9}
            fill={i === 200 ? "#fff" : "#54efff"}
            stroke="#0e1726"
            strokeWidth={3}
          />
        ) : null,
      )}
    </svg>
  );
}
export function Events({ career }: { career: boolean }) {
  const { data } = useStore(),
    max = nextStage(data.stars);
  const [id, route] = useState(career ? max : 4),
    [difficulty, level] = useState(data.settings.difficulty),
    [weather, sky] = useState(data.settings.weather),
    [mode, solo] = useState(0),
    [bike, choose] = useState(data.owned.indexOf(data.selected));
  const event = stages[id],
    range = routes[id],
    ride = data.owned[bike];
  const begin = () =>
    launch(
      { route: id, weather, mode: career ? "career" : mode ? "solo" : "race" },
      difficulty,
      ride,
    );
  return (
    <section className="event">
      <div>
        <small>
          <Flag /> Indian Highway &nbsp; / &nbsp; Mountain Pass
        </small>
        <h1>{career ? "Career tour" : "Quick race"}</h1>
        {career ? (
          <div className="stages">
            {stages.map((s, k) => (
              <button
                key={k}
                className={id === k ? "active" : ""}
                disabled={k > max}
                onClick={() => route(k)}
              >
                <b>0{k + 1}</b>
                {s.name}
                <span>
                  {k > max ? (
                    <LockKeyhole />
                  ) : (
                    "★".repeat(data.stars[k]) + "☆".repeat(3 - data.stars[k])
                  )}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <Dial
              title="Route"
              options={routes.map((r) => r.name)}
              value={id}
              change={route}
            />
            <Dial
              title="Mode"
              options={["Sprint", "Time trial"]}
              value={mode}
              change={solo}
            />
            <Dial
              title="Weather"
              options={weatherNames}
              value={weather}
              change={sky}
            />
            <Dial
              title="Difficulty"
              options={difficulties}
              value={difficulty}
              change={level}
            />
          </>
        )}
        {data.owned.length > 1 ? (
          <Dial
            title="Bike"
            options={data.owned.map((i) => bikes[i].name)}
            value={bike}
            change={choose}
          />
        ) : (
          <div className="rideName">
            Current bike <b>{bikes[ride].name}</b>
          </div>
        )}
      </div>
      <div>
        <small>
          <MapPin /> {career ? "Stage 0" + (id + 1) + "  /  " : ""}
          {range.name}
        </small>
        <h1>{career ? event.name : id === 4 ? "Mountain Pass" : range.name}</h1>
        <Course id={id} />
        <div className="details">
          <span>
            Distance<b>{(range.to - range.from) / 1000} km</b>
          </span>
          <span>
            Weather<b>{weatherNames[career ? event.weather : weather]}</b>
          </span>
          <span>
            Goal
            <b>
              {career
                ? "Top " + event.goal
                : mode
                  ? time(targetTime(id, ride))
                  : "Finish first"}
            </b>
          </span>
        </div>
        <p>
          {career
            ? "★★ Win   ·   ★★★ Win in " +
              time(targetTime(id, ride)) +
              " or less"
            : mode
              ? "Solo run with traffic. Beat the target time. No prize coins."
              : "11 rivals  /  Combat  /  Nitro  /  Traffic"}
        </p>
        <div className="launch">
          <button className="primary" onClick={begin}>
            Start Race <ArrowRight />
          </button>
          {career && (
            <span>
              {data.stars[id]
                ? "Stage cleared"
                : "First clear +" + event.prize + " coins"}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
