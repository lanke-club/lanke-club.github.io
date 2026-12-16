// 大灰狼 - 预女猎占：1 大灰狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 占卜师
// 行动顺序：占卜师，普狼，大灰狼，预言家，女巫，猎人
// 占卜师的「锁定」限制狼刀范围，单独第一轮。大灰狼不和狼人见面：普狼被告知他的号码，他单独行动时被告知其他狼人号码；
// 他的【突袭】女巫不知道，与狼刀互不影响。第二轮：狼人、大灰狼、预言家；第三轮：女巫。
import { wolves, seer, witch, solo, pickStep, F, T, living, neighbours, seatsOf, knowsAdd, kill, aim, result, knifeable, seatList } from './_lib.js';
const big = (g) => seatsOf(g, '大灰狼')[0];
const locked = (g) => g.nd.lock || null;
const others = (g, n) => living(g).filter((x) => x !== n && g.kind[x] === '狼');
const bigwolf = () => solo({ id: 'bigwolf', role: '大灰狼', title: '大灰狼请睁眼',
  text(g, n) { const o = others(g, n); for (const x of o) knowsAdd(g, n, x, '狼人'); return (o.length ? `其他存活的狼人：${seatList(o)}` : '其他狼人都已死亡，你和狼人一起刀人') + (F(g, n).raidUsed ? '\n【突袭】已经用过了' : ''); },
  forms: (g, n) => (g.night >= 2 && !F(g, n).raidUsed ? [{ id: 'raid', label: '突袭（刀杀）', danger: true, ...T(living(g)) }, { id: 'pass', label: '不突袭' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form, [t]) { if (form !== 'raid') return result(g, 'bigwolf', n, '你今晚没有突袭'); F(g, n).raidUsed = g.night; kill(g, aim(g, n, t, '突袭'), 'knife', '突袭'); result(g, 'bigwolf', n, `你突袭了 ${t} 号`); } });
export default {
  name: '大灰狼 - 预女猎占',
  deck: { 大灰狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 占卜师: 1 },
  night: () => [[pickStep({ id: 'lock', role: '占卜师', title: '占卜师请睁眼', label: '锁定（连同左右邻位）', once: true, notSelf: false,
    act(g, n, t) { g.nd.lock = [t, ...neighbours(g, t)]; return `你锁定了 ${seatList(g.nd.lock)}，今晚狼人只能刀这几人`; } })],
  [wolves({
    enter(g, team) { const b = big(g); if (b && g.alive[b] && !team.includes(b)) for (const x of team) knowsAdd(g, x, b, '大灰狼'); },
    note(g) { const b = big(g); return b && g.alive[b] ? `大灰狼是 ${b} 号（不和你们一起睁眼）` : ''; },
    cands: (g) => knifeable(g).filter((x) => !locked(g) || locked(g).includes(x)),
  }), bigwolf(), seer()], [witch()]],
};
