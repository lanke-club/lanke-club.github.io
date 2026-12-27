// 烂柯狼人杀房间后台 — the website is the 上帝. One Durable Object per room runs the game engine
// (src/engine, one flow file per 版型 in src/boards); the 房主 only picks the 版型, starts, and can
// tidy up seats. Nobody — the 房主 included — sees anything a player of that seat would not see.
//
// POST /api/rooms                    {token, board: 'templateN'} → {code}
// GET  /api/rooms/<code>/ws?token=…  WebSocket; every change is pushed as {t:'state', room, game, you, now}
// GET  /api/games?key=…&since=…      finished games, for the GitHub Action that writes _data/games/online/
// Client → server: sit, stand, kick, unbind (换设备), owner (移交房主), board, start, act, abort, again,
//                  rtc (video signalling between players who meet at night).

import * as E from './engine/core.js';
import { BOARDS } from './boards/index.js';
import { ROLES } from './engine/roles.js';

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

    if (url.pathname === '/api/games' && req.method === 'GET') {
      if (!env.ARCHIVE_KEY || url.searchParams.get('key') !== env.ARCHIVE_KEY) return json({ error: 'forbidden' }, 403);
      return env.ARCHIVE.get(env.ARCHIVE.idFromName('main')).fetch('https://archive/list?since=' + encodeURIComponent(url.searchParams.get('since') || ''));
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
const clean = (s, n = 40) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
// players at the table: the deck, minus the cards left out (盗贼's two hidden cards)
const sizeOf = (id) => (BOARDS[id] ? BOARDS[id].players || Object.values(BOARDS[id].deck).reduce((a, c) => a + c, 0) - (BOARDS[id].hidden || 0) : 0);
// npm run dev:test: every timer a couple of seconds, for the end-to-end test
const FAST = { speech: 2, campaign: 2, pk: 2, lastWords: 1, extra: 2, sign: 2, withdraw: 1, vote: 2, order: 1, guipiao: 1, skill: 2, badge: 1, window: 1, roundMin: 1, roundMax: 2, wolfFirst: 3, wolfMax: 3, jitter: 0 };
const DROP = 45e3, MAX_PAUSE = 600e3; // 掉线 45 秒自动暂停；暂停最长 10 分钟
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.s = null; // room state, loaded lazily
  }

  async load() {
    if (!this.s) this.s = (await this.ctx.storage.get('room')) || null;
    return this.s;
  }

  async save() {
    this.s.updated = Date.now();
    await this.ctx.storage.put('room', this.s);
    // One alarm: the game's next deadline, a disconnect check, the end of a long pause — or deleting
    // the room two days after the last change.
    const g = this.s.g, live = g && !g.result;
    const times = [live && E.deadline(g), live && this.s.checkAt, live && g.paused && g.paused.at + MAX_PAUSE].filter(Boolean);
    await this.ctx.storage.setAlarm(times.length ? Math.min(...times) : Date.now() + 2 * 86400e3);
  }

  // 掉线: a living player (or one still speaking after death) with no open connection for DROP ms pauses
  // the game; it goes on by itself when they are all back, or after MAX_PAUSE.
  offline() {
    const s = this.s, g = s.g;
    if (!g || g.result || s.status !== 'playing') return [];
    return s.seats.filter((x) => (g.alive[x.seat] || g.ghost[x.seat]) && (!x.token || this.ctx.getWebSockets(x.token).length === 0)).map((x) => x.seat);
  }
  presence(now) {
    const s = this.s, g = s.g;
    if (!g || g.result || s.status !== 'playing') return;
    const off = this.offline();
    if (g.paused && g.paused.drop && !off.length) { E.resume(g, now, '掉线的玩家回来了'); return; }
    if (g.paused && now >= g.paused.at + MAX_PAUSE) { E.resume(g, now, '暂停超过 10 分钟，自动继续'); return; }
    if (off.length && !g.paused) {
      s.off = s.off || {};
      for (const n of Object.keys(s.off)) if (!off.includes(+n)) delete s.off[n];
      for (const n of off) s.off[n] = s.off[n] || now;
      const drop = this.env.GAME_FAST === "1" ? 3e3 : DROP;
      const late = off.filter((n) => now - s.off[n] >= drop);
      if (late.length) { E.pause(g, now, `${late.join('、')} 号掉线，等待重新连接`, 0); g.paused.drop = true; s.off = {}; s.checkAt = null; }
      else s.checkAt = Math.min(...off.map((n) => s.off[n])) + drop;
    } else if (!off.length) { s.off = {}; s.checkAt = null; }
  }

  async alarm() {
    if (!(await this.load())) return;
    const g = this.s.g;
    if (g && !g.result && (g.paused || this.s.checkAt)) {
      const was = JSON.stringify(g.paused);
      this.presence(Date.now());
      if (JSON.stringify(g.paused) !== was) { await this.save(); this.broadcast(); return; }
    }
    if (g && !g.result && E.deadline(g) != null) {
      if (Date.now() >= E.deadline(g) - 50) {
        E.tick(g, Date.now());
        await this.finish();
        await this.save();
        this.broadcast();
      } else await this.save();
      return;
    }
    if (g && !g.result && g.paused) { await this.save(); return; }
    if (Date.now() - (this.s.updated || 0) >= 2 * 86400e3 - 60e3) {
      for (const ws of this.ctx.getWebSockets()) try { ws.close(4004, 'gone'); } catch {}
      await this.ctx.storage.deleteAll();
      this.s = null;
    } else await this.ctx.storage.setAlarm(this.s.updated + 2 * 86400e3);
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (await this.load()) return json({ error: 'taken' }, 409);
      const b = await req.json();
      const token = clean(b.token, 64);
      const board = clean(b.board, 20);
      if (token.length < 16) return json({ error: '缺少身份令牌' }, 400);
      if (!BOARDS[board]) return json({ error: '没有这个版型' }, 400);
      this.s = {
        code: b.code, created: Date.now(), owner: token, board,
        seats: Array.from({ length: sizeOf(board) }, (_, i) => ({ seat: i + 1, name: '', token: null })),
        game: 1, status: 'lobby', g: null, extraUsed: {}, results: [],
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
    if (this.s.g && this.s.g.paused && this.s.g.paused.drop) {
      this.presence(Date.now());
      if (!this.s.g.paused) { await this.save(); this.broadcast(); }
    }
    pair[1].send(JSON.stringify(this.view(token)));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    if (!(await this.load())) return ws.close(4004, 'gone');
    const token = this.ctx.getTags(ws)[0];
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg && msg.t === 'rtc') return this.relay(token, msg);
    if (msg && msg.t === 'ping') return;
    let err;
    try { err = this.apply(token, msg || {}); } catch (e) { err = '出错了：' + ((e && e.message) || e); }
    if (err) return ws.send(JSON.stringify({ t: 'error', error: err }));
    await this.finish();
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws, code) {
    try { ws.close(code, 'bye'); } catch {}
    if (!(await this.load()) || !this.s.g || this.s.g.result) return;
    this.presence(Date.now());
    // the closing socket may still be listed right now: look again shortly
    if (!this.s.g.paused && !this.s.checkAt) this.s.checkAt = Date.now() + 5000;
    await this.save();
  }

  broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(JSON.stringify(this.view(this.ctx.getTags(ws)[0]))); } catch {}
    }
  }

  // Video for players who meet at night: the room only passes WebRTC offers/answers/candidates
  // between two seats that are in the same meeting right now. Nothing is stored.
  relay(token, m) {
    const s = this.s, g = s.g;
    const me = s.seats.find((x) => x.token === token);
    if (!me || !g || g.result || s.status !== 'playing') return;
    const peers = E.view(g, me.seat).me.call || [];
    const to = m.to | 0;
    if (!peers.includes(to)) return;
    const dest = s.seats[to - 1];
    if (!dest || !dest.token) return;
    const data = JSON.stringify({ t: 'rtc', from: me.seat, data: m.data });
    if (data.length > 20000) return;
    for (const ws of this.ctx.getWebSockets(dest.token)) try { ws.send(data); } catch {}
  }

  // A game that has just ended: keep the result and send the record to the archive once.
  async finish() {
    const s = this.s, g = s.g;
    if (!g || !g.result || s.status !== 'playing') return;
    s.status = 'over';
    for (const [k, v] of Object.entries(g.extraUsed || {})) if (v) s.extraUsed[k] = true;
    s.results.push({ game: s.game, board: s.board, winner: g.result.winner });
    if (s.aborted || !this.env.ARCHIVE) return;
    try {
      await this.env.ARCHIVE.get(this.env.ARCHIVE.idFromName('main')).fetch('https://archive/add', { method: 'POST', body: JSON.stringify(record(s)) });
    } catch {}
  }

  // Returns an error string, or nothing when the change was made.
  apply(token, m) {
    const s = this.s;
    const isOwner = token === s.owner;
    const mine = s.seats.find((x) => x.token === token);
    const seatOf = (n) => s.seats[(n | 0) - 1];
    const needOwner = () => (isOwner ? null : '只有房主可以这样做');
    const now = Date.now();
    switch (m.t) {
      case 'sit': {
        const seat = seatOf(m.seat);
        const name = clean(m.name, 20);
        if (!seat) return '没有这个座位';
        if (!name) return '请填写名字';
        if (seat.token && seat.token !== token) return `${seat.seat} 号已经有人了`;
        if (s.status === 'playing' && (seat.name !== name || mine)) return '游戏进行中，只能用原来的名字回到原来的座位';
        if (mine && mine !== seat) { mine.token = null; mine.name = ''; }
        seat.token = token;
        seat.name = name;
        return;
      }
      case 'stand':
        if (!mine) return '你还没有入座';
        if (s.status === 'playing') return '游戏进行中不能离座';
        mine.token = null; mine.name = '';
        return;
      case 'kick': {
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat) return '没有这个座位';
        if (s.status === 'playing') return '游戏进行中不能请离，可以用「换设备」';
        seat.token = null; seat.name = '';
        return;
      }
      case 'unbind': { // 换设备: the seat keeps its name; whoever sits there with that name next takes it
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat) return '没有这个座位';
        seat.token = null;
        return;
      }
      case 'owner': {
        const e = needOwner(); if (e) return e;
        const seat = seatOf(m.seat);
        if (!seat || !seat.token) return '只能移交给已入座的玩家';
        if (seat.token === token) return '你已经是房主了';
        s.owner = seat.token;
        return;
      }
      case 'board': {
        const e = needOwner(); if (e) return e;
        if (s.status === 'playing') return '游戏进行中不能换版型';
        const id = clean(m.board, 20);
        if (!BOARDS[id]) return '没有这个版型';
        const n = sizeOf(id);
        if (s.seats.slice(n).some((x) => x.token)) return `新版型是 ${n} 人，请先让多出的座位离座`;
        while (s.seats.length < n) s.seats.push({ seat: s.seats.length + 1, name: '', token: null });
        s.seats.length = n;
        s.board = id;
        if (s.status === 'over') { s.status = 'lobby'; s.g = null; s.game += 1; }
        return;
      }
      case 'start': {
        const e = needOwner(); if (e) return e;
        if (s.status === 'playing') return '游戏已经开始了';
        const empty = s.seats.filter((x) => !x.token).map((x) => x.seat);
        if (empty.length) return `还有空位：${empty.join('、')} 号`;
        if (s.status === 'over') s.game += 1;
        s.g = E.create(s.board, s.seats.map((x) => x.name), { extraUsed: s.extraUsed, ...(this.env.GAME_FAST === '1' ? FAST : {}) }, seed());
        s.g.startedAt = now;
        E.start(s.g, now);
        s.status = 'playing';
        s.aborted = false;
        return;
      }
      case 'act': {
        if (!mine) return '你没有入座';
        if (s.status !== 'playing' || !s.g) return '游戏还没开始';
        const targets = Array.isArray(m.targets) ? m.targets.map((x) => x | 0).slice(0, 12) : [];
        const opts = Array.isArray(m.opts) ? m.opts.map((x) => clean(x, 20)).slice(0, 12) : [];
        return E.act(s.g, mine.seat, { key: clean(m.key, 40), form: clean(m.form, 40), targets, opts }, now) || undefined;
      }
      case 'pause': {
        if (!mine) return '你没有入座';
        if (s.status !== 'playing' || !s.g) return '游戏还没开始';
        const used = (s.g.pauses = s.g.pauses || {});
        if ((used[mine.seat] || 0) >= 3 && !isOwner) return '每人每局最多暂停 3 次';
        const why = clean(m.why, 30);
        const err = E.pause(s.g, now, `${mine.seat} 号暂停${why ? '：' + why : ''}`, mine.seat);
        if (!err) used[mine.seat] = (used[mine.seat] || 0) + 1;
        return err;
      }
      case 'resume': {
        if (!s.g || !s.g.paused) return '游戏没有暂停';
        const p = s.g.paused;
        if (!isOwner && !(mine && p.by === mine.seat)) return p.drop ? '掉线的玩家回来后会自动继续，房主也可以直接继续' : `只有 ${p.by} 号或房主可以继续`;
        return E.resume(s.g, now, mine ? `${mine.seat} 号继续` : '');
      }
      case 'abort': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'playing') return '没有进行中的游戏';
        s.aborted = true;
        E.endGame(s.g, '中止', '房主中止了本局');
        return;
      }
      case 'again': {
        const e = needOwner(); if (e) return e;
        if (s.status !== 'over') return '这局还没结束';
        s.status = 'lobby';
        s.g = null;
        s.game += 1;
        return;
      }
      default:
        return '未知操作';
    }
  }

  view(token) {
    const s = this.s;
    const mine = s.seats.find((x) => x.token === token);
    const owners = s.seats.find((x) => x.token && x.token === s.owner);
    const room = {
      code: s.code, game: s.game, status: s.status, board: s.board, boardName: BOARDS[s.board]?.name || s.board,
      owner: owners ? owners.seat : null, results: s.results.slice(-10),
      seats: s.seats.map((x) => ({ seat: x.seat, name: x.name, taken: !!x.token, online: !!x.token && this.ctx.getWebSockets(x.token).length > 0 })),
    };
    let game = null, me = null;
    if (s.g) {
      const v = E.view(s.g, mine ? mine.seat : 0);
      game = v.pub;
      me = mine ? v.me : null;
    }
    return { t: 'state', room, game, you: { seat: mine ? mine.seat : null, isOwner: token === s.owner, me }, now: Date.now() };
  }
}

