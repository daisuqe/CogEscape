/* 盤のルール（ゲーム本体と面の生成の両方で使う。build.js が index.html に埋め込む）
   部屋  w×h の長方形。room = ['..##', ...] があれば、# のマスは部屋の外。exit = 出口のマス、dir = 出ていく方向（省けば外に面した側）
   部品  {t:'b',w,h}      ブロック。スライドできる。位置 = 左上のマス
         {t:'b',w:2,h:2,cut}  L 字のブロック。cut = 欠けた隅 0=右上 1=右下 2=左下 3=左上
         {t:'g',r,k,pin}  歯車。r = 半径 1|2、k = 4（一周）|3（パックマン形）|2（半円）、pin = 軸が固定。位置 = 中心の交点
         {t:'o'}          赤いロボット（1 マス）。スライドできる。かならず先頭の部品
                          一周の歯車は回しても何も変わらないので、手に数えない。向きはいつも 0
   状態  [x, y, d] の配列。d は歯車の向き 0..3。四半分は 0=右上 1=右下 2=左下 3=左上で、d から k 個ぶんを占める
   回転は、90 度回した先に入れることと、途中で、歯車の円の内側にある部品に半マス以上めり込まないことが条件。
   円の外側にある枠や部品に当たるのは、現実には無理でも無視する。
   歯車の欠けた部分に入っている玉と小さい可動の歯車は、一緒に回る */
