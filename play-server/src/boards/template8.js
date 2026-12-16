// 黑狼王 - 预女猎摄：1 黑狼王，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 摄梦人
// 行动顺序：摄梦人，普狼和黑狼王，预言家，女巫，猎人，黑狼王
// 梦游只在天亮结算时起作用，不改变任何人当夜知道或能选的东西：摄梦人、狼人、预言家同一轮；女巫第二轮。
import { wolves, seer, witch, dream, dreamDawn } from './_lib.js';
export default {
  name: '黑狼王 - 预女猎摄',
  deck: { 黑狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 摄梦人: 1 },
  night: () => [[dream(), wolves(), seer()], [witch()]],
  dawn: (g, deaths) => dreamDawn(g, deaths),
};
