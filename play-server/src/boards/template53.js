// 冥狼 - 预女猎祭：1 冥狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 祭司（设第二现场）
// 行动顺序：普狼和冥狼，冥狼，祭司，预言家，女巫，猎人
// 冥狼见面后单独「掏心」；祭司「祭祀」的神当夜可以行动，所以这些神排在祭司之后。
// 第一轮：狼人；第二轮：冥狼、祭司；第三轮：预言家、女巫（含被祭祀回来的神）。
import { wolves, seer, witch, solo, F, M, T, living, others, seatsOf, kill, aim, result, tell, knowsAdd, say } from './_lib.js';
const heart = () => solo({ id: 'heart', role: '冥狼', title: '冥狼请睁眼',
  text: (g, n) => (F(g, n).heartUsed ? '【魔秤】已经用过了' : ''),
  forms: (g, n) => (F(g, n).heartUsed ? [{ id: 'pass', label: '知道了' }] : [{ id: 'take', label: '掏心', danger: true, ...T(others(g, n)) }, { id: 'pass', label: '不发动' }]),
  act(g, n, form, [t]) { if (form !== 'take') return result(g, 'heart', n, '你今晚没有掏心'); F(g, n).heartUsed = g.night; g.nd.heart = aim(g, n, t, '冥狼'); result(g, 'heart', n, `你掏心了 ${t} 号`); } });
const altar = () => solo({ id: 'altar', role: '祭司', title: '祭司请睁眼',
  forms(g, n) { const c = g.seats.filter((x) => !g.alive[x] && !M(g, 'offered', []).includes(x)); return c.length ? [{ id: 'offer', label: '祭祀一名已死亡的玩家', ...T(c) }, { id: 'pass', label: '不祭祀' }] : [{ id: 'pass', label: '没有可以祭祀的玩家' }]; },
  act(g, n, form, [t]) {
    if (form !== 'offer') return result(g, 'altar', n, '你今晚没有祭祀');
    M(g, 'offered', []).push(t);
    g.nd.offer = { by: n, t };
    knowsAdd(g, n, t, '被祭祀'); knowsAdd(g, t, n, '祭司');
    if (g.kind[t] === '神') F(g, t).actTonight = g.night;
    tell(g, t, `你被 ${n} 号祭司「祭祀」，从第二现场返回与他交流` + (g.kind[t] === '神' ? '，今晚你可以行动' : ''));
    result(g, 'altar', n, `你祭祀了 ${t} 号`);
  } });
export default {
  name: '冥狼 - 预女猎祭', secondScene: true,
  deck: { 冥狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 祭司: 1 },
  night: () => [[wolves()], [heart(), altar()], [seer(), witch()]],
  dawn(g, deaths) {
    const h = g.nd.heart;
    let out = deaths;
    if (h && g.alive[h] && (g.nd.used?.[h] || g.roles[h] === '猎人') && !out.some((d) => d.seat === h)) { F(g, h).noRevive = true; out = [...out, { seat: h, cause: '掏心' }]; }
    const o = g.nd.offer;
    if (o && out.some((d) => d.seat === o.by && (d.cause === 'knife' || g.camp[d.by] === '狼' || ['冥狼', 'wolf'].includes(d.by))) && !F(g, o.t).noRevive) g.mem.raise = { day: g.night, t: o.t };
    return out;
  },
  notices(g, when) {
    const r = g.mem.raise;
    if (when !== 'afterAnnounce' || !r || r.day !== g.day) return;
    g.mem.raise = null;
    g.alive[r.t] = true; g.ghost[r.t] = false;
    return [`祭司被狼人所杀，${r.t} 号被「复活」，回到场上`];
  },
};
export { living, say };
