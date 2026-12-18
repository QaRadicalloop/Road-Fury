import type { DataConnection } from "peerjs";
// PeerJS JSON mode rejects messages at its single-packet threshold. Only
// join and roster messages carry names. Split these on the ordered channel.
export function sendRoster(c: Pick<DataConnection, "send">, message: unknown) {
  const json = JSON.stringify(message);
  if (json.length < 3500) {
    c.send(message);
    return;
  }
  for (let i = 0; i < json.length; i += 2048) {
    c.send({
      type: "rosterPart",
      text: json.slice(i, i + 2048),
      last: i + 2048 >= json.length,
    });
  }
}
export function rosterReader(receive: (message: any) => void) {
  let parts: string[] = [];
  return (data: any) => {
    if (data?.type !== "rosterPart") {
      parts = [];
      receive(data);
      return;
    }
    if (
      typeof data.text !== "string" ||
      !data.text.length ||
      data.text.length > 2048 ||
      typeof data.last !== "boolean"
    ) {
      parts = [];
      return;
    }
    parts.push(data.text);
    if (!data.last) return;
    const json = parts.join("");
    parts = [];
    let msg;
    try {
      msg = JSON.parse(json);
    } catch {
      return;
    }
    if (msg?.type === "join" || msg?.type === "lobby") receive(msg);
  };
}
