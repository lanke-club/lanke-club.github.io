// 偷情者与捉奸人：4 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 白痴（偷情者、捉奸人是额外的第三方身份）
// 行动顺序：捉奸人，偷情者，狼人，预言家，女巫，猎人，白痴，捉奸人，偷情者
// 两人第一次行动时互相得知号码；若其中有狼，这个信息会影响刀人，所以第一次行动在狼人之前。
// 第一夜：随机一人成为捉奸人并指定偷情者 → 两人第一次行动（防范 / 偷情）→ 狼人、预言家 → 女巫 → 两人第二次行动。
// 第二次行动的两种情况（偷情成功 / 失败）互斥，所以两人同一轮。
import { solo, pickStep, wolves, seer, witch, F, M, T, living, others, tell, kill, aim, result, knowsAdd, rand, say, loversDeath, count, seatList } from './_lib.js';
const S = (g) => M(g, 'affair', { catcher: 0, lover: 0, minus: 0, ban: 0 });
function join(g, n) { if (g.camp[n] !== '三') { F(g, n).origCamp = g.camp[n]; g.camp[n] = '三'; F(g, n).boomAny = true; } }
function leave(g, n) { if (F(g, n).origCamp) { g.camp[n] = F(g, n).origCamp; F(g, n).boomAny = false; } }
function newPair(g, catcher, lover) {
  const s = S(g);
  if (s.catcher !== catcher || s.lover !== lover) s.minus = 0;
  s.catcher = catcher; s.lover = lover; join(g, catcher); join(g, lover);
  knowsAdd(g, catcher, lover, '偷情者'); knowsAdd(g, lover, catcher, '捉奸人');
}
const quota = (g) => Math.max(0, Math.floor(g.nd.aliveAtStart / 2) - S(g).minus);
const appoint = () => pickStep({ id: 'appoint', title: '捉奸人请睁眼', label: '指定偷情者', must: true,
  who: (g) => (g.night === 1 ? [S(g).catcher] : []),
  text: () => '你被随机选为第一名捉奸人，请指定一名玩家成为偷情者',
  act(g, n, t) { newPair(g, n, t); g.nd.pairAtStart = [n, t]; tell(g, t, `你成为了偷情者，你们组成第三方阵营`); return `${t} 号成为偷情者`; } });
const catcher1 = () => solo({ id: 'guardAff', title: '捉奸人请睁眼', who: (g) => [S(g).catcher].filter((x) => g.alive[x]),
  text: (g) => `偷情者是 ${S(g).lover} 号。你今晚可以防范 ${quota(g)} 名玩家（不防范也可以）`,
  forms: (g, n) => (quota(g) ? [{ id: 'guard', label: `防范 ${quota(g)} 人`, ...T(others(g, n), quota(g), quota(g)) }, { id: 'pass', label: '不防范' }] : [{ id: 'pass', label: '不防范' }]),
  act(g, n, form, ts) { g.nd.aff = { ...(g.nd.aff || {}), guards: form === 'guard' ? ts : null }; result(g, 'guardAff', n, form === 'guard' ? `你防范了 ${seatList(ts)}` : '你今晚没有防范'); } });
const lover1 = () => solo({ id: 'affair', title: '偷情者请睁眼', who: (g) => [S(g).lover].filter((x) => g.alive[x]),
  text: (g) => `捉奸人是 ${S(g).catcher} 号` + (S(g).ban === g.night ? '\n你今晚不能偷情' : ''),
  forms: (g, n) => (S(g).ban === g.night ? [{ id: 'pass', label: '知道了' }] : [{ id: 'affair', label: '偷情', ...T(others(g, n).filter((x) => x !== S(g).catcher)) }, { id: 'pass', label: '不偷情' }]),
  act(g, n, form, [t]) { g.nd.aff = { ...(g.nd.aff || {}), with: form === 'affair' ? t : 0 }; result(g, 'affair', n, form === 'affair' ? `你和 ${t} 号偷情` : '你今晚没有偷情'); } });
