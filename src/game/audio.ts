import { forecast } from "./weather";
import { state } from "./store";
let ctx: AudioContext,
  master: GainNode,
  engine: GainNode,
  music: GainNode,
  fx: GainNode,
  rain: GainNode,
  wind: GainNode,
  noise: AudioBuffer,
  siren: OscillatorNode,
  police: GainNode;
const pistons: OscillatorNode[] = [];
let beat = 0,
  next = 0;
export async function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    function bus(out: AudioNode) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(out);
      return g;
    }
    master = bus(ctx.destination);
    music = bus(master);
    engine = bus(master);
    fx = bus(master);
    wind = bus(fx);
    police = bus(fx);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    let air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    let lp = ctx.createBiquadFilter();
    lp.frequency.value = 640;
    air.connect(lp).connect(wind);
    rain = bus(fx);
    const hiss = ctx.createBiquadFilter();
    hiss.type = "highpass";
    hiss.frequency.value = 1800;
    air.connect(hiss).connect(rain);
    air.start();
    for (let i = 0; i < 3; i++) {
      let o = ctx.createOscillator();
      o.type = i === 1 ? "sawtooth" : "triangle";
      let filter = ctx.createBiquadFilter();
      filter.frequency.value = 520 + i * 153;
      o.connect(filter).connect(engine);
      o.start();
      pistons.push(o);
    }
    siren = ctx.createOscillator();
    siren.connect(police);
    siren.start();
  }
  if (ctx.state === "suspended") await ctx.resume();
}
function sound(
  f: number,
  d: number,
  vol: number,
  out: GainNode,
  wave: OscillatorType | "noise" = "sine",
  end = f,
  x = 0,
  delay = 0,
) {
  let t = ctx.currentTime + delay,
    g = ctx.createGain(),
    pan = ctx.createStereoPanner();
  pan.pan.value = Math.tanh(x / 4);
  let src: AudioBufferSourceNode | OscillatorNode;
  if (wave === "noise") {
    src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = f / 600;
  } else {
    src = ctx.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(f, t);
    src.frequency.exponentialRampToValueAtTime(end, t + d);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(g).connect(pan).connect(out);
  src.start(t);
  src.stop(t + d + 0.01);
}
export function effect(k: string, x = 0) {
  if (!ctx) return;
  if (k === "win" || k === "lose") {
    (k === "win" ? [330, 415, 494, 660] : [330, 277, 220, 165]).forEach(
      (n, i) => sound(n, 0.61, 0.25, fx, "triangle", n, 0, i * 0.14),
    );
  } else if (k === "crash" || k === "kick" || k === "punch") {
    sound(k === "kick" ? 116 : 196, 0.28, 0.66, fx, "triangle", 32);
    sound(442, k === "crash" ? 0.48 : 0.19, 0.39, fx, "noise");
  } else if (k === "horn") {
    for (let f of [369, 462]) sound(f, 0.39, 0.12, fx, "sawtooth", f, x);
  } else if (k === "shift") sound(95, 0.106, 0.22, fx, "noise");
  else sound(k === "go" ? 970 : 623, 0.22, 0.24, fx);
}
const targets = new WeakMap<AudioParam, number>();
function target(param: AudioParam, value: number, t: number, tau: number) {
  if (targets.get(param) === value) return;
  targets.set(param, value);
  param.setTargetAtTime(value, t, tau);
}
export function mix() {
  if (!ctx) return;
  const {
      page,
      race: r,
      data: { settings: s },
    } = state(),
    t = ctx.currentTime,
    active = r && !r.celebration && page === "race";
  const gain = (b: GainNode, n: number) => target(b.gain, n, t, 0.042);
  gain(master, s.mute ? 0 : s.master * 0.009);
  gain(fx, s.effects * 0.009);
  gain(music, s.music * 0.006);
  gain(engine, active ? s.engine * 0.00145 : 0);
  gain(wind, active ? r.player.v * 0.005 + (r.player.boost ? 0.38 : 0) : 0);
  gain(
    rain,
    active
      ? forecast(r.event.weather ?? s.weather, r.player.s, r.elapsed).rain *
          0.095
      : 0,
  );
  gain(police, active && r.wanted ? 0.11 : 0);
  if (active && r.wanted) siren.frequency.value = 847 + Math.sin(t * 8) * 269;
  if (active) {
    pistons.forEach((o, i) =>
      target(
        o.frequency,
        (32 + r.rpm * [82, 145, 202, 252][r.bike]) *
          [1, 2.014, 3 + r.bike * 0.25][i],
        t,
        0.041,
      ),
    );
    if ((r.player.braking || Math.abs(r.player.slide) > 0.2) && r.player.v > 7)
      sound(921, 0.081, 0.019, fx, "triangle", 717);
  }
  if (t > next) {
    const n = [55, 55, 65.41, 49][Math.floor(beat / 8) % 4],
      pace = active ? 0.113 : 0.165;
    sound(n * (beat % 3 ? 1 : 2), pace * 2, 0.28, music, "triangle");
    if (beat % 4 === 0) sound(138, 0.21, 0.58, music, "sine", 30);
    if (beat % 8 === 4) sound(317, 0.153, 0.137, music, "noise");
    if (beat % 2) sound(1600, 0.05, 0.044, music, "noise");
    if (beat % 4 === 2)
      sound(
        n * [4, 6, 8, 9][Math.floor(beat / 4) % 4],
        0.48,
        0.065,
        music,
        "sine",
      );
    next = t + pace;
    beat++;
  }
}
