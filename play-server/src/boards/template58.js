// 怪人：4 普狼，1 怪人（第三方，民）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：怪人，普狼，守卫，预言家，女巫，猎人（怪人夜里没有操作）
// 第一轮：狼人、守卫、预言家；第二轮：女巫。连续两夜两天（空刀平安夜 + 连续平票平安日）判和局。
import { wolves, seer, witch, guard, endGame, flip, say, count, peaceDraw, peaceNight, peaceDay, checkWin } from './_lib.js';
export default {
  name: '怪人',
  deck: { 普通狼人: 4, 怪人: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch()]],
  onExile(g, n) { if (g.roles[n] === '怪人') { flip(g, n); say(g, `${n} 号被放逐，翻牌是怪人`); endGame(g, '第三方阵营', '怪人被放逐'); return 'done'; } },
  dawn(g, deaths) { peaceNight(g, deaths); },
  afterDawn(g) { if (peaceDraw(g)) endGame(g, '和局', '连续两夜两天平安'); },
  dayEnd: () => [{ type: 'call', fn: 'hook', name: 'peace' }],
  calls: { peace(g) { peaceDay(g); if (peaceDraw(g)) endGame(g, '和局', '连续两夜两天平安'); } },
  win(g) {
    if (!count(g, (x) => g.kind[x] === '狼')) return '好人阵营';
    if (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民')) return '狼人阵营';
    return null;
  },
};
export { checkWin };
