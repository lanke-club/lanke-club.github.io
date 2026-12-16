// 盗贼丘比特、预女猎禁：1 盗贼，1 丘比特；4 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 禁言长老（14 张牌，隐藏 2 张）
// 行动顺序：盗贼，丘比特，情侣，普狼，预言家，女巫，禁言长老，猎人
// 盗贼换牌决定谁是狼、谁是丘比特，丘比特连线后情侣互相知道号码——狼情侣的信息会影响刀人，
// 所以第一夜：第一轮盗贼；第二轮丘比特（结束时唤醒情侣）；第三轮狼人、预言家、禁言长老；第四轮女巫。
import { wolves, seer, witch, solo, F, M, T, living, others, seatsOf, setRole, tell, result, knowsAdd, shuffle, rand, did, mark, loversDeath, count, say } from './_lib.js';
import { elder, muteDawn, muteNotice, muteMarks } from './template14.js';
const CARDS = { 盗贼: 1, 丘比特: 1, 普通狼人: 4, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 禁言长老: 1 };
const ok2 = ([a, b]) => a !== '盗贼' && b !== '盗贼' && !(a === '普通狼人' && b === '普通狼人') && !([a, b].includes('普通狼人') && [a, b].includes('丘比特'));
const mustTake = (h) => h.findIndex((c) => c === '普通狼人' || c === '丘比特');
const thief = () => solo({ id: 'thief', role: '盗贼', title: '盗贼请睁眼', who: (g) => (g.night === 1 ? seatsOf(g, '盗贼') : []),
  text: (g) => `隐藏的两张牌：${g.mem.hidden.join('、')}` + (mustTake(g.mem.hidden) >= 0 ? `（必须选${g.mem.hidden[mustTake(g.mem.hidden)]}）` : ''),
  forms: (g) => g.mem.hidden.map((c, i) => ({ id: 'c' + i, label: `换成${c}` })).filter((f, i) => mustTake(g.mem.hidden) < 0 || i === mustTake(g.mem.hidden)),
  act(g, n, form) { take(g, n, +form.slice(1)); },
  close(g) { for (const n of this.actors(g)) if (!did(g, 'thief', n)) { const m = mustTake(g.mem.hidden); take(g, n, m >= 0 ? m : rand(g, 2)); mark(g, 'thief', n, true); } } });
function take(g, n, i) {
  const c = g.mem.hidden[i];
  setRole(g, n, c);
  g.mem.thief = { seat: n, took: c };
  result(g, 'thief', n, `你换成了${c}`);
  const gods = g.seats.filter((x) => g.roles[x] !== '丘比特' && g.kind[x] === '神').length;
  for (const x of seatsOf(g, '丘比特')) g.kind[x] = gods < 4 ? '神' : '民';
}
const cupid = () => solo({ id: 'cupid', role: '丘比特', title: '丘比特请睁眼', who: (g) => (g.night === 1 ? seatsOf(g, '丘比特').filter((x) => g.alive[x]) : []),
  forms: (g) => [{ id: 'link', label: '选两名玩家结成情侣', ...T(living(g), 2, 2) }],
  act(g, n, form, ts) { link(g, n, ts); },
  close(g) {
    for (const n of this.actors(g)) if (!did(g, 'cupid', n)) { const l = shuffle(g, living(g).slice()).slice(0, 2); link(g, n, l); mark(g, 'cupid', n, true); }
    const p = g.mem.lovers;
    if (p) for (const x of p) { const o = p.find((y) => y !== x); knowsAdd(g, x, o, '情侣'); tell(g, x, `你和 ${o} 号结成了情侣` + (g.camp[x] === '三' ? '，你们和丘比特组成第三方阵营' : '')); }
  } });
function link(g, n, ts) {
  g.mem.lovers = ts;
  const w = ts.filter((x) => g.camp[x] === '狼').length;
  g.mem.loveCase = w === 2 ? 'wolf' : w === 0 ? 'good' : 'mixed';
  F(g, n).campHidden = true;
  if (w === 2) g.camp[n] = '狼';
  if (w === 1) for (const x of [n, ...ts]) { g.camp[x] = '三'; F(g, x).boomAny = true; }
  result(g, 'cupid', n, `你让 ${ts[0]} 号和 ${ts[1]} 号结成情侣`);
}
const isWolfKind = (g, x) => g.kind[x] === '狼';
function win(g) {
  const c = g.mem.loveCase || 'good', a = living(g);
  const cup = seatsOf(g, '丘比特')[0];
  if (c === 'good') {
    if (!a.some((x) => isWolfKind(g, x))) return '好人阵营';
    if (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民')) return '狼人阵营';
    return null;
  }
  if (c === 'wolf') {
    if (!a.some((x) => isWolfKind(g, x) || x === cup)) return '好人阵营';
    if (!count(g, (x) => x !== cup && g.kind[x] === '神') || !count(g, (x) => x !== cup && g.kind[x] === '民')) return '狼人阵营';
    return null;
  }
  if (a.every((x) => g.camp[x] === '三')) return '第三方阵营';
  if (a.every((x) => g.camp[x] === '好')) return '好人阵营';
  if (a.some((x) => isWolfKind(g, x) && g.camp[x] === '狼') && (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民'))) return '狼人阵营';
  return null;
}
export default {
  name: '盗贼丘比特、预女猎禁',
  deck: CARDS,
  hidden: 2, // 盗贼 sees two of the 14 cards; 12 are dealt
  deal(g) {
    let all = Object.entries(CARDS).flatMap(([k, c]) => Array(c).fill(k));
    for (;;) { all = shuffle(g, all); if (ok2(all.slice(0, 2))) break; }
    g.mem.hidden = all.slice(0, 2);
    return all.slice(2);
  },
  night: (g) => (g.night === 1 ? [[thief()], [cupid()], [wolves(), seer(), elder()], [witch()]] : [[wolves(), seer(), elder()], [witch()]]),
  onDeath: (g, n, opts, follow) => loversDeath(g, n, opts, follow, g.mem.lovers),
  win,
  dawn: muteDawn, notices: muteNotice, marks: muteMarks,
};
export { M, others, say };
