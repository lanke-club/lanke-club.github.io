// 狼美人 - 预女猎守：1 狼美人，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和狼美人，狼美人，守卫，预言家，女巫，猎人
// 狼美人先和狼人见面再单独魅惑（第二轮，与女巫同轮，互不影响）。
import { wolves, seer, witch, guard, charmStep, charmDeath } from './_lib.js';
export default {
  name: '狼美人 - 预女猎守',
  deck: { 狼美人: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [charmStep(), witch()]],
  onDeath: (g, n, opts, follow) => charmDeath(g, n, opts, follow),
};
