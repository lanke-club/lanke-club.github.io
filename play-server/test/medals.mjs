// 功勋自动计算：手搭的局面（警长、PK 归票、同守同救、首夜被刀毒狼、自爆后刀神…）
import { medals } from '../src/engine/medals.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok  ', m); };
// 1-4 狼, 5 预言家, 6 女巫, 7 猎人, 8 守卫, 9-12 民
function base() {
  const seats = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const roles = { 1: '普通狼人', 2: '普通狼人', 3: '普通狼人', 4: '普通狼人', 5: '预言家', 6: '女巫', 7: '猎人', 8: '守卫', 9: '普通村民', 10: '普通村民', 11: '普通村民', 12: '普通村民' };
  const g = { board: 'template4', seats, roles, shown: { ...roles }, camp: {}, kind: {}, alive: {}, flags: {}, deaths: [], nights: [], votes: [], sheriffLog: [], result: { winner: '好人阵营', why: '' } };
  for (const n of seats) { g.camp[n] = n <= 4 ? '狼' : '好'; g.kind[n] = n <= 4 ? '狼' : n <= 8 ? '神' : '民'; g.alive[n] = true; g.flags[n] = {}; }
  return g;
}
const die = (g, seat, cause, o = {}) => { g.alive[seat] = false; g.deaths.push({ seat, cause, day: o.day || 1, night: o.night || 0, actor: o.actor }); };
const vote = (g, kind, day, cast, exiled, extra = {}) => g.votes.push({ kind, day, cast, voters: Object.keys(cast).map(Number), exiled, sheriff: extra.sheriff || 0, guipiao: extra.guipiao || [] });
const M = (g, n) => medals(g).players[n].medals;

