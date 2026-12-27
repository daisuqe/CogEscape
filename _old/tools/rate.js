// 面の難しさの見積もり
const C = require('./core.js');
const inflate = l => ({ ...l, g: l.g.map(([x, y, r, k]) => ({ x, y, r, k })) });
// 歯車の並びを、回転・裏返しで同じものが同じ文字列になるように表す
function shape({ w, h, g }) {
  const out = [];
  for (let f = 0; f < 8; f++) out.push(g.map(o => {
    let x = o.x, y = o.y, a = w, b = h;
    if (f & 1) x = a - x; if (f & 2) y = b - y; if (f & 4) [x, y] = [y, x];
    return [x, y, o.r, o.k].join('');
  }).sort().join(' '));
  return out.sort()[0];
}
function rate(l) {
  const P = C.prepare(inflate(l)), s0 = { rot: l.rot, balls: l.balls }, path = C.solve(P, s0);
  if (!path) return null;
  let st = s0, sw = 0, prep = 0, back = 0, last = -1;
  const far = c => Math.abs(c % P.w - P.exit % P.w) + Math.abs((c / P.w | 0) - (P.exit / P.w | 0));
  for (const [i, d] of path) {
    const t = C.turn(P, st, i, d);
    if (i !== last) sw++; last = i;
    if (!t.moved.length) prep++;                                   // 玉を運ばない「段取り」の手
    else if (far(t.st.balls[0]) > far(st.balls[0])) back++;        // 出口から遠ざかる手
    st = t.st;
  }
  // 手数より「歯車の持ち替え」「段取り」「遠回り」を重く見る
  const score = +(path.length * .5 + sw + prep * .5 + back * .7).toFixed(1);
  return { moves: path.length, sw, prep, back, used: new Set(path.map(m => m[0])).size, score };
}
module.exports = { rate, shape, inflate };
