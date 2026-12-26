export type MqttOptions = { urls: string[]; onStatus: (connected: boolean) => void; onReady: () => void; onMessage: (topic: string, data: string) => void };

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const utf = (text: string) => { const bytes = encoder.encode(text); return [bytes.length >> 8, bytes.length & 255, ...bytes]; };
const packet = (header: number, body: number[] = []) => {
  let remaining = body.length;
  const length: number[] = [];
  do { let b = remaining % 128; remaining = Math.floor(remaining / 128); if (remaining) b |= 128; length.push(b); } while (remaining);
  return new Uint8Array([header, ...length, ...body]);
};

/** Small MQTT 3.1.1 WebSocket transport. All relays are independent; publishing to all allows phones on different networks to meet. */
export class MqttTransport {
  private sockets = new Map<string, WebSocket>();
  private retry = new Map<string, ReturnType<typeof setTimeout>>();
  private heartbeat: ReturnType<typeof setInterval>;
  private ready = new Set<string>();
  private subscriptions = new Set<string>();
  private stopped = false;
  private nextId = 1;
  private clientId = `bc${Math.random().toString(36).slice(2, 13)}`;

  constructor(private options: MqttOptions) {
    options.urls.forEach((url) => this.open(url));
    this.heartbeat = setInterval(() => {
      this.ready.forEach((url) => this.send(url, packet(0xc0)));
    }, 12000);
  }

  private open(url: string) {
    if (this.stopped) return;
    let socket: WebSocket;
    try { socket = new WebSocket(url, "mqtt"); } catch { this.schedule(url); return; }
    socket.binaryType = "arraybuffer";
    this.sockets.set(url, socket);
    let buffer = new Uint8Array(0);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const fail = () => {
      if (timeout) clearTimeout(timeout);
      if (this.sockets.get(url) !== socket) return;
      this.sockets.delete(url);
      this.ready.delete(url);
      this.options.onStatus(this.ready.size > 0);
      try { socket.close(); } catch { /* already closed */ }
      this.schedule(url);
    };
    timeout = setTimeout(fail, 6500);
    socket.onopen = () => {
      socket.send(packet(0x10, [...utf("MQTT"), 4, 2, 0, 25, ...utf(this.clientId)]));
    };
    socket.onmessage = (event) => {
      const data = event.data;
      if (typeof data === "string") return;
      const chunk = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data as ArrayBufferLike);
      const joined = new Uint8Array(buffer.length + chunk.length);
      joined.set(buffer); joined.set(chunk, buffer.length); buffer = joined;
      let offset = 0;
      while (offset < buffer.length) {
        const start = offset;
        const header = buffer[offset++];
        let remaining = 0, multiplier = 1, digit = 0, count = 0;
        do {
          if (offset >= buffer.length) { offset = start; break; }
          digit = buffer[offset++]; remaining += (digit & 127) * multiplier; multiplier *= 128; count++;
          if (count > 4) { fail(); return; }
        } while (digit & 128);
        if (count === 0 || (digit & 128) || offset + remaining > buffer.length) { offset = start; break; }
        const body = buffer.slice(offset, offset + remaining); offset += remaining;
        if ((header >> 4) === 2) {
          if (body[1] !== 0) { fail(); return; }
          if (timeout) clearTimeout(timeout);
          this.ready.add(url);
          this.subscriptions.forEach((topic) => this.subscribeOn(url, topic));
          this.options.onStatus(true);
          this.options.onReady();
        } else if ((header >> 4) === 3 && body.length >= 2) {
          const length = (body[0] << 8) | body[1];
          if (length + 2 > body.length) continue;
          const topic = decoder.decode(body.slice(2, 2 + length));
          const qos = (header >> 1) & 3;
          const start = 2 + length + (qos ? 2 : 0);
          if (qos === 1 && body.length >= 4 + length) socket.send(packet(0x40, [body[2 + length], body[3 + length]]));
          if (start <= body.length) this.options.onMessage(topic, decoder.decode(body.slice(start)));
        }
      }
      if (offset) buffer = buffer.slice(offset);
    };
    socket.onerror = fail;
    socket.onclose = fail;
  }

  private schedule(url: string) {
    if (this.stopped || this.retry.has(url)) return;
    this.retry.set(url, setTimeout(() => { this.retry.delete(url); this.open(url); }, 3500));
  }

  private send(url: string, data: Uint8Array) {
    const socket = this.sockets.get(url);
    if (socket?.readyState === WebSocket.OPEN) { try { socket.send(data); } catch { /* retry via reconnect */ } }
  }

  private subscribeOn(url: string, topic: string) {
    const id = this.nextId++ % 65535 || 1;
    this.send(url, packet(0x82, [id >> 8, id & 255, ...utf(topic), 0]));
  }

  subscribe(topic: string) {
    if (this.subscriptions.has(topic)) return;
    this.subscriptions.add(topic);
    this.ready.forEach((url) => this.subscribeOn(url, topic));
  }

  /** Re-send SUBSCRIBE so a retained message is delivered again. */
  refresh(topic: string) {
    this.subscriptions.add(topic);
    this.ready.forEach((url) => this.subscribeOn(url, topic));
  }

  publish(topic: string, data: unknown, retain = false) {
    const body = [...utf(topic), ...encoder.encode(JSON.stringify(data))];
    this.ready.forEach((url) => this.send(url, packet(retain ? 0x31 : 0x30, body)));
  }

  close() {
    this.stopped = true;
    clearInterval(this.heartbeat);
    this.retry.forEach(clearTimeout);
    this.retry.clear();
    this.sockets.forEach((socket) => { try { socket.close(); } catch { /* already closed */ } });
    this.sockets.clear(); this.ready.clear();
  }
}
