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
{ // 3 狼 vs 最后一个猎人（民已死光）：刀猎人，猎人带走一狼，仍剩两狼 → 狼胜
  const g = fresh(); const w = by(g, '普通狼人'), h = by(g, '猎人')[0];
  kill(g, [...by(g, '女巫'), ...by(g, '白痴'), ...by(g, '预言家'), ...by(g, '普通村民')]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 }); w.slice(3).forEach((x) => (g.alive[x] = false));
  paidao(g, w, [h]);
  ok(g.result?.winner === '狼人阵营', '3 狼刀最后的猎人 → 狼胜（猎人最多带走一狼）');
}
{ // 3 狼 vs 女巫(无解药有毒) + 猎人：毒一狼、枪一狼，还剩一狼 → 狼胜
  const g = fresh(); const w = by(g, '普通狼人'), h = by(g, '猎人')[0], wi = by(g, '女巫')[0];
  kill(g, [...by(g, '白痴'), ...by(g, '预言家'), ...by(g, '普通村民')]); w.slice(3).forEach((x) => (g.alive[x] = false));
  E.F(g, wi).antidoteUsed = 1; toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, w, [wi, h]);
  ok(g.result?.winner === '狼人阵营', '3 狼 vs 女巫(有毒)+猎人 → 狼胜');
}
{ // 2 狼 vs 女巫(有毒) + 猎人：毒 + 枪可以带走两狼 → 好人胜
  const g = fresh(); const w = by(g, '普通狼人'), h = by(g, '猎人')[0], wi = by(g, '女巫')[0];
  kill(g, [...by(g, '白痴'), ...by(g, '预言家'), ...by(g, '普通村民')]); w.slice(2).forEach((x) => (g.alive[x] = false));
  E.F(g, wi).antidoteUsed = 1; toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, w, [wi, h]);
  ok(g.result?.winner === '好人阵营' && /带走 2 名狼人/.test(g.result.why), '2 狼 vs 女巫(有毒)+猎人 → 好人胜');
}
{ // 女巫还有解药：可以救猎人，屠神不成 → 好人胜
  const g = fresh(); const w = by(g, '普通狼人'), h = by(g, '猎人')[0], wi = by(g, '女巫')[0];
  kill(g, [...by(g, '白痴'), ...by(g, '预言家'), ...by(g, '普通村民').slice(1)]); w.slice(3).forEach((x) => (g.alive[x] = false));
  E.F(g, wi).poisonUsed = 1; toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, w, [wi, h]);
  ok(g.result?.winner === '好人阵营' && /解药/.test(g.result.why), '女巫有解药可救猎人 → 好人胜');
}
{ // 猎人没被刀、民被刀光：猎人不死不能开枪 → 屠民成功
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '白痴'), ...by(g, '预言家'), ...v.slice(1)]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 });
  paidao(g, w, [v[0]]);
  ok(g.result?.winner === '狼人阵营', '刀光民、猎人未中刀 → 狼胜');
}
{ // 守卫等未建模技能在场 → 保守判好人胜（template4 预女猎守 + 白狼王）
  const g = E.create('template4', Array.from({ length: 12 }, (_, i) => 'P' + (i + 1)), { roundMin: 1, jitter: 0 }, 5); E.start(g, 1000);
  const w = by(g, '普通狼人'), gd = by(g, '守卫')[0], v = by(g, '普通村民');
  kill(g, [...by(g, '白狼王'), ...w.slice(2), ...by(g, '女巫'), ...by(g, '猎人'), ...by(g, '预言家'), ...v.slice(1)]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 });
  ok(E.canPaidao(g, w[0]), 'template4 可以拍刀');
  paidao(g, w, [v[0]]);
  ok(g.result?.winner === '好人阵营' && /守卫/.test(g.result.why), '守卫在场 → 保守判好人胜');
}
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
