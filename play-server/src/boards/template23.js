// 隐狼、种狼 - 预女猎守：1 隐狼，1 种狼，2 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和种狼，隐狼，守卫，预言家，女巫，猎人，种狼
// 有种狼时隐狼没有【觉醒】、也得不到狼人号码，夜里无事可做。种狼的感染只需要知道刀口，
// 成败在天亮按解救/守护结算：第一轮狼人、守卫、预言家；第二轮女巫、种狼。
import { wolves, seer, witch, guard, solo, F, seatsOf, setRole, tell, result } from './_lib.js';
const infect = () => solo({ id: 'infect', role: '种狼', title: '种狼请睁眼',
  text: (g, n) => (F(g, n).infectUsed ? '【变异】已经用过了' : g.nd.knife ? `今晚被刀的是 ${g.nd.knife} 号` : '今晚没有人被刀'),
  forms: (g, n) => (!F(g, n).infectUsed && g.nd.knife ? [{ id: 'infect', label: `感染 ${g.nd.knife} 号` }, { id: 'pass', label: '不感染' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form) {
    if (form !== 'infect') return result(g, 'infect', n, '你今晚没有感染');
    F(g, n).infectUsed = g.night;
    g.nd.infect = g.nd.knife;
    result(g, 'infect', n, `你感染了 ${g.nd.knife} 号（若他被解救或守护则失败）`);
  } });
export default {
  name: '隐狼、种狼 - 预女猎守',
  deck: { 隐狼: 1, 种狼: 1, 普通狼人: 2, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch(), infect()]],
  setup(g) { for (const n of seatsOf(g, '隐狼')) F(g, n).meet = 'none'; },
  dawn(g, deaths) {
    const t = g.nd.infect;
    if (!t) return;
    const saved = g.nd.save === t, guarded = (g.nd.guard[t] || 0) > 0;
    if (saved !== guarded) return;
    const out = deaths.filter((d) => !(d.seat === t && d.cause === 'knife'));
    if (!out.some((d) => d.seat === t)) { setRole(g, t, '普通狼人'); tell(g, t, '你被种狼「感染」，失去原有技能，变成一名普狼'); }
    return out;
  },
};
