// 预女猎白影：4 普狼；3 村民，1 影子，1 预言家，1 女巫，1 猎人，1 白痴
// 行动顺序：影子，普狼，预言家，女巫，猎人，白痴
// 第一夜影子选「主体」，不影响别人：第一轮影子、狼人、预言家；第二轮女巫。
// 主体死亡（自爆除外）后的下一夜开始时，影子变成主体的身份（女巫只能选一瓶药），当夜即可行动；变成狼则当夜和狼人一起睁眼。
import { wolves, seer, witch, pickStep, solo, F, seatsOf, setRole, tell, result } from './_lib.js';
const shadow = (g) => g.seats.find((n) => F(g, n).isShadow);
const pickWitch = () => solo({ id: 'potion', title: '影子请睁眼', who: (g) => [shadow(g)].filter((x) => x && g.alive[x] && F(g, x).choosePotion),
  text: () => '你变成了女巫，只能在解药和毒药中选一项获得',
  forms: () => [{ id: 'antidote', label: '要解药' }, { id: 'poison', label: '要毒药' }],
  act(g, n, form) { F(g, n).choosePotion = false; if (form === 'antidote') F(g, n).poisonUsed = -1; else F(g, n).antidoteUsed = -1; result(g, 'potion', n, form === 'antidote' ? '你获得了解药' : '你获得了毒药'); },
  close(g) { for (const n of this.actors(g)) { F(g, n).choosePotion = false; F(g, n).poisonUsed = -1; result(g, 'potion', n, '时间到，你获得了解药'); } } });
export default {
  name: '预女猎白影',
  deck: { 普通狼人: 4, 普通村民: 3, 影子: 1, 预言家: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  setup(g) { for (const n of seatsOf(g, '影子')) F(g, n).isShadow = true; },
  night: (g) => [[g.night === 1 && pickStep({ id: 'host', role: '影子', title: '影子请睁眼', label: '选为主体', must: true, act(g, n, t) { g.mem.host = t; } }), pickWitch(), wolves(), seer()], [witch()]],
  onDeath(g, n, opts) { if (n === g.mem.host && !opts.boom && !g.mem.shadowDone) g.mem.shadowDue = true; },
  nightStart(g) {
    const s = shadow(g);
    if (!g.mem.shadowDue || g.mem.shadowDone || !s || !g.alive[s]) return;
    g.mem.shadowDone = true;
    const h = g.mem.host;
    setRole(g, s, g.roles[h], { camp: g.camp[h], kind: g.kind[h] });
    tell(g, s, `你的主体 ${h} 号已死亡，你获得了他的身份牌：${g.shown[s]}，今晚即可使用技能`);
    if (g.roles[s] === '女巫') F(g, s).choosePotion = true;
  },
};