{ // 预言家竞选当警长，归票 1 号狼并投给他 → 先知先觉；存活获胜 → 君临天下
  const g = base(); g.sheriffLog.push({ seat: 5, day: 1, how: 'elect' });
  vote(g, 'exile', 1, { 5: 1, 9: 1, 10: 1, 1: 9 }, 1, { sheriff: 5, guipiao: [1] }); die(g, 1, 'exile');
  [2, 3, 4].forEach((w, i) => die(g, w, 'exile', { day: 2 + i }));
  ok(M(g, 5).includes('先知先觉') && M(g, 5).includes('君临天下'), '警长预言家归票放逐一狼 → 先知先觉、君临天下');
}
{ // 归票两人对决，首轮弃票，PK 轮投狼 → 先知先觉；只是移交来的警徽 → 没有
  const g = base(); g.sheriffLog.push({ seat: 5, day: 1, how: 'elect' });
  vote(g, 'exile', 1, { 5: 0, 9: 1, 10: 7 }, 0, { sheriff: 5, guipiao: [1, 7] });
  vote(g, 'pk', 1, { 5: 1, 9: 1, 10: 1 }, 1, { sheriff: 5 }); die(g, 1, 'exile');
  ok(M(g, 5).includes('先知先觉'), '归票对决、PK 轮投狼 → 先知先觉');
  const h = base(); h.sheriffLog.push({ seat: 9, day: 1, how: 'elect' }, { seat: 5, day: 2, how: 'pass' });
  vote(h, 'exile', 2, { 5: 1, 10: 1 }, 1, { sheriff: 5, guipiao: [1] }); die(h, 1, 'exile', { day: 2 });
  ok(!M(h, 5).includes('先知先觉'), '移交得来的警徽不算警长竞选获得');
}
{ // 民当警长，死后把警徽交给好人 → 布衣天子；交给狼 → 没有
  const g = base(); g.sheriffLog.push({ seat: 9, day: 1, how: 'elect' }, { seat: 5, day: 2, how: 'pass' }); die(g, 9, 'knife', { night: 2, day: 2 });
  ok(M(g, 9).includes('布衣天子'), '民警长死后传警徽给好人 → 布衣天子');
  const h = base(); h.sheriffLog.push({ seat: 9, day: 1, how: 'elect' }, { seat: 1, day: 2, how: 'pass' }); die(h, 9, 'knife', { night: 2, day: 2 });
  ok(!M(h, 9).includes('布衣天子'), '传给狼 → 没有布衣天子');
}
{ // 女巫首夜被刀死亡，同夜毒死一狼 → 绝命毒师、生杀大权
  const g = base(); g.nights.push({ n: 1, events: [{ by: 'wolf', skill: '刀杀', t: 6 }, { actor: 6, skill: '毒药', t: 2 }], deaths: [] });
  die(g, 6, 'knife', { night: 1 }); die(g, 2, 'poison', { night: 1, actor: 6 });
  ok(M(g, 6).includes('绝命毒师') && M(g, 6).includes('生杀大权'), '首夜被刀后毒杀一狼 → 绝命毒师');
}
{ // 守卫：两次成功守护（一次守住神）、一次同守同救不算 → 铜墙铁壁、定海神针、神盾特工
  const g = base();
  g.nights.push({ n: 1, events: [{ actor: 8, skill: '守护', t: 7 }, { by: 'wolf', skill: '刀杀', t: 7 }], deaths: [] });
  g.nights.push({ n: 2, events: [{ actor: 8, skill: '守护', t: 10 }, { by: 'wolf', skill: '刀杀', t: 10 }], deaths: [] });
  ok(['铜墙铁壁', '定海神针', '神盾特工'].every((m) => M(g, 8).includes(m)), '两次成功守护含守住神 → 铜墙铁壁、定海神针、神盾特工');
  const h = base(); h.nights.push({ n: 1, events: [{ actor: 8, skill: '守护', t: 7 }, { by: 'wolf', skill: '刀杀', t: 7 }, { actor: 6, skill: '解药', t: 7 }], deaths: [{ seat: 7 }] }); die(h, 7, 'knife', { night: 1 });
  ok(!M(h, 8).includes('铜墙铁壁'), '同守同救不算成功守护');
}
{ // 狼竞选当警长，归票放逐好人；存活获胜 → 狼队精英、杀道至尊；自爆后当夜刀死神 → 爆破专家
  const g = base(); g.result = { winner: '狼人阵营', why: '屠神' }; g.sheriffLog.push({ seat: 1, day: 1, how: 'elect' });
  vote(g, 'exile', 1, { 1: 5, 2: 5, 3: 5, 9: 5 }, 5, { sheriff: 1, guipiao: [5] }); die(g, 5, 'exile');
  die(g, 2, 'boom', { day: 2 }); die(g, 6, 'knife', { night: 3, day: 3 });
  const m1 = M(g, 1), m2 = M(g, 2);
  ok(m1.includes('狼队精英') && m1.includes('杀道至尊'), '狼警长归票放逐好人、存活获胜 → 狼队精英、杀道至尊');
  ok(m2.includes('爆破专家'), '第二天自爆，第三夜刀死女巫 → 爆破专家');
  ok(!m2.includes('铁血冲锋'), '自爆的狼没有铁血冲锋');
}
{ // 青云之志：三次投票全对、存活获胜；有一次弃票 → 没有
  const g = base();
  vote(g, 'sheriff', 1, { 9: 5, 10: 5 }, 0); vote(g, 'exile', 1, { 9: 1, 10: 0 }, 1); die(g, 1, 'exile');
  vote(g, 'exile', 2, { 9: 2, 10: 2 }, 2); die(g, 2, 'exile', { day: 2 }); die(g, 3, 'exile', { day: 3 }); die(g, 4, 'exile', { day: 4 });
  ok(M(g, 9).includes('青云之志') && M(g, 9).includes('呕心沥血'), '三次投票全对存活获胜 → 青云之志');
  ok(!M(g, 10).includes('青云之志') && M(g, 10).includes('呕心沥血'), '有一次弃票 → 没有青云之志，但仍有呕心沥血');
}
{ // 最后一狼交牌：存活好人记一次正确投票；民得天生我材
  const g = base(); [1, 2, 3].forEach((w) => die(g, w, 'exile', { day: w })); vote(g, 'exile', 1, { 9: 1 }, 1); die(g, 4, 'concede', { day: 4 });
  ok(M(g, 9).includes('天生我材') && M(g, 9).includes('呕心沥血'), '交牌时存活 → 天生我材；交牌算一次正确投票');
}
{ // 有第三方 → 不计勋章
  const g = base(); g.camp[12] = '三';
  ok(Object.values(medals(g).players).every((p) => !p.medals.length) && medals(g).review[0].includes('第三方'), '第三方局不计勋章');
}
