// 预女猎守野：4 普狼；3 村民，1 野孩子，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：野孩子，普狼，守卫，预言家，女巫，猎人
// 野孩子第一夜选榜样，不影响别人；若榜样在白天死亡，下一夜开始时野孩子变成普狼，当夜就和狼人一起睁眼。
// 第一轮：野孩子、狼人、守卫、预言家；第二轮：女巫。
import { wolves, seer, witch, guard, pickStep, F, seatsOf, setRole, tell, diedAtNight } from './_lib.js';
export default {
  name: '预女猎守野',
  deck: { 普通狼人: 4, 普通村民: 3, 野孩子: 1, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: (g) => [[g.night === 1 && pickStep({ id: 'model', role: '野孩子', title: '野孩子请睁眼', label: '选为榜样', must: true, act(g, n, t) { F(g, n).model = t; } }),
    wolves(), guard(), seer()], [witch()]],
  nightStart(g) {
    for (const n of seatsOf(g, '野孩子')) {
      const m = F(g, n).model;
      if (!g.alive[n] || !m || g.alive[m] || F(g, n).stayGood) continue;
      if (diedAtNight(g, m)) { F(g, n).stayGood = true; tell(g, n, `你的榜样 ${m} 号在夜间死亡，你始终属于好人阵营`); continue; }
      setRole(g, n, '普通狼人');
      tell(g, n, `你的榜样 ${m} 号在白天死亡，你变成了一名普狼，今晚和狼人一起睁眼`);
    }
  },
};
