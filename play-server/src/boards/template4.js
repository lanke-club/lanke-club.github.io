// 白狼王 - 预女猎守：1 白狼王，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和白狼王，守卫，预言家，女巫，猎人
// 第一轮：狼人、守卫、预言家互不影响（守护的效果天亮结算）。第二轮：女巫。
import { wolves, seer, witch, guard } from '../engine/steps.js';
export default {
  name: '白狼王 - 预女猎守',
  deck: { 白狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch()]],
};
