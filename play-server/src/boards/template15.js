// 石像鬼 - 预女猎墓：1 石像鬼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守墓人
// 行动顺序：石像鬼，普狼，预言家，女巫，猎人，守墓人
// 石像鬼不和狼人见面，它的查验与狼人互不影响；守墓人只是得知信息。
// 第一轮：石像鬼、狼人、预言家、守墓人；第二轮：女巫。其他狼人都死后，石像鬼独自在狼人环节刀人。
import { wolves, seer, witch, pickStep, info, aim, identity } from './_lib.js';
export const gargoyle = (o = {}) => pickStep({ id: 'gargoyle', role: '石像鬼', title: '石像鬼请睁眼', label: '查验', ...o, act(g, n, t) { return `${t} 号是${identity(g, aim(g, n, t, '石像鬼'))}`; } });
export function graveInfo(g) {
  const v = g.votes.filter((x) => x.day === g.day && x.exiled);
  if (!v.length) return '上一个白天没有人被放逐';
  const t = v[v.length - 1].exiled;
  return `上一个白天被放逐的 ${t} 号${g.camp[t] === '狼' ? '是' : '不是'}狼人`;
}
export default {
  name: '石像鬼 - 预女猎墓',
  deck: { 石像鬼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守墓人: 1 },
  night: () => [[gargoyle(), wolves(), seer(), info({ id: 'grave', role: '守墓人', title: '守墓人请睁眼', text: graveInfo })], [witch()]],
};
