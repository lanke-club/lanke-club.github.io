// 夜间行动 + 天亮结算 + 死亡技能, for boards made only of the roles below (预女猎白、预女猎守、白狼王…).
// Other boards keep the manual mode (房主 marks deaths).
//
// Who waits for whom. Actions run in the same round unless one depends on another — through the
// skills themselves, or through information (players who meet at night can pass results along):
//   round 1  狼人刀人 · 预言家查验 · 守卫守护   (no skill here affects another before dawn, and the
//            seer and guard can't talk to the wolves)
//   round 2  女巫               (needs the wolves' kill)
//   dawn     结算；猎人 is told 开枪状态 privately (depends on the witch's poison)
// Every round lasts at least MIN seconds even when everyone has acted (or the acting role is dead),
// so the length of the night gives nothing away; after MAX it ends anyway.

export const SUPPORTED = new Set(['普通狼人', '白狼王', '普通村民', '预言家', '女巫', '猎人', '守卫', '白痴']);
const WOLF_KILLERS = new Set(['普通狼人', '白狼王']);
const CAN_BOOM = new Set(['普通狼人', '白狼王']);
export const ROUND = { 1: { min: 15, max: 90 }, 2: { min: 15, max: 45 } };

const roleOf = (s, seat) => (s.roles[seat] === undefined ? null : s.board.roles[s.roles[seat]]);
const alive = (s) => s.seats.filter((x) => !s.dead[x.seat]).map((x) => x.seat);
const seatsWith = (s, name) => alive(s).filter((n) => roleOf(s, n)?.role === name);
const wolvesAlive = (s) => alive(s).filter((n) => WOLF_KILLERS.has(roleOf(s, n)?.role));

export function autoOK(s) {
  return s.wolvesMeet && s.board.roles.every((r) => SUPPORTED.has(r.role));
}

export function resetGame(s) {
  s.auto = autoOK(s);
  s.night = null;
  s.nights = [];
  s.potions = { save: true, poison: true };
  s.lastGuard = null;
  s.shoot = {}; // seat → label of the death that lets them shoot
  s.revealed = {}; // seat → role name everyone may see (猎人开枪、白痴翻牌、自爆)
  s.held = null; // night-1 deaths wait until the 警长竞选 is over
  s.winHint = '';
}

// ---- night ----
export function startNight(s) {
  if (!s.auto) return '这个板子还不支持自动夜间行动';
  if (s.night) return '已经是夜里了';
  if (s.vote && s.vote.open) return '还有投票没结束';
  if (Object.keys(s.shoot).length) return '还有人没开枪';
  if (s.held) return '先公布昨夜死讯';
  const n = s.nights.length + 1;
  s.phase = `第${n}夜`;
  s.wolvesMet = true; // the wolves open their eyes together in round 1
  s.night = { n, round: 1, start: Date.now(), wolf: {}, seer: null, guard: null, witch: null };
  return null;
}

function needs(s, round) {
  // seats that still have to act this round (dead roles never hold a round open)
  const N = s.night;
  if (round === 1) {
    const out = [];
    const wolves = wolvesAlive(s);
    if (wolves.length && !wolfTarget(s)) out.push(...wolves);
    for (const n of seatsWith(s, '预言家')) if (!N.seer) out.push(n);
    for (const n of seatsWith(s, '守卫')) if (!N.guard) out.push(n);
    return out;
  }
  return seatsWith(s, '女巫').filter(() => !N.witch);
}

// The wolves' kill: all living wolves picked the same target (0 = 空刀). null while they disagree.
function wolfTarget(s) {
  const w = wolvesAlive(s), picks = w.map((n) => s.night.wolf[n]);
  if (!w.length || picks.some((p) => p === undefined)) return null;
  return picks.every((p) => p === picks[0]) ? { target: picks[0] } : null;
}

export function nightDeadline(s) {
  const N = s.night;
  if (!N) return null;
  const r = ROUND[N.round];
  return needs(s, N.round).length ? N.start + r.max * 1000 : N.start + r.min * 1000;
}

