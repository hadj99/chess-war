import { WebSocket, WebSocketServer } from "ws";

const utf = (s: string) => { const b = Buffer.from(s); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); };
const packet = (header: number, body: Buffer = Buffer.alloc(0)) => {
  const length: number[] = []; let n = body.length;
  do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; length.push(b); } while (n);
  return Buffer.concat([Buffer.from([header, ...length]), body]);
};
const matches = (filter: string, topic: string) => filter.endsWith("/#") ? topic.startsWith(filter.slice(0, -1)) : filter === topic;

export async function mockBroker() {
  const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const subscriptions = new Map<WebSocket, Set<string>>();
  const retained = new Map<string, Buffer>();
  const deliver = (socket: WebSocket, topic: string, body: Buffer, retain = false) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(packet(retain ? 0x31 : 0x30, Buffer.concat([utf(topic), body])));
  };
  server.on("connection", (socket) => {
    if (process.env.DEBUG_BROKER) console.log("BROKER connection");
    subscriptions.set(socket, new Set());
    socket.on("message", (raw) => {
      let data = raw as Buffer;
      while (data.length) {
        const header = data[0]; let pos = 1, n = 0, mul = 1, b = 0;
        do { b = data[pos++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
        const body = data.subarray(pos, pos + n); data = data.subarray(pos + n);
        if (header >> 4 === 1) socket.send(packet(0x20, Buffer.from([0, 0])));
        if (header >> 4 === 8) {
          const topicLength = (body[2] << 8) | body[3]; const topic = body.subarray(4, 4 + topicLength).toString();
          subscriptions.get(socket)!.add(topic);
          socket.send(packet(0x90, Buffer.from([body[0], body[1], 0])));
          for (const [key, value] of retained) if (matches(topic, key)) deliver(socket, key, value, true);
        }
        if (header >> 4 === 3) {
          const topicLength = (body[0] << 8) | body[1]; const topic = body.subarray(2, 2 + topicLength).toString(); const value = body.subarray(2 + topicLength);
          if (header & 1) retained.set(topic, value);
          if (process.env.DEBUG_BROKER) console.log("BROKER publish", topic, value.toString().slice(0, 180));
          for (const [peer, filters] of subscriptions) if ([...filters].some((filter) => matches(filter, topic))) deliver(peer, topic, value);
        }
      }
    });
    socket.on("close", () => subscriptions.delete(socket));
  });
  return { url: `ws://127.0.0.1:${address.port}`, close: () => new Promise<void>((resolve) => { for (const client of server.clients) client.terminate(); server.close(() => resolve()); }) };
}
