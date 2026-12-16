// 鬼魂新娘：4 普狼；1 鬼魂新娘；3 村民，1 预言家，1 女巫，1 猎人，1 守卫（新娘、新郎、证婚人组成第三方）
// 行动顺序：鬼魂新娘和新郎，证婚人，普狼，守卫，预言家，女巫，猎人
// 第一夜：新娘选新郎（守卫、预言家同时行动，互不影响）→ 新娘和新郎共同选证婚人 → 唤醒证婚人 → 狼人 → 女巫。
// 新郎/证婚人若是狼，他得到的信息会影响刀人，所以这三步都在狼人之前。所有狼死后，新娘和新郎（都死了则证婚人）刀人。
import { wolves, seer, witch, guard, pickStep, groupPick, info, F, living, seatsOf, knowsAdd, tell, kill, aim, loversDeath, count, seatList } from './_lib.js';
const bride = (g) => seatsOf(g, '鬼魂新娘')[0];
const pair = (g) => (g.mem.groom ? [bride(g), g.mem.groom] : null);
const wolvesDead = (g) => !count(g, (x) => g.kind[x] === '狼');
const witnessPick = () => groupPick({ id: 'witness', title: '鬼魂新娘和新郎请睁眼', label: '选为证婚人', must: true,
  who: (g) => pair(g).filter((x) => g.alive[x]),
  note: (g, n) => (n === bride(g) ? `你的新郎是 ${g.mem.groom} 号` : `你是新郎，鬼魂新娘是 ${bride(g)} 号`),
  cands: (g) => living(g).filter((x) => !pair(g).includes(x)),
  act(g, k) { g.mem.witness = k; g.camp[k] = '三'; F(g, k).boomAny = true; for (const x of pair(g)) knowsAdd(g, x, k, '证婚人'); } });
const ghostKnife = () => groupPick({ id: 'ghostknife', title: '第三方请睁眼', label: '刀杀', danger: true,
  who(g) { if (!wolvesDead(g)) return []; const p = (pair(g) || []).filter((x) => g.alive[x]); return p.length ? p : [g.mem.witness].filter((x) => x && g.alive[x]); },
  cands: (g) => living(g),
  act(g, k) { if (k) kill(g, aim(g, 0, k, '邪变'), 'knife', '邪变'); } });
export default {
  name: '鬼魂新娘',
  deck: { 普通狼人: 4, 鬼魂新娘: 1, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: (g) => (g.night === 1
    ? [[pickStep({ id: 'groom', role: '鬼魂新娘', title: '鬼魂新娘请睁眼', label: '选为新郎', must: true,
        act(g, n, t) { g.mem.groom = t; g.camp[t] = '三'; F(g, t).boomAny = true; knowsAdd(g, n, t, '新郎'); knowsAdd(g, t, n, '鬼魂新娘'); tell(g, t, `你成为了 ${n} 号鬼魂新娘的新郎，你们组成第三方阵营`); } }), guard(), seer()],
      [witnessPick()],
      [info({ id: 'witnessInfo', title: '证婚人请睁眼', who: (g) => [g.mem.witness].filter((x) => x && g.alive[x]),
        text(g, n) { knowsAdd(g, n, bride(g), '鬼魂新娘'); knowsAdd(g, n, g.mem.groom, '新郎'); return `你是证婚人：鬼魂新娘是 ${bride(g)} 号，新郎是 ${g.mem.groom} 号，你们组成第三方阵营`; } })],
      [wolves()], [witch()]]
    : [[wolves(), ghostKnife(), guard(), seer()], [witch()]]),
  seerSays: (g, t) => (g.roles[t] === '鬼魂新娘' ? '好人' : undefined),
  onDeath: (g, n, opts, follow) => loversDeath(g, n, opts, follow, pair(g)),
  win(g) {
    const a = living(g);
    if (a.every((x) => g.camp[x] === '三')) return '第三方阵营';
    if (a.every((x) => g.camp[x] === '好')) return '好人阵营';
    const third = count(g, (x) => g.camp[x] === '三');
    if (count(g, (x) => g.kind[x] === '狼' && g.camp[x] === '狼') && !third && (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民'))) return '狼人阵营';
    return null;
  },
};
export { seatList };
