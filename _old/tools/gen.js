// 面の候補を作る： node gen.js <w> <h> <歯車数> <秒> <種>   1 行に 1 面の JSON を出す
// 手数ごとに、歯車の並びが（回転・裏返しも含めて）重ならない面を、難しい順に 4 つまで残す
const C = require('./core.js'), { rate, shape } = require('./rate.js');
const [W, H, N, SEC, SEED] = process.argv.slice(2).map(Number);
let s = SEED || 1;
const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = n => rnd() * n | 0;
const end = Date.now() + SEC * 1000, keep = {};
while (Date.now() < end) {
  const g = [], rot = [], occ = new Set();
  for (let t = 0; t < 150 && g.length < N; t++) {
    const r = rnd() < (g.length < 2 ? .6 : .15) ? 2 : 1, k = rnd() < .6 ? 3 : 2;
    if (W < 2 * r || H < 2 * r) continue;
    const c = { x: r + ri(W - 2 * r + 1), y: r + ri(H - 2 * r + 1), r, k }, d = ri(4);
    // 軸がほかの円の中や縁に来ないように
    if (g.some(o => Math.hypot(o.x - c.x, o.y - c.y) <= Math.max(o.r, r) + .01)) continue;
    const o = C.occupancy(C.prepare({ w: W, h: H, g: [c] }), [d]), cs = [];
    for (let i = 0; i < W * H; i++) if (o[i] >= 0) cs.push(i);
    if (cs.some(i => occ.has(i))) continue;
    cs.forEach(i => occ.add(i)); g.push(c); rot.push(d);
  }
  if (g.length < N) continue;
  const P = C.prepare({ w: W, h: H, g });
  const free = [...new Set(P.quad.flat(2))].filter(c => !occ.has(c));
  if (!free.length) continue;
  // 行ける状態を全部たどり、出口から逆向きに遠い状態を出題にする
  const start = { rot, balls: [free[ri(free.length)]] }, id = new Map([[C.key(P, start), 0]]), sts = [start], rev = [[]];
  for (let a = 0; a < sts.length && sts.length < 20000; a++) {
    const o = C.occupancy(P, sts[a].rot);
    for (let i = 0; i < N; i++) for (const d of [1, -1]) {
      const t = C.turn(P, sts[a], i, d, o);
      if (!t.ok) continue;
      const k = C.key(P, t.st); let b = id.get(k);
      if (b === undefined) { b = sts.length; id.set(k, b); sts.push(t.st); rev.push([]); }
      rev[b].push(a);
    }
  }
  if (sts.length >= 20000 || sts.length < 20) continue;
  const shp = shape({ w: W, h: H, g });
  for (const e of new Set(sts.map(t => t.balls[0]))) {
    const x = e % W, y = e / W | 0;
    if (x && y && x < W - 1 && y < H - 1) continue;
    const dist = new Int32Array(sts.length).fill(-1), q = [];
    sts.forEach((t, i) => { if (t.balls[0] === e) { dist[i] = 0; q.push(i); } });
    for (let a = 0; a < q.length; a++) for (const b of rev[q[a]]) if (dist[b] < 0) { dist[b] = dist[q[a]] + 1; q.push(b); }
    const f = q[q.length - 1], m = dist[f], L = keep[m] = keep[m] || [];
    if (m < 4 || L.some(l => l.shp === shp) || (L.length > 3 && rnd() > .02 && m < 14)) continue;
    const lv = { w: W, h: H, g: g.map(o => [o.x, o.y, o.r, o.k]), rot: sts[f].rot, balls: sts[f].balls, exit: e };
    const R = rate(lv);
    if (!R || R.used < N) continue;   // 使わない歯車がある面は捨てる
    L.push({ ...R, shp, lv }); L.sort((a, b) => b.score - a.score); L.length = Math.min(4, L.length);
  }
}
for (const L of Object.values(keep)) for (const l of L) console.log(JSON.stringify(l));
