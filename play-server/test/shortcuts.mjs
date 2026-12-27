// 绑票 / 拍刀 / 暂停 — hand-built positions on 预女猎白 (template1).
import * as E from '../src/engine/core.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok  ', m); };
function fresh(seed = 3) {
  const g = E.create('template1', Array.from({ length: 12 }, (_, i) => 'P' + (i + 1)), { roundMin: 1, jitter: 0 }, seed);
  E.start(g, 1000);
  return g;
}
const by = (g, key) => g.seats.filter((n) => g.roles[n] === key);
const kill = (g, list) => { for (const n of list) { g.alive[n] = false; } };
const toDay = (g) => { g.phase = 'day'; g.day = 2; g.queue = []; g.stage = { type: 'speech', kind: 'day', order: E.living(g), idx: 0, cur: E.living(g)[0], end: g.now + 1e5, id: ++g.seq }; };

// 拍刀成功: 2 wolves left (one exile happened today → 2 knives) vs seer + 2 villagers → knives on both villagers = 屠民
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '猎人'), ...by(g, '白痴'), ...v.slice(2)]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 });
  ok(E.dayActs(g, w[0]).some((a) => a.id === 'paidao'), '存活狼人能看到拍刀');
  E.act(g, w[0], { key: 'day:paidao', form: 'paidao' }, g.now);
  ok(g.stage.type === 'paidao' && g.stage.k === 2, '拍刀阶段，刀数 = 2');
  E.act(g, w[1], { key: 'paidao', targets: [v[0], v[1]] }, g.now);
  ok(g.result?.winner === '狼人阵营' && g.result.why === '拍刀成功', '刀两民 → 狼人屠民获胜');
}
// 拍刀未屠边
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '猎人'), ...by(g, '白痴'), ...v.slice(2)]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 });
  E.act(g, w[0], { key: 'day:paidao', form: 'paidao' }, g.now);
  E.act(g, w[0], { key: 'paidao', targets: [v[0]] }, g.now);
  ok(g.result?.winner === '好人阵营' && /未能屠边/.test(g.result.why), '只刀一民 → 好人获胜');
}
// 最坏情况推演 (法典 第四十五条)
const paidao = (g, w, targets) => { E.act(g, w[0], { key: 'day:paidao', form: 'paidao' }, g.now); E.act(g, w[0], { key: 'paidao', targets }, g.now); };
const toNight = (g) => { g.phase = 'night'; g.night = 2; g.day = 1; g.queue = []; g.nd = { guard: {} }; g.stage = { type: 'night', id: ++g.seq }; };
const paidaoN = (g, w, targets) => { E.startPaidao(g, w[0]); E.act(g, w[0], { key: 'paidao', targets }, g.now); };
const setup = (tpl, keep) => { // keep: role → how many of that role stay alive
  const g = E.create(tpl, Array.from({ length: 12 }, (_, i) => 'P' + (i + 1)), { roundMin: 1, jitter: 0 }, 5); E.start(g, 1000);
  const left = { ...keep };
  for (const n of g.seats) { if ((left[g.roles[n]] || 0) > 0) left[g.roles[n]]--; else g.alive[n] = false; }
  return g;
};
const W = (g) => g.seats.filter((n) => g.alive[n] && g.camp[n] === '狼');
const ONE = (g, r) => by(g, r).find((n) => g.alive[n]);
{ const g = setup('template1', { 普通狼人: 3, 女巫: 1, 猎人: 1 }); E.F(g, ONE(g, '女巫')).antidoteUsed = 1; toDay(g);
  paidao(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人')]);
  ok(g.result?.winner === '狼人阵营', '白天放逐前 3 狼(2 刀) vs 女巫(有毒)+猎人 → 狼胜：白天女巫不能用药，猎人只带走一狼'); }
{ const g = setup('template1', { 普通狼人: 2, 女巫: 1, 猎人: 1 }); E.F(g, ONE(g, '女巫')).antidoteUsed = 1; toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人')]);
  ok(g.result?.winner === '狼人阵营', '白天放逐后 2 狼(2 刀) vs 女巫(有毒)+猎人 → 狼胜'); }
{ const g = setup('template1', { 普通狼人: 2, 女巫: 1, 猎人: 1, 普通村民: 1 }); toDay(g);
  paidao(g, W(g), [ONE(g, '猎人')]);
  ok(g.result?.winner === '好人阵营' && /未能屠边/.test(g.result.why), '白天放逐前 2 狼只有 1 刀 → 屠不了边'); }
{ const g = setup('template1', { 普通狼人: 2, 女巫: 1, 猎人: 1 }); E.F(g, ONE(g, '女巫')).antidoteUsed = 1; toNight(g);
  paidaoN(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人')]);
  ok(g.result?.winner === '好人阵营' && /毒杀/.test(g.result.why), '夜里 2 狼 vs 女巫(有毒)+猎人 → 毒+枪带走两狼，好人胜'); }
{ const g = setup('template1', { 普通狼人: 3, 女巫: 1, 猎人: 1 }); toNight(g);
  paidaoN(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人')]);
  ok(g.result?.winner === '狼人阵营', '夜里 3 狼 vs 双药女巫+猎人 → 解毒不能同夜用，最多带走两狼，狼胜'); }
{ const g = setup('template1', { 普通狼人: 3, 女巫: 1, 猎人: 1, 普通村民: 1 }); E.F(g, ONE(g, '女巫')).poisonUsed = 1; toNight(g);
  paidaoN(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人'), ONE(g, '普通村民')]);
  ok(g.result?.winner === '狼人阵营', '夜里刀女巫+猎人+最后一民：女巫救谁都已屠一边 → 狼胜'); }
{ const g = setup('template1', { 普通狼人: 3, 女巫: 1, 猎人: 1, 预言家: 1, 普通村民: 1 }); E.F(g, ONE(g, '女巫')).poisonUsed = 1; toNight(g);
  paidaoN(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人'), ONE(g, '预言家')]);
  ok(g.result?.winner === '好人阵营' && /救/.test(g.result.why), '夜里屠神，女巫可用解药救下一神 → 好人胜'); }
{ const g = setup('template1', { 普通狼人: 3, 女巫: 1, 猎人: 1, 预言家: 1, 普通村民: 1 }); E.F(g, ONE(g, '女巫')).poisonUsed = 1; toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, W(g), [ONE(g, '女巫'), ONE(g, '猎人'), ONE(g, '预言家')]);
  ok(g.result?.winner === '狼人阵营', '同样局面白天拍刀 → 女巫没有当前技能，狼胜'); }
{ const g = setup('template1', { 普通狼人: 3, 猎人: 1 }); toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, W(g), [ONE(g, '猎人')]);
  ok(g.result?.winner === '狼人阵营', '3 狼刀最后的猎人 → 狼胜'); }
{ const g = setup('template1', { 普通狼人: 1, 猎人: 1 }); toNight(g);
  paidaoN(g, W(g), [ONE(g, '猎人')]);
  ok(g.result?.winner === '好人阵营' && /全部 1 名狼人/.test(g.result.why), '1 狼刀猎人，猎人带走最后一狼 → 好人胜'); }
{ const g = setup('template1', { 普通狼人: 2, 猎人: 1, 普通村民: 1 }); toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, W(g), [ONE(g, '普通村民')]);
  ok(g.result?.winner === '狼人阵营', '刀光民、猎人未中刀 → 狼胜'); }
{ const g = setup('template4', { 普通狼人: 2, 守卫: 1, 普通村民: 1 }); toNight(g);
  paidaoN(g, W(g), [ONE(g, '普通村民')]);
  ok(g.result?.winner === '好人阵营' && /守卫守护/.test(g.result.why), '夜里守卫还没行动，可守住被刀的民 → 好人胜'); }
{ const g = setup('template4', { 普通狼人: 2, 守卫: 1, 普通村民: 1 }); toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, W(g), [ONE(g, '普通村民')]);
  ok(g.result?.winner === '狼人阵营', '白天守卫没有当前技能 → 狼胜'); }
{ const g = setup('template4', { 普通狼人: 2, 守卫: 1, 普通村民: 1 }); toNight(g); const gd = ONE(g, '守卫'), v = ONE(g, '普通村民');
  E.F(g, gd).guarded = { 1: v }; // 昨晚守过这名民，今晚不能再守
  paidaoN(g, W(g), [v]);
  ok(g.result?.winner === '狼人阵营', '守卫昨晚守过被刀的民、今晚不能连守 → 狼胜'); }
{ const g = setup('template4', { 普通狼人: 2, 守卫: 1, 女巫: 1, 普通村民: 1 }); toNight(g); const gd = ONE(g, '守卫'), v = ONE(g, '普通村民'), wi = ONE(g, '女巫');
  E.F(g, wi).poisonUsed = 1; E.F(g, wi).antidoteUsed = 1; E.F(g, gd).guarded = { 2: v }; g.nd.guard = { [v]: 1 }; // 守卫今晚已守这名民
  paidaoN(g, W(g), [wi, gd]);
  ok(g.result?.winner === '狼人阵营', '刀女巫+守卫，民已被守但神全死 → 屠神，狼胜'); }
// 白天放逐前：刀数 = 狼数 − 1；只剩一狼时不显示拍刀
{
  const g = fresh(); const w = by(g, '普通狼人');
  kill(g, w.slice(1)); toDay(g);
  ok(!E.dayActs(g, w[0]).some((a) => a.id === 'paidao'), '一狼放逐前不能拍刀（0 刀）');
}
// 绑票: 2 wolves vs seer + villager, no sheriff → 2 = 2 and no good sheriff → 绑票 on the next death
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '猎人'), ...by(g, '白痴'), ...v.slice(2)]);
  toDay(g); g.sheriff = null;
  E.die(g, v[1], { cause: 'exile', quiet: true });
  ok(g.result?.winner === '狼人阵营' && g.result.why === '绑票', '2 狼 vs 预言家+民 → 绑票');
}
// 不绑票: same, but the good side has the badge
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民'), s = by(g, '预言家')[0];
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '猎人'), ...by(g, '白痴'), ...v.slice(3)]);
  toDay(g); g.sheriff = s;
  E.die(g, v[2], { cause: 'exile', quiet: true });
  ok(!g.result, '好人警长 2 vs 2 → 不绑票');
}
// 不绑票: witch with a potion
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '预言家'), ...by(g, '猎人'), ...by(g, '白痴'), ...v.slice(2)]);
  toDay(g); g.sheriff = null;
  E.die(g, v[1], { cause: 'exile', quiet: true });
  ok(!g.result, '女巫还有药 → 不绑票');
  E.F(g, by(g, '女巫')[0]).antidoteUsed = 1; E.F(g, by(g, '女巫')[0]).poisonUsed = 2;
  g.alive[v[1]] = true; E.die(g, v[1], { cause: 'exile', quiet: true });
  ok(g.result?.why === '绑票', '女巫双药用完 → 绑票');
}
// 暂停
{
  const g = fresh(); toDay(g);
  const end = g.stage.end;
  E.pause(g, g.now, 'X 号掉线', 0);
  ok(E.deadline(g) === null && E.act(g, 1, { key: 'speech', form: 'done' }, g.now) === '游戏已暂停', '暂停时不计时、不能操作');
  E.resume(g, g.now + 30000);
  ok(g.stage.end === end + 30000, '继续后计时顺延 30 秒');
}
