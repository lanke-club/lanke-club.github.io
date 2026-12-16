// AI狼 - 预女猎科：1 AI狼，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 科学家
// 行动顺序：科学家，AI狼，普狼，预言家，女巫，猎人
// 科学家「分析」、AI狼「搜索」互不影响，但科学家解除「绑定」后 AI狼当夜就和狼人一起睁眼，所以两人在狼人之前：
// 第一轮：科学家、AI狼；第二轮：狼人、预言家；第三轮：女巫。
import { wolves, seer, witch, solo, F, M, T, living, seatsOf, kill, aim, result, die, say } from './_lib.js';
const ai = (g) => seatsOf(g, 'AI狼')[0];
const sci = (g) => seatsOf(g, '科学家')[0];
const bond = (g) => M(g, 'bond', { on: true });
function unbind(g) { if (!bond(g).on) return; bond(g).on = false; const a = ai(g); if (a) F(g, a).meet = 'meet'; }
const scientist = () => solo({ id: 'sci', role: '科学家', title: '科学家请睁眼',
  text: (g, n) => [F(g, n).anaLost ? '你已经永久失去「分析」能力' : '', bond(g).on ? '你和 AI狼仍然「绑定」' : '「绑定」已经解除'].filter(Boolean).join('\n'),
  forms: (g, n) => [...(F(g, n).anaLost ? [] : [{ id: 'ana', label: '分析至多三名玩家', ...T(living(g).filter((x) => x !== n), 3, 1) }]), ...(F(g, n).anaLost && bond(g).on ? [{ id: 'unbind', label: '解除绑定' }] : []), { id: 'pass', label: '不发动' }],
  act(g, n, form, ts) {
    if (form === 'ana') { const hit = ts.some((t) => g.roles[aim(g, n, t, '科学家')] === 'AI狼'); if (hit) { Object.assign(F(g, n), { anaLost: true, extraLife: (F(g, n).extraLife || 0) + 1 }); } return result(g, 'sci', n, hit ? '分析成功：你获得一条额外的生命，永久失去分析能力' : '分析没有成功'); }
    if (form === 'unbind') { unbind(g); return result(g, 'sci', n, '你解除了绑定'); }
    result(g, 'sci', n, '你今晚没有发动技能');
  } });
const aiwolf = () => solo({ id: 'ai', role: 'AI狼', title: 'AI狼请睁眼',
  text: (g, n) => [bond(g).on ? '你和科学家仍然「绑定」' : '「绑定」已经解除，你和狼人一起刀人', F(g, n).double && !F(g, n).doubleUsed ? '你拥有【双刀】（限一次）' : ''].filter(Boolean).join('\n'),
  forms: (g, n) => [...(bond(g).on && !F(g, n).searchLost ? [{ id: 'search', label: '搜索至多三名玩家', ...T(living(g).filter((x) => x !== n), 3, 1) }] : []), ...(F(g, n).double && !F(g, n).doubleUsed && F(g, n).double < g.night ? [{ id: 'kill', label: '双刀（刀杀）', danger: true, ...T(living(g)) }] : []), { id: 'pass', label: '不发动' }],
  act(g, n, form, ts) {
    if (form === 'search') { const hit = ts.some((t) => g.roles[aim(g, n, t, 'AI狼')] === '科学家'); if (hit) Object.assign(F(g, n), { searchLost: true, double: g.night }); return result(g, 'ai', n, hit ? '搜索成功：你获得【双刀】，永久失去搜索能力' : '搜索没有成功'); }
    if (form === 'kill') { F(g, n).doubleUsed = g.night; kill(g, aim(g, n, ts[0], '双刀'), 'knife', '双刀'); return result(g, 'ai', n, `你双刀了 ${ts[0]} 号`); }
    result(g, 'ai', n, '你今晚没有发动技能');
  } });
export default {
  name: 'AI狼 - 预女猎科',
  deck: { AI狼: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 科学家: 1 },
  night: () => [[scientist(), aiwolf()], [wolves(), seer()], [witch()]],
  nightStart(g) { if (bond(g).on && !living(g).some((x) => g.kind[x] === '狼' && x !== ai(g))) unbind(g); },
  seerSays: (g, t) => (g.roles[t] === 'AI狼' ? (bond(g).on ? '好人' : '狼人') : undefined),
  onDeath(g, n, opts, follow) {
    if (n !== sci(g) || !bond(g).on) return;
    const a = ai(g);
    if (a && g.alive[a]) { say(g, `${a} 号随之死亡`); die(g, a, { cause: '绑定', quiet: true, night: opts.night, out: follow }); }
  },
};
