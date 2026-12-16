// 烂柯狼人杀房间后台 — step 1: 开房间、入座、发身份、状态面板.
//
// POST /api/rooms                 {token, board:{name, roles:[{name, role, count, camp, meet}]}, wolvesMeet, hostSeated}
//                                 meet (wolves only): meet | none (大小狼不见面) | knows (知道狼队、狼队不知道他)
//                                 → {code}. The caller (房主) is identified by its token from then on.
// GET  /api/rooms/<code>/ws?token=…  WebSocket. Every change is pushed to every socket as
//                                 {t:'state', room, you}; `room` is what everyone may see, `you` is
//                                 private to that player (own role, wolf teammates; all roles for a
//                                 房主 who is not seated, i.e. a human 上帝).
// Client → server messages: sit, stand, owner (移交房主), deal, meet (狼人见面), vote, ballot, closevote, dead, sheriff,
// phase, reveal, again, kick, unbind; with automatic nights also night, act, endround, announce, shoot, boom.
//
// Tokens are random strings each browser makes once and keeps in localStorage; they are the
// only identity. Roles are kept in the Room object and sent to their own seat only, until 公布身份.

import * as Night from './night.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
    const cors = allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
      : {};
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, GET' } });

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      if (!cors['Access-Control-Allow-Origin']) return json({ error: '来源不允许' }, 403);
      const body = await req.json().catch(() => null);
      for (let i = 0; i < 5; i++) {
        const code = roomCode();
        const stub = env.ROOM.get(env.ROOM.idFromName(code));
        const r = await stub.fetch('https://room/init', { method: 'POST', body: JSON.stringify({ ...body, code }) });
        if (r.status === 409) continue; // code taken, try another
        return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      return json({ error: '请重试' }, 503, cors);
    }

    const m = url.pathname.match(/^\/api\/rooms\/([A-Z]{4})\/ws$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket only' }, 426);
      if (origin && !allowed.includes(origin)) return json({ error: '来源不允许' }, 403);
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if (url.pathname === '/') return new Response('lanke-play ok');
    return json({ error: 'not found' }, 404, cors);
  },
};

const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

// 4 letters, no I/O to avoid confusion when read out on Zoom.
function roomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const b = crypto.getRandomValues(new Uint8Array(4));
  return [...b].map((x) => A[x % A.length]).join('');
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[r]] = [a[r], a[i]];
  }
  return a;
}

// What everyone may see of a vote: while open, only who has voted; after, everything.
function publicVote(v) {
  const base = { id: v.id, kind: v.kind, label: v.label, round: v.round, candidates: v.candidates, voters: v.voters, open: v.open, deadline: v.deadline };
  if (v.open) return { ...base, voted: v.voters.filter((n) => v.ballots[n] !== undefined) };
  return { ...base, ballots: v.ballots, tally: v.tally, leaders: v.leaders, outcome: v.outcome, needPk: v.needPk || null };
}

