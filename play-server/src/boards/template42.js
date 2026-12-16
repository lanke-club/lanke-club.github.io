// 开膛手杰克：4 普狼；1 开膛手杰克（第三方）；3 村民，1 预言家，1 女巫，1 猎人，1 守卫；另有 6 男 6 女性别牌
// 行动顺序：开膛手杰克和帮凶，普狼，守卫，预言家，女巫，猎人
// 帮凶若是狼，他得到的信息（杰克的号码、行凶对象）会影响狼刀，所以杰克和帮凶在狼人之前。
// 第一夜：杰克选帮凶（守卫、预言家同时）→ 杰克和帮凶见面 → 狼人 → 女巫。
// 之后：杰克和帮凶【行凶】→ 狼人、守卫、预言家 → 女巫。
import { wolves, seer, witch, guard, pickStep, groupPick, info, F, M, living, seatsOf, knowsAdd, tell, kill, aim, shuffle, count } from './_lib.js';
const jack = (g) => seatsOf(g, '开膛手杰克')[0];
const sex = (g) => M(g, 'sex', {});
const pair = (g) => [jack(g), g.mem.mate].filter((x) => x && g.alive[x]);
export default {
  name: '开膛手杰克',
  deck: { 普通狼人: 4, 开膛手杰克: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  setup(g) {
    const cards = shuffle(g, [...Array(6).fill('男性'), ...Array(6).fill('女性')]);
    g.seats.forEach((n, i) => { sex(g)[n] = cards[i]; tell(g, n, `你的性别牌是「${cards[i]}」`); });
  },
  night: (g) => (g.night === 1
    ? [[pickStep({ id: 'mate', role: '开膛手杰克', title: '开膛手杰克请睁眼', label: '选为帮凶', must: true,
        act(g, n, t) { g.mem.mate = t; g.camp[t] = '三'; F(g, t).boomAny = true; } }), guard(), seer()],
      [info({ id: 'meetJack', title: '开膛手杰克和帮凶请睁眼', who: pair,
        text(g, n) { const o = n === jack(g) ? g.mem.mate : jack(g); knowsAdd(g, n, o, n === jack(g) ? '帮凶' : '开膛手杰克'); return n === jack(g) ? `你的帮凶是 ${o} 号` : `你成为了 ${o} 号开膛手杰克的帮凶，你们组成第三方阵营`; } })],
      [wolves()], [witch()]]
    : [[groupPick({ id: 'murder', title: '开膛手杰克和帮凶请睁眼', label: '行凶（刀杀）', danger: true,
        who: (g) => (g.alive[jack(g)] ? pair(g) : []), cands: (g) => living(g),
        act(g, k) { if (k) kill(g, aim(g, 0, k, '行凶'), 'knife', '行凶'); } })],
      [wolves(), guard(), seer()], [witch()]]),
  marks(g) { const m = {}; for (const n of g.seats) if (!g.alive[n]) m[n] = sex(g)[n]; return m; },
  win(g) {
    const j = jack(g), a = living(g);
    const rest = a.filter((x) => x !== j);
    if ((g.alive[j] || g.alive[g.mem.mate]) && rest.length && rest.every((x) => sex(g)[x] === sex(g)[rest[0]])) return '第三方阵营';
    if (!g.alive[j] && !count(g, (x) => g.kind[x] === '狼')) return '好人阵营';
    if (!g.alive[j] && count(g, (x) => g.kind[x] === '狼' && g.camp[x] === '狼') && (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民'))) return '狼人阵营';
    if (!a.length) return '和局';
    return null;
  },
};
