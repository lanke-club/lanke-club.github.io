// 寻香魅影 vs. 预女猎守（寻香识命）：1 寻香魅影，3 普狼；4 村民，1 觉醒预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：寻香魅影，普狼，守卫，预言家，女巫，猎人
// 寻香魅影不和狼人见面（开局随机得知一名普狼号码），「迷香」只在死亡时起作用：
// 第一轮：寻香魅影、狼人、守卫、觉醒预言家；第二轮：女巫。
import { wolves, witch, guard, solo, F, T, living, seatsOf, knowsAdd, tell, result, seerSays, aim, say, die, rand } from './_lib.js';
const ph = (g) => seatsOf(g, '寻香魅影')[0];
const scent = () => solo({ id: 'scent', role: '寻香魅影', title: '寻香魅影请睁眼',
  text: (g, n) => (F(g, n).scentLost ? '你已经失去了【迷香】' : ''),
  forms: (g, n) => (F(g, n).scentLost ? [{ id: 'pass', label: '知道了' }] : [{ id: 'pair', label: '迷香：指定两名玩家', ...T(living(g), 2, 2) }, { id: 'pass', label: '不发动' }]),
  act(g, n, form, ts) { if (form !== 'pair') return result(g, 'scent', n, '你今晚没有发动迷香'); g.mem.scent = { pair: ts, night: g.night }; result(g, 'scent', n, `你指定了 ${ts[0]} 号和 ${ts[1]} 号`); } });
const aseer = () => solo({ id: 'aseer', role: '觉醒预言家', title: '觉醒预言家请睁眼',
  forms: (g, n) => [{ id: 'check', label: '查验两名玩家', ...T(living(g).filter((x) => x !== n), 2, 2) }],
  act(g, n, form, ts) { const r = ts.map((t) => aim(g, n, t, '觉醒预言家')); const wolf = r.some((x) => x && seerSays(g, x) === '狼人'); result(g, 'aseer', n, `${ts[0]} 号和 ${ts[1]} 号中${wolf ? '有' : '没有'}狼人`); } });
export default {
  name: '寻香魅影 vs. 预女猎守',
  deck: { 寻香魅影: 1, 普通狼人: 3, 普通村民: 4, 觉醒预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  setup(g) { const p = ph(g), w = seatsOf(g, '普通狼人'); const x = w[rand(g, w.length)]; knowsAdd(g, p, x, '普狼'); tell(g, p, `【偶寻】${x} 号是一名普狼`); },
  nightStart(g) { if (g.mem.scent && g.mem.scent.night < g.night) g.mem.scent = null; },
  night: () => [[scent(), wolves(), guard(), aseer()], [witch()]],
  onDeath(g, n, opts, follow) {
    const s = g.mem.scent;
    if (!s || !s.pair.includes(n) || F(g, ph(g)).scentLost) return;
    const o = s.pair.find((x) => x !== n);
    g.mem.scent = null; F(g, ph(g)).scentLost = true;
    if (g.alive[o]) { say(g, `${o} 号随之死亡`); die(g, o, { cause: '迷香', noSkill: true, quiet: true, night: opts.night, out: follow }); }
  },
};