const clean = (s, n = 40) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.s = null; // room state, loaded lazily
    if (env.NIGHT_FAST === '1') Object.assign(Night.ROUND, { 1: { min: 1, max: 4 }, 2: { min: 1, max: 4 } }); // tests only
  }

  async load() {
    if (!this.s) this.s = (await this.ctx.storage.get('room')) || null;
    return this.s;
  }

  async save() {
    this.s.updated = Date.now();
    await this.ctx.storage.put('room', this.s);
    // One alarm does two jobs: close an open vote at its deadline, and delete the room two
    // days after the last change.
    await this.ctx.storage.setAlarm(this.nextDeadline() || Date.now() + 2 * 86400e3);
  }

  // The next moment something must happen by itself: a vote closing or a night round ending.
  nextDeadline() {
    const v = this.s.vote;
    const ds = [v && v.open ? v.deadline : null, Night.nightDeadline(this.s)].filter(Boolean);
    return ds.length ? Math.min(...ds) : null;
  }

  async alarm() {
    if (!(await this.load())) return;
    const due = this.nextDeadline();
    if (due) {
      if (Date.now() >= due - 100) {
        const v = this.s.vote;
        if (v && v.open && Date.now() >= v.deadline - 100) this.closeVote();
        while (Night.advance(this.s, false, (t) => this.log(t))) {} // a round can end, and the next one too
        await this.save();
        this.broadcast();
      } else await this.ctx.storage.setAlarm(due);
      return;
    }
    if (Date.now() - (this.s.updated || 0) >= 2 * 86400e3 - 60e3) {
      for (const ws of this.ctx.getWebSockets()) try { ws.close(4004, 'gone'); } catch {}
      await this.ctx.storage.deleteAll();
      this.s = null;
    } else await this.ctx.storage.setAlarm(this.s.updated + 2 * 86400e3);
  }

  // ---- voting ----
  // kind: sheriff 警长竞选 (候选人 = 上警的人, 不能投票) · exile 放逐 · pk 平票 PK (PK 台上的人不能投票).
  // Ballots stay secret until the vote closes (deadline, everyone voted, or 房主 closes it); then the
  // whole 票型 is shown at once, like hands going up together. 警长 counts 1.5 in exile and pk.
  startVote(m) {
    const s = this.s;
    const kind = ['sheriff', 'exile', 'pk'].includes(m.kind) ? m.kind : 'exile';
    const alive = s.seats.filter((x) => !s.dead[x.seat]).map((x) => x.seat);
    let cands = [...new Set((Array.isArray(m.candidates) ? m.candidates : []).map((n) => n | 0))].filter((n) => alive.includes(n)).sort((a, b) => a - b);
    if (kind === 'exile' && !cands.length) cands = alive;
    if (!cands.length) return '请选择候选人';
    if (kind === 'pk' && cands.length < 2) return 'PK 至少两人';
    const voters = kind === 'exile' ? alive : alive.filter((n) => !cands.includes(n));
    if (!voters.length) return '没有可以投票的人';
    const secs = Math.max(5, Math.min(120, m.seconds | 0 || 15));
    const label = kind === 'sheriff' ? '警徽' + (m.round === 2 ? 'PK' : '') : s.phase.replace(/夜$/, '天') + (kind === 'pk' ? 'PK' : '');
    s.vote = { id: (s.vote?.id || 0) + 1, kind, label, round: m.round === 2 ? 2 : 1, candidates: cands, voters, ballots: {}, open: true, deadline: Date.now() + secs * 1000, seconds: secs };
    this.log(`开始投票：${label}（候选 ${cands.join('、')} 号，${secs} 秒）`);
  }

  closeVote() {
    const s = this.s, v = s.vote;
    if (!v || !v.open) return;
    v.open = false;
    const weight = (n) => (v.kind !== 'sheriff' && s.sheriff === n ? 1.5 : 1);
    const tally = {};
    const cast = {};
    for (const n of v.voters) {
      const t = v.ballots[n];
      cast[n] = t ? t : '弃票';
      if (t) tally[t] = (tally[t] || 0) + weight(n);
    }
    for (const n of v.candidates) if (v.kind !== 'exile') cast[n] = v.kind === 'sheriff' ? '上警' : 'PK';
    const top = Math.max(0, ...Object.values(tally));
    const leaders = top ? Object.keys(tally).filter((k) => tally[k] === top).map(Number).sort((a, b) => a - b) : [];
    v.tally = tally;
    v.leaders = leaders;
    let outcome;
    if (leaders.length === 1) {
      const n = leaders[0], seat = s.seats[n - 1];
      if (v.kind === 'sheriff') {
        s.sheriff = n;
        outcome = `${n} 号 ${seat.name} 当选警长`;
      } else {
        s.dead[n] = v.label + '放逐';
        outcome = `${n} 号 ${seat.name} 被放逐`;
        Night.exiled(s, n, v.label + '放逐');
      }
    } else if (!leaders.length) {
      outcome = v.kind === 'sheriff' ? '无人投票，警徽流失' : '无人投票，无人出局';
    } else if (v.kind === 'pk' || v.round === 2) {
      outcome = `${leaders.join('、')} 号再次平票，` + (v.kind === 'sheriff' ? '警徽流失' : '无人出局');
    } else {
      outcome = `${leaders.join('、')} 号平票，需要 PK`;
      v.needPk = leaders;
    }
    v.outcome = outcome;
    s.votes = s.votes || [];
    s.votes.push({ label: v.label, cast, tally, outcome });
    this.log(`${v.label}投票结束：${outcome}`);
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (await this.load()) return json({ error: 'taken' }, 409);
      const b = await req.json();
      const token = clean(b.token, 64);
      const roles = Array.isArray(b?.board?.roles) ? b.board.roles : [];
      const list = roles
        .map((r) => ({ name: clean(r.name, 20), role: clean(r.role || r.name, 20), count: Math.max(0, Math.min(12, r.count | 0)), camp: ['狼', '好', '三'].includes(r.camp) ? r.camp : '好', meet: ['none', 'knows'].includes(r.meet) ? r.meet : (r.alone ? 'none' : 'meet') }))
        .filter((r) => r.name && r.count > 0);
      const n = list.reduce((a, r) => a + r.count, 0);
      if (token.length < 16) return json({ error: '缺少身份令牌' }, 400);
      if (n < 4 || n > 20) return json({ error: `人数要在 4–20 之间（现在是 ${n}）` }, 400);
      this.s = {
        code: b.code,
        created: Date.now(),
        owner: token,
        board: { name: clean(b.board.name, 60) || '自定义板子', id: clean(b.board.id, 20), roles: list },
        wolvesMeet: b.wolvesMeet !== false,
        hostSeated: b.hostSeated !== false,
        seats: Array.from({ length: n }, (_, i) => ({ seat: i + 1, name: '', token: null })),
        game: 1,
        status: 'lobby', // lobby → dealt → over
        roles: {}, // seat → index into board.roles
        dead: {}, // seat → '第1夜' etc
        sheriff: null,
        phase: '',
        log: [],
      };
      await this.save();
      return json({ code: this.s.code });
    }

    // WebSocket
    if (!(await this.load())) return json({ error: '房间不存在或已过期' }, 404);
    const token = clean(url.searchParams.get('token'), 64);
    if (token.length < 16) return json({ error: '缺少身份令牌' }, 400);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [token]);
    pair[1].send(JSON.stringify(this.view(token)));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    if (!(await this.load())) return ws.close(4004, 'gone');
    const token = this.ctx.getTags(ws)[0];
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const err = this.apply(token, msg);
    if (err) return ws.send(JSON.stringify({ t: 'error', error: err }));
    await this.save();
    this.broadcast();
  }

  webSocketClose(ws, code) {
    try { ws.close(code, 'bye'); } catch {}
  }

  broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(JSON.stringify(this.view(this.ctx.getTags(ws)[0])));
      } catch {}
    }
  }

  log(text) {
    this.s.log.push({ at: Date.now(), text });
    if (this.s.log.length > 200) this.s.log.shift();
  }

  // Returns an error string, or nothing when the change was made.
  apply(token, m) {
    const s = this.s;
    const isOwner = token === s.owner;
    const mine = s.seats.find((x) => x.token === token);
    const seatOf = (n) => s.seats[(n | 0) - 1];
    const needOwner = () => (isOwner ? null : '只有房主可以这样做');
    switch (m.t) {
      case 'sit': {
        const seat = seatOf(m.seat);
        const name = clean(m.name, 20);
        if (!seat) return '没有这个座位';
        if (!name) return '请填写名字';
        if (isOwner && !s.hostSeated) return '你是上帝（不上桌），不能入座';
        if (seat.token && seat.token !== token) return `${seat.seat} 号已经有人了`;
        if (s.status !== 'lobby' && !seat.token && seat.name && seat.name !== name) return '游戏进行中，只能回到原来的座位';
        if (mine && mine !== seat) {
          if (s.status !== 'lobby') return '游戏进行中不能换座';
          mine.token = null;
          mine.name = '';
        }
        seat.token = token;
        seat.name = name;
        return;
      }
      case 'stand':
        if (!mine) return '你还没有入座';
        if (s.status !== 'lobby') return '游戏进行中不能离座';
        mine.token = null;
        mine.name = '';
        return;
      case 'kick': {
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat) return '没有这个座位';
        if (s.status !== 'lobby') return '游戏进行中不能请离，可以用「换设备」';
        seat.token = null;
        seat.name = '';
        return;
      }
      case 'unbind': { // 换设备: the seat keeps its name and role; whoever sits with that name next takes it
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat) return '没有这个座位';
        seat.token = null;
        return;
      }
      case 'owner': { // 移交房主 to a seated player. A seated 房主 never sees other roles, so a
        // human 上帝 handing over makes the room a normal seated-host room from then on.
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat || !seat.token) return '只能移交给已入座的玩家';
        if (seat.token === token) return '你已经是房主了';
        s.owner = seat.token;
        s.hostSeated = true;
        this.log(`房主移交给 ${seat.seat} 号 ${seat.name}`);
        return;
      }
      case 'night': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '游戏还没开始';
        const err = Night.startNight(s);
        if (err) return err;
        this.log(`天黑请闭眼（${s.phase}）`);
        return;
      }
      case 'endround': { // 房主 cuts a night round short (someone dropped out, etc.)
        const e = needOwner(); if (e) return e;
        if (!s.night) return '现在不是夜间';
        Night.advance(s, true, (t) => this.log(t));
        return;
      }
      case 'announce': { // 第一天：警长竞选结束后公布昨夜死讯
        const e = needOwner(); if (e) return e;
        if (!s.held) return '没有待公布的死讯';
        Night.announce(s, s.held, '第1夜', (t) => this.log(t));
        return;
      }
      case 'act': {
        if (!mine) return '你没有入座';
        const err = Night.act(s, mine.seat, m);
        if (err) return err;
        Night.advance(s, false, (t) => this.log(t));
        return;
      }
      case 'shoot': {
        if (!mine) return '你没有入座';
        return Night.shoot(s, mine.seat, m.target, (t) => this.log(t));
      }
      case 'boom': {
        if (!mine) return '你没有入座';
        return Night.boom(s, mine.seat, m.target, (t) => this.log(t));
      }
      case 'meet': { // 狼人首夜睁眼见面. Until then no wolf knows its teammates, so a special wolf
        // that acts alone before the meeting (恶魔查验 etc.) does so without knowing them.
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '游戏还没开始';
        if (s.wolvesMet) return '狼人已经见过面了';
        s.wolvesMet = true;
        this.log('狼人见面');
        return;
      }
      case 'vote': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '游戏还没开始';
        if (s.vote && s.vote.open) return '上一轮投票还没结束';
        return this.startVote(m);
      }
      case 'closevote': {
        const e = needOwner(); if (e) return e;
        if (!s.vote || !s.vote.open) return '没有进行中的投票';
        this.closeVote();
        return;
      }
      case 'ballot': {
        const v = s.vote;
        if (!v || !v.open) return '现在不在投票';
        if (!mine || !v.voters.includes(mine.seat)) return '你这轮不能投票';
        const t = m.target | 0;
        if (t && !v.candidates.includes(t)) return '只能投给候选人';
        if (t) v.ballots[mine.seat] = t; else delete v.ballots[mine.seat];
        if (m.abstain) v.ballots[mine.seat] = 0;
        if (v.voters.every((n) => v.ballots[n] !== undefined)) this.closeVote();
        return;
      }
      case 'deal': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'lobby') return '已经发过身份了';
        const empty = s.seats.filter((x) => !x.token).map((x) => x.seat);
        if (empty.length) return `还有空位：${empty.join('、')} 号`;
        const deck = s.board.roles.flatMap((r, i) => Array(r.count).fill(i));
        const dealt = shuffle(deck);
        s.roles = {};
        s.seats.forEach((x, i) => (s.roles[x.seat] = dealt[i]));
        s.status = 'dealt';
        s.phase = '第1夜';
        s.vote = null;
        s.votes = [];
        s.wolvesMet = false; // nobody learns wolf teammates until the wolves first open their eyes
        Night.resetGame(s);
        if (s.auto) s.phase = '天黑前';
        this.log(`第 ${s.game} 局发身份（${s.board.name}）`);
        return;
      }
      case 'dead': {
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat || s.status !== 'dealt') return '现在不能标记';
        if (m.dead) {
          s.dead[seat.seat] = clean(m.when || s.phase, 20);
          this.log(`${seat.seat} 号 ${seat.name} 出局（${s.dead[seat.seat]}）`);
        } else {
          delete s.dead[seat.seat];
          this.log(`${seat.seat} 号 ${seat.name} 取消出局`);
        }
        return;
      }
      case 'sheriff': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '现在不能设置警长';
        const seat = m.seat ? seatOf(m.seat) : null;
        if (m.seat && !seat) return '没有这个座位';
        s.sheriff = seat ? seat.seat : null;
        this.log(seat ? `${seat.seat} 号 ${seat.name} 当选警长` : '警徽流失');
        return;
      }
      case 'phase': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '还没开始';
        s.phase = clean(m.phase, 20);
        this.log(`进入${s.phase}`);
        return;
      }
      case 'reveal': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'dealt') return '还没开始';
        if (s.vote && s.vote.open) this.closeVote();
        s.night = null;
        s.status = 'over';
        s.result = clean(m.result, 40);
        this.log(`第 ${s.game} 局结束${s.result ? `：${s.result}` : ''}，公布身份`);
        return;
      }
      case 'again': {
        const e = needOwner(); if (e) return e;
        if (s.status === 'dealt' && !m.force) return '这局还没结束';
        s.game += 1;
        s.status = 'lobby';
        s.roles = {};
        s.dead = {};
        s.sheriff = null;
        s.phase = '';
        s.result = '';
        s.vote = null;
        s.votes = [];
        Night.resetGame(s);
        if (m.board && Array.isArray(m.board.roles)) {
          const list = m.board.roles
            .map((r) => ({ name: clean(r.name, 20), role: clean(r.role || r.name, 20), count: Math.max(0, Math.min(12, r.count | 0)), camp: ['狼', '好', '三'].includes(r.camp) ? r.camp : '好', meet: ['none', 'knows'].includes(r.meet) ? r.meet : (r.alone ? 'none' : 'meet') }))
            .filter((r) => r.name && r.count > 0);
          const n = list.reduce((a, r) => a + r.count, 0);
          if (n !== s.seats.length) return `新板子是 ${n} 人，房间是 ${s.seats.length} 人`;
          s.board = { name: clean(m.board.name, 60) || '自定义板子', id: clean(m.board.id, 20), roles: list };
          if (typeof m.wolvesMeet === 'boolean') s.wolvesMeet = m.wolvesMeet;
        }
        this.log(`开始第 ${s.game} 局`);
        return;
      }
      default:
        return '未知操作';
    }
  }

  view(token) {
    const s = this.s;
    const isOwner = token === s.owner;
    const mine = s.seats.find((x) => x.token === token);
    const god = isOwner && !s.hostSeated;
    const open = s.status === 'over';
    const roleOf = (seat) => (s.roles[seat] === undefined ? null : s.board.roles[s.roles[seat]]);
    const room = {
      code: s.code,
      game: s.game,
      status: s.status,
      board: { name: s.board.name, id: s.board.id, roles: s.board.roles.map(({ name, role, count, camp, meet }) => ({ name, role, count, camp, meet })) },
      wolvesMeet: s.wolvesMeet,
      wolvesMet: !!s.wolvesMet,
      hostSeated: s.hostSeated,
      phase: s.phase,
      sheriff: s.sheriff,
      result: s.result || '',
      seats: s.seats.map((x) => ({
        seat: x.seat,
        name: x.name,
        online: !!x.token && this.ctx.getWebSockets(x.token).length > 0,
        taken: !!x.token,
        owner: !!x.token && x.token === s.owner,
        dead: s.dead[x.seat] || null,
        role: open || god ? roleOf(x.seat) : s.revealed && s.revealed[x.seat] ? { name: s.revealed[x.seat], camp: roleOf(x.seat)?.camp } : null,
      })),
      log: s.log.slice(-30),
      vote: s.vote ? publicVote(s.vote) : null,
      ...Night.publicNight(s),
      votes: s.votes || [],
    };
    const you = { isOwner, god, seat: mine ? mine.seat : null };
    if (mine && s.vote && s.vote.open && s.vote.voters.includes(mine.seat)) {
      you.canVote = true;
      you.ballot = s.vote.ballots[mine.seat];
    }
    if (mine && s.status !== 'lobby') {
      const r = roleOf(mine.seat);
      you.role = r;
      you.wolvesMet = !!s.wolvesMet;
      Object.assign(you, Night.privateNight(s, mine.seat));
      // 狼人互认, after the wolves first meet. meet: 'meet' sees and is seen by the wolf team;
      // 'none' (石像鬼、机械狼… 大小狼不见面) neither; 'knows' (隐狼) is told the team but stays hidden from it.
      const mode = (x) => x.meet || (x.alone ? 'none' : 'meet');
      if (r && r.camp === '狼' && s.wolvesMeet && s.wolvesMet && mode(r) !== 'none') {
        you.wolves = s.seats
          .filter((x) => x !== mine && roleOf(x.seat)?.camp === '狼' && mode(roleOf(x.seat)) === 'meet')
          .map((x) => ({ seat: x.seat, name: x.name, role: roleOf(x.seat).name }));
      }
    }
    return { t: 'state', room, you, now: Date.now() };
  }
}
