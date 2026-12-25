/* Torii Defenders co-op server for Cloudflare Workers. Each room is one Durable Object. */
import { DurableObject } from 'cloudflare:workers';
import { Room } from './room.mjs';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const allowed = o => o === 'https://game-kasv.github.io' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || '');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    if (url.pathname === '/') return new Response('Torii Defenders co-op server is running.');
    if (!allowed(origin)) return new Response('Not allowed', { status: 403 });
    const cors = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
    if (url.pathname === '/new' && req.method === 'POST') {
      for (let i = 0; i < 5; i++) {
        const code = [...crypto.getRandomValues(new Uint8Array(4))].map(n => LETTERS[n % LETTERS.length]).join('');
        if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code)) return Response.json({ code }, { headers: cors });
      }
      return Response.json({ error: 'busy' }, { status: 503, headers: cors });
    }
    const m = url.pathname.match(/^\/room\/([A-Z]{4})$/);
    if (m && req.headers.get('Upgrade') === 'websocket') return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    return new Response('Not found', { status: 404, headers: cors });
  }
};
const IDLE = 60 * 60 * 1000; // an empty room is deleted after an hour
export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.socks = new Map(); this.timer = null; this.room = null;
    ctx.blockConcurrencyWhile(async () => { const old = await ctx.storage.get('room'); if (old) this.make(old.code, old); });
  }
  make(code, old) { this.room = new Room(code, (id, m) => { try { this.socks.get(id)?.send(JSON.stringify(m)); } catch {} }, d => { this.ctx.storage.put('room', d); }, old); }
  async open(code) { if (this.room) return false; this.make(code); this.room.save(); await this.ctx.storage.setAlarm(Date.now() + IDLE); return true; }
  async alarm() {
    if (this.socks.size) return this.ctx.storage.setAlarm(Date.now() + IDLE);
    this.room = null; await this.ctx.storage.deleteAll();
  }
  async fetch() {
    const [client, ws] = Object.values(new WebSocketPair()); ws.accept();
    let id = null, left = 40, since = Date.now();
    const bye = why => { try { ws.send(JSON.stringify({ t: 'err', m: why })); ws.close(4000, why); } catch {} };
    if (!this.room) { bye('none'); return new Response(null, { status: 101, webSocket: client }); }
    const quit = setTimeout(() => { if (!id) bye('slow'); }, 10000);
    ws.addEventListener('message', e => {
      if (Date.now() - since > 1000) { since = Date.now(); left = 40; }
      if (--left < 0 || typeof e.data !== 'string' || e.data.length > 3000) return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!this.room) return bye('none');
      if (!id) {
        if (m?.t !== 'join') return;
        const s = this.room.join(m); if (typeof s === 'string') return bye(s);
        id = s.id; clearTimeout(quit);
        const before = this.socks.get(id); this.socks.set(id, ws); if (before) try { before.close(4001, 'moved'); } catch {}
        this.room.hello(s);
      } else if (this.socks.get(id) === ws) {
        if (m?.t === 'bye') { this.socks.delete(id); this.room.leave(id, true); id = null; ws.close(1000); }
        else this.room.msg(id, m);
      }
      this.loop();
    });
    const gone = () => { clearTimeout(quit); if (id && this.socks.get(id) === ws) { this.socks.delete(id); this.room?.leave(id); if (!this.socks.size) this.ctx.storage.setAlarm(Date.now() + IDLE); } };
    ws.addEventListener('close', () => { gone(); try { ws.close(); } catch {} }); ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  /* The clock only runs during a wave, so a waiting room costs nothing. */
  loop() {
    if (this.timer || !this.room?.busy()) return;
    let last = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now(); this.room?.run_((now - last) / 1000); last = now;
      if (!this.room?.busy()) { clearInterval(this.timer); this.timer = null; }
    }, 50);
  }
}
