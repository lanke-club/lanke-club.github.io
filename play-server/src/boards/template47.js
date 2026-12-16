// 侍僧 - 预女猎牧：1 侍僧，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 牧师
// 行动顺序：牧师，被「侍奉」的普狼，普狼和侍僧，侍僧，预言家，女巫，猎人
// 牧师的「驱魔」决定哪个狼人进入「受洗」不能参与狼人行动，所以牧师（第二夜起）第一轮，同时被侍奉的普狼单独【双刀】；
// 第二轮狼人、预言家；第三轮侍僧「侍奉」、女巫。
import { wolves, seer, witch, solo, pickStep, F, T, living, seatsOf, tell, kill, aim, result, say, tuBian } from './_lib.js';
const aco = (g) => seatsOf(g, '侍僧')[0];
const priest = () => (g) => g.night >= 2 && pickStep({ id: 'exorcise', role: '牧师', title: '牧师请睁眼', label: '驱魔',
  text: (g, n) => (F(g, n).exLost ? '你已经永久失去了「驱魔」能力' : ''),
  cands: (g, n) => (F(g, n).exLost ? [] : living(g).filter((x) => x !== n)),
  act(g, n, t) {
    if (F(g, n).exLost) return '你已经失去了驱魔能力';
    const r = aim(g, n, t, '牧师');
    if (!r) return '没有结果';
    if (g.camp[r] === '狼') { Object.assign(F(g, r), { baptized: true, noWolfAct: true, noBoom: true }); tell(g, r, '你被牧师「驱魔」，进入「受洗」状态：白天不能自爆，夜间不能参与狼人行动'); return `${t} 号是狼人`; }
    g.nd.immune[r] = true; F(g, n).exLost = true;
    return `${t} 号是好人，他今晚不会死亡；你永久失去驱魔能力`;
  } });
const double = () => solo({ id: 'double', title: '被侍奉的普狼请睁眼', who: (g) => living(g).filter((n) => F(g, n).doubleKnife && !F(g, n).doubleUsed),
  forms: (g) => [{ id: 'kill', label: '双刀', danger: true, ...T(living(g)) }, { id: 'pass', label: '今晚不用' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'double', n, '你今晚没有用双刀'); F(g, n).doubleUsed = g.night; kill(g, aim(g, n, t, '双刀'), 'knife', '双刀'); result(g, 'double', n, `你双刀了 ${t} 号`); } });
export default {
  name: '侍僧 - 预女猎牧',
  deck: { 侍僧: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 牧师: 1 },
  night: (g) => [[priest()(g), double()], [wolves(), seer()], [pickStep({ id: 'serve', role: '侍僧', title: '侍僧请睁眼', label: '侍奉',
    cands: (g) => living(g).filter((x) => g.roles[x] === '普通狼人'), act(g, n, t) { g.mem.served = t; } }), witch()]],
  redirectDeath(g, n, opts) {
    const a = aco(g);
    if (n !== g.mem.served || opts.boom || !a || !g.alive[a]) return;
    g.mem.served = null; g.mem.reward = n;
    if (!opts.night) say(g, `侍僧 ${a} 号代替 ${n} 号死亡`);
    return a;
  },
  nightStart(g) { const r = g.mem.reward; if (r && g.alive[r] && !F(g, r).doubleKnife) { Object.assign(F(g, r), { doubleKnife: true, undying: true }); tell(g, r, '侍僧代替你死亡，你获得【双刀】（限一次）和【不朽】（夜间不会死亡）'); } },
  shield: (g, t) => !!F(g, t).undying,
  win(g) {
    const w = living(g).filter((x) => g.kind[x] === '狼');
    if (w.length && w.every((x) => F(g, x).baptized)) return '好人阵营';
    return tuBian(g);
  },
};
