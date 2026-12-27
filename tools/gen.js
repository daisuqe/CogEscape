// 面の候補を作る： node gen.js <設計の番号（rooms.js の並び順）> <秒> <種>   → 1 行 1 候補の JSON
// 部屋の形と使う歯車は rooms.js で決め、残りをブロックで埋めて、全部の状態を調べて良い出題を選ぶ
const C = require('./core.js'), R = require('./rooms.js')[+process.argv[2]], SEC = +process.argv[3];
let s = +process.argv[4] * 7919 + +process.argv[2];
const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = n => rnd() * n | 0, CAP = R.cap || 25000, W = R.room[0].length, H = R.room.length, room = R.room.some(r => r.includes('#')) ? R.room : undefined;
const gear = c => ({ t: 'g', r: /[A-Z]/.test(c[0]) ? 2 : 1, k: { p: 3, h: 2, f: 4 }[c[0].toLowerCase()], pin: c[1] === '!' });   // 例 'P!' = 大きい固定のパックマン形、'f' = 小さい可動の一周
const inside = R.room.join('').split('').filter(c => c !== '#').length, end = Date.now() + SEC * 1000, best = []; let tries = 0;
const SHAPES = { a: [1, 1], b: [2, 1], c: [1, 2], d: [3, 1], e: [1, 3], f: [2, 2] };
while (Date.now() < end) {
  const occ = new Int8Array(W * H), parts = [{ t: 'o' }], st = [null];
  const add = (p, v) => {
    const cs = C.cells(C.prepare({ w: W, h: H, room, parts: [p] }), 0, v); if (!cs || cs.some(c => occ[c])) return false;
    cs.forEach(c => occ[c] = 1); parts.push(p); st.push(v); return true;
  };
  let ok = true;
  for (const c of R.gears) { const g = gear(c); let t = 60; while (t && !add(g, [g.r + ri(W - 2 * g.r + 1), g.r + ri(H - 2 * g.r + 1), g.k === 4 ? 0 : ri(4)])) t--; if (!t) { ok = false; break; } }
  if (!ok) continue;
  const free = [...occ.keys()].filter(c => !occ[c] && C.at({ w: W, h: H, room }, c % W, c / W | 0) >= 0); if (free.length < R.empty + 2) continue;
  const b = free[ri(free.length)]; occ[b] = 1; st[0] = [b % W, b / W | 0, 0];
  const left = () => inside - occ.reduce((a, v) => a + v, 0);
  for (const c of R.need || '') { let t = 60; const p = c === 'L' ? { t: 'b', w: 2, h: 2, cut: ri(4) } : { t: 'b', w: SHAPES[c][0], h: SHAPES[c][1] }; while (t && !add(p, [ri(W), ri(H), 0])) t--; if (!t) { ok = false; break; } }
  if (!ok) continue;
  let ones = parts.filter(p => p.w === 1 && p.h === 1).length;
  for (let t = 0; t < 260 && left() > R.empty; t++) {
    const c = t < 170 ? 'bcbcdefLL'[ri(9)] : 'a', p = c === 'L' ? { t: 'b', w: 2, h: 2, cut: ri(4) } : { t: 'b', w: SHAPES[c][0], h: SHAPES[c][1] }, z = c === 'L' ? 3 : p.w * p.h;
    if (z > left() - R.empty) continue;
    if (add(p, [ri(W), ri(H), 0]) && c === 'a') ones++;
  }
  if (left() !== R.empty || ones > (R.ones || 2)) continue;
  tries++;
  const P = C.prepare({ w: W, h: H, room, parts }), id = new Map([[C.key(P, st), 0]]), sts = [st], adj = [];
  for (let a = 0; a < sts.length && sts.length < CAP && Date.now() < end + 5000; a++) {
    adj[a] = [];
    for (const m of C.moves(P, sts[a])) { const k = C.key(P, m.st); let j = id.get(k); if (j === undefined) { j = sts.length; id.set(k, j); sts.push(m.st); } adj[a].push(j); }
  }
  if (sts.length < 25 || adj.length < sts.length || sts.length >= CAP) continue;
  const found = [];
  for (const e of new Set(sts.map(t => t[0][1] * W + t[0][0]))) for (let d = 0; d < 4; d++) {
    const x = e % W, y = e / W | 0; let u = x, v = y, clear = true;                 // 出口の先は、部屋の外だけが続いていること
    for (;;) { u += C.DIR[d][0]; v += C.DIR[d][1]; if (u < 0 || v < 0 || u >= W || v >= H) break; if (C.at(P, u, v) >= 0) { clear = false; break; } }
    if (!clear) continue;
    // どの手も逆にたどれるので、出口からそのまま広げてよい
    const D = new Int16Array(sts.length).fill(-1), q = []; sts.forEach((t, i) => { if (t[0][0] === x && t[0][1] === y) { D[i] = 0; q.push(i); } });
    for (let a = 0; a < q.length; a++) for (const j of adj[q[a]]) if (D[j] < 0) { D[j] = D[q[a]] + 1; q.push(j); }
    const top = Math.min(R.par[1], D[q[q.length - 1]]); if (top < R.par[0]) continue;
    const c = q.filter(i => D[i] === top); for (let n = 0; n < 4; n++) found.push([top, c[ri(c.length)], x, y, d]);
  }
  found.sort((a, b) => b[0] - a[0]); let mine = null;
  for (const [, z, x, y, d] of found.slice(0, 16)) {
    P.exit = [x, y]; P.dir = d; const path = C.solve(P, sts[z]), used = new Set(path.map(m => m.i));
    let rot = 0, car = 0, gcar = 0, gs = 0, bs = 0, run = 0; for (const m of path) { const p = parts[m.i]; if (m.dir) { rot++; if (m.ride.includes(0)) car++; if (m.ride.some(j => j)) gcar++; } else if (p.t === 'g') gs++; else if (p.t === 'b') bs++; else run++; }
    const has = k => k === 'car' ? car : k === 'gcar' ? gcar : k === 'gs' ? gs : k === 'bs' ? bs : k === 'rot' ? rot : k === 'full' ? parts.some((p, i) => p.k === 4 && !p.pin && used.has(i)) : k === 'L' ? parts.some((p, i) => p.cut !== undefined && used.has(i)) : 0;
    if (!(R.must || []).every(has)) continue;
    const mov = parts.map((p, i) => i).filter(i => !(parts[i].pin && parts[i].k === 4)), score = path.length + 10 * used.size / mov.length + Math.min(rot, 6) * .6 + Math.min(car, 3) + Math.min(gcar, 3) + Math.min(gs, 4) * .5;
    if (!mine || score > mine.score) mine = { score: +score.toFixed(1), moves: path.length, use: used.size + '/' + mov.length, rot, car, gcar, gs, bs, states: sts.length, spec: +process.argv[2], w: W, h: H, room, exit: [x, y], dir: d, parts, st: sts[z] };
  }
  if (mine) { best.push(mine); best.sort((a, b) => b.score - a.score); best.length = Math.min(best.length, 3); }
}
console.error(process.argv[2], 'tries', tries, 'best', best.map(b => b.moves + ':' + b.score).join(' '));
best.forEach(b => console.log(JSON.stringify(b)));
