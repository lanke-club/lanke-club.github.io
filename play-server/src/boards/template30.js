// 预花潜猎：4 普狼；4 村民，1 预言家，1 花蝴蝶，1 潜行者，1 猎人
// 行动顺序：花蝴蝶，普狼，预言家，潜行者，猎人
// 拥抱决定狼人能否刀人、神能否用技能，所以花蝴蝶单独第一轮；第二轮狼人、预言家、潜行者。
import { wolves, seer, pickStep, F, scare } from './_lib.js';
import { stalker } from './template14.js';
export default {
  name: '预花潜猎',
  deck: { 普通狼人: 4, 普通村民: 4, 预言家: 1, 花蝴蝶: 1, 潜行者: 1, 猎人: 1 },
  night: () => [[pickStep({ id: 'hug', role: '花蝴蝶', title: '花蝴蝶请睁眼', label: '拥抱', notTwice: true, notSelf: false,
    text: (g, n) => ((F(g, n).hugs || 0) >= 2 ? '你已经永久失去了「拥抱」能力' : ''),
    cands: (g, n) => ((F(g, n).hugs || 0) >= 2 ? [] : g.seats.filter((x) => g.alive[x])),
    act(g, n, t) { F(g, n).hugs = (F(g, n).hugs || 0) + 1; scare(g, t, '拥抱'); } })], [wolves(), seer(), stalker()]],
};
