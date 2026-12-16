// 隐狼 - 预女猎鸦：1 隐狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 乌鸦
// 行动顺序：普狼，隐狼，预言家，女巫，乌鸦，猎人
// 隐狼不和狼人见面，只得知其他存活狼人的号码；乌鸦的诅咒到白天才起作用。
// 第一轮：狼人、隐狼、预言家、乌鸦；第二轮：女巫。
import { wolves, seer, witch, info, pickStep, M, living, knowsAdd, seatList, aim } from './_lib.js';
export const hiddenInfo = (label = '狼人') => info({ id: 'hidden', role: '隐狼', title: '隐狼请睁眼', text(g, n) {
  const w = living(g).filter((x) => x !== n && g.camp[x] === '狼' && g.kind[x] === '狼');
  for (const x of w) knowsAdd(g, n, x, label === '身份' ? g.shown[x] : '狼人');
  return w.length ? `其他存活的狼人：${label === '身份' ? w.map((x) => `${x} 号（${g.shown[x]}）`).join('、') : seatList(w)}` : '没有其他存活的狼人';
} });
const curse = () => pickStep({ id: 'crow', role: '乌鸦', title: '乌鸦请睁眼', label: '诅咒', notTwice: true, notSelf: false, act(g, n, t) { g.mem.curse = { day: g.night, t: aim(g, n, t, '乌鸦') }; } });
const cursed = (g) => (g.mem.curse?.day === g.day ? g.mem.curse.t : 0);
export default {
  name: '隐狼 - 预女猎鸦',
  deck: { 隐狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 乌鸦: 1 },
  night: () => [[wolves(), hiddenInfo(), seer(), curse()], [witch()]],
  beforeVote(g, st) { if (st.kind === 'exile') { const t = cursed(g); g.log.push({ day: g.day, phase: 'day', text: t ? `今天被乌鸦诅咒的是 ${t} 号（放逐投票时多一票）` : '今天没有玩家被诅咒' }); } },
  tallyBonus(g, st, tally) { const t = cursed(g); if (t && (st.kind === 'exile' || st.kind === 'pk') && st.cands.includes(t)) tally[t] = (tally[t] || 0) + 1; },
};