const success = (g) => { const a = g.nd.aff || {}; return a.with ? !(a.guards || []).includes(a.with) : null; };
const lover2 = () => solo({ id: 'lover2', title: '偷情者请睁眼', who: (g) => (g.nd.pairAtStart && g.alive[S(g).lover] && S(g).lover === g.nd.pairAtStart[1] ? [S(g).lover] : []),
  text(g) { const a = g.nd.aff || {}; if (a.with) return success(g) ? '偷情成功！你可以击杀捉奸人，然后你成为捉奸人，偷情对象成为偷情者' : '偷情失败'; return a.guards ? '捉奸人今晚防范了（他下一夜可以防范的人数减一）' : '捉奸人今晚没有防范'; },
  forms: (g) => (success(g) ? [{ id: 'kill', label: `击杀捉奸人 ${S(g).catcher} 号`, danger: true }, { id: 'pass', label: '不击杀' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form) {
    const a = g.nd.aff || {};
    if (form === 'kill' && success(g)) {
      const c = S(g).catcher; leave(g, c);
      kill(g, c, 'kill', '偷情者', { noSkill: true });
      newPair(g, n, a.with);
      tell(g, a.with, `你成为了偷情者，捉奸人是 ${n} 号，你们组成第三方阵营`);
      return result(g, 'lover2', n, `你击杀了 ${c} 号，你成为捉奸人，${a.with} 号成为偷情者`);
    }
    result(g, 'lover2', n, '你没有击杀');
  },
  close(g) { const a = g.nd.aff || {}; if (!a.with && a.guards && g.nd.pairAtStart) S(g).minus += 1; } });
const catcher2 = () => solo({ id: 'catcher2', title: '捉奸人请睁眼', who: (g) => (g.nd.pairAtStart && g.alive[S(g).catcher] && S(g).catcher === g.nd.pairAtStart[0] ? [S(g).catcher] : []),
  text(g) { const a = g.nd.aff || {}; return !a.with ? '偷情者今晚没有偷情' : success(g) ? '偷情者偷情成功' : '偷情者偷情失败，你可以选择一项'; },
  forms: (g, n) => ((g.nd.aff || {}).with && !success(g) ? [{ id: 'kill', label: `击杀偷情者 ${S(g).lover} 号，并指定新的偷情者`, danger: true, ...T(others(g, n).filter((x) => x !== S(g).lover)) }, { id: 'ban', label: '令偷情者下一夜不能偷情' }, { id: 'pass', label: '都不选' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form, [t]) {
    if (form === 'kill') { const l = S(g).lover; leave(g, l); kill(g, l, 'kill', '捉奸人', { noSkill: true }); newPair(g, n, t); tell(g, t, `你成为了偷情者，捉奸人是 ${n} 号，你们组成第三方阵营`); return result(g, 'catcher2', n, `你击杀了 ${l} 号，${t} 号成为新的偷情者`); }
    if (form === 'ban') { S(g).ban = g.night + 1; return result(g, 'catcher2', n, '偷情者下一夜不能偷情'); }
    result(g, 'catcher2', n, '你没有选择');
  } });
export default {
  name: '偷情者与捉奸人',
  deck: { 普通狼人: 4, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 白痴: 1 },
  nightStart(g) {
    g.nd.aliveAtStart = living(g).length;
    if (g.night === 1) { const c = living(g)[rand(g, living(g).length)]; S(g).catcher = c; join(g, c); tell(g, c, '你成为了第一名捉奸人'); }
    const s = S(g);
    g.nd.pairAtStart = g.alive[s.catcher] && g.alive[s.lover] ? [s.catcher, s.lover] : g.night === 1 ? [s.catcher, 0] : null;
  },
  night: (g) => [g.night === 1 && [appoint()], [catcher1(), lover1()], [wolves(), seer()], [witch()], [lover2(), catcher2()]].filter(Boolean),
  onDeath: (g, n, opts, follow) => loversDeath(g, n, opts, follow, [S(g).catcher, S(g).lover]),
  win(g) {
    const a = living(g);
    if (a.every((x) => g.camp[x] === '三')) return '第三方阵营';
    if (a.every((x) => g.camp[x] === '好')) return '好人阵营';
    if (count(g, (x) => g.kind[x] === '狼' && g.camp[x] === '狼') && !count(g, (x) => g.camp[x] === '三') && (!count(g, (x) => g.camp[x] === '好' && g.kind[x] === '神') || !count(g, (x) => g.camp[x] === '好' && g.kind[x] === '民'))) return '狼人阵营';
    return null;
  },
};
export { say };