// Called after every action and by the alarm. Returns true when something moved on.
export function advance(s, force = false, log = () => {}) {
  const N = s.night;
  if (!N) return false;
  const now = Date.now();
  if (!force && now < nightDeadline(s) - 100) return false;
  if (N.round === 1) {
    const w = wolfTarget(s);
    N.knife = w ? w.target : 0; // no agreement in time → 空刀
    N.round = 2;
    N.start = now;
    return true;
  }
  dawn(s, log);
  return true;
}

export function act(s, seat, m) {
  const N = s.night, r = roleOf(s, seat), name = r?.role;
  if (!N) return '现在不是夜间';
  if (s.dead[seat]) return '你已出局';
  const ok = (t) => t === 0 || (t > 0 && t <= s.seats.length && !s.dead[t]);
  const t = m.target | 0;
  if (m.kind === 'wolf') {
    if (N.round !== 1 || !WOLF_KILLERS.has(name)) return '现在不能刀人';
    if (!ok(t)) return '只能刀存活的玩家';
    N.wolf[seat] = t;
    return null;
  }
  if (m.kind === 'seer') {
    if (N.round !== 1 || name !== '预言家') return '现在不能查验';
    if (N.seer) return '今晚已经查验过了';
    if (!t || !ok(t) || t === seat) return '请选一名其他存活玩家';
    N.seer = { target: t, result: roleOf(s, t).camp === '狼' ? '狼人' : '好人' };
    return null;
  }
  if (m.kind === 'guard') {
    if (N.round !== 1 || name !== '守卫') return '现在不能守护';
    if (N.guard) return '今晚已经守护过了';
    if (!ok(t)) return '只能守护存活的玩家';
    if (t && t === s.lastGuard) return '不能连续两夜守护同一名玩家';
    N.guard = { target: t };
    return null;
  }
  if (m.kind === 'witch') {
    if (N.round !== 2 || name !== '女巫') return '现在不能用药';
    if (N.witch) return '今晚已经行动过了';
    if (m.save) {
      if (!s.potions.save) return '解药已经用过了';
      if (!N.knife) return '今晚没有人被刀';
      if (N.knife === seat) return '女巫不能对自己使用解药';
      N.witch = { save: N.knife };
    } else if (m.poison) {
      if (!s.potions.poison) return '毒药已经用过了';
      const p = m.poison | 0;
      if (!p || !ok(p)) return '只能毒存活的玩家';
      N.witch = { poison: p };
    } else N.witch = { pass: true };
    return null;
  }
  return '未知行动';
}

function dawn(s, log) {
  const N = s.night;
  const deaths = new Map(); // seat → cause
  const save = N.witch?.save || 0, poison = N.witch?.poison || 0, guard = N.guard?.target || 0;
  if (N.knife) {
    const saved = save === N.knife, guarded = guard === N.knife;
    if (saved === guarded) deaths.set(N.knife, '刀'); // 同守同救 also dies
  }
  if (poison) deaths.set(poison, '毒');
  if (save) s.potions.save = false;
  if (poison) s.potions.poison = false;
  s.lastGuard = guard || null;
  const hunter = seatsWith(s, '猎人')[0];
  const record = {
    n: N.n, knife: N.knife || 0, guard, save, poison,
    check: N.seer, deaths: [...deaths].map(([seat, cause]) => ({ seat, cause })).sort((a, b) => a.seat - b.seat),
    hunter: hunter ? { seat: hunter, status: poison === hunter ? '中毒' : '正常' } : null,
  };
  s.nights.push(record);
  s.night = null;
  s.phase = `第${N.n}天`;
  if (N.n === 1) {
    s.held = record.deaths;
    log('天亮了（第一天先竞选警长，再公布昨夜死讯）');
  } else announce(s, record.deaths, `第${N.n}夜`, log);
}

export function announce(s, deaths, label, log) {
  s.held = null;
  if (!deaths.length) log(`${label}是平安夜`);
  for (const { seat, cause } of deaths) {
    s.dead[seat] = label;
    if (roleOf(s, seat).role === '猎人' && cause !== '毒') s.shoot[seat] = label;
  }
  if (deaths.length) log(`${label}死亡：${deaths.map((d) => d.seat + ' 号').join('、')}`);
  winCheck(s);
}

// After an exile (from the vote).
export function exiled(s, seat, label) {
  const r = roleOf(s, seat);
  if (!s.auto || !r) return;
  if (r.role === '猎人') s.shoot[seat] = label;
  if (r.role === '白痴') s.revealed[seat] = '白痴';
  winCheck(s);
}

