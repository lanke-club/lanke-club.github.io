// 魔狼 - 预女猎白：1 魔狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎魔人，1 白痴
// 行动顺序：普狼和魔狼，魔狼，预言家，女巫，猎魔人，白痴
// 魔狼见面后「重创」，被重创的神当夜起不能发动技能，所以神都在它之后：
// 第一轮：狼人；第二轮：魔狼；第三轮：预言家、女巫、猎魔人（第二夜起）。
import { wolves, seer, witch, pickStep, F, living, demonHunter, hunterPoisonProof, moTi, moTiDawn } from './_lib.js';
export default {
  name: '魔狼 - 预女猎白',
  deck: { 魔狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎魔人: 1, 白痴: 1 },
  night: (g) => [[wolves()], [pickStep({ id: 'maul', role: '魔狼', title: '魔狼请睁眼', label: '重创', once: true, danger: true,
    cands: (g, n) => living(g).filter((x) => x !== n && g.camp[x] !== '狼'),
    act(g, n, t) { F(g, t).lost = '你被魔狼「重创」，永久失去所有技能'; } })], [seer(), witch(), demonHunter()(g)]],
  shield: hunterPoisonProof,
  onExile: (g, n) => moTi(g, n, '魔狼'),
  dawn: moTiDawn,
};
