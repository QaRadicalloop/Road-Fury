import type { Peer, DataConnection } from "peerjs";
import { create } from "zustand";
import { complete, go, set, state, useStore } from "./store";
import {
  Frame,
  Member,
  Match,
  input,
  raceView,
  validFrame,
  validMember,
  validRoster,
} from "./match";

const prefix = "rf3d-v1-";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const codeOK = (code: string) =>
  code.length === 8 && [...code].every((c) => alphabet.includes(c));
const randomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (n) => alphabet[n % 32],
  ).join("");
const blank = {
  status: "idle",
  code: "",
  id: "",
  host: false,
  players: [] as Member[],
  route: 0,
  notice: "",
};
export const useRoom = create(() => blank);
const update = useRoom.setState;
export const room = useRoom.getState;
let active: Session | undefined;
export function leaveRoom(notice = "") {
  const old = active;
  active = undefined;
  old?.close();
  update({ ...blank, notice });
}
export function connectRoom(name: string, bike: number, code = "") {
  leaveRoom();
  if (!state().data.owned.includes(bike) || state().preparingRace) return;
  if (code && !codeOK(code)) {
    update({ notice: "Enter the eight characters from the host." });
    return;
  }
  active = new Session(name, bike, code);
  void active.connect();
}
export function readyUp() {
  active?.ready();
}
export function startRoom() {
  active?.begin();
}
export function chooseRoute(route: number) {
  active?.choose(route);
}
export function invite() {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "room=" + room().code;
  return url.href;
}
export function openInvite() {
  const code = location.hash.slice(6).toUpperCase();
  if (location.hash.startsWith("#room=") && codeOK(code)) {
    update({ code });
    go("online");
    history.replaceState(null, "", location.pathname + location.search);
  }
}
useStore.subscribe(({ page }) => {
  if (active && (page === "menu" || page === "garage")) leaveRoom();
});
window.addEventListener("pagehide", () => leaveRoom());

