// 黑狼王 - 预女猎术：1 黑狼王，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 魔术师
// 行动顺序：魔术师，普狼和黑狼王，预言家，女巫，猎人，黑狼王
// 交换影响狼刀和所有神的技能：狼人的刀在第一轮结束时才结算，可以与魔术师同轮；
// 预言家的结果要按交换后的人给出，所以排在第二轮（与女巫同轮）。女巫得知的刀口不受交换影响。
import { wolves, seer, witch, solo, T, M, living, result } from './_lib.js';
const swap = () => solo({ id: 'swap', role: '魔术师', title: '魔术师请睁眼',
  text: (g) => (M(g, 'swapped', []).length ? `已交换过的号码：${M(g, 'swapped', []).join('、')}` : ''),
  forms: (g) => [{ id: 'swap', label: '交换这两名玩家', ...T(living(g).filter((x) => !M(g, 'swapped', []).includes(x)), 2, 2) }, { id: 'pass', label: '不交换' }],
  act(g, n, form, ts) {
    if (form !== 'swap') return result(g, 'swap', n, '你今晚没有交换');
    M(g, 'swapped', []).push(...ts);
    g.nd.swap = ts;
    result(g, 'swap', n, `你交换了 ${ts[0]} 号和 ${ts[1]} 号`);
  } });
export default {
  name: '黑狼王 - 预女猎术',
  deck: { 黑狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 魔术师: 1 },
  night: () => [[swap(), wolves()], [seer(), witch()]],
  aim(g, ctx) {
    const s = g.nd.swap;
    if (!s || ctx.by === '魔术师' || !(ctx.god || ctx.wolf)) return;
    if (ctx.t === s[0]) ctx.t = s[1]; else if (ctx.t === s[1]) ctx.t = s[0];
  },
};
