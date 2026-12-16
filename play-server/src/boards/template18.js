// 熊女猎白：4 普狼；4 村民，1 熊，1 女巫，1 猎人，1 白痴
// 行动顺序：普狼，女巫，猎人，熊，白痴
// 熊夜里不需要操作：夜间开始时记下它左右是否有狼，白天警长竞选前和公布死讯前公布。
import { wolves, witch, M, seatsOf, neighbours } from './_lib.js';
export const bearNight = (g) => { const b = seatsOf(g, '熊')[0]; M(g, 'roar', {})[g.night] = !!b && g.alive[b] && neighbours(g, b).some((x) => g.camp[x] === '狼'); };
export const bearNotice = (g, when) => (when === 'campaign' || when === 'announce' ? [M(g, 'roar', {})[g.night] ? '熊咆哮了' : '熊没有咆哮'] : undefined);
export default {
  name: '熊女猎白',
  deck: { 普通狼人: 4, 普通村民: 4, 熊: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  night: () => [[wolves()], [witch()]],
  nightStart: bearNight,
  notices: bearNotice,
};
