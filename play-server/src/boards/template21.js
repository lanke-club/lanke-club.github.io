// 狼美人 - 预女猎白氓：1 狼美人，3 普狼；3 村民，1 老流氓，1 预言家，1 女巫，1 猎人，1 白痴
// 行动顺序：普狼和狼美人，狼美人，预言家，女巫，猎人，白痴，老流氓
// 老流氓没有夜间操作：夜里的致死技能让他「负伤」（他不知道），白天放逐投票结束后才死。
// 第一轮：狼人、预言家；第二轮：狼美人、女巫。
import { wolves, seer, witch, charmStep, charmDeath, F, living, die, say } from './_lib.js';
export default {
  name: '狼美人 - 预女猎白氓',
  deck: { 狼美人: 1, 普通狼人: 3, 普通村民: 3, 老流氓: 1, 预言家: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  night: () => [[wolves(), seer()], [charmStep(), witch()]],
  onDeath: (g, n, opts, follow) => charmDeath(g, n, opts, follow, (g, n, c) => g.roles[c] !== '老流氓'),
  shield(g, t) { if (g.roles[t] === '老流氓') { F(g, t).wounded = true; return true; } },
  dayEnd: () => [{ type: 'call', fn: 'hook', name: 'rogue' }],
  calls: { rogue(g) { for (const n of living(g)) if (F(g, n).wounded) { F(g, n).wounded = false; say(g, `${n} 号负伤死亡`); die(g, n, { cause: '负伤', lastWords: true, quiet: true }); } } },
};
