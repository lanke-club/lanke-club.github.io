// 假面 vs. 舞者：1 假面，3 普狼；4 村民，1 预言家，1 女巫，1 白痴，1 舞者
// 行动顺序：舞者，假面，普狼，预言家，女巫
// 假面要知道谁进了「舞池」，所以舞者（第二夜起）单独第一轮；假面不和狼人见面，与狼人、预言家同一轮。
// 第一轮：舞者；第二轮：假面（查验 / 换面具）、狼人、预言家；第三轮：女巫。
import { wolves, seer, witch, solo, F, M, T, living, others, seatsOf, kill, result, seatList, chose, remember } from './_lib.js';
const entered = (g) => M(g, 'danced', []);
const fresh = (g) => living(g).filter((x) => !entered(g).includes(x));
const pool = (g) => g.nd.pool || [];
const dance = () => solo({ id: 'dance', role: '舞者', title: '舞者请睁眼', who: (g) => (g.night >= 2 && fresh(g).length >= 3 ? seatsOf(g, '舞者').filter((x) => g.alive[x]) : []),
  forms: (g) => [{ id: 'dance', label: '选三名玩家进入舞池', ...T(fresh(g), 3, 3) }],
  act(g, n, form, ts) { setPool(g, ts); result(g, 'dance', n, `你让 ${seatList(ts)} 进入舞池`); },
  close(g) { for (const n of this.actors(g)) if (!g.nd.pool) { const f = fresh(g).slice(0, 3); setPool(g, f); result(g, 'dance', n, `时间到，${seatList(f)} 进入舞池`); } } });
function setPool(g, ts) { g.nd.pool = ts; entered(g).push(...ts); g.nd.masks = Object.fromEntries(ts.map((x) => [x, g.camp[x] === '狼' ? '狼' : '好'])); }
const peek = () => solo({ id: 'peek', role: '假面', title: '假面请睁眼：查验', who: (g) => (g.night >= 2 ? seatsOf(g, '假面').filter((x) => g.alive[x]) : []),
  forms: (g, n) => [{ id: 'check', label: '查验是否在舞池', ...T(living(g).filter((x) => x !== chose(g, n, 'peek', g.night - 1))) }, { id: 'pass', label: '不查验' }],
  act(g, n, form, [t]) { if (form !== 'check') return result(g, 'peek', n, '你今晚没有查验'); remember(g, n, 'peek', t); result(g, 'peek', n, `${t} 号今晚${pool(g).includes(t) ? '在' : '不在'}舞池中`); } });
const swapMask = () => solo({ id: 'mask', role: '假面', title: '假面：改变面具', who: (g) => (g.night >= 2 ? seatsOf(g, '假面').filter((x) => g.alive[x]) : []),
  forms: (g, n) => [{ id: 'swap', label: '改变其面具（若在舞池）', ...T(living(g).filter((x) => x !== chose(g, n, 'mask', g.night - 1))) }, { id: 'pass', label: '不改变' }],
  act(g, n, form, [t]) { if (form !== 'swap') return result(g, 'mask', n, '你今晚没有改变面具'); remember(g, n, 'mask', t); if (g.nd.masks?.[t]) g.nd.masks[t] = g.nd.masks[t] === '狼' ? '好' : '狼'; result(g, 'mask', n, `你选择了 ${t} 号`); } });
export default {
  name: '假面 vs. 舞者',
  deck: { 假面: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 白痴: 1, 舞者: 1 },
  night: () => [[dance()], [peek(), swapMask(), wolves(), seer()], [witch()]],
  dawn(g, deaths) {
    const m = g.nd.masks;
    if (!m) return;
    const ts = Object.keys(m).map(Number).filter((x) => g.alive[x]);
    if (ts.length !== 3) return;
    const odd = ts.find((x) => ts.filter((y) => m[y] === m[x]).length === 1);
    if (odd && !deaths.some((d) => d.seat === odd)) return [...deaths, { seat: odd, cause: '舞池' }];
  },
  shield(g, t, k) {
    if (k.kind === 'poison' && k.by === '女巫' && ['假面', '舞者'].includes(g.roles[t])) return true;
    if (k.kind === 'knife' && pool(g).includes(t) && pool(g).some((x) => g.roles[x] === '舞者')) return true;
  },
};
export { F, others, kill };
