// 咒狐：4 普狼；1 咒狐（第三方）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：咒狐，普狼，守卫，预言家，女巫，猎人
// 咒狐夜里没有操作。第一轮：狼人、守卫、预言家；第二轮：女巫。
// 夜里所有致死技能对咒狐无效；被预言家查验则死亡（上帝告知好人）。
import { wolves, seer, witch, guard, kill, count, living } from './_lib.js';
const fox = (g) => g.seats.find((n) => g.roles[n] === '咒狐');
export default {
  name: '咒狐',
  deck: { 普通狼人: 4, 咒狐: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch()]],
  seerSays: (g, t) => (g.roles[t] === '咒狐' ? '好人' : undefined),
  checked(g, seer, t) { if (g.roles[t] === '咒狐') kill(g, t, 'kill', '咒杀', { pierce: true }); },
  shield: (g, t, k) => !k.pierce && g.roles[t] === '咒狐',
  win(g) {
    const f = fox(g), alive = g.alive[f];
    if (!count(g, (x) => g.kind[x] === '狼')) return alive ? '第三方阵营' : '好人阵营';
    if (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民')) return alive ? '第三方阵营' : '狼人阵营';
    return null;
  },
};
export { living };
