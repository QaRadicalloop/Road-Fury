import type { Peer, DataConnection } from "peerjs";
import { Derby, Horse } from "./race";
const prefix = "rf-turf-1-";
export const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
  ).join("");
export const clean = (text: string) =>
  text
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .slice(0, 14) || "Jockey";
export class Room {
  peer?: Peer;
  hostLink?: DataConnection;
  guests = new Map<DataConnection, number>();
  roster: string[];
  index = 0;
  race?: Derby;
  inputs = Array(6).fill(0);
  closed = false;
  lobby = false;
  last = performance.now();
  sent = 0;
  constructor(
    public name: string,
    public key: string,
    public host: boolean,
    public refresh: () => void,
    public error: (message: string) => void,
  ) {
    this.roster = [name];
  }
  close() {
    this.closed = true;
    this.peer?.destroy();
  }
  fail(msg: string) {
    if (this.closed || this.race?.done) return;
    this.close();
    this.error(msg);
  }
  async open() {
    try {
      const { Peer, util } = await import("peerjs");
      if (this.closed) return;
      const peer = (this.peer = new Peer(
        prefix + (this.host ? this.key : crypto.randomUUID()),
        {
          secure: true,
          config: {
            iceServers: [
              ...util.defaultConfig.iceServers,
              { urls: "stun:stun1.l.google.com:19302" },
            ],
            iceCandidatePoolSize: 1,
          },
        },
      ));
      peer.on("error", (e) => {
        if (this.closed || this.lobby) return;
        this.fail(
          e.type === "peer-unavailable"
            ? "Room unavailable. Check the six-character horse code."
            : "Could not reach PeerJS. Please retry.",
        );
      });
      peer.on("open", () => {
        if (this.closed) return;
        if (this.host) {
          this.lobby = true;
          this.refresh();
          return;
        }
        const c = peer.connect(prefix + this.key, {
          serialization: "json",
          reliable: true,
          metadata: { horse: true },
        });
        this.guest(c);
      });
      peer.on("connection", (c) => {
        if (this.closed) return c.close();
        if (this.host) {
          this.accept(c);
          if (c.metadata?.horse === true)
            setTimeout(() => {
              if (
                !this.closed &&
                peer.open &&
                !c.open &&
                !this.race &&
                c.peer.startsWith(prefix)
              )
                this.accept(
                  peer.connect(c.peer, {
                    serialization: "json",
                    reliable: true,
                    metadata: { returnRide: true },
                  }),
                );
            }, 4000);
        } else if (
          !this.hostLink &&
          c.peer === prefix + this.key &&
          c.metadata?.returnRide === true
        )
          this.guest(c);
        else c.close();
      });
      peer.on("disconnected", () => {
        if (!this.race)
          this.fail("Matchmaking disconnected. Please reopen the room.");
      });
    } catch {
      this.fail("WebRTC unavailable. Please try a current browser.");
    }
  }
  guest(c: DataConnection) {
    c.on("open", () => {
      if (this.hostLink || this.closed) return c.close();
      this.hostLink = c;
      c.send({ join: this.name });
    });
    c.on("data", (m: any) => {
      if (this.closed || c !== this.hostLink || !m) return;
      if (m.full) return this.fail("The race has started or the room is full.");
      if (
        !this.race &&
        Array.isArray(m.names) &&
        m.names.length <= 6 &&
        m.names.every((s: unknown) => typeof s === "string") &&
        Number.isInteger(m.slot) &&
        m.slot > 0 &&
        m.slot < m.names.length
      ) {
        this.index = m.slot;
        this.roster = m.names.map(clean);
        this.lobby = true;
        this.refresh();
      }
      if (
        this.lobby &&
        Array.isArray(m.pack) &&
        m.pack.length === 6 &&
        Number.isFinite(m.time) &&
        m.pack.every(
          (h: Horse) =>
            h && [h.s, h.lane, h.v, h.energy, h.finish].every(Number.isFinite),
        )
      ) {
        const start = !this.race;
        this.race ??= new Derby(this.roster);
        this.race.time = m.time;
        this.race.done = m.done === true;
        this.race.horses = m.pack.map((h: Horse, i: number) => ({
          ...this.race!.horses[i],
          s: h.s,
          lane: h.lane,
          v: h.v,
          energy: h.energy,
          finish: h.finish,
          out: !!h.out,
          rear: Number.isFinite(h.rear) ? h.rear : 0,
          stopping: !!h.stopping,
          sprint: !!h.sprint,
          draft: !!h.draft,
        }));
        this.last = performance.now();
        if (start || this.race.done) this.refresh();
      }
    });
    const lost = () => {
      if (c === this.hostLink) this.fail("Host left the racecourse.");
    };
    c.on("close", lost);
    c.on("error", lost);
  }
  accept(c: DataConnection) {
    const deadline = setTimeout(() => {
      if (!this.guests.has(c)) c.close();
    }, 30000);
    c.on("data", (m: any) => {
      if (this.closed || !m) return;
      const slot = this.guests.get(c);
      if (slot === undefined) {
        if (typeof m.join !== "string") return;
        if (this.race || this.roster.length === 6) {
          c.send({ full: true });
          return;
        }
        clearTimeout(deadline);
        this.guests.set(c, this.roster.push(clean(m.join)) - 1);
        this.publish();
      } else if (m.rear === true && this.race) this.inputs[slot] |= 16;
      else if (Number.isInteger(m.keys))
        this.inputs[slot] = (this.inputs[slot] & 16) | (m.keys & 15);
    });
    const lost = () => {
      clearTimeout(deadline);
      const n = this.guests.get(c);
      if (this.closed || n === undefined) return;
      this.guests.delete(c);
      if (this.race) {
        this.race.horses[n].out = !this.race.horses[n].finish;
        return;
      }
      this.roster.splice(n, 1);
      for (const [link, index] of this.guests)
        if (index > n) this.guests.set(link, index - 1);
      this.publish();
    };
    c.on("close", lost);
    c.on("error", lost);
  }
  publish() {
    for (const [link, slot] of this.guests)
      if (link.open) link.send({ names: this.roster, slot });
    this.refresh();
  }
  start() {
    if (this.host && this.guests.size && !this.race) {
      this.race = new Derby(this.roster);
      this.refresh();
    }
  }
  sync(now: number, keys: number) {
    if (this.closed) return;
    if (!this.lobby && now - this.last > 30000)
      return this.fail(
        "No connection. Keep the lobby open or try another network.",
      );
    if (!this.race) return;
    if (!this.host && !this.race.done && now - this.last > 16000)
      return this.fail("Lost contact with the host.");
    if (now - this.sent < 48 && !this.race.done) return;
    this.sent = now;
    if (this.host) {
      for (const [c] of this.guests)
        if (c.open && (c.dataChannel.bufferedAmount < 48000 || this.race.done))
          c.send({
            time: this.race.time,
            pack: this.race.horses,
            done: this.race.done,
          });
    } else if (
      this.hostLink?.open &&
      this.hostLink.dataChannel.bufferedAmount < 8192
    )
      this.hostLink.send({ keys });
  }
}
