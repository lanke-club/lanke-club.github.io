// 幽灵 - 预女猎守：1 幽灵，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：幽灵，普狼和幽灵，守卫，预言家，女巫，猎人
// 「附身」改变神技能落在谁身上，所以幽灵（第二夜起）单独第一轮；第二轮狼人、守卫、预言家；第三轮女巫。
import { wolves, seer, witch, guard, pickStep, F, M, living, say } from './_lib.js';
const pair = (g) => (g.mem.possess?.night === g.night ? g.mem.possess.pair : null);
export default {
  name: '幽灵 - 预女猎守',
  deck: { 幽灵: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: (g) => [g.night >= 2 && [pickStep({ id: 'possess', role: '幽灵', title: '幽灵请睁眼', label: '附身',
    cands: (g, n) => living(g).filter((x) => x !== n && !M(g, 'possessed', []).includes(x)),
    act(g, n, t) { M(g, 'possessed', []).push(t); g.mem.possess = { night: g.night, pair: [n, t] }; } })], [wolves(), guard(), seer()], [witch()]].filter(Boolean),
  aim(g, ctx) {
    const p = pair(g);
    if (!p || !ctx.god || ctx.antidote || !p.includes(ctx.t)) return;
    ctx.t = p.find((x) => x !== ctx.t);
  },
  redirectDeath(g, n, opts) {
    const p = pair(g);
    if (!p || opts.cause !== 'shoot' || !opts.night || !p.includes(n)) return;
    const o = p.find((x) => x !== n);
    if (!g.alive[o]) return;
    say(g, `${n} 号与 ${o} 号被「附身」，枪杀落在 ${o} 号身上`);
    return o;
  },
};
