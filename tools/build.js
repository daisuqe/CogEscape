// 全部の面を解いて確かめ、ルール（core.js）と面を ../index.html に埋め込む
const fs = require('fs'), path = require('path'), C = require('./core.js');
const out = require('./levels.js').map((l, n) => {
  const P = C.prepare(l), o = C.occupancy(P, l.st);
  if (!o) throw Error(`${n + 1}面: 部品が重なっているか、はみ出している`);
  const sol = C.solve(P, l.st);
  if (!sol || !sol.length) throw Error(`${n + 1}面: 解けない`);
  console.log(`${n + 1}面 ${l.w}x${l.h} 部品${l.parts.length} 空き${o.filter((v, c) => v < 0 && C.at(P, c % P.w, c / P.w | 0) >= 0).length} 最短${sol.length}手（回す${sol.filter(m => m.dir).length} ずらす${sol.filter(m => m.path).length}）`);
  return { ...l, par: sol.length };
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
