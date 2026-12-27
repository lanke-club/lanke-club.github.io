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
// 拍刀失败: hunter alive may shoot
{
  const g = fresh(); const w = by(g, '普通狼人'), v = by(g, '普通村民');
  kill(g, [...w.slice(2), ...by(g, '女巫'), ...by(g, '白痴'), ...by(g, '预言家'), ...v.slice(1)]);
  toDay(g); g.votes.push({ day: 2, exiled: 99 });
  E.act(g, w[0], { key: 'day:paidao', form: 'paidao' }, g.now);
  E.act(g, w[0], { key: 'paidao', targets: [v[0]] }, g.now);
  ok(g.result?.winner === '好人阵营' && /猎人/.test(g.result.why), '猎人仍在 → 好人获胜，理由写明猎人');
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
