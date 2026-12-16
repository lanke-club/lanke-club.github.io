// 血月使徒 - 预女猎白：1 血月使徒，3 普狼；4 村民，1 预言家，1 女巫，1 猎魔人，1 白痴
// 行动顺序：普狼和血月使徒，预言家，女巫，猎魔人，白痴
// 猎魔人的狩猎与狼刀、查验互不影响：第一轮狼人、预言家、猎魔人（第二夜起）；第二轮女巫。
// 血月使徒自爆后的下一夜，所有神不能发动技能。
import { wolves, seer, witch, block, demonHunter, hunterPoisonProof, moTi, moTiDawn } from './_lib.js';
export default {
  name: '血月使徒 - 预女猎白',
  deck: { 血月使徒: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎魔人: 1, 白痴: 1 },
  night: (g) => [[wolves(), seer(), demonHunter()(g)], [witch()]],
  onDeath(g, n, opts) { if (g.roles[n] === '血月使徒' && opts.boom) g.mem.blood = g.night + 1; },
  nightStart(g) { if (g.mem.blood === g.night) for (const n of g.seats) if (g.kind[n] === '神') block(g, n, '血月来临，今晚你不能发动技能'); },
  shield: hunterPoisonProof,
  onExile: (g, n) => moTi(g, n, '血月使徒'),
  dawn: moTiDawn,
};
