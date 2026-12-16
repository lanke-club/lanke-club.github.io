// 年兽 - 预女猎门：1 年兽，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 门神
// 行动顺序：年兽，普狼和年兽，门神，预言家，女巫，猎人
// 年兽的【肆虐】（平安夜之后）在见面前单独行动，女巫不知道；门神要知道当夜的全部刀口，在狼人之后。
// 第一轮：年兽；第二轮：狼人、预言家；第三轮：门神、女巫。
import { wolves, seer, witch, solo, F, T, living, neighbours, seatsOf, kill, aim, result, seatList } from './_lib.js';
const knives = (g) => [...new Set(g.nd.kills.filter((k) => k.kind === 'knife').map((k) => k.t))];
const rampage = () => solo({ id: 'rampage', role: '年兽', title: '年兽请睁眼', who: (g) => (g.mem.peace === g.night - 1 ? seatsOf(g, '年兽').filter((n) => g.alive[n]) : []),
  text: () => '昨晚是平安夜，你可以刀杀一名邻位的存活玩家',
  forms: (g, n) => [{ id: 'kill', label: '肆虐（刀杀邻位）', danger: true, ...T(neighbours(g, n)) }, { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'rampage', n, '你今晚没有肆虐'); kill(g, aim(g, n, t, '肆虐'), 'knife', '肆虐'); result(g, 'rampage', n, `你刀了 ${t} 号`); } });
const doorgod = () => solo({ id: 'door', role: '门神', title: '门神请睁眼',
  text(g, n) { const near = [n, ...neighbours(g, n)]; const hit = knives(g).filter((t) => near.includes(t)); return hit.length ? `今晚你和邻位中被刀的玩家：${seatList(hit)}` : '今晚你和你的邻位都没有被刀'; },
  forms(g, n) { const near = [n, ...neighbours(g, n)]; const hit = knives(g).filter((t) => near.includes(t)); return hit.length && !F(g, n).wardUsed ? [{ id: 'ward', label: `镇守 ${seatList(hit)}` }, { id: 'pass', label: '不镇守' }] : [{ id: 'pass', label: '知道了' }]; },
  act(g, n, form) {
    if (form !== 'ward') return result(g, 'door', n, '你今晚没有镇守');
    const near = [n, ...neighbours(g, n)];
    const hit = knives(g).filter((t) => near.includes(t));
    F(g, n).wardUsed = g.night;
    g.nd.ward = hit;
    for (const t of hit) g.nd.guard[t] = (g.nd.guard[t] || 0) + 1;
    result(g, 'door', n, `你镇守了 ${seatList(hit)}`);
  } });
export default {
  name: '年兽 - 预女猎门',
  deck: { 年兽: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 门神: 1 },
  night: () => [[rampage()], [wolves(), seer()], [doorgod(), witch()]],
  dawn(g, deaths) {
    let out = deaths;
    for (const t of g.nd.ward || []) if (!out.some((d) => d.seat === t) && g.nd.kills.filter((k) => k.t === t && k.kind === 'knife').length >= 2) out = [...out, { seat: t, cause: 'knife' }];
    if (!out.length) g.mem.peace = g.night;
    return out;
  },
};
