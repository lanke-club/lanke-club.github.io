// 狼人杀 engine — runs a whole game with no 上帝, following《烂柯游艺社狼人杀法典》(第二版).
//
// Pure functions over a plain JSON game object `g` that the Room stores; time is passed in, never read,
// and all randomness comes from a seeded generator kept in `g`, so the Worker and the tests behave alike.
//
//   create(boardId, names, cfg, seed) → g        start(g, now)
//   act(g, seat, msg, now) → error | undefined   (a player did something)
//   tick(g, now)                                  (a timer ran out)
//   deadline(g) → ms | null                       view(g, seat) → {pub, me}
//
// Night: src/engine/night.js runs the board's rounds (src/boards/<id>.js); actions inside a round happen
// at the same time, a round waits for the one before. Day: this file — 警长竞选, 公布信息, 遗言, 死后技能,
// 警徽, 发言顺序, 发言, 归票, 放逐投票, PK, 自爆 (法典 第三十三条 to 第四十四条).

import { ROLES, SKILLS } from './roles.js';
import { BOARDS } from '../boards/index.js';
import * as Night from './night.js';

export const DEFAULTS = {
  speech: 120, campaign: 90, pk: 90, lastWords: 180, extra: 60, // 发言 / 警上发言 / PK 发言 / 遗言 / 加时卡 (上帝工作事项: 发言2分钟, 遗言3分钟)
  sign: 12, withdraw: 10, vote: 15, order: 15, guipiao: 20, skill: 30, badge: 15, window: 15, // skill: 开枪等死后技能 30 秒思考
  roundMin: 15, roundMax: 45, wolfFirst: 120, wolfMax: 90, jitter: 6, // 狼人: 第一夜 2 分钟, 之后 1 分 30 秒
  paidao: 90, // 拍刀后狼人公开讨论的时长 (法典 第四十五条)
};

