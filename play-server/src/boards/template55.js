// 巫医 - 预女猎士：1 巫医，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 术士
// 行动顺序：巫医，普狼和巫医，术士，预言家，女巫，猎人
// 「束缚」改变所选神技能落在谁身上，所以巫医在见面前单独第一轮；第二轮狼人、术士、预言家；第三轮女巫。
import { wolves, seer, witch, solo, F, T, living, others, kill, aim, result, chose, remember } from './_lib.js';
const GODS = ['预言家', '女巫', '猎人', '术士'];
const voodoo = () => solo({ id: 'voodoo', role: '巫医', title: '巫医请睁眼',
  text: (g, n) => (F(g, n).voodooUsed ? '【巫毒】已经用过了' : '选一名玩家「束缚」，并勾选任意数量的神'),
  forms: (g, n) => (F(g, n).voodooUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'bind', label: '束缚', ...T(living(g)), opts: GODS.map((v) => ({ v, label: v })), optMin: 1, optMax: GODS.length }, { id: 'pass', label: '不发动' }]),
  act(g, n, form, [t], opts) {
    if (form !== 'bind') return result(g, 'voodoo', n, '你今晚没有发动巫毒');
    F(g, n).voodooUsed = g.night;
    g.nd.voodoo = { t, gods: opts };
    result(g, 'voodoo', n, `你束缚了 ${t} 号，选择了：${opts.join('、')}`);
  } });
const sorcerer = () => solo({ id: 'sorcerer', role: '术士', title: '术士请睁眼',
  text: (g, n) => [F(g, n).darkFrom === g.night ? '你失去了「照耀」，获得【暗言】（只能今晚使用）' : '', chose(g, n, 'shine', g.night - 1) ? `昨晚照耀了 ${chose(g, n, 'shine', g.night - 1)} 号，今晚不能再选他` : ''].filter(Boolean).join('\n'),
  forms(g, n) {
    if (F(g, n).darkFrom === g.night) return [{ id: 'dark', label: '暗言（击杀）', danger: true, ...T(living(g)) }, { id: 'pass', label: '不发动' }];
    if (F(g, n).darkFrom) return [{ id: 'pass', label: '知道了' }];
    return [{ id: 'shine', label: '照耀', ...T(living(g).filter((x) => x !== chose(g, n, 'shine', g.night - 1))) }, { id: 'pass', label: '不照耀' }];
  },
  act(g, n, form, [t]) {
    if (form === 'dark') { kill(g, aim(g, n, t, '术士'), 'kill', '暗言'); return result(g, 'sorcerer', n, `你击杀了 ${t} 号`); }
    if (form === 'shine') { remember(g, n, 'shine', t); const r = aim(g, n, t, '术士'); if (r) { g.nd.immune[r] = true; g.nd.shine = { n, r }; } return result(g, 'sorcerer', n, `你照耀了 ${t} 号`); }
    result(g, 'sorcerer', n, '你今晚没有发动技能');
  } });
export default {
  name: '巫医 - 预女猎士',
  deck: { 巫医: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 术士: 1 },
  night: () => [[voodoo()], [wolves(), sorcerer(), seer()], [witch()]],
  aim(g, ctx) {
    const v = g.nd.voodoo;
    if (!v || !ctx.actor || ctx.antidote || !v.gods.includes(g.roles[ctx.actor])) return;
    ctx.t = v.t;
  },
  dawn(g) { const s = g.nd.shine; if (s && g.nd.kills.some((k) => k.t === s.r)) F(g, s.n).darkFrom = g.night + 1; },
  redirectDeath(g, n, opts) { const v = g.nd.voodoo; if (v && v.gods.includes('猎人') && opts.cause === 'shoot' && opts.night && g.alive[v.t]) return v.t; },
};
