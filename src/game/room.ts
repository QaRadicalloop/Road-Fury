import { savedLook, type Look } from "./look";
import { sendRoster, rosterReader } from "./roster";
import { routes } from "./tour";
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

const joinWindow = 22000;
const prefix = "rf3d-v2-";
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
export function connectRoom(
  name: string,
  bike: number,
  code = "",
  route = 0,
  look = savedLook(),
) {
  leaveRoom();
  if (!state().data.owned.includes(bike) || state().preparingRace) return;
  if (code && !codeOK(code)) {
    update({ notice: "Enter the eight characters from the host." });
    return;
  }
  active = new Session(name, bike, code, false, look);
  if (!code && Number.isInteger(route) && routes[route]) update({ route });
  void active.connect();
}
export function voteRematch(accept: boolean) {
  if (room().status !== "rematch") return;
  if (!accept) {
    leaveRoom("You declined the rematch.");
    return;
  }
  active?.accept(room().id);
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
  constructor(
    name: string,
    bike: number,
    code: string,
    readonly retry = false,
    look: Look = savedLook(),
  ) {
    const host = !code;
    const id = prefix + (host ? randomCode() : crypto.randomUUID());
    this.me = {
      id,
      name: name.trim() || "Rider",
      bike,
      look,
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
    if (this.server?.open && room().status === "rematch") {
      this.server.send({ type: "decline" });
      window.setTimeout(() => this.peer?.destroy(), 450);
    } else if (this.links.size) {
      // Give the ordered channel time to deliver the notice before teardown.
      this.send({ type: "host-left" }, true);
      window.setTimeout(() => this.peer?.destroy(), 300);
    } else this.peer?.destroy();
  }
  fail(s: string) {
    if (active !== this) return;
    leaveRoom(s);
    if (state().page !== "result" && !state().race?.result) go("online");
  }
  retryJoin(reason: string) {
    if (active !== this) return;
    if (room().host || room().status !== "connecting" || this.retry) {
      this.fail(reason);
      return;
    }
    // Fresh peer and ICE state. Ignore late events from the previous attempt.
    const code = room().code;
    active = undefined;
    this.close();
    active = new Session(this.me.name, this.me.bike, code, true, this.me.look);
    void active.connect();
  }
  progress(step: string) {
    update({ notice: (this.retry ? "Retry 2/2 · " : "") + step });
  }
  async connect() {
    this.progress("Contacting matchmaking…");
    this.timeout = window.setTimeout(
      () =>
        this.retryJoin(
          "Matchmaking did not respond. Check your internet connection and try again.",
        ),
      15000,
    );
    try {
      const { Peer, util } = await import("peerjs");
      const iceServers: RTCIceServer[] = [
        ...util.defaultConfig.iceServers,
        { urls: "stun:stun1.l.google.com:19302" },
      ];
      for (const server of util.defaultConfig.iceServers) {
        if (Array.isArray(server.urls)) {
          const tcp = server.urls
            .filter((url) => /^turn:[^?]+$/.test(url))
            .map((url) => url + "?transport=tcp");
          if (tcp.length) iceServers.push({ ...server, urls: tcp });
        }
      }
      // Optional deployment-owned HTTPS endpoint issuing temporary TURN credentials.
      const url = import.meta.env.VITE_TURN_ENDPOINT;
      if (url?.startsWith("https://")) {
        try {
          const response = await fetch(url, {
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          });
          if (response.ok) {
            const servers = await response.json();
            if (Array.isArray(servers)) {
              for (const s of servers) {
                const urls = [s?.urls]
                  .flat()
                  .filter(
                    (u) => typeof u === "string" && /^turns?:[^\s]+$/.test(u),
                  );
                if (
                  urls.length &&
                  typeof s.username === "string" &&
                  typeof s.credential === "string"
                )
                  iceServers.push({
                    urls,
                    username: s.username,
                    credential: s.credential,
                  });
              }
            }
          }
        } catch {
          /* Direct connections still work without the optional relay. */
        }
      }
      if (active !== this) return;
      const peer = (this.peer = new Peer(this.me.id, {
        secure: true,
        config: { iceServers, iceCandidatePoolSize: 1 },
      }));
      peer.on("error", (e) => {
        if (active !== this) return;
        if (e.type === "unavailable-id" && room().host) {
          connectRoom(this.me.name, this.me.bike, "", room().route);
          return;
        }
        if (e.type === "peer-unavailable" && !room().host) {
          this.fail(
            "Room unavailable. Check the code and ask the host to stay online.",
          );
          return;
        }
        if (room().status === "connecting")
          this.retryJoin(
            "Unable to connect to matchmaking. Check your network and try again.",
          );
      });
      peer.on("disconnected", () => {
        if (active === this && !this.view)
          this.retryJoin(
            "Matchmaking disconnected. Reopen the room to try again.",
          );
      });
      peer.on("open", () => {
        if (active !== this) return;
        if (room().host) {
          clearTimeout(this.timeout);
          update({ status: "lobby", players: [this.me], notice: "" });
        } else {
          clearTimeout(this.timeout);
          this.progress("Looking for the host…");
          const conn = peer.connect(prefix + room().code, {
            reliable: true,
            serialization: "json",
            metadata: { callback: this.callback },
          });
          this.watchHost(conn);
          this.timeout = window.setTimeout(() => {
            this.retryJoin(
              this.server?.open
                ? "The host did not confirm your place. Ask them to reopen the lobby."
                : this.answered || conn.peerConnection?.remoteDescription
                  ? "No WebRTC route in either direction. Try switching one device from Wi-Fi to mobile data, then reconnect."
                  : "No answer from the host. Ask them to keep the lobby open and share a fresh code.",
            );
          }, joinWindow);
        }
      });
      peer.on("connection", (conn) => {
        if (active !== this) return conn.close();
        if (room().host) {
          this.watchGuest(conn, true);
        } else if (
          room().status === "connecting" &&
          !this.server &&
          conn.peer === prefix + room().code &&
          conn.metadata?.reply === this.callback
        ) {
          this.answered = true;
          this.progress("Host found. Trying a connection from the host…");
          this.watchHost(conn);
        } else conn.close();
      });
    } catch {
      this.fail("WebRTC is unavailable. Try Chrome or Edge over HTTPS.");
    }
  }
  // Bind a host-initiated return offer to this specific join attempt.
  readonly callback = crypto.randomUUID();
  answered = false;
  watchHost(conn: DataConnection) {
    conn.on("iceStateChanged", (state) => {
      if (active !== this || this.server || state !== "checking") return;
      this.answered = true;
      this.progress("Host found. Checking network routes…");
    });
    conn.on("open", () => {
      if (active !== this || this.server) return conn.close();
      // Only the first usable channel may join or deliver game state.
      this.server = conn;
      this.progress("Connected. Waiting for the host to confirm…");
      sendRoster(conn, { type: "join", player: this.me });
    });
    conn.on(
      "data",
      rosterReader((data) => {
        if (active === this && this.server === conn) this.fromHost(data);
      }),
    );
    const lost = () => {
      if (active !== this || this.server !== conn) return;
      this.retryJoin("The host closed the room or disconnected.");
    };
    conn.on("close", lost);
    conn.on("error", lost);
  }
  watchGuest(conn: DataConnection, incoming: boolean) {
    const id = conn.peer;
    const token = conn.metadata?.callback;
    // A new offer in the opposite direction gathers a second set of ICE
    // candidates. Keep the original alive until a channel actually wins.
    const callbackTimer =
      incoming &&
      typeof token === "string" &&
      /^[a-f0-9-]{36}$/.test(token) &&
      /^rf3d-v2-[a-f0-9-]{36}$/.test(id)
        ? window.setTimeout(() => {
            if (
              active !== this ||
              !this.peer?.open ||
              conn.open ||
              room().status !== "lobby" ||
              this.links.has(id)
            )
              return;
            const reverse = this.peer.connect(id, {
              reliable: true,
              serialization: "json",
              metadata: { reply: token },
            });
            if (reverse) this.watchGuest(reverse, false);
          }, 4000)
        : undefined;
    conn.on("open", () => clearTimeout(callbackTimer));
    const deadline = window.setTimeout(() => {
      if (this.links.get(id) !== conn) conn.close();
    }, joinWindow + 5000);
    conn.on(
      "data",
      rosterReader((data: any) => {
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
                look: data.player.look,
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
        if (data.type === "decline" && status === "rematch") {
          drop();
          conn.close();
          return;
        }
        if (data.type === "rematch") this.accept(id);
        if (data.type === "loaded" && this.board) this.loaded.add(id);
        if (data.type === "input" && this.running && index > 0)
          this.board?.control(index, data);
      }),
    );
    const drop = () => {
      clearTimeout(deadline);
      if (active !== this || this.links.get(id) !== conn) return;
      this.links.delete(id);
      const { players } = room();
      if (this.board) {
        this.loaded.add(id);
        this.board.drop(players.findIndex((o) => o.id === id));
        if (!this.links.size && !this.board.done)
          this.fail("All other riders left the race.");
      } else {
        update({ players: players.filter((o) => o.id !== id) });
        this.publish();
        this.checkVotes();
      }
    };
    conn.on("close", drop);
    conn.on("error", drop);
  }
  send(data: unknown, final = false) {
    this.links.forEach((c) => {
      if (c.open && (final || c.dataChannel.bufferedAmount < 64000))
        c.send(data);
    });
  }
  publish() {
    const { players, route } = room();
    this.links.forEach((c) => {
      if (c.open)
        sendRoster(c, {
          type: "lobby",
          players,
          route,
          rematch: room().status === "rematch",
        });
    });
  }
  accept(id: string) {
    if (room().status !== "rematch") return;
    if (!room().host) {
      this.server?.send({ type: "rematch" });
      return;
    }
    update({
      players: room().players.map((p) =>
        p.id === id ? { ...p, ready: true } : p,
      ),
    });
    this.publish();
    this.checkVotes();
  }
  checkVotes() {
    if (room().status === "rematch" && room().host) this.begin();
  }
  choose(route: number) {
    if (
      !room().host ||
      room().status !== "lobby" ||
      !Number.isInteger(route) ||
      !routes[route]
    )
      return;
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
    if (data.type === "host-left") {
      this.fail("The host closed the room.");
      return;
    }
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
      !!routes[data.route] &&
      !!data.rematch === (room().status === "rematch")
    ) {
      clearTimeout(this.timeout);
      update({
        players: data.players,
        route: data.route,
        status: data.rematch ? "rematch" : "lobby",
        notice: "",
      });
    }
    if (
      data.type === "start" &&
      !this.view &&
      ["lobby", "rematch"].includes(room().status) &&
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
      !["lobby", "rematch"].includes(status) ||
      players.length < 2 ||
      !players.every((p) => p.ready)
    )
      return;
    this.board = new Match(players, route);
    this.send({ type: "start" }, true);
    this.prepare();
  }
  prepare() {
    const { players, route } = room();
    this.loaded.clear();
    this.presses = [];
    this.running = false;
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
      if (["q", "e", "z", "x", "u", "r", "h", ",", "."].includes(k))
        this.presses.push(k);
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
        if (active !== this || this.view !== view) return;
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
        const data = input(view.r, this.presses.slice(0, 6));
        if (!this.board) {
          if (now - this.last > 60000) this.fail("Lost contact with the host.");
          else if (
            this.server?.open &&
            this.server.dataChannel.bufferedAmount < 8192
          ) {
            this.server.send(data);
            this.presses.splice(0, 6);
          }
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
        this.presses.splice(0, 6);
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
    const before = v.r.celebration?.remaining;
    v.receive(snap);
    if (v.r.celebration && before !== v.r.celebration.remaining)
      set({ page: "race" });
    if (snap.done && v.r.result) {
      clearInterval(this.timer);
      const { players, host } = room();
      this.running = false;
      this.board = undefined;
      this.view = undefined;
      update({
        status: "rematch",
        players: players
          .filter((p) => !host || p.id === this.me.id || this.links.has(p.id))
          .map((p) => ({ ...p, ready: false })),
      });
      complete(v.r.result);
      if (host) this.publish();
    }
  }
}