const Core = (() => {
  const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  // マスの番号。部屋の外なら -1
  const at = (P, x, y) => x < 0 || y < 0 || x >= P.w || y >= P.h || P.room && P.room[y][x] === '#' ? -1 : y * P.w + x;
  function quad(P, g, x, y, q) {
    const out = [];
    for (let a = 0; a < g.r; a++) for (let b = 0; b < g.r; b++) {
      let u = a + .5, v = -(b + .5);
      for (let n = 0; n < q; n++) [u, v] = [-v, u];
      const cx = Math.floor(x + u), cy = Math.floor(y + v);
      out.push(at(P, cx, cy));
    }
    return out;
  }
  function prepare(lv) {
    const P = { ...lv, n: lv.parts.length, memo: lv.parts.map(() => []) };
    if (P.exit && P.dir === undefined) P.dir = [0, 2, 3, 1].find(d => at(P, P.exit[0] + DIR[d][0], P.exit[1] + DIR[d][1]) < 0);
    return P;
  }
  const missing = (p, x, y) => p.cut !== undefined && x === (p.cut < 2 ? 1 : 0) && y === (p.cut === 1 || p.cut === 2 ? 1 : 0);
  // 部品 i が状態 s のときに占めるマス。盤からはみ出すなら null
  function cells(P, i, s) {
    const m = P.memo[i], k = (s[1] * 16 + s[0]) * 4 + s[2];
    if (s[0] < 0 || s[1] < 0) return null;
    if (m[k] !== undefined) return m[k];
    const p = P.parts[i], out = [];
    if (p.t === 'g') for (let q = 0; q < p.k; q++) out.push(...quad(P, p, s[0], s[1], (s[2] + q) & 3));
    else for (let y = 0; y < (p.h || 1); y++) for (let x = 0; x < (p.w || 1); x++)
      if (!missing(p, x, y)) out.push(at(P, s[0] + x, s[1] + y));
    return m[k] = out.includes(-1) ? null : out;
  }
  function occupancy(P, st) {
    const o = new Int8Array(P.w * P.h).fill(-1);
    for (let i = 0; i < P.n; i++) {
      const cs = cells(P, i, st[i]);
      if (!cs) return null;
      for (const c of cs) { if (o[c] >= 0) return null; o[c] = i; }
    }
    return o;
  }
  // 入れないときは、じゃまをしている部品の番号の配列を返す（盤の外は -1）
  function blockers(P, o, i, s) {
    const cs = cells(P, i, s);
    return cs ? [...new Set(cs.map(c => o[c]).filter(v => v >= 0 && v !== i))] : [-1];
  }
  const put = (st, i, s) => { const n = st.slice(); n[i] = s; return n; };
  const canSlide = (P, i) => !P.parts[i].pin;
  function step(P, st, i, d, o = occupancy(P, st)) {
    if (!canSlide(P, i)) return { ok: false, by: [i] };
    const s = [st[i][0] + DIR[d][0], st[i][1] + DIR[d][1], st[i][2]], by = blockers(P, o, i, s);
    return by.length ? { ok: false, by } : { ok: true, st: put(st, i, s) };
  }
  // 歯車 i の欠けにすっぽり入っていて、一緒に回るもの：赤いロボットと、軸が固定でない、ひとまわり小さい歯車
  function riders(P, st, i) {
    const g = P.parts[i], [x, y, d] = st[i], gap = [], out = [];
    for (let q = g.k; q < 4; q++) gap.push(...quad(P, g, x, y, (d + q) & 3));
    P.parts.forEach((p, j) => {
      if (j === i || !(p.t === 'o' || (p.t === 'g' && !p.pin && p.r < g.r))) return;
      if (cells(P, j, st[j]).every(c => gap.includes(c))) out.push(j);
    });
    return out;
  }
  // 点 (x, y) が部品のどれだけ内側にあるか（負なら外）。s = [x, y, 向き（小数も可）]
  function inside(p, s, x, y) {
    if (p.t === 'b') {
      let v = Math.min(x - s[0], s[0] + p.w - x, y - s[1], s[1] + p.h - y);
      if (p.cut !== undefined) { const a = s[0] + (p.cut < 2 ? 1 : 0), b = s[1] + (p.cut === 1 || p.cut === 2 ? 1 : 0); v = Math.min(v, Math.max(a - x, x - a - 1, b - y, y - b - 1)); }
      return v - .035;
    }
    if (p.t === 'o') return .4 - Math.hypot(x - s[0] - .5, y - s[1] - .5);
    const dx = x - s[0], dy = y - s[1], a = s[2] * Math.PI / 2, c = Math.cos(a), n = Math.sin(a), u = dx * c + dy * n, v = dy * c - dx * n;   // 向き 0 に戻した座標
    const cut = p.k === 4 ? p.r : p.k === 2 ? u : u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v);   // 欠けの辺までの距離
    return Math.min(p.r - .045 - Math.hypot(dx, dy), cut);
  }
  // 一緒に回る部品 j が、歯車 i のまわりを 90 度回る途中で、部品 m にいちばん深くめり込むところ
  // deep = 重なった部分（歯車 i の円の内側だけ）に入る円の直径
  const STEPS = 18, GRID = .06, LIMIT = .5;
  function sweep(P, st, i, j, dir, m) {
    const k = [i, st[i], j, st[j], dir, m, st[m]].join(), memo = P.swept || (P.swept = new Map());
    if (memo.has(k)) return memo.get(k);
    const p = P.parts[j], h = p.t === 'o' ? .5 : 0, R = p.t === 'o' ? .4 : p.r, [gx, gy] = st[i], u = st[j][0] + h - gx, v = st[j][1] + h - gy;
    // 円で囲んで見積もっても上限に届かないなら、細かく調べない
    const near = (X, Y) => {
      const q = P.parts[m], [x, y] = st[m];
      if (q.t !== 'b') return R + (q.t === 'o' ? .4 : q.r) - Math.hypot(X - x - (q.t === 'o' ? .5 : 0), Y - y - (q.t === 'o' ? .5 : 0));
      return R - Math.hypot(Math.max(x - X, 0, X - x - q.w), Math.max(y - Y, 0, Y - y - q.h));
    };
    let best = { deep: 0 };
    for (let t = 1; t < STEPS; t++) {
      const a = dir * t / STEPS * Math.PI / 2, c = Math.cos(a), n = Math.sin(a), X = gx + u * c - v * n, Y = gy + u * n + v * c;
      if (near(X, Y) < LIMIT) continue;
      const s = [X - h, Y - h, st[j][2] + dir * t / STEPS];
      for (let x = X - R; x <= X + R; x += GRID) for (let y = Y - R; y <= Y + R; y += GRID) {
        const o = Math.min(P.parts[i].r - Math.hypot(x - gx, y - gy), inside(P.parts[m], st[m], x, y));
        if (o * 2 <= best.deep) continue;
        const d = 2 * Math.min(o, inside(p, s, x, y)); if (d > best.deep) best = { deep: d, t: t / STEPS, x, y, m };
      }
    }
    memo.set(k, best); return best;
  }
  // 90 度回す。まず回し終わった形を見る：歯車と、一緒に回るものが、ほかの部品と重ならず盤に収まればよい
  // 次に、一緒に回るものが途中で半マス以上めり込まないかを見る（歯車 i 自身は、自分の円の中しか通らないので調べなくてよい）
  // だめなら by = じゃまな部品（-1 は盤の外）、hit = ぶつかる場所、t = どこまで回したところか（1 で 90 度）
  function turn(P, st, i, dir, o = occupancy(P, st)) {
    const [x, y, d] = st[i], ride = riders(P, st, i), n = st.slice(), by = new Set(), hit = [];
    n[i] = [x, y, (d + dir + 4) & 3];
    for (const j of ride) {
      const h = P.parts[j].t === 'o' ? .5 : 0, u = st[j][0] + h - x, v = st[j][1] + h - y;
      n[j] = [x - v * dir - h, y + u * dir - h, h || P.parts[j].k === 4 ? 0 : (st[j][2] + dir + 4) & 3];
    }
    for (const j of [i, ...ride]) {
      const cs = cells(P, j, n[j]);
      if (!cs) { by.add(-1); continue; }
      for (const c of cs) if (o[c] >= 0 && o[c] !== i && !ride.includes(o[c])) { by.add(o[c]); hit.push([c % P.w + .5, (c / P.w | 0) + .5]); }
    }
    if (by.size) return { ok: false, by: [...by], hit, ride, t: 1 };
    for (const j of ride) for (let m = 0; m < P.n; m++) {
      if (m === i || ride.includes(m)) continue;
      const w = sweep(P, st, i, j, dir, m);
      if (w.deep >= LIMIT) return { ok: false, by: [m], hit: [[w.x, w.y]], ride, t: w.t };
    }
    return { ok: true, st: n, ride };
  }
  const solved = (P, st) => st[0][0] === P.exit[0] && st[0][1] === P.exit[1];
  // 1 手 = 90 度の回転、または 1 つの部品を続けてずらすこと（何マスでも、途中で曲がってもよい）
  function moves(P, st) {
    const out = [], o = occupancy(P, st);
    for (let i = 0; i < P.n; i++) {
      if (P.parts[i].t === 'g' && P.parts[i].k < 4) for (const dir of [1, -1]) { const t = turn(P, st, i, dir, o); if (t.ok) out.push({ i, dir, st: t.st, ride: t.ride }); }
      if (!canSlide(P, i)) continue;
      const seen = new Set([st[i][1] * 16 + st[i][0]]), q = [{ s: st[i], path: [] }];
      for (const e of q) for (let d = 0; d < 4; d++) {
        const s = [e.s[0] + DIR[d][0], e.s[1] + DIR[d][1], e.s[2]], k = s[1] * 16 + s[0];
        if (seen.has(k) || blockers(P, o, i, s).length) continue;
        seen.add(k); const path = [...e.path, d]; q.push({ s, path }); out.push({ i, path, st: put(st, i, s) });
      }
    }
    return out;
  }
  // 同じ種類の部品どうしは入れ替わっても同じ状態とみなす
  function key(P, st) {
    if (!P.kind) P.kind = P.parts.map(p => p.t === 'b' ? p.cut === undefined ? p.w * 4 + p.h : 20 + p.cut : p.t === 'g' ? 32 + p.r * 8 + p.k * 2 + (p.pin ? 1 : 0) : 0);
    return st.map((s, i) => String.fromCharCode(P.kind[i] * 1024 + (s[1] * 16 + s[0]) * 4 + s[2])).sort().join('');
  }
  function solve(P, start, cap = 300000) {
    if (solved(P, start)) return [];
    const seen = new Set([key(P, start)]), q = [{ st: start, p: -1 }];
    for (let s = 0; s < q.length && q.length < cap; s++) for (const m of moves(P, q[s].st)) {
      const k = key(P, m.st);
      if (seen.has(k)) continue;
      seen.add(k); q.push({ st: m.st, p: s, m });
      if (solved(P, m.st)) { const path = []; for (let e = q.length - 1; e > 0; e = q[e].p) path.unshift(q[e].m); return path; }
    }
    return null;
  }
  return { DIR, at, prepare, riders, cells, occupancy, step, turn, moves, solved, key, solve, canSlide };
})();
if (typeof module !== 'undefined') module.exports = Core;
