// 全部の面を解いて確かめ、ルール（core.js）と面を ../index.html に埋め込む
const fs = require('fs'), path = require('path'), C = require('./core.js'), { rate, shape, inflate } = require('./rate.js');
const shapes = new Map();
const out = require('./levels.js').map((l, n) => {
  const lv = inflate(l), P = C.prepare(lv), occ = C.occupancy(P, l.rot);
  if (!occ || l.balls.some(b => occ[b] >= 0)) throw Error(`${n + 1}面: 重なっている`);
  const R = rate(l);
  if (!R || !R.moves) throw Error(`${n + 1}面: 解けない`);
  const s = shape(lv);
  if (shapes.has(s)) throw Error(`${n + 1}面: ${shapes.get(s)}面と同じ並び`);
  shapes.set(s, n + 1);
  console.log(`${n + 1}面 ${l.w}x${l.h} 歯車${l.g.length}(パックマン形${l.g.filter(g => g[3] === 3).length}) 最短${R.moves} 持ち替え${R.sw} 段取り${R.prep} 遠回り${R.back} 難しさ${R.score}`);
  return { ...lv, par: R.moves };
});
const f = path.join(__dirname, '../index.html');
let h = fs.readFileSync(f, 'utf8');
const put = (tag, body) => {
  const a = `/*<${tag}>*/`, b = `/*</${tag}>*/`, i = h.indexOf(a), j = h.indexOf(b);
  if (i < 0 || j < 0) throw Error(tag + ' の目印がない');
  h = h.slice(0, i + a.length) + '\n' + body + '\n' + h.slice(j);
};
put('CORE', fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8').replace(/\r/g, '').replace(/^if \(typeof module.*\n/m, '').trim());
put('LEVELS', 'const LEVELS = [\n' + out.map(l => JSON.stringify(l)).join(',\n') + '\n];');
fs.writeFileSync(f, h);
