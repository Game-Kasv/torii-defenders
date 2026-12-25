/* One co-op room. No Cloudflare code in here, so it can be tested with plain Node.
   The server runs the game; players only send what they want to do. */
import '../sim.js';
const T = globalThis.TD;
export const SEATS = 4;
const KINDS = Object.keys(T.FOES), PETS = ['', 'fox', 'turtle', 'dragon'];
const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const r1 = v => Math.round(v * 10) / 10;

/* Never trust what a browser sends: keep only known fields, in range. */
export function clean(m) {
  const k = m?.perks || {}, wear = {};
  if (m?.wear && typeof m.wear === 'object') for (const h of Object.keys(T.HEROES)) if (typeof m.wear[h] === 'string' && /^[a-z]{1,12}$/.test(m.wear[h])) wear[h] = m.wear[h];
  const name = String(m?.name ?? '').replace(/[\p{C}\s]+/gu, ' ').trim();
  return {
    name: [...name].slice(0, 12).join('') || 'Player', wear,
    perks: { cash: num(k.cash, 5), lives: num(k.lives, 5), jade: num(k.jade, 5), own: Array.isArray(k.own) && k.own.includes('riku') ? ['riku'] : [], pet: PETS.includes(k.pet) ? k.pet : '' }
  };
}
export class Room {
  /* send(playerId, object) delivers a message, store(data) saves the room. */
  constructor(code, send, store = () => {}, old = null) {
    Object.assign(this, { code, map: 'blossom', mode: 'normal', phase: 'lobby', seats: [], run: 0, S: null, speed: 1, auto: false }, old);
    this.send = send; this.store = store; this.acc = 0; this.net = 0; this.wait = 0; this.ev = []; this.fresh = true; this.age = 0;
    for (const s of this.seats) s.on = false;
  }
  save() { this.store({ code: this.code, map: this.map, mode: this.mode, phase: this.phase, seats: this.seats, run: this.run, S: this.S, speed: this.speed, auto: this.auto }); }
  all(m) { for (const s of this.seats) if (s.on) this.send(s.id, m); }
  host() { return (this.seats.find(s => s.on) || this.seats[0])?.id; }
  info() { return { t: 'room', code: this.code, map: this.map, mode: this.mode, phase: this.phase, run: this.run, host: this.host(), seats: this.seats.map(s => ({ id: s.id, name: s.name, on: s.on, wear: s.wear })) }; }
  /* Returns a seat, or a string that says why not. A known token gets its old seat back. */
  join(m) {
    let s = this.seats.find(s => m?.token && s.token === m.token);
    const c = clean(m);
    if (s) { s.on = true; if (this.phase === 'lobby') Object.assign(s, c); }
    else {
      if (this.seats.length >= SEATS) return 'full';
      const id = ['p1', 'p2', 'p3', 'p4'].find(i => !this.seats.some(s => s.id === i));
      s = { id, token: crypto.randomUUID(), on: true, ...c }; this.seats.push(s);
      if (this.phase === 'game') T.addPlayer(this.S, id, s.perks);
    }
    this.save(); return s;
  }
  hello(s) { this.send(s.id, { t: 'hi', you: s.id, token: s.token }); this.all(this.info()); if (this.phase === 'game') this.send(s.id, { t: 'full', run: this.run, S: { ...this.S, queue: [] } }); this.fresh = true; }
  leave(id, forGood) {
    const s = this.seats.find(s => s.id === id); if (!s) return;
    s.on = false;
    if (forGood && this.phase === 'lobby') this.seats.splice(this.seats.indexOf(s), 1);
    this.all(this.info()); this.save();
  }
  busy() { return this.phase === 'game' && !this.S.over && this.seats.some(s => s.on) && (this.S.on || (this.auto && this.S.wave > 0)); }
  msg(id, m) {
    const s = this.seats.find(s => s.id === id); if (!s || !m || typeof m !== 'object') return;
    if (this.phase === 'lobby') {
      if (m.t === 'me') { Object.assign(s, clean(m)); this.all(this.info()); this.save(); }
      if (id !== this.host()) return;
      if (m.t === 'set') { if (Object.hasOwn(T.MAPS, m.map)) this.map = m.map; if (Object.hasOwn(T.MODES, m.mode)) this.mode = m.mode; this.all(this.info()); this.save(); }
      if (m.t === 'go') {
        this.seats = this.seats.filter(s => s.on);
        this.S = T.create(this.map, this.mode, this.seats.map(s => s.id), Object.fromEntries(this.seats.map(s => [s.id, s.perks])));
        this.phase = 'game'; this.run++; this.speed = 1; this.auto = false; this.acc = 0; this.ev = [];
        this.all(this.info()); this.all({ t: 'full', run: this.run, S: this.S }); this.save();
      }
      return;
    }
    if (m.t === 'again' && this.S.over) { this.phase = 'lobby'; this.S = null; this.seats = this.seats.filter(s => s.on); this.all(this.info()); this.save(); return; }
    if (m.t === 'speed') { this.speed = this.speed % 3 + 1; this.tick(); }
    if (m.t === 'auto') { this.auto = !this.auto; this.wait = .5; this.tick(); }
    if (m.t === 'act' && m.a && typeof m.a === 'object') {
      if (T.act(this.S, id, m.a)) {
        if (m.a.do === 'gift') this.ev.push({ e: 'gift', by: id, to: m.a.to });
        if (m.a.do === 'start') this.ev.push({ e: 'start', by: id });
        this.fresh = true; this.tick();
      } else this.send(id, { t: 'no', do: String(m.a.do).slice(0, 8) });
    }
  }
  /* Called often with the real seconds that went by. */
  run_(dt) {
    if (!this.busy()) return;
    const S = this.S; let cleared = false; dt = Math.min(dt, .5);
    if (S.on) {
      this.acc += dt * this.speed;
      while (this.acc >= T.STEP && S.on) {
        this.acc -= T.STEP;
        for (const e of T.step(S)) { if (e.e === 'clear') { cleared = true; this.wait = 1.5; } this.ev.push(e); }
      }
    } else if ((this.wait -= dt) <= 0 && T.act(S, this.host(), { do: 'start' })) this.ev.push({ e: 'start', by: '' });
    this.net += dt; this.age += dt;
    if (this.age > 2) { this.age = 0; this.fresh = true; }
    if (this.net >= .1 || cleared || S.over) { this.net = 0; if (cleared || S.over) this.fresh = true; this.tick(); }
    if (cleared || S.over) this.save();
  }
  tick() {
    const S = this.S, big = [], fx = [];
    for (const e of this.ev) (/^(clear|won|lost|gift|start|coin)$/.test(e.e) ? big : fx).push(e);
    const ev = [...big, ...fx.slice(-60)].map(e => { const o = {}; for (const k in e) o[k] = typeof e[k] === 'number' ? r1(e[k]) : k === 'to' && Array.isArray(e.to) ? e.to.map(q => q.map(r1)) : e[k]; return o; });
    this.ev = [];
    this.all({
      t: 'k', run: this.run, now: r1(S.t), l: S.lives, w: S.wave, on: S.on, o: S.over, n: S.kills, sp: this.speed, au: this.auto,
      c: Object.fromEntries(Object.entries(S.players).map(([k, p]) => [k, Math.floor(p.cash)])),
      f: S.foes.map(f => [f.id, KINDS.indexOf(f.k), f.road, r1(f.d), Math.ceil(f.hp), f.max, f.slow, r1(Math.max(0, f.stun))]),
      z: S.heroes.filter(h => h.stun > 0).map(h => h.id), e: ev,
      ...(this.fresh ? { h: S.heroes.map(({ cd, sp, ...h }) => ({ ...h, dmg: Math.round(h.dmg), x: r1(h.x), y: r1(h.y) })), p: S.players } : {})
    });
    this.fresh = false;
  }
}
