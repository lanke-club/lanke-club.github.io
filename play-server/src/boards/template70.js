// 寂夜导师 vs. 预女守白（时波之乱）：1 寂夜导师，3 普狼；4 村民，1 预言家，1 女巫，1 守卫，1 白昼学者
// 行动顺序：寂夜导师，白昼学者，普狼，守卫，预言家，女巫
// 「增强」「削弱」决定当夜谁多行动一轮、谁跳过，所以两人（同一轮）在所有人之前。
// 第一轮：寂夜导师、白昼学者；第二轮：狼人、守卫、预言家（被削弱的跳过）；第三轮：女巫；
// 第四轮：被增强者的额外轮次（狼人再刀一次、守卫再守一次不受连续限制、预言家再验一次、女巫一瓶额外毒药）。
import { wolves, seer, witch, guard, solo, F, T, living, others, seatsOf, kill, aim, result, block, knowsAdd, wolfTeam } from './_lib.js';
const NAMES = { up: '增强', down: '削弱' };
const mentor = (g) => seatsOf(g, '寂夜导师')[0];
const unitOf = (g, t) => (g.roles[t] === '普通狼人' ? 'wolves' : g.kind[t] === '神' && !['寂夜导师', '白昼学者'].includes(g.roles[t]) ? t : null);
const fx = (g, unit) => { const e = (g.nd.tide || []).filter((x) => x.unit === unit); const up = e.filter((x) => x.f === 'up').length, down = e.filter((x) => x.f === 'down').length; return up && !down ? 'up' : down && !up ? 'down' : null; };
const tide = (id, role, title) => solo({ id, role, title,
  text: (g, n) => ['up', 'down'].filter((k) => F(g, n)[k]).map((k) => `「${NAMES[k]}」已经用过了`).join('\n'),
  forms: (g, n) => [...['up', 'down'].filter((k) => !F(g, n)[k]).map((k) => ({ id: k, label: NAMES[k], ...T(others(g, n)) })), { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) {
    if (!NAMES[form]) return result(g, id, n, '你今晚没有发动晦明');
    F(g, n)[form] = g.night;
    const r = aim(g, n, t, role);
    if (r) (g.nd.tide = g.nd.tide || []).push({ by: n, t: r, f: form, unit: unitOf(g, r) });
    result(g, id, n, `你对 ${t} 号发动了「${NAMES[form]}」`);
  },
  close(g) { g.nd.tc = (g.nd.tc || 0) + 1; if (g.nd.tc === 2) settle(g); } });
function settle(g) {
  if (g.nd.tideDone) return;
  g.nd.tideDone = true;
  const tl = g.nd.tide || [];
  const byM = tl.find((x) => g.roles[x.by] === '寂夜导师'), byS = tl.find((x) => g.roles[x.by] === '白昼学者');
  if (byM && byS) {
    if (byM.t === byS.t && g.camp[byM.t] === '好') kill(g, byM.t, 'kill', '晦明', { pierce: true });
    if (byM.unit === 'wolves' && byS.unit === 'wolves') kill(g, mentor(g), 'kill', '晦明', { pierce: true });
  }
  const units = [...new Set(tl.map((x) => x.unit).filter(Boolean))];
  for (const u of units) {
    const e = fx(g, u);
    if (e === 'down') { if (u === 'wolves') g.nd.noKnife = '今晚狼人的行动被「削弱」，跳过'; else block(g, u, '你今晚被「削弱」，跳过行动'); }
    if (e === 'up') (g.nd.extra = g.nd.extra || []).push(u);
  }
}
const extra = (g, u) => (g.nd.extra || []).includes(u);
export default {
  name: '寂夜导师 vs. 预女守白',
  deck: { 寂夜导师: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 守卫: 1, 白昼学者: 1 },
  night: () => [[tide('mentor', '寂夜导师', '寂夜导师请睁眼'), tide('scholar', '白昼学者', '白昼学者请睁眼')],
    [wolves({ enter(g, t) { const m = mentor(g); if (m && g.alive[m] && !t.includes(m)) for (const x of t) knowsAdd(g, x, m, '寂夜导师'); }, note: (g) => (g.alive[mentor(g)] && !wolfTeam(g).includes(mentor(g)) ? `寂夜导师是 ${mentor(g)} 号` : '') }), guard(), seer()],
    [witch()],
    [wolves({ id: 'wolves2', title: '狼人请睁眼（额外轮次）', who: (g) => (extra(g, 'wolves') ? wolfTeam(g) : []) }),
      guard({ id: 'guard2', title: '守卫请睁眼（额外轮次）', who: (g) => seatsOf(g, '守卫').filter((x) => g.alive[x] && extra(g, x)), free: () => true }),
      seer({ id: 'seer2', title: '预言家请睁眼（额外轮次）', who: (g) => seatsOf(g, '预言家').filter((x) => g.alive[x] && extra(g, x)) }),
      solo({ id: 'witch2', title: '女巫请睁眼（额外轮次）', who: (g) => seatsOf(g, '女巫').filter((x) => g.alive[x] && extra(g, x)),
        text: () => '你获得一瓶额外的毒药', forms: (g, n) => [{ id: 'poison', label: '额外毒药', danger: true, ...T(others(g, n)) }, { id: 'pass', label: '不用' }],
        act(g, n, form, [t]) { if (form === 'poison') kill(g, aim(g, n, t, '女巫'), 'poison', '女巫'); result(g, 'witch2', n, form === 'poison' ? `你对 ${t} 号用了额外毒药` : '你没有用额外毒药'); } })]],
};
export { living };
