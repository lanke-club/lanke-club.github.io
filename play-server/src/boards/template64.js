// 变脸师：2 大狼，2 普狼；3 村民，1 预言家，1 女巫，1 猎人，1 守卫；1 变脸师（第三方）
// 行动顺序：普狼一与大狼一，普狼二与大狼二，变脸师，大狼一【追踪】，大狼二【追踪】，守卫，预言家，女巫，猎人
// 两个狼队各自见面（同一轮，互不知道对方刀口前的讨论），奇数夜一队刀、偶数夜二队刀，刀口事后告诉两队。
// 变脸师交换身份后神的技能由新持有者使用，所以变脸师在狼人之后、所有神之前单独一轮。
// 第一轮：狼队一、狼队二；第二轮：变脸师；第三轮：大狼追踪、守卫、预言家；第四轮：女巫。
import { wolves, seer, witch, guard, solo, pickStep, F, M, T, living, seatsOf, tell, knowsAdd, result, shuffle, identity, loversDeath, count, seatList } from './_lib.js';
const team = (g, k) => living(g).filter((x) => F(g, x).team === k && g.camp[x] === '狼' && g.kind[x] === '狼');
function knifer(g) { const pref = g.night % 2 ? 1 : 2, other = 3 - pref; return team(g, pref).length ? pref : team(g, other).length ? other : 0; }
const teamStep = (k) => wolves({ id: 'team' + k, title: `狼队${k}请睁眼`, who: (g) => team(g, k), main: true,
  stop: (g) => (knifer(g) !== k ? '今晚由另一队刀人，刀口会告诉你们' : ''),
  onKnife(g, t) { if (knifer(g) !== k) return; for (const x of team(g, 3 - k)) tell(g, x, t ? `今晚另一队刀了 ${t} 号` : '今晚另一队空刀'); } });
const KEYS = ['antidoteUsed', 'poisonUsed', 'guarded', 'team', 'gun', 'deathSkill', 'trackUsed', 'tracking', 'checks'];
function swap(g, a, b) {
  const fa = F(g, a), fb = F(g, b);
  for (const k of KEYS) { const x = fa[k]; fa[k] = fb[k]; fb[k] = x; }
  for (const m of ['roles', 'shown', 'kind']) { const x = g[m][a]; g[m][a] = g[m][b]; g[m][b] = x; }
  const bCamp = g.camp[b];
  g.camp[b] = '三';
  fa.meet = 'none'; fb.meet = 'none';
  if (g.roles[a] === '普通狼人' && fa.team) M(g, 'lostWolf', {})[fa.team] = b;
  g.mem.face = { old: a, neu: b, camp: bCamp, night: g.night };
}
const face = () => pickStep({ id: 'face', role: '变脸师', title: '变脸师请睁眼', label: '易容（交换身份）', must: true,
  act(g, n, t) {
    if (g.roles[t] === '大狼') return `${t} 号的「易容」失效了`;
    swap(g, n, t);
    tell(g, t, `你被「易容」：你现在是变脸师（第三方），${n} 号拿走了你的身份`);
    return `你和 ${t} 号交换了身份，你现在是${g.shown[n]}；下一夜开始后你属于新身份的阵营`;
  } });
const track = () => solo({ id: 'track', title: '大狼请睁眼', who: (g) => living(g).filter((x) => g.roles[x] === '大狼' && (F(g, x).tracking || (!F(g, x).trackUsed && M(g, 'lostWolf', {})[F(g, x).team]))),
  text(g, n) { const f = F(g, n); if (f.tracking) return `你追踪的 ${f.tracking} 号现在是${g.alive[f.tracking] ? identity(g, f.tracking) : '（已死亡）'}`; return `你队的普狼 ${M(g, 'lostWolf', {})[f.team]} 号成为了第三方`; },
  forms: (g, n) => (F(g, n).tracking ? [{ id: 'pass', label: '知道了' }] : [{ id: 'track', label: `追踪 ${M(g, 'lostWolf', {})[F(g, n).team]} 号` }, { id: 'pass', label: '不追踪' }]),
  act(g, n, form) { if (form !== 'track') return result(g, 'track', n, '你没有追踪'); const t = M(g, 'lostWolf', {})[F(g, n).team]; Object.assign(F(g, n), { trackUsed: g.night, tracking: t }); result(g, 'track', n, `你追踪 ${t} 号：他现在是${identity(g, t)}`); } });
const thirdAlive = (g) => count(g, (x) => g.camp[x] === '三') > 0;
export default {
  name: '变脸师',
  deck: { 大狼: 2, 普通狼人: 2, 普通村民: 3, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1, 变脸师: 1 },
  setup(g) {
    const big = shuffle(g, seatsOf(g, '大狼')), small = shuffle(g, seatsOf(g, '普通狼人'));
    [1, 2].forEach((k, i) => { for (const x of [big[i], small[i]]) Object.assign(F(g, x), { team: k, meet: 'none' }); });
  },
  nightStart(g) {
    const f = g.mem.face;
    if (f && f.night < g.night) { if (g.alive[f.old]) g.camp[f.old] = f.camp; g.mem.face = null; }
    const w = living(g).filter((x) => g.kind[x] === '狼' && g.camp[x] === '狼');
    for (const b of w.filter((x) => g.roles[x] === '大狼')) { for (const x of w) if (x !== b) knowsAdd(g, b, x, '狼人'); tell(g, b, `【坚毅】所有存活的狼人：${seatList(w)}`); }
  },
  night: () => [[teamStep(1), teamStep(2)], [face()], [track(), guard(), seer()], [witch()]],
  seerSays: (g, t) => (g.roles[t] === '变脸师' ? '好人' : undefined),
  onDeath(g, n, opts, follow) { const f = g.mem.face; if (f && n === f.neu) loversDeath(g, n, opts, follow, [f.neu, f.old]); },
  win(g) {
    if (!count(g, (x) => g.kind[x] === '狼' && g.camp[x] === '狼')) return thirdAlive(g) ? '第三方阵营' : '好人阵营';
    if (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民')) return thirdAlive(g) ? '第三方阵营' : '狼人阵营';
    return null;
  },
};
