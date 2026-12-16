// 混沌之魔 - 预鹿审猎：1 混沌之魔，3 普狼；4 村民，1 预言家，1 灵鹿，1 审判官，1 猎人
// 行动顺序：普狼和混沌之魔，混沌之魔，灵鹿，审判官，预言家，猎人
// 第一轮：狼人、灵鹿、审判官（召集）、预言家；第二轮：混沌之魔（置换）、审判官会议（击杀）。
// 灵鹿【神角】令当夜所有致死技能失效（包括之后的会议击杀）；置换只在死亡时起作用，不影响当夜的选择。
import { wolves, seer, solo, groupPick, F, M, T, living, others, kill, aim, result, say, seatList, did } from './_lib.js';
const deer = () => solo({ id: 'deer', role: '灵鹿', title: '灵鹿请睁眼',
  text: (g, n) => [F(g, n).hornUsed ? '【神角】已经用过了' : '', F(g, n).skinUsed ? '【神皮】已经用过了' : ''].filter(Boolean).join('\n'),
  forms: (g, n) => [...(F(g, n).hornUsed ? [] : [{ id: 'horn', label: '神角：令今晚所有致死技能失效' }]), ...(F(g, n).skinUsed ? [] : [{ id: 'skin', label: '神皮：今晚自己免疫致死技能' }]), { id: 'pass', label: '不发动' }],
  act(g, n, form) {
    if (form === 'horn') { F(g, n).hornUsed = g.night; g.nd.horn = true; return result(g, 'deer', n, '你发动了【神角】'); }
    if (form === 'skin') { F(g, n).skinUsed = g.night; g.nd.immune[n] = true; return result(g, 'deer', n, '你发动了【神皮】'); }
    result(g, 'deer', n, '你今晚没有发动技能');
  } });
const summon = () => solo({ id: 'summon', role: '审判官', title: '审判官请睁眼',
  text: (g, n) => (F(g, n).judgeUsed ? '【神判】已经用过了' : ''),
  forms: (g, n) => (F(g, n).judgeUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'call', label: '召集两名玩家', ...T(others(g, n), 2, 2) }, { id: 'pass', label: '不发动' }]),
  act(g, n, form, ts) { if (form !== 'call') return result(g, 'summon', n, '你今晚没有召集'); F(g, n).judgeUsed = g.night; g.nd.council = [n, ...ts]; result(g, 'summon', n, `你召集了 ${seatList(ts)}，稍后一起决定击杀对象`); } });
const council = () => groupPick({ id: 'council', title: '审判官和被召集的玩家请睁眼', label: '击杀', danger: true,
  who: (g) => (g.nd.council || []).filter((x) => g.alive[x]),
  note: (g) => `审判官是 ${g.nd.council[0]} 号`,
  cands: (g) => living(g),
  act(g, k) { if (k) kill(g, k, 'kill', '审判'); } });
const chaos = () => solo({ id: 'chaos', role: '混沌之魔', title: '混沌之魔请睁眼',
  text: (g, n) => (F(g, n).chaosLost ? '你已经永久失去了「置换」能力' : M(g, 'swapped', []).length ? `已经置换过的号码：${M(g, 'swapped', []).join('、')}` : ''),
  forms: (g, n) => (F(g, n).chaosLost ? [{ id: 'pass', label: '知道了' }] : [{ id: 'swap', label: '置换两名玩家', ...T(living(g).filter((x) => !M(g, 'swapped', []).includes(x)), 2, 2) }, { id: 'pass', label: '不置换' }]),
  act(g, n, form, ts) { if (form !== 'swap') return result(g, 'chaos', n, '你今晚没有置换'); M(g, 'swapped', []).push(...ts); g.mem.chaos = { pair: ts, by: n }; result(g, 'chaos', n, `你置换了 ${ts[0]} 号和 ${ts[1]} 号`); } });
export default {
  name: '混沌之魔 - 预鹿审猎',
  deck: { 混沌之魔: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 灵鹿: 1, 审判官: 1, 猎人: 1 },
  night: () => [[wolves(), deer(), summon(), seer()], [chaos(), council()]],
  nightStart(g) { g.mem.chaos = null; },
  shield: (g, t, k) => !!g.nd.horn,
  redirectDeath(g, n, opts) {
    const c = g.mem.chaos;
    if (!c || opts.boom || !c.pair.includes(n)) return;
    const o = c.pair.find((x) => x !== n);
    g.mem.chaos = null;
    F(g, c.by).chaosLost = true;
    if (!g.alive[o]) return;
    say(g, `${n} 号与 ${o} 号被「置换」，${o} 号代替其死亡`);
    return o;
  },
};
export { did };
