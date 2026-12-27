// 候補を文字で見る： node show.js <ファイル...>   @ = ロボット、固定の歯車は大文字の記号
const C = require('./core.js'), fs = require('fs');
for (const f of process.argv.slice(2)) fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).forEach((l, n) => {
  const b = JSON.parse(l), P = C.prepare(b), o = C.occupancy(P, b.st);
  console.log(`== ${f.split('/').pop()}#${n} 手${b.moves} 使用${b.use} 回${b.rot} 玉運${b.car} 歯運${b.gcar} 歯ずらし${b.gs} 塊${b.bs} 状態${b.states} 出口${b.exit}/${'右下左上'[b.dir]}  ${b.parts.map((p, i) => p.t === 'g' ? i + ':' + 'r' + p.r + 'k' + p.k + (p.pin ? '固' : '') : p.cut !== undefined ? i + ':L' : '').filter(Boolean).join(' ')}`);
  for (let y = 0; y < b.h; y++) console.log('   ' + [...Array(b.w).keys()].map(x => C.at(P, x, y) < 0 ? ' ' : o[y * b.w + x] < 0 ? '.' : o[y * b.w + x].toString(16).replace(/^0$/, '@')).join(''));
});
