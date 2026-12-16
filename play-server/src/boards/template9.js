// 梦魇 - 预女猎守：1 梦魇，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：梦魇，普狼和梦魇，守卫，预言家，女巫，猎人
// 梦魇在狼人见面之前单独行动（第一夜还不知道队友）；恐惧决定狼人能否刀人、神能否发动技能，
// 所以狼人和所有神都在它之后：第一轮梦魇；第二轮狼人、守卫、预言家；第三轮女巫。
import { wolves, seer, witch, guard, pickStep, scare } from './_lib.js';
export default {
  name: '梦魇 - 预女猎守',
  deck: { 梦魇: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[pickStep({ id: 'fear', role: '梦魇', title: '梦魇请睁眼', label: '恐惧', notTwice: true, act(g, n, t) { scare(g, t, '恐惧'); } })],
    [wolves(), guard(), seer()], [witch()]],
};
