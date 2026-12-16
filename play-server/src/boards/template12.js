// 恶灵骑士 - 预女猎守：1 恶灵骑士，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和恶灵骑士，守卫，预言家，女巫，猎人
// 反噬在技能生效后结算，不影响任何人的选择：第一轮狼人、守卫、预言家；第二轮女巫。
import { wolves, seer, witch, guard, kill } from './_lib.js';
export default {
  name: '恶灵骑士 - 预女猎守',
  deck: { 恶灵骑士: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch()]],
  aimed(g, ctx) { if (ctx.god && ctx.actor && g.roles[ctx.t] === '恶灵骑士') kill(g, ctx.actor, 'kill', '恶灵骑士', { pierce: true }); },
};
