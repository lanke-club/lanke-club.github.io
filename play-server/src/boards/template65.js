// 猫：4 普狼；1 猫（第三方）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：猫，普狼，守卫，预言家，女巫，猎人
// 猫（第二夜起）先选要「跳跃」的角色，该角色当夜不能睁眼，由猫代替行动，所以猫单独第一轮。
// 第一轮：猫；第二轮：狼人（或猫）、守卫（或猫）、预言家（或猫）；第三轮：女巫（或猫）。
import { wolves, seer, witch, guard, solo, F, M, T, living, seatsOf, tell, result, wolfTeam, count, endGame, peaceDraw, peaceNight, peaceDay } from './_lib.js';
const ROLES = { wolves: '普通狼人', 预言家: '预言家', 女巫: '女巫', 守卫: '守卫', 猎人: '猎人' };
const cat = (g) => seatsOf(g, '猫')[0];
const jump = () => solo({ id: 'jump', role: '猫', title: '猫请睁眼', who: (g) => (g.night >= 2 ? seatsOf(g, '猫').filter((n) => g.alive[n]) : []),
  text: (g) => (M(g, 'jumped', []).length ? `已经跳跃过：${M(g, 'jumped', []).map((k) => ROLES[k]).join('、')}` : ''),
  forms: (g) => [...Object.keys(ROLES).filter((k) => !M(g, 'jumped', []).includes(k)).map((k) => ({ id: k, label: `跳跃${ROLES[k]}` })), { id: 'pass', label: '不跳跃' }],
  act(g, n, form) {
    if (!ROLES[form]) return result(g, 'jump', n, '你今晚没有跳跃');
    M(g, 'jumped', []).push(form);
    const holders = form === 'wolves' ? wolfTeam(g) : seatsOf(g, form);
    g.nd.sub[form] = n;
    if (form === '女巫' || form === '守卫') g.nd.as = { [n]: holders[0] };
    for (const h of holders) { if (g.alive[h]) tell(g, h, '你今晚不能睁眼'); if (form === '猎人') F(g, h).nightGunBan = true; }
    if (form === '猎人') F(g, n).nightGunBan = true;
    result(g, 'jump', n, `你跳跃了${ROLES[form]}，今晚由你代替其行动`);
  } });
export default {
  name: '猫',
  deck: { 普通狼人: 4, 猫: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  nightStart(g) { g.nd.sub = g.nd.sub || {}; for (const n of g.seats) F(g, n).nightGunBan = false; },
  night: () => [[jump()], [wolves({ who: (g) => (g.nd.sub?.wolves ? [g.nd.sub.wolves] : wolfTeam(g)) }), guard({ last: (g) => g.mem.guardLog?.[g.night - 1] || 0 }), seer()], [witch()]],
  dawn(g, deaths) { peaceNight(g, deaths); },
  afterDawn(g) { if (peaceDraw(g)) endGame(g, '和局', '连续两夜两天平安'); },
  dayEnd: () => [{ type: 'call', fn: 'hook', name: 'peace' }],
  calls: { peace(g) { peaceDay(g); if (peaceDraw(g)) endGame(g, '和局', '连续两夜两天平安'); } },
  win(g) {
    const c = cat(g);
    const gods = count(g, (x) => g.kind[x] === '神'), folk = count(g, (x) => g.kind[x] === '民'), wolvesN = count(g, (x) => g.kind[x] === '狼');
    if (g.phase === 'day' && g.alive[c] && gods === folk && folk === wolvesN) return '第三方阵营';
    if (!gods || !folk) return '狼人阵营';
    if (!wolvesN) return '好人阵营';
    return null;
  },
};
