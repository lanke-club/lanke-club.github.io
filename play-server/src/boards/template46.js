// 雪狼 - 预女猎公：1 雪狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 公爵
// 行动顺序：雪狼，狼人，预言家，女巫，猎人，公爵
// 雪狼不和狼人见面，夜里没有操作（其他狼死后和狼人一起刀人）。第一轮：狼人、预言家；第二轮：女巫。
// 公爵的【裁决】在每次警长投票、放逐投票后的公开窗口里发动。
import { wolves, seer, witch, dukeWindow, dukeDef } from './_lib.js';
export default {
  name: '雪狼 - 预女猎公',
  deck: { 雪狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 公爵: 1 },
  night: () => [[wolves(), seer()], [witch()]],
  afterTally: (g, rec) => [dukeWindow()(g, rec)],
  windows: { duke: dukeDef },
};
