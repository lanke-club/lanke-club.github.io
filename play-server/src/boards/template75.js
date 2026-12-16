// 猎日逐光：3 普狼，1 蚀日侍女；4 村民，1 预言家，1 女巫，1 摄梦人，1 流光伯爵
// 行动顺序：蚀日侍女，流光伯爵，摄梦人，普狼，预言家，女巫
// 蚀日侍女（第二夜起）「吞噬」决定哪个神当夜失效、由她代用技能，所以单独第一轮（她不和狼人见面）；
// 第二轮：流光伯爵、摄梦人、狼人、预言家；第三轮：女巫。
import { wolves, seer, witch, solo, pickStep, dream, dreamDawn, F, M, T, living, seatsOf, kill, result, block, tell, seatList, chose, remember, aim } from './_lib.js';
const maid = (g) => seatsOf(g, '蚀日侍女')[0];
const otherWolves = (g, n) => living(g).filter((x) => x !== n && g.kind[x] === '狼');
const devour = () => solo({ id: 'devour', role: '蚀日侍女', title: '蚀日侍女请睁眼',
  text: (g, n) => `其他存活的狼人：${seatList(otherWolves(g, n)) || '无'}`,
  forms: (g, n) => (g.night >= 2 ? [{ id: 'eat', label: '吞噬一名好人', ...T(living(g).filter((x) => x !== n && !M(g, 'eaten', []).includes(x))) }, { id: 'pass', label: '不吞噬' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form, [t]) {
    if (form !== 'eat') return result(g, 'devour', n, '你今晚没有吞噬');
    M(g, 'eaten', []).push(t);
    g.nd.devour = t;
    if (g.roles[t] === '流光伯爵') kill(g, n, 'kill', '反噬', { pierce: true });
    if (g.camp[t] === '好' && g.kind[t] === '神') {
      block(g, t, '你今晚的技能失效了');
      g.nd.sub[g.roles[t]] = n;
      if (g.roles[t] === '女巫') g.nd.as = { [n]: t };
      return result(g, 'devour', n, `你吞噬了 ${t} 号，他是${g.shown[t]}，今晚你可以使用他的技能`);
    }
    result(g, 'devour', n, `你吞噬了 ${t} 号，他不是神`);
  } });
const count = () => pickStep({ id: 'count', role: '流光伯爵', title: '流光伯爵请睁眼', label: '庇护',
  cands: (g, n) => living(g).filter((x) => x !== n && (g.roles[n] !== '流光伯爵' || x !== chose(g, n, 'count', g.night - 1))),
  act(g, n, t) { g.nd.immune[t] = true; if (g.roles[n] === '流光伯爵' && g.nd.devour === t) kill(g, maid(g), 'kill', '反噬', { pierce: true }); } });
export default {
  name: '猎日逐光',
  deck: { 普通狼人: 3, 蚀日侍女: 1, 普通村民: 4, 预言家: 1, 女巫: 1, 摄梦人: 1, 流光伯爵: 1 },
  nightStart(g) { g.nd.sub = g.nd.sub || {}; },
  night: (g) => [[devour()], [g.night >= 2 && count(), dream(), wolves(), seer()].filter(Boolean), [witch()]],
  dawn: (g, deaths) => dreamDawn(g, deaths),
};
export { F, tell, remember, aim };
