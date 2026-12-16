// 恶魔 - 预女猎守：1 恶魔，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和恶魔，恶魔，守卫，预言家，女巫，猎人
// 恶魔先和狼人见面再单独查验（第二轮，与女巫同轮，两者互不影响）。恶魔夜里不会死。
import { wolves, seer, witch, guard, pickStep, aim } from './_lib.js';
export default {
  name: '恶魔 - 预女猎守',
  deck: { 恶魔: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [pickStep({ id: 'demon', role: '恶魔', title: '恶魔请睁眼', label: '查验', act(g, n, t) { const r = aim(g, n, t, '恶魔'); return `${t} 号${g.kind[r] === '神' ? '是' : '不是'}神`; } }), witch()]],
  shield: (g, t) => g.roles[t] === '恶魔',
};
