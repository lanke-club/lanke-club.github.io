// 天狗 - 预女猎月：1 天狗，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 月女
// 行动顺序：月女，普狼和天狗，天狗，预言家，女巫，猎人
// 月女最先行动，发动【极昼】则当夜之后的环节全部跳过。天狗先和狼人见面再吞噬。
// 第一轮：月女；第二轮：狼人、预言家；第三轮：天狗、女巫。
import { wolves, seer, witch, solo, pickStep, F, M, seatsOf, result, block, say } from './_lib.js';
const moon = () => solo({ id: 'moon', role: '月女', title: '月女请睁眼',
  text: (g, n) => (F(g, n).moonUsed ? '【极昼】已经用过了' : ''),
  forms: (g, n) => (F(g, n).moonUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'use', label: '发动极昼，直接天亮', danger: true }, { id: 'pass', label: '不发动' }]),
  act(g, n, form) { if (form === 'use') { F(g, n).moonUsed = g.night; g.nd.skip = true; result(g, 'moon', n, '你发动了极昼'); } else result(g, 'moon', n, '你没有发动极昼'); } });
const tiangou = (g) => seatsOf(g, '天狗')[0];
export default {
  name: '天狗 - 预女猎月',
  deck: { 天狗: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 月女: 1 },
  night: () => [[moon()], [wolves(), seer()], [pickStep({ id: 'swallow', role: '天狗', title: '天狗请睁眼', label: '吞噬', notTwice: true, act(g, n, t) { g.nd.swallow = t; } }), witch()]],
  dawn(g, deaths) { g.mem.swallow = g.nd.swallow && !deaths.some((d) => d.seat === tiangou(g)) ? { day: g.night, t: g.nd.swallow } : null; },
  onExile(g, n) { const s = g.mem.swallow; if (s && s.day === g.day && s.t === n) { say(g, `${n} 号被天狗「吞噬」，放逐无效，平安日`); return 'cancel'; } },
  nightStart(g) {
    const t = tiangou(g);
    if (!t || g.alive[t] || M(g, 'long', {}).done) return;
    M(g, 'long', {}).done = true;
    for (const n of g.seats) if (g.kind[n] === '神') block(g, n, '长夜来临，今晚你不能发动技能');
  },
};