// ---- the record of a finished game, in the shape of _data/games/<season>/*.yml
const SHORT = { 普通村民: '平民', 普通狼人: '狼人' };
const WIN = { 好人阵营: '好', 狼人阵营: '狼', 第三方阵营: '三' };
export function record(s) {
  const g = s.g;
  const date = new Date(g.startedAt || s.created).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const camp = WIN[g.result.winner];
  const lines = [...g.log, ...g.secret].sort((a, b) => (a.k || 0) - (b.k || 0)).map((x) => x.text);
  return {
    id: `${date.replace(/-/g, '')}-${s.code}-${s.game}`,
    date, board_ref: s.board, board_name: BOARDS[s.board]?.name, host: '网站（自动上帝）',
    result: g.result.winner, why: g.result.why || '', third_party: g.seats.some((n) => g.camp[n] === '三'),
    players: g.seats.map((n) => ({ seat: n, name: g.names[n], role: SHORT[g.roles[n]] || ROLES[g.roles[n]]?.name || g.roles[n], win: camp ? g.camp[n] === camp : false })),
    votes: g.votes.map((v) => ({ label: v.label, cast: Object.fromEntries(g.seats.map((n) => [n, v.cast[n] === undefined ? '-' : v.cast[n] || '弃票'])) })),
    recap: lines.join('\n'),
    finished: Date.now(),
  };
}

// One archive for all rooms: finished-game records, until the GitHub Action has fetched them.
export class Archive {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/add' && req.method === 'POST') {
      const r = await req.json();
      await this.ctx.storage.put('g:' + String(r.finished).padStart(15, '0') + ':' + r.id, r);
      return json({ ok: true });
    }
    if (url.pathname === '/list') {
      const since = +url.searchParams.get('since') || 0;
      const all = await this.ctx.storage.list({ prefix: 'g:', limit: 200, start: 'g:' + String(since + 1).padStart(15, '0') });
      const old = await this.ctx.storage.list({ prefix: 'g:', end: 'g:' + String(Date.now() - 60 * 86400e3).padStart(15, '0') });
      if (old.size) await this.ctx.storage.delete([...old.keys()]);
      return json([...all.values()]);
    }
    return json({ error: 'not found' }, 404);
  }
}
