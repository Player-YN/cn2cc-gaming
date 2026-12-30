// 网站入口。网页文件由 Cloudflare 直接发，不经过这里；这里只管联机时“互相找到对方”。
// 房间 = 一个小转发站：谁发来的，就转给房间里的其他人。内容是加密的，这里看不懂，也不保存。
import { DurableObject } from 'cloudflare:workers';

const MAX_SOCKETS = 6, MAX_BYTES = 64 * 1024, RATE = 90, BURST = 400; // 每人每秒最多 90 条，够中转用，又防刷

export class Room extends DurableObject {
  async fetch() {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('房间满了', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, m) {
    if (typeof m === 'string') return; if (m.byteLength > MAX_BYTES) { ws.close(1009, 'too big'); return; }
    const b = (this.bucket ??= new Map()).get(ws) ?? { n: BURST, t: Date.now() }, t = Date.now(); b.n = Math.min(BURST, b.n + (t - b.t) / 1000 * RATE) - 1; b.t = t; this.bucket.set(ws, b); if (b.n < 0) { ws.close(1008, 'too fast'); return; }
    for (const o of this.ctx.getWebSockets()) if (o !== ws) { try { o.send(m); } catch { /* 他刚断开 */ } }
  }
  webSocketClose(ws) { this.bucket?.delete(ws); try { ws.close(); } catch { /* 已经关了 */ } }
  webSocketError(ws) { this.bucket?.delete(ws); }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = /^\/api\/room\/tbc1\/([0-9a-f]{32})$/.exec(u.pathname);
    if (!m) return new Response('没有这一页', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('这里只给游戏联机用', { status: 426, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return env.ROOM.get(env.ROOM.idFromName('tbc1/' + m[1])).fetch(req);
  },
};