class Session {
  peer?: Peer;
  links = new Map<string, DataConnection>();
  server?: DataConnection;
  timer = 0;
  timeout = 0;
  board?: Match;
  view?: ReturnType<typeof raceView>;
  loaded = new Set<string>();
  presses: string[] = [];
  me: Member;
  last = performance.now();
  running = false;
  constructor(name: string, bike: number, code: string) {
    const host = !code;
    const id = prefix + (host ? randomCode() : crypto.randomUUID());
    this.me = {
      id,
      name:
        name
          .trim()
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 14) || "Rider",
      bike,
      manual: state().data.settings.manual,
      ready: host,
    };
    update({
      status: "connecting",
      code: code || id.slice(prefix.length),
      id,
      host,
      route: 0,
      notice: "",
    });
  }
  close() {
    clearInterval(this.timer);
    clearTimeout(this.timeout);
    this.peer?.destroy();
  }
  fail(s: string) {
    if (active !== this || this.view?.r.result) return;
    leaveRoom(s);
    go("online");
  }
  async connect() {
    this.timeout = window.setTimeout(
      () =>
        this.fail(
          "Connection timed out. Check the code or try another network.",
        ),
      30000,
    );
    try {
      const { Peer } = await import("peerjs");
      if (active !== this) return;
      const peer = (this.peer = new Peer(this.me.id, { secure: true }));
      peer.on("error", (e) => {
        if (active !== this) return;
        if (e.type === "unavailable-id" && room().host) {
          connectRoom(this.me.name, this.me.bike);
          return;
        }
        if (e.type === "peer-unavailable" && !room().host) {
          this.fail(
            "Room unavailable. Check the code and ask the host to stay online.",
          );
          return;
        }
        if (room().status === "connecting")
          this.fail("Could not connect to matchmaking. Try again.");
      });
      peer.on("disconnected", () => {
        if (active === this && !this.view)
          this.fail("Matchmaking disconnected. Reopen the room to try again.");
      });
      peer.on("open", () => {
        if (active !== this) return;
        if (room().host) {
          clearTimeout(this.timeout);
          update({ status: "lobby", players: [this.me] });
        } else {
          const conn = (this.server = peer.connect(prefix + room().code, {
            reliable: true,
            serialization: "json",
          }));
          conn.on("open", () => conn.send({ type: "join", player: this.me }));
          conn.on("data", (data) => {
            if (active === this) this.fromHost(data);
          });
          conn.on("close", () =>
            this.fail("The host closed the room or disconnected."),
          );
          conn.on("error", () =>
            this.fail("Could not reach the host. Try another network."),
          );
        }
      });
      peer.on("connection", (conn) => {
        if (active !== this || !room().host) {
          conn.close();
          return;
        }
        const id = conn.peer;
        const deadline = window.setTimeout(() => {
          if (this.links.get(id) !== conn) conn.close();
        }, 12000);
        conn.on("data", (data: any) => {
          if (active !== this || !data) return;
          const { players, status } = room();
          if (this.links.get(id) !== conn) {
            if (
              data.type !== "join" ||
              !validMember(data.player) ||
              data.player.id !== id ||
              this.links.has(id)
            ) {
              conn.close();
              return;
            }
            if (status !== "lobby" || players.length >= 12) {
              conn.send({ type: "closed" });
              return;
            }
            clearTimeout(deadline);
            this.links.set(id, conn);
            update({
              players: [
                ...players,
                {
                  id,
                  bike: data.player.bike,
                  name: data.player.name,
                  ready: false,
                  manual: data.player.manual,
                },
              ],
            });
            this.publish();
            return;
          }
          const index = players.findIndex((o) => o.id === id);
          if (
            data.type === "ready" &&
            status === "lobby" &&
            typeof data.value === "boolean"
          ) {
            update({
              players: players.map((o) =>
                o.id === id ? { ...o, ready: data.value } : o,
              ),
            });
            this.publish();
          }
          if (data.type === "loaded" && this.board) this.loaded.add(id);
          if (data.type === "input" && this.running && index > 0)
            this.board?.control(index, data);
        });
        const drop = () => {
          clearTimeout(deadline);
          if (active !== this || this.links.get(id) !== conn) return;
          this.links.delete(id);
          const { players } = room();
          if (this.board) {
            this.loaded.add(id);
            this.board.drop(players.findIndex((o) => o.id === id));
            if (!this.links.size) this.fail("All other riders left the race.");
          } else {
            update({ players: players.filter((o) => o.id !== id) });
            this.publish();
          }
        };
        conn.on("close", drop);
        conn.on("error", drop);
      });
    } catch {
      this.fail("WebRTC is unavailable. Try Chrome or Edge over HTTPS.");
    }
  }
  send(data: unknown, final = false) {
    this.links.forEach((c) => {
      if (c.open && (final || c.dataChannel.bufferedAmount < 64000))
        c.send(data);
    });
  }
  publish() {
    const { players, route } = room();
    this.send({ type: "lobby", players, route });
  }
  choose(route: number) {
    if (!room().host || room().status !== "lobby") return;
    update({
      route,
      players: room().players.map((p) => ({
        ...p,
        ready: p.id === this.me.id,
      })),
    });
    this.publish();
  }
  ready() {
    const self = room().players.find((o) => o.id === this.me.id);
    if (self && this.server?.open)
      this.server.send({ type: "ready", value: !self.ready });
  }
  fromHost(data: any) {
    if (!data) return;
    if (data.type === "closed") {
      this.fail("Room full or already racing.");
      return;
    }
    if (
      data.type === "lobby" &&
      !this.view &&
      validRoster(data.players) &&
      data.players.some(
        (p: Member) => p.id === this.me.id && p.bike === this.me.bike,
      ) &&
      Number.isInteger(data.route) &&
      data.route >= 0 &&
      data.route <= 4
    ) {
      clearTimeout(this.timeout);
      update({ players: data.players, route: data.route, status: "lobby" });
    }
    if (
      data.type === "start" &&
      !this.view &&
      room().status === "lobby" &&
      room().players.length >= 2
    )
      this.prepare();
    if (
      data.type === "frame" &&
      this.view &&
      validFrame(data, room().players.length)
    ) {
      this.last = performance.now();
      this.receive(data);
    }
  }
  begin() {
    const { players, route, status, host } = room();
    if (
      !host ||
      status !== "lobby" ||
      players.length < 2 ||
      !players.every((p) => p.ready)
    )
      return;
    this.board = new Match(players, route);
    this.send({ type: "start" });
    this.prepare();
  }
  prepare() {
    const { players, route } = room();
    const me = players.findIndex((o) => o.id === this.me.id);
    const previous = state().data.history.reduce(
      (t, r) =>
        r.event?.mode === "online" && r.event.route === route && r.rank
          ? Math.min(t || Infinity, r.time)
          : t,
      0,
    );
    const view = (this.view = raceView(players, me, route, previous));
    view.r.transmit = (k) => {
      if (this.presses.length < 6) this.presses.push(k);
    };
    this.last = performance.now();
    update({ status: "racing" });
    if (this.board) {
      const grid = this.board.snapshot();
      this.send(grid);
      view.receive(grid);
    }
    set({ race: view.r, page: "race" });
    const frame = view.r.networkFrame!;
    let loaded = false;
    view.r.networkFrame = (dt) => {
      frame(dt);
      if (loaded) return;
      loaded = true;
      requestAnimationFrame(() => {
        if (active !== this) return;
        this.loaded.add(this.me.id);
        this.server?.send({ type: "loaded" });
      });
    };
    let clock = performance.now(),
      acc = 0;
    this.timer = window.setInterval(
      () => {
        if (active !== this) return;
        const now = performance.now();
        const data = input(view.r, this.presses.splice(0));
        if (!this.board) {
          if (now - this.last > 60000) this.fail("Lost contact with the host.");
          else if (
            this.server?.open &&
            this.server.dataChannel.bufferedAmount < 8192
          )
            this.server.send(data);
          return;
        }
        if (this.loaded.size < players.length) {
          clock = now;
          if (now - this.last > 50000)
            this.fail("A rider could not load the race in time.");
          return;
        }
        this.running = true;
        this.board.control(0, data);
        acc += Math.min(250, now - clock);
        clock = now;
        while (acc >= 1000 / 60 && !this.board.done) {
          this.board.tick();
          acc -= 1000 / 60;
        }
        const snap = this.board.snapshot();
        this.send(snap, snap.done);
        this.receive(snap);
      },
      this.board ? 50 : 33,
    );
  }
  receive(snap: Frame) {
    const v = this.view!;
    v.receive(snap);
    if (snap.done && v.r.result) {
      clearInterval(this.timer);
      complete(v.r.result);
      if (!this.board) {
        leaveRoom();
        return;
      }
      // Give the reliable data channel time to deliver the final standings.
      window.setTimeout(() => {
        if (active === this) leaveRoom();
      }, 1800);
    }
  }
}
