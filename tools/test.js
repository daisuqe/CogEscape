// ルールの確認： node test.js
const C = require('./core.js'), A = require('assert');
const G = (r, k, pin) => ({ t: 'g', r, k, pin }), B = (w, h) => ({ t: 'b', w, h }), O = { t: 'o' };
const mk = (w, h, ...ps) => [C.prepare({ w, h, exit: [0, 0], parts: ps.map(p => p[0]) }), ps.map(p => p[1])];
let P, s, t;
// 玉が欠けの外側の角にあり、回る途中で外のブロックに当たる → 回せる（右上の欠け → 右下）
[P, s] = mk(6, 4, [O, [3, 0, 0]], [G(2, 3, true), [2, 2, 1]], [B(1, 2), [4, 1, 0]]);
t = C.turn(P, s, 1, 1); A(t.ok); A.deepStrictEqual(t.st[0], [3, 3, 0]); A.deepStrictEqual(t.st[1], [2, 2, 2]);
// 途中で盤の外にはみ出しても回せる
[P, s] = mk(4, 4, [O, [3, 0, 0]], [G(2, 3, true), [2, 2, 1]]); A(C.turn(P, s, 1, 1).ok); A(C.turn(P, s, 1, -1).ok);
// 欠けの小さい可動歯車は、向きも一緒に回る。その欠けに入った玉も運ばれる
[P, s] = mk(4, 4, [O, [2, 0, 0]], [G(2, 3, true), [2, 2, 1]], [G(1, 3, false), [3, 1, 0]]);
t = C.turn(P, s, 1, 1); A(t.ok); A.deepStrictEqual(t.st, [[3, 2, 0], [2, 2, 2], [3, 3, 1]]);
// 同じ小歯車でも、軸が固定なら回せない
[P, s] = mk(4, 4, [O, [2, 0, 0]], [G(2, 3, true), [2, 2, 1]], [G(1, 3, true), [3, 1, 0]]); A(!C.turn(P, s, 1, 1).ok);
// 欠けに、同じ大きさの半円やブロックが入っていたら回せない
[P, s] = mk(8, 4, [O, [7, 3, 0]], [G(2, 3, true), [2, 2, 1]], [G(2, 2, false), [4, 2, 3]]);
for (const d of [1, -1]) { t = C.turn(P, s, 1, d); A(!t.ok); A.deepStrictEqual(t.by, [2]); }
[P, s] = mk(4, 4, [O, [2, 0, 0]], [G(2, 3, true), [2, 2, 1]], [B(1, 1), [3, 1, 0]]); A(!C.turn(P, s, 1, 1).ok);
// 途中のめり込みが半マス以上なら回せない：半円に乗った小歯車が、横の配管に深く食い込む（旧ステージ2の4手目）
[P, s] = mk(6, 6, [O, [5, 0, 0]], [G(2, 3, true), [4, 4, 0]], [G(2, 2, false), [2, 2, 1]], [G(1, 3, false), [2, 1, 0]], [B(2, 1), [3, 0, 0]], [B(3, 1), [3, 1, 0]]);
t = C.turn(P, s, 2, 1); A(!t.ok); A(t.t < 1); A.deepStrictEqual(t.by, [5]);
// 円の外側にある枠やブロックは、途中で当たっても無視する（ステージ1の盤）
[P, s] = mk(5, 5, [O, [0, 0, 0]], [G(2, 3, true), [3, 2, 2]], [G(1, 2, false), [4, 3, 0]], [B(3, 1), [0, 4, 0]], [B(1, 2), [0, 2, 0]], [B(2, 1), [3, 4, 0]]);
A(C.occupancy(P, s)); for (const d of [1, -1]) A(C.turn(P, s, 1, d).ok);
// 部屋の外（#）には入れない。出ていく方向は、外に面した側
{ const Q = C.prepare({ w: 3, h: 3, room: ['..#', '...', '#..'], exit: [1, 0], parts: [O, B(1, 1)] }), q = [[1, 0, 0], [1, 1, 0]];
  A.strictEqual(Q.dir, 0); A(!C.step(Q, q, 0, 0).ok); A(C.step(Q, q, 0, 2).ok); A(!C.step(Q, [[0, 1, 0], [1, 1, 0]], 0, 1).ok); }
// L 字：欠けた隅のマスは空いていて、ほかの部品が入れる
for (const [cut, x, y] of [[0, 1, 0], [1, 1, 1], [2, 0, 1], [3, 0, 0]]) { [P, s] = mk(2, 2, [O, [x, y, 0]], [{ t: 'b', w: 2, h: 2, cut }, [0, 0, 0]]); A(C.occupancy(P, s)); A.strictEqual(C.cells(P, 1, s[1]).length, 3); }
// 一周の歯車：回す手はない。可動なら、ずらせて、大きい歯車の欠けに入ると運ばれる
[P, s] = mk(4, 4, [O, [0, 3, 0]], [G(2, 3, true), [2, 2, 1]], [G(1, 4, false), [3, 1, 0]]); s[0] = [3, 1, 0]; A(!C.occupancy(P, s));
[P, s] = mk(5, 4, [O, [4, 3, 0]], [G(2, 3, true), [2, 2, 1]], [G(1, 4, false), [3, 1, 0]]);
A(C.moves(P, s).every(m => !(m.i === 2 && m.dir))); t = C.turn(P, s, 1, 1); A(t.ok); A.deepStrictEqual(t.st[2], [3, 3, 0]);
[P, s] = mk(4, 4, [O, [0, 0, 0]], [G(1, 4, true), [2, 2, 0]]); A(C.moves(P, s).every(m => m.i === 0));
// どの手も、逆の手で元に戻せる
for (const l of require('./levels.js')) { const Q = C.prepare(l); let st = l.st;
  for (let n = 0; n < 400; n++) { const ms = C.moves(Q, st), m = ms[n * 7919 % ms.length]; A(C.occupancy(Q, m.st)); A(C.moves(Q, m.st).some(b => C.key(Q, b.st) === C.key(Q, st))); st = m.st; } }
console.log('ルールの確認 OK');
