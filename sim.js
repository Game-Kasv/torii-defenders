/* Torii Defenders - game rules. No drawing and no browser code in here, so the
   same file can run in the page (single player) and on a server (co-op).
   The whole state S is plain JSON. */
(function (root) {
const W = 960, H = 600, STEP = 1 / 30, LAST = 30;

const HEROES = {
  ren:  { name: 'Ren',  role: 'Blade',     cost: 200, d: 7,  r: 1.5, g: 95,  kind: 'melee', hint: 'Cheap and strong up close. Hits everything around him.' },
  suzu: { name: 'Suzu', role: 'Archer',    cost: 250, d: 9,  r: 1.5, g: 165, kind: 'shot', n: 1, hint: 'Reliable long range arrows, one target at a time.' },
  yuki: { name: 'Yuki', role: 'Frost',     cost: 325, d: 3,  r: 0.9, g: 120, kind: 'slow', slow: .6, dur: 1.4, hint: 'Slows every spirit in range.' },
  homu: { name: 'Homu', role: 'Fire mage', cost: 450, d: 14, r: 0.75, g: 145, kind: 'blast', area: 52, pierce: 1, hint: 'Exploding fireballs. Burns through armour.' },
  rai:  { name: 'Rai',  role: 'Thunder',   cost: 600, d: 13, r: 1.1, g: 150, kind: 'chain', n: 4, hint: 'Lightning that jumps between spirits.' },
  kage: { name: 'Kage', role: 'Sniper',    cost: 550, d: 48, r: 0.45, g: 2000, kind: 'shot', n: 1, see: 1, pierce: 1, hint: 'Hits anywhere on the map and sees hidden spirits.' },
  momo: { name: 'Momo', role: 'Merchant',  cost: 500, d: 0,  r: 0, g: 60, kind: 'farm', inc: 90, hint: 'Never fights. Pays you after every wave.' },
  goro: { name: 'Goro', role: 'Titan',     cost: 1400, d: 26, r: 1.6, g: 175, kind: 'beam', pierce: 1, hint: 'Fires a beam through the whole line. Expensive.' },
  aoi:  { name: 'Aoi',  role: 'Tide',      cost: 400, d: 8,  r: 0.8, g: 135, kind: 'blast', area: 46, push: 16, hint: 'Waves that wash spirits back down the road.' },
  haya: { name: 'Haya', role: 'Ninja',     cost: 375, d: 5,  r: 2.2, g: 130, kind: 'shot', n: 2, see: 1, hint: 'Fast throwing stars. Sees hidden spirits.' },
  tetsu:{ name: 'Tetsu',role: 'Hammer',    cost: 480, d: 22, r: 0.7, g: 88,  kind: 'melee', pierce: 1, stun: .3, hint: 'Slow heavy hits that stun and break armour.' },
  hoshi:{ name: 'Hoshi',role: 'Idol',      cost: 700, d: 0,  r: 0,   g: 125, kind: 'aura', haste: .2, hint: 'Never fights. Her song makes nearby heroes attack faster.' },
  riku: { name: 'Riku', role: 'Dragon',    cost: 900, d: 16, r: 1.4, g: 150, kind: 'breath', wide: .55, pierce: 1, secret: 1, hint: 'Breathes jade fire over everything in front of him.' }
};
/* Elements. A spirit takes WEAK times the damage from the element it is weak to. */
const WEAK = 1.5;
const EL = { ren: 'steel', suzu: 'wind', yuki: 'ice', homu: 'fire', rai: 'thunder', kage: 'shadow', momo: 'luck', goro: 'earth', aoi: 'water', haya: 'wind', tetsu: 'steel', hoshi: 'light', riku: 'dragon' };
/* Which upgrade path grows the weapon. The other one changes the body. */
const WPN = { ren: 0, suzu: 0, yuki: 1, homu: 1, rai: 1, kage: 0, momo: 0, goro: 0, aoi: 1, haya: 0, tetsu: 0, hoshi: 1, riku: 1 };
/* Special move of a fully upgraded weapon: a burst around the target every SP_WAIT seconds. */
const SP_WAIT = 7, SP_AREA = 95, SP_HIT = 6;
const SPECIAL = { ren: 'Red crescent', suzu: 'Petal volley', yuki: 'Frozen garden', homu: 'Falling sun', rai: 'Heaven drum', kage: 'Black bullet', goro: 'World breaker', aoi: 'Great whirlpool', haya: 'Storm of stars', tetsu: 'Iron quake', riku: 'Jade inferno' };
const reach = k => { const h = HEROES[k]; return h.kind === 'farm' || h.kind === 'aura' ? 'support' : h.g < 110 ? 'close' : h.g < 150 ? 'mid' : h.g < 1000 ? 'long' : 'map'; };
/* Each hero: two paths of three upgrades. d, r = multiply. g, n, inc, area, dur = add. The rest is set. */
const UPS = {
  ren:  [[['Sharper edge', 160, {d:1.6}], ['Heavy cut', 420, {d:1.8, pierce:1}], ['Crimson awakening', 2600, {d:3.2, r:1.4, g:25}]],
         [['Quick feet', 140, {r:1.35}], ['Spirit sight', 300, {see:1, g:20}], ['Thousand cuts', 2300, {r:2.6, d:1.5}]]],
  suzu: [[['Long bow', 150, {g:35, d:1.2}], ['Twin arrows', 480, {n:1}], ['Arrow storm', 2900, {n:3, r:1.7}]],
         [['Hawk eyes', 200, {see:1}], ['Heavy arrows', 520, {d:2, pierce:1}], ['Moonlight awakening', 3000, {d:4.2, g:50}]]],
  yuki: [[['Deep chill', 220, {slow:.48}], ['Wide winter', 420, {g:35}], ['Absolute zero', 3000, {slow:.25, dur:1, g:20}]],
         [['Ice shards', 260, {d:2.6}], ['Clear air', 400, {see:1, d:1.6}], ['Blizzard awakening', 3200, {d:5, r:1.5, pierce:1}]]],
  homu: [[['Bigger flame', 300, {area:18}], ['Hotter core', 700, {d:1.9}], ['Sun awakening', 4200, {d:3.4, area:35}]],
         [['Fast casting', 320, {r:1.4}], ['Lantern light', 380, {see:1, g:20}], ['Meteor rain', 3900, {r:2.6, d:1.4}]]],
  rai:  [[['More sparks', 350, {n:3}], ['High voltage', 850, {d:1.9}], ['Storm awakening', 4800, {d:2.8, n:6, r:1.3}]],
         [['Static sense', 300, {see:1}], ['Overcharge', 800, {r:1.7}], ['Paralysis', 4300, {stun:.35, d:1.9, pierce:1}]]],
  kage: [[['Steel rounds', 400, {d:1.8}], ['Weak point', 950, {d:2}], ['Void awakening', 5200, {d:4.5}]],
         [['Quick reload', 380, {r:1.5}], ['Double shot', 900, {n:1}], ['Shadow barrage', 4700, {r:2.4, n:2}]]],
  momo: [[['Better stall', 400, {inc:60}], ['Tea house', 1000, {inc:140}], ['Golden market', 4000, {inc:650}]],
         [['Lucky charm', 350, {luck:.1}], ['Fortune cat', 900, {luck:.2}], ['Fortune awakening', 3200, {luck:.5, g:40}]]],
  goro: [[['Focused beam', 900, {d:1.7}], ['Burning beam', 2200, {d:1.9}], ['Titan awakening', 9500, {d:3.6, g:40}]],
         [['Third eye', 600, {see:1, g:25}], ['Rapid pulse', 1900, {r:1.7}], ['Earthshaker', 8500, {r:1.6, d:1.7, stun:.25}]]],
  aoi:  [[['Strong current', 260, {push:12}], ['High tide', 620, {area:20, d:1.5}], ['Ocean awakening', 3600, {d:3.6, push:22, area:22}]],
         [['Cold water', 280, {d:1.8}], ['Clear pool', 420, {see:1, r:1.3}], ['Endless rain', 3500, {r:2.3, d:1.8}]]],
  haya: [[['Extra star', 260, {n:1}], ['Whirlwind', 620, {n:2}], ['Typhoon awakening', 3600, {n:4, d:1.9}]],
         [['Honed stars', 240, {d:1.7}], ['Steel stars', 560, {d:1.6, pierce:1}], ['Gale step', 3400, {r:2.2, d:1.7, g:25}]]],
  tetsu:[[['Bigger hammer', 300, {d:1.7}], ['Long handle', 560, {g:22, d:1.3}], ['Iron awakening', 3900, {d:3.8, g:15}]],
         [['Shockwave', 320, {stun:.5}], ['Lookout', 420, {see:1, r:1.3}], ['Earth drummer', 3700, {r:1.9, stun:.7, d:1.5}]]],
  hoshi:[[['Upbeat song', 500, {haste:.12}], ['Encore', 1300, {haste:.18}], ['Superstar awakening', 5000, {haste:.4, g:30}]],
         [['Spotlight', 450, {see:1}], ['Brave song', 1400, {might:.25}], ['Stadium show', 4800, {might:.5, g:60}]]],
  riku: [[['Dragon scales', 420, {g:20, d:1.3}], ['Dragon horns', 1000, {d:1.9}], ['Jade dragon awakening', 5600, {d:3, r:1.3, g:30}]],
         [['Jade edge', 400, {r:1.35}], ['Dragon glaive', 1000, {see:1, d:1.6}], ['Emperor glaive', 5200, {r:1.8, d:1.9}]]]
};
const FOES = {
  imp:   { name: 'Imp',    weak: 'wind', hp: 13,  v: 62,  pay: 6,  leak: 1,  s: 13 },
  dash:  { name: 'Runner', weak: 'thunder', hp: 10,  v: 125, pay: 6,  leak: 1,  s: 11 },
  brute: { name: 'Brute',  weak: 'fire', hp: 75,  v: 42,  pay: 15, leak: 4,  s: 19 },
  shade: { name: 'Shade',  weak: 'shadow', hp: 34,  v: 70,  pay: 12, leak: 3,  s: 14, hide: 1 },
  slime: { name: 'Slime',  weak: 'ice', hp: 60,  v: 50,  pay: 9,  leak: 5,  s: 17, split: 3 },
  golem: { name: 'Golem',  weak: 'water', hp: 110, v: 36,  pay: 20, leak: 6,  s: 20, armour: 1 },
  oni:   { name: 'Oni lord', weak: 'earth', hp: 1200, v: 25, pay: 300, leak: 30, s: 34, boss: 1 }
};
const MAPS = {
  blossom: { name: 'Blossom valley', note: 'One long road. Start here.', paths: [[[-30,130],[180,120],[300,200],[250,340],[110,400],[150,510],[360,520],[470,410],[450,240],[540,110],[720,120],[790,250],[690,370],[720,490],[860,500],[990,470]]], water: [[590,300,62,46]] },
  ember:   { name: 'Ember canyon', note: 'Shorter road with a crossing.', paths: [[[-30,300],[150,300],[300,170],[480,130],[610,230],[590,400],[440,490],[310,410],[380,280],[560,310],[740,330],[840,200],[990,180]]], water: [[150,480,95,50],[780,480,90,48]] },
  frost:   { name: 'Frost shrine', note: 'Two roads at once. Hard.', paths: [[[-30,120],[200,110],[330,210],[480,290],[640,220],[770,130],[880,260],[990,300]], [[-30,490],[190,500],[330,400],[480,290],[620,400],[760,480],[880,350],[990,300]]], water: [[470,80,88,42],[480,520,96,44]] }
};
const MODES = { easy: { name: 'Easy', lives: 120, hp: .8, cash: 800 }, normal: { name: 'Normal', lives: 80, hp: 1, cash: 700 }, hard: { name: 'Hard', lives: 40, hp: 1.3, cash: 650 } };

/* roads: smooth curve through the points, sampled with running length */
const ROADS = {};
for (const id in MAPS) ROADS[id] = MAPS[id].paths.map(p => {
  const out = []; let len = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    for (let k = 0; k < 24; k++) {
      const t = k / 24, f = j => .5 * (2*b[j] + (c[j]-a[j])*t + (2*a[j]-5*b[j]+4*c[j]-e[j])*t*t + (3*b[j]-a[j]-3*c[j]+e[j])*t*t*t);
      const x = f(0), y = f(1), q = out[out.length - 1];
      if (q) len += Math.hypot(x - q.x, y - q.y);
      out.push({ x, y, l: len });
    }
  }
  return out;
});
function at(map, road, d) {
  const p = ROADS[map][road]; let lo = 0, hi = p.length - 1;
  if (d <= 0) return p[0]; if (d >= p[hi].l) return p[hi];
  while (hi - lo > 1) { const m = lo + hi >> 1; if (p[m].l > d) hi = m; else lo = m; }
  const t = (d - p[lo].l) / (p[hi].l - p[lo].l || 1);
  return { x: p[lo].x + (p[hi].x - p[lo].x) * t, y: p[lo].y + (p[hi].y - p[lo].y) * t };
}
/* Jade: the lasting currency, paid at the end of a run. Returns the total this run is worth so far. */
const JADE = { easy: 1, normal: 1.5, hard: 2.2 };
function jade(S, pid) {
  const done = S.over === 'lost' ? S.wave - 1 : S.on ? S.wave - 1 : S.wave;
  return Math.floor((done * 2 + Math.floor(done / 10) * 10 + (done >= LAST ? 50 : 0)) * JADE[S.mode] * (1 + .1 * (S.players?.[pid]?.jade || 0)));
}
const roadLen = (m, r) => ROADS[m][r][ROADS[m][r].length - 1].l;

function wave(w) {
  const q = []; let t = 0;
  const add = (k, n, gap, start) => { for (let i = 0; i < n; i++) q.push({ k, t: (start === undefined ? t : start) + i * gap }); if (start === undefined) t += n * gap + .8; };
  add('imp', 7 + Math.floor(w * 1.1), Math.max(.28, .85 - w * .02));
  if (w >= 3) add('dash', 3 + Math.floor(w * .7), Math.max(.2, .5 - w * .01));
  if (w >= 5) add('brute', Math.floor((w - 2) / 2), Math.max(.55, 1.4 - w * .03));
  if (w >= 7 && w % 2) add('shade', 2 + Math.floor(w / 2.5), .6);
  if (w >= 9 && w % 3 !== 1) add('slime', 2 + Math.floor(w / 3), .75);
  if (w >= 12 && w % 2 === 0) add('golem', Math.floor(w / 3), 1);
  if (w % 10 === 0) add('oni', w > LAST ? Math.floor(w / 10) - 1 : w === LAST ? 2 : 1, 5, 4);
  return q.sort((a, b) => a.t - b.t);
}
const hpScale = w => 1 + (w - 1) * .11 + Math.pow(Math.max(0, w - 8), 2) * .021 + Math.pow(Math.max(0, w - LAST), 3) * .012;

/* perks: { playerId: { cash, lives, jade: levels, own: [secret heroes], pet } }. A server must fill these in from its own records. */
function create(map, mode, players, perks = {}) {
  const S = { map, mode, players: {}, lives: MODES[mode].lives, wave: 0, on: false, t: 0, queue: [], foes: [], heroes: [], id: 1, over: '', kills: 0, seed: 7 };
  for (const p of players) { addPlayer(S, p, perks[p]); S.lives += 5 * (perks[p]?.lives || 0); }
  S.full = S.lives;
  return S;
}
/* Also used when a friend joins a run that is already going: they get extra coins to catch up. */
function addPlayer(S, p, k = {}) {
  S.players[p] = { cash: MODES[S.mode].cash + 50 * (k.cash || 0) + S.wave * 130, jade: k.jade || 0, own: k.own || [], pet: k.pet || '' };
}
function stats(h) {
  const b = HEROES[h.k], s = { d: b.d, r: b.r, g: b.g, n: b.n || 1, inc: b.inc || 0, area: b.area || 0, dur: b.dur || 0, slow: b.slow || 1, see: b.see || 0, pierce: b.pierce || 0, stun: b.stun || 0, luck: 0, push: b.push || 0, haste: b.haste || 0, might: 0 };
  for (let p = 0; p < 2; p++) for (let i = 0; i < h.up[p]; i++) {
    const m = UPS[h.k][p][i][2];
    for (const k in m) if (k === 'd' || k === 'r') s[k] *= m[k]; else if (['g','n','inc','area','dur','luck','push','haste','might'].includes(k)) s[k] += m[k]; else s[k] = m[k];
  }
  return s;
}
function canPlace(S, x, y) {
  if (x < 24 || y < 34 || x > W - 24 || y > H - 20) return false;
  for (const r of ROADS[S.map]) for (const p of r) if (Math.hypot(p.x - x, p.y - y) < 37) return false;
  for (const [a, b, c, d] of MAPS[S.map].water) if (((x-a)/(c+12))**2 + ((y-b)/(d+12))**2 < 1) return false;
  return !S.heroes.some(h => Math.hypot(h.x - x, h.y - y) < 36);
}
/* One path can go to 3; the other then stops at 1. */
function nextUp(h, p) {
  const n = h.up[p], o = h.up[1 - p];
  if (n >= 3) return { max: 1 };
  if ((n === 2 && o >= 2) || (n >= 1 && o === 3)) return { locked: 1, name: UPS[h.k][p][n][0] };
  const [name, cost, mod] = UPS[h.k][p][n]; return { name, cost, mod };
}
/* Every player action goes through here, so a server can check it. Returns true if it was allowed. */
function act(S, pid, a) {
  const me = S.players[pid]; if (!me || S.over) return false;
  if (a.do === 'place') {
    if (!Object.hasOwn(HEROES, a.k) || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return false;
    if (HEROES[a.k].secret && !(me.own || []).includes(a.k)) return false;
    const c = HEROES[a.k].cost;
    if (me.cash < c || !canPlace(S, a.x, a.y)) return false;
    me.cash -= c; S.heroes.push({ id: S.id++, by: pid, k: a.k, x: a.x, y: a.y, up: [0, 0], cd: 0, aim: 'first', spent: c, stun: 0, dmg: 0 }); return true;
  }
  if (a.do === 'gift') {
    if (a.to === pid || !Object.hasOwn(S.players, a.to) || me.cash < 100) return false;
    me.cash -= 100; S.players[a.to].cash += 100; return true;
  }
  if (a.do === 'start') { if (S.on) return false; S.wave++; S.on = true; S.t = 0; S.queue = wave(S.wave); return true; }
  const h = S.heroes.find(h => h.id === a.id && h.by === pid); if (!h) return false;
  if (a.do === 'up') {
    if (a.p !== 0 && a.p !== 1) return false;
    const u = nextUp(h, a.p); if (!u.cost || me.cash < u.cost) return false;
    me.cash -= u.cost; h.spent += u.cost; h.up[a.p]++; return true;
  }
  if (a.do === 'sell') { me.cash += Math.floor(h.spent * .7); S.heroes.splice(S.heroes.indexOf(h), 1); return true; }
  if (a.do === 'aim' && ['first', 'last', 'strong', 'close'].includes(a.aim)) { h.aim = a.aim; return true; }
  return false;
}
function spawn(S, k, road, d) {
  const n = Object.keys(S.players).length, hp = Math.round(FOES[k].hp * hpScale(S.wave) * MODES[S.mode].hp * (1 + (n - 1) * .6));
  const f = { id: S.id++, k, road, d, hp, max: hp, slow: 1, st: 0, stun: 0, smash: 5 }; Object.assign(f, pos(S, f)); S.foes.push(f);
}
const pos = (S, f) => { const p = at(S.map, f.road, f.d); return { x: p.x, y: p.y }; };

/* Move the game on by one STEP. Returns what happened, for the drawing side. */
function step(S) {
  const ev = []; if (S.over) return ev;
  const ps = Object.values(S.players), dt = STEP; S.t += dt;
  while (S.queue.length && S.queue[0].t <= S.t) { const q = S.queue.shift(); S.nth = (S.nth || 0) + 1; spawn(S, q.k, S.nth % ROADS[S.map].length, 0); }
  for (const f of S.foes) {
    const F = FOES[f.k];
    if (f.st > 0) f.st -= dt; else f.slow = 1;
    if (f.stun > 0) { f.stun -= dt; continue; }
    f.d += F.v * (F.boss ? .5 + f.slow / 2 : f.slow) * dt; Object.assign(f, pos(S, f));
    if (F.boss && (f.smash -= dt) <= 0) { f.smash = 7; let hit = 0; for (const h of S.heroes) if (Math.hypot(h.x - f.x, h.y - f.y) < 120) { h.stun = 1.8; hit = 1; } if (hit) ev.push({ e: 'smash', x: f.x, y: f.y }); }
    if (f.d >= roadLen(S.map, f.road)) { S.lives -= F.leak; f.hp = 0; f.gone = 1; ev.push({ e: 'leak' }); }
  }
  const songs = S.heroes.filter(h => HEROES[h.k].kind === 'aura' && !(h.stun > 0)).map(h => [h, stats(h)]);
  const hurt = (h, f, s) => {
    if (f.hp <= 0) return;
    const d = s.d * (FOES[f.k].armour && !s.pierce ? .25 : 1) * (FOES[f.k].weak === EL[h.k] || (EL[h.k] === 'dragon' && FOES[f.k].boss) ? WEAK : 1); h.dmg += Math.min(d, f.hp); f.hp -= d; f.hit = S.t;
    if (s.stun && !FOES[f.k].boss) f.stun = Math.max(f.stun, s.stun);
  };
  for (const h of S.heroes) {
    if (h.stun > 0) { h.stun -= dt; continue; }
    const s = stats(h); if (!s.r) continue;
    if (h.sp > 0) h.sp -= dt;
    let haste = 0, might = 0; for (const [q, b] of songs) if (Math.hypot(q.x - h.x, q.y - h.y) <= b.g) { haste = Math.max(haste, b.haste); might = Math.max(might, b.might); if (b.see) s.see = 1; }
    s.r *= 1 + haste; s.d *= 1 + might; if ((h.cd -= dt) > 0) continue;
    const seen = S.foes.filter(f => f.hp > 0 && (!FOES[f.k].hide || s.see) && Math.hypot(f.x - h.x, f.y - h.y) <= s.g + FOES[f.k].s);
    if (!seen.length) { h.cd = 0; continue; }
    h.cd += 1 / s.r; if (h.cd < 0) h.cd = 0;
    const left = f => roadLen(S.map, f.road) - f.d;
    seen.sort(h.aim === 'last' ? (a, b) => left(b) - left(a) : h.aim === 'strong' ? (a, b) => b.max - a.max || left(a) - left(b) : h.aim === 'close' ? (a, b) => Math.hypot(a.x-h.x,a.y-h.y) - Math.hypot(b.x-h.x,b.y-h.y) : (a, b) => left(a) - left(b));
    const kind = HEROES[h.k].kind, t = seen[0], e = { e: kind, id: h.id, k: h.k, x: h.x, y: h.y, g: s.g, area: s.area, to: [[t.x, t.y]] };
    if (kind === 'melee') seen.forEach(f => hurt(h, f, s));
    else if (kind === 'slow') seen.forEach(f => { hurt(h, f, s); f.slow = Math.min(f.slow, s.slow); f.st = s.dur; });
    else if (kind === 'blast') S.foes.forEach(f => { if (Math.hypot(f.x - t.x, f.y - t.y) < s.area + FOES[f.k].s && (!FOES[f.k].hide || s.see)) { hurt(h, f, s); if (s.push && !FOES[f.k].boss) f.d = Math.max(0, f.d - s.push); } });
    else if (kind === 'beam') {
      const a = Math.atan2(t.y - h.y, t.x - h.x), L = s.g + 60; e.to = [[h.x + Math.cos(a) * L, h.y + Math.sin(a) * L]];
      S.foes.forEach(f => { const dx = f.x - h.x, dy = f.y - h.y, al = dx * Math.cos(a) + dy * Math.sin(a), off = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)); if (al > 0 && al < L && off < 16 + FOES[f.k].s && (!FOES[f.k].hide || s.see)) hurt(h, f, s); });
    } else if (kind === 'breath') {
      const a = Math.atan2(t.y - h.y, t.x - h.x);
      seen.forEach(f => { let q = Math.abs(Math.atan2(f.y - h.y, f.x - h.x) - a); if (q > Math.PI) q = 2 * Math.PI - q; if (q < HEROES[h.k].wide || Math.hypot(f.x - h.x, f.y - h.y) < 40) hurt(h, f, s); });
    } else if (kind === 'chain') {
      let c = t; const done = new Set(); e.to = [];
      for (let i = 0; i < s.n && c; i++) { done.add(c); e.to.push([c.x, c.y]); hurt(h, c, s); const o = c; let best = 95; c = null; for (const f of S.foes) { if (done.has(f) || f.hp <= 0 || (FOES[f.k].hide && !s.see)) continue; const q = Math.hypot(f.x - o.x, f.y - o.y); if (q < best) { best = q; c = f; } } }
    } else { e.to = []; for (let i = 0; i < s.n; i++) { const f = seen[i % seen.length]; e.to.push([f.x, f.y]); hurt(h, f, s); } }
    ev.push(e);
    if (SPECIAL[h.k] && h.up[WPN[h.k]] === 3 && !(h.sp > 0)) {
      h.sp = SP_WAIT; const big = { ...s, d: s.d * SP_HIT };
      S.foes.forEach(f => { if (Math.hypot(f.x - t.x, f.y - t.y) < SP_AREA + FOES[f.k].s && (!FOES[f.k].hide || s.see)) hurt(h, f, big); });
      ev.push({ e: 'special', k: h.k, x: t.x, y: t.y, hx: h.x, hy: h.y, area: SP_AREA });
    }
  }
  for (const [pid, p] of Object.entries(S.players)) if (p.pet === 'dragon' && (p.bite = (p.bite === undefined ? 4 : p.bite) - dt) <= 0) {
    const f = S.foes.filter(f => f.hp > 0 && f.d > 0).sort((a, b) => b.d - a.d)[0];
    if (f) { p.bite = 4; f.hp -= 12 + S.wave * 6; f.hit = S.t; ev.push({ e: 'bite', by: pid, x: f.x, y: f.y }); } else p.bite = 0;
  }
  const dead = S.foes.filter(f => f.hp <= 0); 
  if (dead.length) {
    S.foes = S.foes.filter(f => f.hp > 0);
    const luck = Math.max(0, ...S.heroes.filter(h => h.k === 'momo').map(h => stats(h).luck));
    for (const f of dead) if (!f.gone) {
      const F = FOES[f.k], pay = F.pay * (S.wave > 20 ? .7 : 1) * (1 + luck); S.kills++;
      for (const p of ps) p.cash += pay / ps.length * (ps.length > 1 ? 1.25 : 1) * (p.pet === 'fox' ? 1.12 : 1);
      ev.push({ e: 'die', k: f.k, x: f.x, y: f.y });
      for (let i = 0; i < (F.split || 0); i++) spawn(S, 'imp', f.road, Math.max(0, f.d - i * 14));
    }
  }
  if (S.lives <= 0) { S.lives = 0; S.over = 'lost'; S.on = false; ev.push({ e: 'lost' }); }
  else if (S.on && !S.queue.length && !S.foes.length) {
    S.on = false; for (const p of ps) { p.cash += 80 + S.wave * 12; if (p.pet === 'turtle' && S.lives < (S.full || 0)) S.lives++; }
    for (const h of S.heroes) if (h.k === 'momo') { const inc = stats(h).inc; S.players[h.by].cash += inc; ev.push({ e: 'coin', x: h.x, y: h.y, inc }); }
    for (const p of ps) p.cash = Math.floor(p.cash);
    ev.push({ e: 'clear', wave: S.wave }); if (S.wave === LAST) ev.push({ e: 'won' });
  }
  return ev;
}
root.TD = { jade, WPN, SPECIAL, EL, WEAK, reach, W, H, STEP, LAST, HEROES, UPS, FOES, MAPS, MODES, ROADS, at, roadLen, wave, create, addPlayer, stats, canPlace, nextUp, act, step };
if (typeof module !== 'undefined') module.exports = root.TD;
})(typeof globalThis !== 'undefined' ? globalThis : this);
