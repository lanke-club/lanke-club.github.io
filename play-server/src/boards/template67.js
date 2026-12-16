// 邪神 vs. 圣徒：1 邪神，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 圣徒
// 行动顺序：邪神，圣徒，普狼，预言家，女巫，猎人
// 邪神不和狼人见面。邪神和圣徒的「献祭」「解除」会互相影响，必须邪神先、圣徒后；其他人不受影响。
// 第一轮：邪神、狼人、预言家；第二轮：圣徒、女巫。
// 「献祭者」即将死亡（被毒杀除外）且「被献祭者」存活时，献祭者不死，上帝公布被献祭者的号码。
import { wolves, seer, witch, solo, F, M, T, living, others, aim, result, say } from './_lib.js';
const rels = (g) => M(g, 'rels', []);
const saver = (g, n) => rels(g).find((r) => r.from === n && g.alive[r.to]);
function cleanse(g, t) { g.mem.rels = rels(g).filter((r) => r.from !== t && r.to !== t); }
const twoSkills = (id, role, title, A, B) => solo({ id, role, title,
  text: (g, n) => [F(g, n)[A.key] ? `「${A.name}」已经用过了` : '', F(g, n)[B.key] ? `「${B.name}」已经用过了` : ''].filter(Boolean).join('\n'),
  forms: (g, n) => [...(F(g, n)[A.key] ? [] : [{ id: 'a', label: A.label, ...T(A.cands(g, n)) }]), ...(F(g, n)[B.key] ? [] : [{ id: 'b', label: B.label, ...T(g.seats.slice()) }]), { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) {
    if (form === 'a') { F(g, n)[A.key] = g.night; const r = aim(g, n, t, role); if (r) A.use(g, n, r); return result(g, id, n, `你对 ${t} 号发动了「${A.name}」`); }
    if (form === 'b') { F(g, n)[B.key] = g.night; cleanse(g, t); return result(g, id, n, `你解除了 ${t} 号的所有异常状态`); }
    result(g, id, n, '你今晚没有发动技能');
  } });
const evil = () => twoSkills('evilgod', '邪神', '邪神请睁眼', { key: 'bloodUsed', name: '血祭', label: '血祭（献祭一名玩家）', cands: others, use: (g, n, r) => rels(g).push({ from: n, to: r }) }, { key: 'eatUsed', name: '血噬', label: '血噬（解除异常状态）' });
const saint = () => twoSkills('saint', '圣徒', '圣徒请睁眼', { key: 'offerUsed', name: '圣祭', label: '圣祭（把自己献祭给一名玩家）', cands: others, use: (g, n, r) => rels(g).push({ from: r, to: n }) }, { key: 'riteUsed', name: '圣礼', label: '圣礼（解除异常状态）' });
export default {
  name: '邪神 vs. 圣徒',
  canStall: true, // a protected 献祭者 can survive forever if no one kills the 被献祭者 — random bots sometimes never do
  deck: { 邪神: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 圣徒: 1 },
  night: () => [[evil(), wolves(), seer()], [saint(), witch()]],
  shield(g, t, k) { if (k.kind === 'poison') return; const r = saver(g, t); if (r) { (g.nd.relSaved = g.nd.relSaved || []).push(r.to); return true; } },
  notices: (g, when) => (when === 'afterAnnounce' && g.nd.relSaved?.length && g.day === g.night ? [...new Set(g.nd.relSaved)].map((x) => `${x} 号是「被献祭者」`) : undefined),
  redirectDeath(g, n, opts) {
    if (opts.night || g.phase !== 'day' || opts.cause === 'poison' || opts.boom) return;
    const r = saver(g, n);
    if (!r) return;
    say(g, `${n} 号没有死亡，${r.to} 号是「被献祭者」`);
    return 'cancel';
  },
};