// ---------------------------------------------------------------- helpers (used by roles and boards)
export const B = (g) => BOARDS[g.board];
export const R = (g, n) => ROLES[g.roles[n]] || ROLES.普通村民;
export const F = (g, n) => (g.flags[n] = g.flags[n] || {});
export const M = (g, k, init = {}) => (g.mem[k] = g.mem[k] ?? init);
export const living = (g) => g.seats.filter((n) => g.alive[n]);
export const present = (g) => g.seats.filter((n) => g.alive[n] || g.ghost[n]);
export const seatsOf = (g, key) => g.seats.filter((n) => g.roles[n] === key);
export const livingOf = (g, key) => seatsOf(g, key).filter((n) => g.alive[n]);
export const wolvesAlive = (g) => living(g).filter((n) => g.kind[n] === '狼');
export const lastWolf = (g, n) => wolvesAlive(g).filter((x) => x !== n).length === 0;
export function tell(g, n, text) {
  (g.inbox[n] = g.inbox[n] || []).push({ night: g.night, day: g.day, phase: g.phase, text });
  secret(g, `→ ${n} 号：${text}`);
}
// death causes and kill kinds in words, for the log
const CAUSE = { paidao: '拍刀', knife: '刀杀', wolf: '狼人', poison: '毒杀', kill: '技能击杀', boom: '自爆', exile: '放逐', shoot: '枪杀', concede: '交牌' };
export const causeText = (c) => CAUSE[c] || c || '';
export const say = (g, text) => { g.log.push({ k: (g.k2 = (g.k2 || 0) + 1), day: g.day, night: g.night, phase: g.phase, text }); };
export const secret = (g, text) => { g.secret.push({ k: (g.k2 = (g.k2 || 0) + 1), day: g.day, night: g.night, phase: g.phase, text }); };
export function rand(g, k) { g.rng = (g.rng * 48271) % 2147483647; return g.rng % k; }
export function shuffle(g, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(g, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const pick = (g, a) => a[rand(g, a.length)];
export const seatList = (a) => a.slice().sort((x, y) => x - y).map((n) => n + ' 号').join('、');

// Change what a seat is (感染, 化身, 狼子觉悟…). The caller tells the player.
export function setRole(g, n, key, { shown, camp, kind } = {}) {
  const d = ROLES[key];
  g.roles[n] = key;
  g.shown[n] = shown || d.name;
  g.camp[n] = camp || d.camp;
  g.kind[n] = kind || d.kind;
  if (g.flags[n]) g.flags[n].lost = false;
}
export function flip(g, n) { g.flipped[n] = g.shown[n]; } // a public 翻牌

// 法典 第二十五条: neighbours among the living (n itself may be dead).
export function neighbours(g, n) {
  const ring = g.seats.filter((x) => g.alive[x] || x === n);
  const i = ring.indexOf(n);
  return [...new Set([ring[(i - 1 + ring.length) % ring.length], ring[(i + 1) % ring.length]])].filter((x) => x !== n);
}

// call a hook on the board and on every seat's role (role hooks get the seat first)
export function hook(g, name, ...args) {
  const out = [];
  const b = B(g);
  if (b[name]) out.push(b[name](g, ...args));
  for (const n of g.seats) { const r = R(g, n); if (r[name]) out.push(r[name](g, n, ...args)); }
  return out;
}

// ---------------------------------------------------------------- create / start
export function create(boardId, names, cfg = {}, seed = 1) {
  const b = BOARDS[boardId];
  if (!b) throw new Error('unknown board ' + boardId);
  const seats = names.map((_, i) => i + 1);
  const g = {
    v: 2, board: boardId, seats, names: Object.fromEntries(seats.map((n) => [n, names[n - 1]])),
    roles: {}, shown: {}, camp: {}, kind: {}, alive: {}, ghost: {}, flipped: {}, flags: {}, mem: {},
    inbox: {}, log: [], secret: [], cfg: { ...DEFAULTS, ...cfg }, day: 0, night: 0, phase: 'setup',
    stage: null, queue: [], sheriff: null, guipiao: null, votes: [], deaths: [], nights: [], result: null,
    extraUsed: { ...(cfg.extraUsed || {}) }, now: 0, seq: 0, rng: (Math.abs(seed | 0) % 2147483646) + 1,
  };
  delete g.cfg.extraUsed;
  const deck = b.deal ? b.deal(g) : shuffle(g, Object.entries(b.deck).flatMap(([k, c]) => Array(c).fill(k)));
  if (deck.length !== seats.length) throw new Error(`${b.name} 需要 ${deck.length} 人`);
  cardDeal(g, deck, cfg.wish || {}, cfg.avoid || {});
  delete g.cfg.wish; delete g.cfg.avoid;
  deck.forEach((c, i) => {
    const n = i + 1, key = typeof c === 'string' ? c : c.key;
    if (!ROLES[key]) throw new Error('unknown role ' + key);
    setRole(g, n, key, typeof c === 'string' ? {} : c);
    g.alive[n] = true;
  });
  hook(g, 'setup');
  return g;
}

// 金狼杯卡片 (赛制 三): 点将卡 wish {seat: role} gets that card if the deck has one left; 更新卡 avoid
// {seat: role} gets a card other than that one. Only swaps cards between seats, so the deck is unchanged.
function cardDeal(g, deck, wish, avoid) {
  const key = (c) => (typeof c === 'string' ? c : c.key);
  const locked = new Set();
  const swap = (i, j) => { const t = deck[i]; deck[i] = deck[j]; deck[j] = t; };
  for (const [n, k] of Object.entries(wish)) {
    const i = +n - 1;
    if (key(deck[i]) === k) { locked.add(i); continue; }
    const js = deck.map((c, j) => j).filter((j) => !locked.has(j) && j !== i && key(deck[j]) === k);
    if (!js.length) continue;
    swap(i, js[rand(g, js.length)]); locked.add(i);
  }
  for (const [n, k] of Object.entries(avoid)) {
    const i = +n - 1;
    if (locked.has(i) || key(deck[i]) !== k) { locked.add(i); continue; }
    const ok = (j) => !locked.has(j) && j !== i && key(deck[j]) !== k && avoid[j + 1] !== key(deck[i]);
    const js = deck.map((c, j) => j).filter(ok);
    if (js.length) swap(i, js[rand(g, js.length)]);
    locked.add(i);
  }
}

export function start(g, now) {
  g.now = now;
  say(g, '游戏开始，天黑请闭眼');
  g.queue = [];
  Night.startNight(g);
}

// ---------------------------------------------------------------- stage machine
// g.stage is what is happening now; g.queue holds the stages still to come today.
// ENTER[type](g, st) returns true when the stage waits (for time or players), false when it is instant.

export function front(g, ...stages) { g.queue.unshift(...stages.filter(Boolean)); }
export function push(g, ...stages) { g.queue.push(...stages.filter(Boolean)); }

export function next(g) {
  for (let guard = 0; guard < 500; guard++) {
    if (g.result) { g.stage = { type: 'end', id: ++g.seq }; g.queue = []; return; }
    let st = g.queue.shift();
    if (!st) st = { type: g.phase === 'night' ? 'dawn' : 'dusk' };
    g.stage = { ...st, id: ++g.seq, start: g.now };
    if (st.secs != null) g.stage.end = g.now + st.secs * 1000;
    if (ENTER[st.type](g, g.stage)) return;
  }
  throw new Error('stage loop');
}

export function deadline(g) {
  const st = g.stage;
  if (!st || st.type === 'end' || g.result || g.paused) return null;
  if (st.type === 'night') return Night.deadline(g);
  return st.end ?? null;
}

export function tick(g, now) {
  g.now = now;
  let moved = false;
  for (let guard = 0; guard < 200; guard++) {
    const d = deadline(g);
    if (d == null || now < d) break;
    TIMEUP[g.stage.type](g, g.stage);
    moved = true;
  }
  return moved;
}

// ---------------------------------------------------------------- 暂停 (法典 第四十九条)
// While paused nobody acts and no timer runs; on resume every running timer is pushed back by the pause.
export function pause(g, now, why, by = 0) {
  if (g.result || g.paused || !g.stage) return '现在不能暂停';
  g.now = now;
  g.paused = { at: now, why, by };
  say(g, `游戏暂停：${why}`);
}
export function resume(g, now, why = '') {
  if (!g.paused) return '游戏没有暂停';
  const d = Math.max(0, now - g.paused.at), st = g.stage;
  g.now = now;
  if (st) { if (st.end != null) st.end += d; if (st.rs != null) st.rs += d; }
  g.paused = null;
  say(g, `游戏继续${why ? '（' + why + '）' : ''}`);
}

const ENTER = {
  night: () => true,
  dusk: (g) => { Night.startNight(g); return true; },
  dawn: (g) => { Night.dawn(g); if (!g.result) startDay(g); return false; },
  notice: (g, st) => { for (const t of st.lines || []) say(g, t); return false; },
  call: (g, st) => { CALLS[st.fn](g, st); return false; },
  sign: (g, st) => { st.signed = {}; st.end = g.now + g.cfg.sign * 1000; return true; },
  withdraw: (g, st) => { if (!g.campaign) return false; st.end = g.now + g.cfg.withdraw * 1000; return true; },
  speech: (g, st) => speechEnter(g, st),
  lastwords: (g, st) => { st.end = g.now + g.cfg.lastWords * 1000; say(g, `${st.seat} 号发表遗言`); return true; },
  order: (g, st) => orderEnter(g, st),
  guipiao: (g, st) => { g.guipiao = null; if (!g.sheriff || !g.alive[g.sheriff]) return false; st.end = g.now + g.cfg.guipiao * 1000; return true; },
  vote: (g, st) => voteEnter(g, st),
  verdict: (g, st) => { verdict(g, st.rec); return false; },
  skill: (g, st) => skillEnter(g, st),
  badge: (g, st) => { if (g.sheriff !== st.seat) return false; st.end = g.now + g.cfg.badge * 1000; return true; },
  window: (g, st) => windowEnter(g, st),
  paidao: (g, st) => paidaoEnter(g, st),
  end: () => true,
};
const TIMEUP = {
  night: (g) => Night.timeUp(g),
  sign: (g) => signDone(g),
  withdraw: (g) => withdrawDone(g),
  speech: (g, st) => speechAdvance(g, st),
  lastwords: (g) => next(g),
  order: (g, st) => orderDone(g, st, 'asc'),
  guipiao: (g) => { say(g, '警长没有归票'); next(g); },
  vote: (g, st) => closeVote(g, st),
  skill: (g, st) => skillTimeout(g, st),
  badge: (g, st) => badgeDone(g, st, 0),
  window: (g, st) => windowTimeout(g, st),
  paidao: (g) => endGame(g, '好人阵营', '狼人拍刀后没有报出刀法'),
};
const CALLS = {
  announce: (g) => announce(g),
  speeches: (g) => front(g, { type: 'order' }),
  exileVote: (g) => front(g, exileVote(g)),
  hook: (g, st) => B(g).calls?.[st.name]?.(g, st),
};

// ---------------------------------------------------------------- the day
function startDay(g) {
  g.phase = 'day';
  g.day += 1;
  g.peaceDay = false;
  say(g, `天亮了，第 ${g.day} 天`);
  hook(g, 'dayStart');
  const q = [];
  if (g.day === 1 && B(g).sheriff !== false) {
    const notes = noticeLines(g, 'campaign');
    q.push(notes.length && { type: 'notice', lines: notes }, { type: 'sign' });
  } else if (g.campaignPaused) { g.campaignPaused = false; q.push({ type: 'withdraw', resumed: true }); }
  q.push({ type: 'call', fn: 'announce' });
  q.push({ type: 'call', fn: 'speeches' }, { type: 'guipiao' }, { type: 'call', fn: 'exileVote' });
  q.push(...(B(g).dayEnd?.(g) || []));
  g.queue = q.filter(Boolean);
}

// board/role notices: 熊咆哮, 禁言, 惊恐… (法典: 警长竞选前 / 公布死亡信息前后)
function noticeLines(g, when) { return hook(g, 'notices', when).flat().filter(Boolean); }

// 法典 第三十五条: the night's deaths, announced together in seat order.
function announce(g) {
  for (const t of noticeLines(g, 'announce')) say(g, t);
  const list = (g.pending || []).filter((d) => g.alive[d.seat]);
  g.pending = null;
  const seats = [...new Set(list.map((d) => d.seat))].sort((a, b) => a - b);
  if (!seats.length) say(g, `第 ${g.night} 夜是平安夜`);
  else say(g, `第 ${g.night} 夜死亡：${seatList(seats)}`);
  const follow = [];
  for (const d of list) {
    die(g, d.seat, { final: true, cause: d.cause, by: d.by, actor: d.actor, night: true, lastWords: g.night === 1 && !d.noWords, quiet: true, out: follow, noSkill: d.noSkill, why: d.why });
    if (g.result) return;
  }
  for (const t of noticeLines(g, 'afterAnnounce')) say(g, t);
  front(g, ...arrange(follow));
  if (g.boomed) { g.boomed = false; g.queue = g.queue.filter((s) => s.keep); }
}

// Put a player to death now (法典 第二十二、二十四、四十二条). Follow-up stages (遗言, 死后技能, 警徽) go to
// opts.out if given, else to the front of the queue. No 死后技能 once a side has won.
export function die(g, n, opts = {}) {
  if (!g.alive[n]) return false;
  if (!opts.final) {
    for (const r of hook(g, 'redirectDeath', n, opts)) {
      if (r === 'cancel') return false;
      if (typeof r === 'number' && r !== n && g.alive[r]) return die(g, r, { ...opts, final: true, redirected: n });
    }
  }
  const label = opts.night ? `第 ${g.night} 夜` : `第 ${g.day} 天`;
  g.alive[n] = false;
  g.deaths.push({ seat: n, cause: opts.cause || '', label, phase: g.phase, by: opts.by, actor: opts.actor, day: g.day, night: opts.night ? g.night : 0 });
  secret(g, `${n} 号（${g.shown[n]}）死亡：${causeText(opts.cause)}`);
  if (!opts.quiet) say(g, `${n} 号死亡${opts.why ? '（' + opts.why + '）' : ''}`);
  const follow = [];
  if (opts.lastWords) follow.push({ type: 'lastwords', seat: n });
  hook(g, 'onDeath', n, opts, follow);
  checkWin(g);
  if (g.result) return true;
  // every death gets the same short window for 死后技能, used or not, so nothing leaks
  follow.push({ type: 'skill', seats: [n], night: !!opts.night, noSkill: opts.noSkill ? [n] : [] });
  if (g.sheriff === n) follow.push({ type: 'badge', seat: n });
  if (opts.out) opts.out.push(...follow);
  else front(g, ...arrange(follow));
  return true;
}

// put follow-ups in order: 遗言 (seat order), then one shared 死后技能 window, then 警徽
export function arrange(list) {
  const words = list.filter((s) => s.type === 'lastwords').sort((a, b) => a.seat - b.seat);
  const skills = list.filter((s) => s.type === 'skill');
  const rest = list.filter((s) => s.type !== 'lastwords' && s.type !== 'skill');
  const merged = skills.length ? [{ type: 'skill', seats: skills.flatMap((s) => s.seats), night: skills.some((s) => s.night), noSkill: skills.flatMap((s) => s.noSkill || []) }] : [];
  return [...words, ...merged, ...rest];
}
export const skillOf = (g, n) => F(g, n).deathSkill || R(g, n).deathSkill;

// ---------------------------------------------------------------- win (法典 第十三、四十二条)
export function tuBian(g) {
  const a = living(g);
  if (!a.some((n) => g.camp[n] === '狼' && g.kind[n] === '狼')) return '好人阵营';
  const gods = a.filter((n) => g.kind[n] === '神' && g.camp[n] === '好').length;
  const folk = a.filter((n) => g.kind[n] === '民' && g.camp[n] === '好').length;
  if (!gods || !folk) return '狼人阵营';
  return null;
}
export function checkWin(g) {
  if (g.result) return true;
  const w = (B(g).win || tuBian)(g);
  if (w) endGame(g, w);
  else if (canBind(g)) endGame(g, '狼人阵营', '绑票');
  return !!g.result;
}

// ---------------------------------------------------------------- 绑票 / 拍刀 (法典 第四十三、四十五条)
// inert: a living good player with no skill left that could change who dies or who is exiled.
// Deliberately short — any role not listed counts as "may still act", so the engine never ends a game
// that a human 上帝 would let go on (the game then simply plays out).
const INFO_ONLY = new Set(['普通村民', '预言家', '通灵师']);
export function inert(g, n) {
  if (F(g, n).lost === true) return true;
  const key = g.roles[n];
  if (INFO_ONLY.has(key)) return true;
  if (key === '白痴') return true; // 只能免于放逐，改变不了刀口和票数对比
  if (key === '女巫') return !!(F(g, n).antidoteUsed && F(g, n).poisonUsed);
  return false;
}
// boards where the engine may judge 绑票/拍刀: plain 屠边, no third party, every wolf opens eyes with the others
export function wolfShortcuts(g) {
  if (g.mem.shortcuts !== undefined) return g.mem.shortcuts;
  const b = B(g);
  const ok = !b.win && !b.noShortcuts && !g.seats.some((n) => g.camp[n] === '三') &&
    g.seats.filter((n) => g.camp[n] === '狼').every((n) => (R(g, n).meet || 'meet') === 'meet' && !R(g, n).awaken);
  return (g.mem.shortcuts = ok);
}
function canBind(g) {
  if (!wolfShortcuts(g) || g.phase === 'setup') return false;
  const a = living(g), wolves = a.filter((n) => g.camp[n] === '狼'), good = a.filter((n) => g.camp[n] === '好');
  if (!wolves.length || !good.length || a.length !== wolves.length + good.length) return false;
  if (!(wolves.length > good.length || (wolves.length === good.length && !good.includes(g.sheriff)))) return false;
  return good.every((n) => inert(g, n));
}
export function canPaidao(g, n) {
  return wolfShortcuts(g) && !g.result && !g.paused && g.alive[n] && g.camp[n] === '狼' && g.stage?.type !== 'paidao' && paidaoKnives(g) > 0;
}
// 白天有人被放逐之前拍刀：刀数 = 存活狼人数 − 1；其他时候 = 存活狼人数
function paidaoKnives(g) {
  const wolves = living(g).filter((x) => g.camp[x] === '狼').length;
  const side = (alive) => alive.some((x) => g.kind[x] === '神') && alive.some((x) => g.kind[x] === '民');
  return g.phase === 'night' || g.votes.some((v) => v.day === g.day && v.exiled) ? wolves : wolves - 1;
}
// 拍刀: wolves reveal, talk openly, then name the targets. Called from a day act or from the wolves' night step.
export function startPaidao(g, n) {
  const night = g.phase === 'night';
  const wolves = living(g).filter((x) => g.camp[x] === '狼');
  const k = paidaoKnives(g);
  for (const x of wolves) flip(g, x);
  say(g, `${n} 号拍刀。存活的狼人：${wolves.map((x) => `${x} 号（${g.shown[x]}）`).join('、')}`);
  g.queue = [];
  g.phase = 'day';
  front(g, { type: 'paidao', k, wolves, by: n, night });
  next(g);
}
function paidaoEnter(g, st) {
  st.end = g.now + g.cfg.paidao * 1000;
  if (st.k <= 0) { endGame(g, '好人阵营', '拍刀：狼人没有刀杀次数'); return false; }
  say(g, `狼人公开讨论 ${g.cfg.paidao} 秒，然后报出 ${st.k} 次刀杀的对象和顺序`);
  return true;
}
// 法典 第四十五条: good wins if ANY way the living goods' CURRENT skills can play out leaves 屠边 undone
// (or takes every wolf). Modelled: 猎人 shoots a wolf when knifed (any time); at night only (拍刀 in the
// wolves' step, before the witch/guard have acted) 女巫 may save one knifed player other than herself OR
// poison a wolf (not both, 角色说明), and 守卫 may guard anyone but last night's pick (同守同救 still dies).
// By day 女巫/守卫 have no current skill. Any other live skill → assume it can stop the wolves.
function paidaoJudge(g, st, targets) {
  say(g, `狼人刀法：${targets.map((t) => t + ' 号').join(' → ')}`);
  const fail = (why) => endGame(g, '好人阵营', why);
  const goods = living(g).filter((x) => g.camp[x] === '好');
  const wolves = living(g).filter((x) => g.camp[x] === '狼').length;
  const night = !!st.night, N = g.night;
  const side = (alive) => alive.some((x) => g.kind[x] === '神') && alive.some((x) => g.kind[x] === '民');
  if (side(goods.filter((x) => !targets.includes(x)))) return fail('拍刀未能屠边');
  const gun = (x) => R(g, x).deathSkill === 'hunter' && !F(g, x).gunBan && !inert(g, x);
  const isWitch = (x) => g.roles[x] === '女巫' && !inert(g, x);
  const isGuard = (x) => g.roles[x] === '守卫' && !F(g, x).lost;
  const witchCan = (x) => night && isWitch(x) && F(g, x).antidoteUsed !== N && F(g, x).poisonUsed !== N;
  const guardCan = (x) => night && isGuard(x) && F(g, x).guarded?.[N] === undefined;
  const unknown = goods.filter((x) => !inert(g, x) && !gun(x) && !isWitch(x) && !isGuard(x));
  if (unknown.length) return fail(`拍刀失败：${unknown.map((x) => `${x} 号（${g.shown[x]}）`).join('、')}仍可能发动技能`);
  // choices: each witch → none | save t | poison; each guard → none | guard t
  const W = goods.filter(witchCan), G = goods.filter(guardCan);
  const already = night ? Object.keys(g.nd?.guard || {}).map(Number) : []; // guards that already acted tonight
  const wOpts = (w) => [{ w }, ...(F(g, w).antidoteUsed ? [] : targets.filter((t) => t !== w).map((t) => ({ w, save: t }))), ...(F(g, w).poisonUsed ? [] : [{ w, poison: true }])];
  const gOpts = (x) => [{ x }, ...targets.filter((t) => t !== F(g, x).guarded?.[N - 1]).map((t) => ({ x, guard: t }))];
  const combos = (lists) => lists.reduce((acc, l) => acc.flatMap((a) => l.map((o) => [...a, o])), [[]]);
  const describe = (c) => c.map((o) => o.save ? `${o.w} 号女巫救 ${o.save} 号` : o.poison ? `${o.w} 号女巫毒杀一名狼人` : o.guard ? `${o.x} 号守卫守护 ${o.guard} 号` : '').filter(Boolean);
  for (const c of combos([...W.map(wOpts), ...G.map(gOpts)])) {
    const saved = new Set(c.filter((o) => o.save).map((o) => o.save));
    const guarded = new Set([...already, ...c.filter((o) => o.guard).map((o) => o.guard)]);
    const lives = (t) => saved.has(t) !== guarded.has(t); // 同守同救 → dies
    const dead = targets.filter((t) => g.camp[t] === '好' && !lives(t));
    const alive = goods.filter((x) => !dead.includes(x));
    const shots = dead.filter(gun).length + c.filter((o) => o.poison).length;
    const how = describe(c);
    if (side(alive)) return fail(`拍刀失败：${how.join('，')}，狼人无法屠边`);
    if (shots >= wolves) return fail(`拍刀失败：${[...how, ...dead.filter(gun).map((x) => `${x} 号猎人开枪`)].join('，')}，可以带走全部 ${wolves} 名狼人`);
  }
  for (const t of targets) { g.alive[t] = false; g.deaths.push({ seat: t, cause: 'paidao', label: `第 ${g.day} 天`, phase: 'day' }); }
  endGame(g, '狼人阵营', '拍刀成功');
}
export function endGame(g, winner, why = '') {
  if (g.result) return;
  why = why || g.whyNext || '';
  g.result = { winner, why, day: g.day, night: g.night };
  say(g, `游戏结束：${winner}${winner === '和局' || winner === '中止' ? '' : '胜利'}${why ? '（' + why + '）' : ''}`);
  g.queue = [];
}

// ---------------------------------------------------------------- 警长竞选 (法典 第三十三、三十四条)
export const canBeSheriff = (g, n) => g.alive[n] && !F(g, n).noSheriff;
const stillIn = (g) => g.campaign ? g.campaign.cands.filter((n) => !g.campaign.out.includes(n) && g.alive[n]) : [];

function signDone(g) {
  const st = g.stage;
  const cands = Object.keys(st.signed).map(Number).filter((n) => canBeSheriff(g, n)).sort((a, b) => a - b);
  if (!cands.length) { say(g, '无人上警，本局没有警长'); g.campaign = null; return next(g); }
  g.campaign = { cands, out: [], pk: false };
  say(g, `上警：${seatList(cands)}`);
  const order = rotate(cands, pick(g, cands), rand(g, 2) ? 1 : -1);
  g.campaign.order = order;
  front(g, { type: 'speech', kind: 'campaign', order }, { type: 'withdraw' });
  next(g);
}

function withdrawDone(g) {
  const c = g.campaign;
  if (!c) return next(g);
  const left = stillIn(g);
  if (!left.length) { say(g, '全部退水，本局没有警长'); g.campaign = null; return next(g); }
  if (left.length === 1) { setSheriff(g, left[0], '当选警长'); g.campaign = null; return next(g); }
  if (!c.pk && c.cands.length === g.seats.filter((n) => g.alive[n]).length) { say(g, '所有人都上警，本局没有警长'); g.campaign = null; return next(g); }
  const voters = living(g).filter((n) => !c.cands.includes(n) && canVote(g, n) && !(c.pk && c.tied.includes(n)));
  front(g, { type: 'vote', kind: 'sheriff', label: c.pk ? `第 ${g.day} 天警徽 PK` : `第 ${g.day} 天警徽`, cands: left, voters });
  next(g);
}

export function setSheriff(g, n, why) {
  g.sheriff = n || null;
  if (n) (g.sheriffLog = g.sheriffLog || []).push({ seat: n, day: g.day, how: /接过/.test(why || '') ? 'pass' : 'elect' });
  if (n) say(g, `${n} 号${why || '成为警长'}`);
}

// ---------------------------------------------------------------- votes (法典 第十五、十六、三十九条)
export function canVote(g, n) {
  if (!g.alive[n] || F(g, n).noVote || F(g, n).noVoteDay === g.day) return false;
  return !(B(g).canVote && B(g).canVote(g, n) === false);
}
export function exileVote(g, extra = {}) {
  return { type: 'vote', kind: 'exile', label: `第 ${g.day} 天放逐`, cands: living(g), voters: null, ...extra };
}

function voteEnter(g, st) {
  if (!st.voters) st.voters = living(g).filter((n) => canVote(g, n));
  st.ballots = {};
  st.end = g.now + g.cfg.vote * 1000;
  B(g).beforeVote?.(g, st);
  if (!st.voters.length || !st.cands.length) { closeVote(g, st); return false; }
  return true;
}

export function voteWeight(g, n, t, st) {
  let w = 1;
  if (st.kind !== 'sheriff' && g.sheriff === n && g.guipiao && g.guipiao.length === 1 && g.guipiao[0] === t) w += 0.5; // 第十七条(3)
  for (const x of hook(g, 'voteWeight', n, t, st, w)) if (typeof x === 'number') w = x;
  return w;
}

function closeVote(g, st) {
  const tally = {}, cast = {};
  for (const n of st.voters) {
    const t = st.ballots[n];
    cast[n] = t || 0;
    if (!t) continue;
    tally[t] = (tally[t] || 0) + voteWeight(g, n, t, st);
  }
  hook(g, 'tallyBonus', st, tally);
  const rec = { label: st.label, kind: st.kind, cast, tally, cands: st.cands, day: g.day, voters: st.voters, sheriff: g.sheriff || 0, guipiao: (g.guipiao || []).slice() };
  rec.leaders = leadersOf(tally);
  g.votes.push(rec);
  const parts = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([t, v]) => `${t} 号 ${v} 票`);
  say(g, `${st.label}投票：${parts.length ? parts.join('，') : '无人投票'}`);
  const wins = (B(g).afterTally?.(g, rec) || []).filter(Boolean);
  g.stage = { type: 'counted', id: ++g.seq };
  front(g, ...wins, { type: 'verdict', rec });
  next(g);
}
export function leadersOf(tally) {
  const top = Math.max(0, ...Object.values(tally));
  return top > 0 ? Object.keys(tally).filter((k) => tally[k] === top).map(Number).sort((a, b) => a - b) : [];
}

function verdict(g, rec) {
  const leaders = rec.override ?? rec.leaders;
  if (rec.kind === 'sheriff') {
    const c = g.campaign;
    if (!c) return;
    if (leaders.length === 1) { setSheriff(g, leaders[0], '当选警长'); g.campaign = null; }
    else if (leaders.length > 1 && !c.pk) {
      c.pk = true; c.tied = leaders; c.cands = leaders.slice(); c.out = [];
      say(g, `${seatList(leaders)}平票，进行警上 PK`);
      // 上帝工作事项: PK 发言顺序与上一轮相反
      const prev = (c.order || leaders).filter((x) => leaders.includes(x));
      front(g, { type: 'speech', kind: 'campaign', order: prev.reverse() }, { type: 'withdraw' });
    } else { say(g, '本局没有警长'); g.campaign = null; }
    return;
  }
  if (rec.cancel) { say(g, rec.cancel); g.peaceDay = true; return; }
  g.guipiao = null;
  if (leaders.length === 1) { rec.exiled = leaders[0]; exile(g, leaders[0], rec); return; }
  if (leaders.length > 1 && rec.kind === 'exile') {
    say(g, `${seatList(leaders)}平票，进行 PK`);
    front(g, { type: 'speech', kind: 'pk', order: leaders.slice() },
      { type: 'vote', kind: 'pk', label: `第 ${g.day} 天 PK`, cands: leaders, voters: living(g).filter((n) => !leaders.includes(n) && canVote(g, n)) });
    return;
  }
  say(g, leaders.length ? '再次平票，没有人被放逐，平安日' : '没有人被放逐，平安日');
  g.peaceDay = true;
}

export function exile(g, n, rec) {
  for (const r of hook(g, 'onExile', n, rec)) {
    if (r === 'cancel') { g.peaceDay = true; return; }
    if (r === 'done') return; // the hook dealt with it (白痴翻牌…)
  }
  if (g.result || !g.alive[n]) return;
  say(g, `${n} 号被放逐`);
  die(g, n, { cause: 'exile', exiled: true, lastWords: true, quiet: true });
}

// ---------------------------------------------------------------- 发言 (法典 第十四、三十六条)
export function rotate(list, startAt, dir = 1) {
  const s = list.slice().sort((a, b) => a - b);
  if (dir < 0) s.reverse();
  const i = Math.max(0, s.indexOf(startAt));
  return s.slice(i).concat(s.slice(0, i));
}

function orderEnter(g, st) {
  const last = g.nights[g.nights.length - 1];
  const died = last && last.n === g.night ? last.deaths.map((d) => d.seat) : [];
  st.single = died.length === 1 ? died[0] : null;
  if (g.sheriff && g.alive[g.sheriff]) { st.end = g.now + g.cfg.order * 1000; return true; }
  orderDone(g, st, 'asc');
  return true;
}

function orderDone(g, st, dir) {
  const d = dir === 'desc' ? -1 : 1, sp = present(g);
  let order;
  if (st.single) order = rotate([...new Set(sp.concat(st.single))], st.single, d).filter((n) => n !== st.single);
  else if (g.sheriff && g.alive[g.sheriff]) { order = rotate(sp, g.sheriff, d); order.push(order.shift()); }
  else order = rotate(sp, pick(g, sp), 1);
  say(g, `发言顺序：${order.join(' → ')}`);
  front(g, { type: 'speech', kind: 'day', order });
  next(g);
}

export function speechSecs(g, n, kind) {
  let s = kind === 'campaign' ? g.cfg.campaign : kind === 'pk' || kind === 'trial' ? g.cfg.pk : g.cfg.speech;
  for (const x of hook(g, 'speechSecs', n, kind, s)) if (typeof x === 'number') s = x;
  return s;
}

function canSpeak(g, st, n) {
  if (st.kind === 'campaign') return g.campaign && !g.campaign.out.includes(n) && g.alive[n];
  if (F(g, n).silent) return false;
  return g.alive[n] || g.ghost[n];
}

function speechEnter(g, st) { st.idx = -1; st.cur = null; return speechAdvance(g, st, true); }

// move to the next speaker; returns true while the stage goes on
export function speechAdvance(g, st, entering = false) {
  if (st.kind === 'campaign' && g.campaign) {
    const left = stillIn(g);
    if (left.length <= 1) {
      g.queue = g.queue.filter((s) => s.type !== 'withdraw');
      if (left.length === 1) setSheriff(g, left[0], '是唯一的参选人，自动当选警长');
      else say(g, '本局没有警长');
      g.campaign = null;
      if (!entering) next(g);
      return false;
    }
  }
  for (st.idx += 1; st.idx < st.order.length; st.idx++) {
    const n = st.order[st.idx];
    if (!canSpeak(g, st, n)) continue;
    st.cur = n; st.extra = false;
    st.end = g.now + speechSecs(g, n, st.kind) * 1000;
    return true;
  }
  st.cur = null;
  if (!entering) next(g);
  return false;
}

// ---------------------------------------------------------------- death skills, 警徽, windows
// SKILLS[id] (roles) = {ok?(g, n, st), prompt(g, n, st), use(g, n, form, targets, st), deadText?}.
// One window per batch of deaths; it ends early only after a (public) use by the only dead player.
function skillEnter(g, st) {
  st.used = {};
  st.end = g.now + g.cfg.skill * 1000;
  say(g, `${seatList(st.seats)}可以发动死亡技能（如有）`);
  return true;
}
export function skillCan(g, n, st) {
  const id = skillOf(g, n), sk = SKILLS[id];
  if (!sk || st.noSkill.includes(n) || F(g, n).noSkill || F(g, n).lost) return null;
  if (sk.ok && sk.ok(g, n, st) === false) return { id, sk, dead: true };
  return { id, sk };
}
function skillTimeout(g, st) { for (const n of st.seats) skillCan(g, n, st)?.sk.timeout?.(g, n, st); next(g); }

function badgeDone(g, st, to) {
  if (to && g.alive[to] && canBeSheriff(g, to)) setSheriff(g, to, `接过 ${st.seat} 号的警徽，成为警长`);
  else { g.sheriff = null; say(g, `${st.seat} 号撕毁警徽，之后没有警长`); }
  next(g);
}

// window: a short public pause in which some seats may use a skill (公爵裁决, 护教军救赎, 河豚引爆…).
// board.windows[id] = {who(g, st) → seats, prompt(g, n, st), use(g, n, form, targets, st), skip?, timeout?}
const winDef = (g, st) => B(g).windows?.[st.wid];
function windowEnter(g, st) {
  const w = winDef(g, st);
  if (!w || w.skip?.(g, st)) return false;
  st.end = g.now + (st.secs ?? g.cfg.window) * 1000;
  if (st.label) say(g, st.label);
  return true;
}
function windowTimeout(g, st) { winDef(g, st)?.timeout?.(g, st); next(g); }

// ---------------------------------------------------------------- 自爆 (法典 第三十七条)
export function boomWindow(g) {
  const st = g.stage;
  if (!st || g.phase !== 'day') return false;
  if (st.type === 'speech' && ['campaign', 'day', 'pk'].includes(st.kind)) return st.kind;
  if (st.type === 'withdraw' && st.resumed) return 'withdraw2';
  return false;
}

// after a 自爆 (or 骑士 killing a wolf): skip the rest of the day, keep the follow-ups, go to night.
export function endDayNow(g, n, follow = []) {
  const where = boomWindow(g);
  if (g.campaign && n && g.campaign.cands.includes(n) && !g.campaign.out.includes(n)) g.campaign.out.push(n);
  const announceLeft = g.queue.find((s) => s.type === 'call' && s.fn === 'announce');
  if (where === 'campaign' && g.campaign) g.campaignPaused = true;
  else if (where === 'withdraw2') { say(g, '警长竞选中止，本局没有警长'); g.campaign = null; }
  else g.campaign = null;
  g.queue = follow.map((s) => ({ ...s, keep: true }));
  if (announceLeft) { g.queue.push({ ...announceLeft, keep: true }); g.boomed = true; }
  g.boomToday = true;
  next(g);
}

export function doBoom(g, n, extra) {
  flip(g, n);
  say(g, `${n} 号自爆，身份是${g.shown[n]}`);
  g.lateWolves = (g.lateWolves || []).concat(n); // still opens eyes with the wolves tonight
  F(g, n).boomed = g.day;
  const follow = [];
  die(g, n, { cause: 'boom', quiet: true, noSkill: true, out: follow, boom: true });
  if (!g.result) extra?.(follow);
  if (g.result) return next(g);
  endDayNow(g, n, follow);
}

// 交牌 (法典 第四十四条): the last wolf's 自爆 counts as 交牌 — good wins at once (or the board's own win check).
export function concede(g, n) {
  flip(g, n);
  say(g, `${n} 号交牌，身份是${g.shown[n]}`);
  F(g, n).conceded = g.day;
  g.whyNext = `最后一狼 ${n} 号交牌`;
  const follow = [];
  die(g, n, { cause: 'concede', quiet: true, noSkill: true, out: follow, boom: true });
  g.whyNext = '';
  if (g.result) return next(g);
  endDayNow(g, n, follow);
}

// ---------------------------------------------------------------- input
// m = {key, form, targets}; key: night:<step> · sign · withdraw · speech · ballot · order · guipiao ·
// skill · badge · window · day:<id>
export function act(g, seat, m, now) {
  g.now = now;
  if (g.result) return '游戏已结束';
  const st = g.stage;
  if (!st) return '游戏还没开始';
  if (g.paused) return '游戏已暂停';
  const key = m.key || '', form = m.form;
  g.opts = Array.isArray(m.opts) ? m.opts.map(String).slice(0, 20) : [];
  const targets = [...new Set((Array.isArray(m.targets) ? m.targets : []).map((x) => x | 0))].filter((x) => g.seats.includes(x));
  if (key.startsWith('night:')) {
    if (st.type !== 'night') return '现在不是夜间';
    const err = Night.act(g, seat, key.slice(6), form, targets);
    if (!err && g.nd?.paidao) startPaidao(g, g.nd.paidao);
    return err;
  }
  if (key.startsWith('day:')) {
    const a = dayActs(g, seat).find((x) => x.id === key.slice(4));
    if (!a) return '现在不能这样做';
    const f = (a.forms || []).find((x) => x.id === form);
    if (!f) return '这个选项现在不可用';
    if (targets.length < (f.min ?? 0) || targets.length > (f.max ?? 0) || targets.some((t) => !(f.cands || []).includes(t))) return '不能选择这名玩家';
    if (f.opts && g.opts.some((o) => !f.opts.some((x) => x.v === o))) return '无效的选项';
    return a.use(g, seat, form, targets) || undefined;
  }
  switch (key) {
    case 'sign':
      if (st.type !== 'sign') return '现在不是上警环节';
      if (!canBeSheriff(g, seat)) return '你不能上警';
      if (form === 'on') st.signed[seat] = true; else delete st.signed[seat];
      return;
    case 'withdraw': {
      if (!g.campaign || !(st.type === 'withdraw' || (st.type === 'speech' && st.kind === 'campaign'))) return '现在不能退水';
      if (!stillIn(g).includes(seat)) return '你不在警上';
      g.campaign.out.push(seat);
      say(g, `${seat} 号退水`);
      if (st.type === 'speech' && (st.cur === seat || stillIn(g).length <= 1)) speechAdvance(g, st);
      return;
    }
    case 'speech':
      if (st.type === 'lastwords' && st.seat === seat) return form === 'extra' ? useExtra(g, seat, st) : next(g);
      if (st.type !== 'speech' || st.cur !== seat) return '现在不是你发言';
      if (form === 'extra') return useExtra(g, seat, st);
      speechAdvance(g, st);
      return;
    case 'ballot': {
      if (st.type !== 'vote') return '现在不在投票';
      if (!st.voters.includes(seat)) return '你这轮不能投票';
      const v = form === 'abstain' ? 0 : targets[0] | 0;
      if (v && !st.cands.includes(v)) return '只能投给候选人';
      if (v && B(g).ballotOK && B(g).ballotOK(g, seat, v, st) === false) return '你不能投这名玩家';
      st.ballots[seat] = v;
      if (st.voters.every((n) => st.ballots[n] !== undefined)) closeVote(g, st);
      return;
    }
    case 'order':
      if (st.type !== 'order' || seat !== g.sheriff) return '现在不是你决定发言顺序';
      return orderDone(g, st, form === 'desc' ? 'desc' : 'asc');
    case 'guipiao':
      if (st.type !== 'guipiao' || seat !== g.sheriff) return '现在不是你归票';
      g.guipiao = form === 'none' ? [] : targets.filter((x) => g.alive[x]);
      say(g, g.guipiao.length ? `警长归票：${seatList(g.guipiao)}` : '警长不归票');
      return next(g);
    case 'skill': {
      if (st.type !== 'skill' || !st.seats.includes(seat) || st.used[seat]) return '现在不能发动技能';
      const c = skillCan(g, seat, st);
      if (!c || c.dead) return '你不能发动技能';
      const err = c.sk.use(g, seat, form, targets, st);
      if (err) return err;
      st.used[seat] = form || true;
      if (form !== 'pass' && st.seats.length === 1 && g.stage === st) next(g);
      return;
    }
    case 'badge': {
      if (st.type !== 'badge' || st.seat !== seat) return '现在不是你处理警徽';
      const v = form === 'tear' ? 0 : targets[0] | 0;
      if (v && (!g.alive[v] || v === seat || !canBeSheriff(g, v))) return '只能交给存活的玩家';
      return badgeDone(g, st, v);
    }
    case 'paidao': {
      if (st.type !== 'paidao' || !st.wolves.includes(seat) || !g.alive[seat]) return '现在不能报刀法';
      const cands = living(g).filter((x) => g.camp[x] !== '狼');
      if (!targets.length || targets.length > st.k || targets.some((t) => !cands.includes(t))) return `请选 1–${st.k} 名存活的好人`;
      paidaoJudge(g, st, targets);
      return next(g);
    }
    case 'window': {
      if (st.type !== 'window') return '现在不能这样做';
      const w = winDef(g, st);
      if (!w || !w.who(g, st).includes(seat)) return '现在不能这样做';
      const err = w.use(g, seat, form, targets, st);
      if (err) return err;
      if (g.stage === st && st.closed) next(g);
      return;
    }
  }
  return '未知操作';
}

function useExtra(g, seat, st) {
  if (g.extraUsed[seat]) return '加时卡已经用过了';
  if (st.extra) return '这次发言已经加过时';
  g.extraUsed[seat] = true; st.extra = true;
  st.end += g.cfg.extra * 1000;
  say(g, `${seat} 号使用加时卡`);
}

// day skills a seat may use right now (自爆, 决斗, 审判, 许愿…), from its role and from the board
export function dayActs(g, n) {
  if (!g.stage || g.phase !== 'day' || g.result) return [];
  const out = [];
  if (!F(g, n).lost) out.push(...(R(g, n).dayActs?.(g, n) || []));
  out.push(...(B(g).dayActs?.(g, n) || []));
  if (canPaidao(g, n)) out.push({
    id: 'paidao', title: '拍刀', text: '所有狼人翻牌公开讨论，然后报出刀法；若好人仍有任何可能让你们无法屠边，好人立即获胜（法典 第四十五条）',
    forms: [{ id: 'paidao', label: '拍刀', danger: true, min: 0, max: 0 }],
    use: (g, n) => startPaidao(g, n),
  });
  return out.filter(Boolean);
}

// ---------------------------------------------------------------- view
// What one seat may see. Spectators (seat 0) see only public things; everyone sees all at the end.
export function view(g, seat) {
  const st = g.stage || {};
  const pub = {
    board: g.board, day: g.day, night: g.night, phase: g.phase, sheriff: g.sheriff, result: g.result,
    alive: g.alive, ghost: g.ghost, flipped: g.flipped,
    campaign: g.campaign ? { cands: g.campaign.cands, out: g.campaign.out } : null,
    dead: Object.fromEntries(g.deaths.map((d) => [d.seat, d.label])), log: g.log.slice(-80), votes: g.votes.map(pubVote),
    paused: g.paused || null, stage: pubStage(g, st), marks: Object.assign({}, ...hook(g, 'marks').filter(Boolean)),
  };
  if (g.result) {
    pub.roles = Object.fromEntries(g.seats.map((n) => [n, { name: g.shown[n], key: g.roles[n], camp: g.camp[n] }]));
    pub.secret = g.secret;
  }
  const me = { seat };
  if (seat && g.roles[seat]) {
    const sa = F(g, seat).showAs;
    me.role = { key: g.roles[seat], name: g.shown[seat], camp: sa ? sa.camp : F(g, seat).campHidden ? null : g.camp[seat], kind: sa ? sa.kind : F(g, seat).campHidden ? null : g.kind[seat] };
    me.alive = !!g.alive[seat];
    me.inbox = (g.inbox[seat] || []).slice(-40);
    me.extraLeft = !g.extraUsed[seat];
    me.team = Object.entries(F(g, seat).knows || {}).map(([n, label]) => ({ seat: +n, label }));
    me.prompts = prompts(g, seat);
    if (st.type === 'night' && !g.result) { const grp = Night.groups(g).find((a) => a.includes(seat)); if (grp) me.call = grp.filter((x) => x !== seat); }
  }
  return { pub, me };
}
const pubVote = (v) => ({ label: v.label, kind: v.kind, cast: v.cast, tally: v.tally, leaders: v.override ?? v.leaders, exiled: v.exiled, note: v.note });

function pubStage(g, st) {
  const base = { type: st.type, end: st.end ?? null, id: st.id };
  switch (st.type) {
    case 'night': return { type: 'night', n: g.night, id: st.id }; // nothing about rounds or who acts
    case 'speech': return { ...base, kind: st.kind, cur: st.cur, order: st.order };
    case 'vote': return { ...base, kind: st.kind, label: st.label, cands: st.cands, voters: st.voters, voted: st.voters.filter((n) => st.ballots[n] !== undefined) };
    case 'lastwords': case 'badge': return { ...base, seat: st.seat };
    case 'skill': return { ...base, seats: st.seats };
    case 'window': return { ...base, label: st.label };
    case 'order': return { ...base, single: st.single };
    case 'paidao': return { ...base, k: st.k, wolves: st.wolves, by: st.by };
    default: return base;
  }
}

// prompts: [{key, title, text, forms:[{id, label, min, max, cands, danger}], mine}]
function prompts(g, n) {
  const st = g.stage, out = [];
  if (!st || g.result) return out;
  if (st.type === 'night') return Night.prompts(g, n);
  const seats1 = (cands) => ({ min: 1, max: 1, cands });
  const extraForm = (s) => (!g.extraUsed[n] && !s.extra ? [{ id: 'extra', label: `加时卡 +${g.cfg.extra} 秒` }] : []);
  if (st.type === 'sign' && canBeSheriff(g, n))
    out.push({ key: 'sign', title: '警长竞选', text: st.signed[n] ? '你已上警' : '你没有上警', forms: [{ id: 'on', label: '上警' }, { id: 'off', label: '不上警' }], mine: st.signed[n] ? 'on' : 'off' });
  if (stillIn(g).includes(n) && (st.type === 'withdraw' || (st.type === 'speech' && st.kind === 'campaign')))
    out.push({ key: 'withdraw', title: '你在警上', forms: [{ id: 'out', label: '退水', danger: true }] });
  if (st.type === 'speech' && st.cur === n) out.push({ key: 'speech', title: '轮到你发言', forms: [{ id: 'done', label: '发言完毕' }, ...extraForm(st)] });
  if (st.type === 'lastwords' && st.seat === n) out.push({ key: 'speech', title: '请发表遗言', forms: [{ id: 'done', label: '遗言完毕' }, ...extraForm(st)] });
  if (st.type === 'vote' && st.voters.includes(n)) {
    const cands = st.cands.filter((c) => !(B(g).ballotOK && B(g).ballotOK(g, n, c, st) === false));
    const b = st.ballots[n];
    out.push({ key: 'ballot', title: st.label + '投票', text: b === undefined ? '倒计时结束前没投，视为弃票' : b ? `你投了 ${b} 号，截止前可以改` : '你选择弃票，截止前可以改', forms: [{ id: 'vote', label: '投票', ...seats1(cands) }, { id: 'abstain', label: '弃票' }], mine: b });
  }
  if (st.type === 'order' && g.sheriff === n) out.push({ key: 'order', title: '警长决定发言顺序', text: st.single ? `从死者 ${st.single} 号的下一位开始` : '从警长的下一位开始，警长最后发言', forms: [{ id: 'asc', label: '正序（号码从小到大）' }, { id: 'desc', label: '逆序' }] });
  if (st.type === 'guipiao' && g.sheriff === n) out.push({ key: 'guipiao', title: '警长归票', text: '只归一人且投给他时，警长算 1.5 票', forms: [{ id: 'gp', label: '归票', min: 1, max: 3, cands: living(g) }, { id: 'none', label: '不归票' }] });
  if (st.type === 'skill' && st.seats.includes(n) && !st.used[n]) {
    const c = skillCan(g, n, st);
    if (c) {
      const p = c.dead ? { text: c.sk.deadText?.(g, n, st) || '你现在不能发动技能' } : c.sk.prompt(g, n, st);
      out.push({ key: 'skill', title: p.title || '死亡技能', text: p.text, forms: c.dead ? [] : p.forms || [] });
    }
  }
  if (st.type === 'badge' && st.seat === n) out.push({ key: 'badge', title: '处理警徽', forms: [{ id: 'give', label: '移交警徽', ...seats1(living(g).filter((x) => x !== n && canBeSheriff(g, x))) }, { id: 'tear', label: '撕毁警徽', danger: true }] });
  if (st.type === 'paidao' && st.wolves.includes(n) && g.alive[n])
    out.push({ key: 'paidao', title: '报出刀法', text: `按顺序点选最多 ${st.k} 名好人（点选顺序就是刀杀顺序），任何一名狼人确认即可`, forms: [{ id: 'knives', label: '刀法', min: 1, max: st.k, cands: living(g).filter((x) => g.camp[x] !== '狼') }] });
  if (st.type === 'window') {
    const w = winDef(g, st);
    if (w && w.who(g, st).includes(n)) { const p = w.prompt(g, n, st); if (p) out.push({ key: 'window', ...p }); }
  }
  for (const a of dayActs(g, n)) out.push({ key: 'day:' + a.id, title: a.title, text: a.text, forms: a.forms, day: true });
  return out;
}
