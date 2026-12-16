// 预女猎白混：4 普狼；3 村民，1 混血儿，1 预言家，1 女巫，1 猎人，1 白痴
// 行动顺序：混血儿，普狼，预言家，女巫，猎人，白痴
// 第一夜第一轮：混血儿认父、狼人刀人、预言家查验互不影响（预言家查混血儿总是好人），同时进行。第二轮：女巫。
import { wolves, seer, witch, pickStep, F } from './_lib.js';
export default {
  name: '预女猎白混',
  deck: { 普通狼人: 4, 普通村民: 3, 混血儿: 1, 预言家: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  night: (g) => [[g.night === 1 && pickStep({ id: 'kin', role: '混血儿', title: '混血儿请睁眼', label: '选为血亲', must: true,
    act(g, n, t) { g.camp[n] = g.camp[t] === '狼' ? '狼' : '好'; F(g, n).campHidden = true; return `你选择 ${t} 号作为血亲（你不会得知他的阵营）`; } }),
  wolves(), seer()], [witch()]],
};
