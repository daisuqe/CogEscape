/* 盤のルール（ゲーム本体と面の生成の両方で使う。build.js が index.html に埋め込む）
   歯車 g = {x,y,r,k}  x,y = 中心（マス目の交点） r = 半径 1|2  k = 3（パックマン形）|2（半円）
   向き d = 0..3。四半分は 0=右上 1=右下 2=左下 3=左上（時計回り）。向き d の歯車は d, d+1,(d+2) を占める
   円どうしが同じマスに入ると必ず重なるので、マスの取り合いだけで正確に判定できる */
const Core = (() => {
  const Q = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  function prepare(lv) {
    const { w, h } = lv;
    // quad[i][q] = 歯車 i の四半分 q のマス。同じ添字どうしは 90 度回すと重なる
    const quad = lv.g.map(g => Q.map((_, q) => {
      const out = [];
      for (let a = 0; a < g.r; a++) for (let b = 0; b < g.r; b++) {
        let u = a + .5, v = -(b + .5);
        for (let n = 0; n < q; n++) [u, v] = [-v, u];
        out.push(Math.floor(g.y + v) * w + Math.floor(g.x + u));
      }
      return out;
    }));
    return { ...lv, quad, n: lv.g.length, size: w * h };
  }
  function occupancy(P, rot) {
    const o = new Int8Array(P.size).fill(-1);
    for (let i = 0; i < P.n; i++) for (let k = 0; k < P.g[i].k; k++)
      for (const c of P.quad[i][(rot[i] + k) & 3]) { if (o[c] >= 0) return null; o[c] = i; }
    return o;
  }
  // 歯車 i を dir（1=時計回り, -1=反時計回り）に 90 度。動けなければ {ok:false, by}
  function turn(P, st, i, dir, occ) {
    const o = occ || occupancy(P, st.rot), k = P.g[i].k, d = st.rot[i];
    const from = dir > 0 ? (d + k) & 3 : (d + 3) & 3, to = (from + dir + 4) & 3;
    const A = P.quad[i][from], B = P.quad[i][to];
    for (const c of A) if (o[c] >= 0) return { ok: false, by: o[c] };
    let moved = null, balls = st.balls;
    for (let b = 0; b < balls.length; b++) {
      const j = A.indexOf(balls[b]);
      if (j < 0) continue;
      const c = B[j];
      if ((o[c] >= 0 && o[c] !== i) || st.balls.includes(c)) return { ok: false, by: o[c] >= 0 ? o[c] : -1, ball: b };
      if (!moved) { moved = []; balls = balls.slice(); }
      balls[b] = c; moved.push(b);
    }
    const rot = st.rot.slice(); rot[i] = (d + dir + 4) & 3;
    return { ok: true, st: { rot, balls }, moved: moved || [] };
  }
  const solved = (P, balls) => balls[0] === P.exit;
  function key(P, st) {
    let v = 0;
    for (const r of st.rot) v = v * 4 + r;
    const b = st.balls.length > 1 ? st.balls.slice().sort((a, c) => a - c) : st.balls;
    for (const c of b) v = v * 64 + c;
    return v;
  }
  // 最短手順 [[歯車, 向き], ...]。解けなければ null
  function solve(P, start, cap = 400000) {
    if (solved(P, start.balls)) return [];
    const seen = new Set([key(P, start)]), q = [{ st: start, p: -1 }];
    for (let s = 0; s < q.length && q.length < cap; s++) {
      const o = occupancy(P, q[s].st.rot);
      for (let i = 0; i < P.n; i++) for (const dir of [1, -1]) {
        const t = turn(P, q[s].st, i, dir, o);
        if (!t.ok) continue;
        const k = key(P, t.st);
        if (seen.has(k)) continue;
        seen.add(k); q.push({ st: t.st, p: s, m: [i, dir] });
        if (solved(P, t.st.balls)) {
          const path = [];
          for (let e = q.length - 1; e > 0; e = q[e].p) path.unshift(q[e].m);
          return path;
        }
      }
    }
    return null;
  }
  return { Q, prepare, occupancy, turn, solved, key, solve };
})();
if (typeof module !== 'undefined') module.exports = Core;