export function shoot(s, seat, target, log) {
  const label = s.shoot[seat];
  if (!label) return '你现在不能开枪';
  const t = target | 0;
  delete s.shoot[seat];
  if (!t) return null; // 不开枪 stays secret, as at a real table
  if (s.dead[t]) return '只能枪杀存活的玩家';
  s.revealed[seat] = '猎人';
  s.dead[t] = label + '枪杀';
  log(`${seat} 号猎人开枪带走 ${t} 号`);
  winCheck(s);
  return null;
}

// 自爆 during the day: the speaker stops, night follows. 白狼王 may take someone with him.
export function boom(s, seat, target, log) {
  const r = roleOf(s, seat);
  if (!s.auto || !r || !CAN_BOOM.has(r.role)) return '你不能自爆';
  if (s.night || !/天$/.test(s.phase)) return '只能在白天自爆';
  if (s.dead[seat]) return '你已出局';
  if (wolvesAlive(s).length <= 1) return '最后一狼不能自爆';
  if (s.vote && s.vote.open) s.vote = null;
  s.dead[seat] = s.phase + '自爆';
  s.revealed[seat] = r.name;
  let text = `${seat} 号自爆（${r.name}）`;
  const t = target | 0;
  if (r.role === '白狼王' && t && !s.dead[t] && t !== seat) {
    s.dead[t] = s.phase;
    if (roleOf(s, t).role === '猎人') s.shoot[t] = s.phase;
    text += `，带走 ${t} 号`;
  }
  log(text + '，进入黑夜');
  winCheck(s);
  return null;
}

// 屠边: wolves win when all gods or all villagers are out; the good side when all wolves are out.
export function winCheck(s) {
  const a = alive(s), camp = (n) => roleOf(s, n).camp;
  const wolves = a.filter((n) => camp(n) === '狼').length;
  const villagers = a.filter((n) => roleOf(s, n).role === '普通村民').length;
  const gods = a.filter((n) => camp(n) !== '狼' && roleOf(s, n).role !== '普通村民').length;
  s.winHint = !wolves ? '好人阵营胜利' : !gods || !villagers ? '狼人阵营胜利' : '';
}

// ---- what each player sees ----
export function publicNight(s) {
  return {
    auto: !!s.auto,
    night: s.night ? { n: s.night.n, round: s.night.round } : null,
    revealed: s.revealed || {},
    held: !!s.held,
    winHint: s.winHint || '',
  };
}

export function privateNight(s, seat) {
  const r = roleOf(s, seat), out = {};
  if (!r || !s.auto) return out;
  const N = s.night, me = r.role, dead = !!s.dead[seat];
  if (me === '预言家') out.checks = s.nights.filter((x) => x.check).map((x) => ({ n: x.n, ...x.check }));
  if (me === '女巫') out.potions = { ...s.potions };
  if (me === '猎人') {
    const last = s.nights[s.nights.length - 1];
    if (last && last.hunter && last.hunter.seat === seat && !N) out.hunterStatus = last.hunter.status;
  }
  if (s.shoot && s.shoot[seat]) out.canShoot = true;
  if (!dead && CAN_BOOM.has(me) && !N && /天$/.test(s.phase) && wolvesAlive(s).length > 1) out.canBoom = me;
  if (!N || dead) return out;
  if (N.round === 1 && WOLF_KILLERS.has(me)) {
    const w = wolfTarget(s);
    out.task = { kind: 'wolf', picks: Object.fromEntries(wolvesAlive(s).map((n) => [n, N.wolf[n] ?? null])), agreed: w ? w.target : null };
  } else if (N.round === 1 && me === '预言家') out.task = { kind: 'seer', done: N.seer };
  else if (N.round === 1 && me === '守卫') out.task = { kind: 'guard', last: s.lastGuard, done: N.guard };
  else if (N.round === 2 && me === '女巫') {
    out.task = { kind: 'witch', done: N.witch, canSave: s.potions.save && !!N.knife && N.knife !== seat, canPoison: s.potions.poison };
    if (s.potions.save) out.task.knife = N.knife; // after the antidote is used the witch is no longer told
  }
  return out;
}
