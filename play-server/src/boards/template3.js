// 预女猎尾：4 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 九尾妖狐
// 行动顺序：普狼，预言家，女巫，猎人，九尾妖狐
// 九尾妖狐得知的尾巴数要计入当夜即将死亡的玩家，所以排在女巫之后单独一轮。
import { wolves, seer, witch, info, seatsOf, die } from './_lib.js';
import { resolve } from '../engine/night.js';
const fox = (g) => seatsOf(g, '九尾妖狐')[0];
function tails(g, dying = []) {
  let t = 9;
  for (const n of g.seats) {
    if (n === fox(g) || (g.alive[n] && !dying.includes(n))) continue;
    t -= g.kind[n] === '神' ? 2 : g.kind[n] === '民' ? 1 : 0;
  }
  return Math.max(0, t);
}
export default {
  name: '预女猎尾',
  deck: { 普通狼人: 4, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 九尾妖狐: 1 },
  night: () => [[wolves(), seer()], [witch()], [info({ id: 'tails', role: '九尾妖狐', title: '九尾妖狐请睁眼', text: (g) => `你现在有 ${tails(g, resolve(g).map((d) => d.seat))} 条尾巴` })]],
  dawn(g, deaths) {
    const f = fox(g);
    if (g.alive[f] && !deaths.some((d) => d.seat === f) && tails(g, deaths.map((d) => d.seat)) === 0) return [...deaths, { seat: f, cause: '尾巴' }];
  },
  onDeath(g, n, opts, follow) {
    const f = fox(g);
    if (g.phase === 'day' && f !== n && g.alive[f] && tails(g) === 0) die(g, f, { cause: '尾巴', why: '九尾妖狐失去了所有尾巴', out: follow });
  },
};
