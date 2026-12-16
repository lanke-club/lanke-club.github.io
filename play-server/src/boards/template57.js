// 利维坦 - 预女猎思：1 利维坦，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 沉思者
// 行动顺序：普狼和利维坦，预言家，女巫，猎人，沉思者。沉思者没有夜间操作。
// 第一轮：狼人、预言家；第二轮：女巫。
import { wolves, seer, witch, living, say } from './_lib.js';
const lastWolf = (g, n) => !living(g).some((x) => x !== n && g.kind[x] === '狼');
const lastGod = (g, n) => !living(g).some((x) => x !== n && g.kind[x] === '神');
export default {
  name: '利维坦 - 预女猎思',
  deck: { 利维坦: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 沉思者: 1 },
  night: () => [[wolves(), seer()], [witch()]],
  shield: (g, t) => g.roles[t] === '沉思者' && !lastGod(g, t),
  redirectDeath(g, n, opts) {
    if (opts.night || g.phase !== 'day' || g.roles[n] !== '利维坦' || lastWolf(g, n)) return;
    say(g, `${n} 号没有死亡`);
    return 'cancel';
  },
};
