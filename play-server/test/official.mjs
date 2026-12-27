// 正式比赛 end to end, against a local worker started with a fake site for the roster and cards:
//   node test/official.mjs            (starts its own fake site on :4012)
//   wrangler dev --port 8787 --var GAME_FAST:1 --var SITE:http://127.0.0.1:4012 --var ARCHIVE_KEY:testkey
// Checks: real names only; 钦定卡; 点将卡 window and the card it gives; the game is archived as
// official with medals, review notes and the cards used; the next game offers 更新卡 and keeps its promise.
import http from 'node:http';
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const ORIGIN = 'http://127.0.0.1:4011';
const names = Array.from({ length: 12 }, (_, i) => '测试员' + (i + 1));
const cards = { 测试员3: { 点将卡: true, 更新卡: false }, 测试员5: { 更新卡: true, 点将卡: false } };
http.createServer((q, r) => {
  r.setHeader('Content-Type', 'application/json');
  if (q.url === '/play/players.json') r.end(JSON.stringify(names));
  else if (q.url === '/jinlang/s9/cards.json') r.end(JSON.stringify(cards));
  else { r.statusCode = 404; r.end('{}'); }
}).listen(4012);
const tok = (i) => `off-token-${i}-` + 'y'.repeat(20);
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok  ', m); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms = 400) => new Promise((ok) => setTimeout(ok, ms));
const started = Date.now();
const r = await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok(1), board: 'template1' }) });
const { code } = await r.json();
const last = {}, errs = {}, socks = [];
for (let i = 1; i <= 12; i++) socks.push(new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(i)}`));
await Promise.all(socks.map((ws) => new Promise((ok) => (ws.onopen = ok))));
socks.forEach((ws, k) => { ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') last[k + 1] = m; else if (m.t === 'error') errs[k + 1] = m.error; }; });
const send = (i, m) => { delete errs[i]; socks[i - 1].send(JSON.stringify(m)); };
for (let i = 1; i <= 11; i++) send(i, { t: 'sit', seat: i, name: '昵称' + i, real: names[i - 1] });
send(12, { t: 'sit', seat: 12, name: '路人甲' });
await wait(600);
send(1, { t: 'official', on: true, referee: '测试员1' }); await wait(800);
assert(/路人甲/.test(errs[1] || '') && !last[1].room.official, '座上有名单外的名字 → 不能开正式比赛');
send(12, { t: 'stand' }); await wait();
send(1, { t: 'official', on: true, referee: '测试员1' }); await wait(800);
assert(last[1].room.official && last[1].room.official.referee === '测试员1', '开启正式比赛，裁判长 测试员1');
send(12, { t: 'sit', seat: 12, name: '路人甲' }); await wait();
assert(/真名/.test(errs[12] || ''), '正式比赛不填真名不能入座');
send(12, { t: 'sit', seat: 12, name: '路人甲', real: '路人甲' }); await wait();
assert(/名单/.test(errs[12] || ''), '正式比赛真名须在名单里');
send(12, { t: 'sit', seat: 12, name: '昵称1', real: names[11] }); await wait();
assert(/昵称/.test(errs[12] || ''), '昵称不能重复');
send(12, { t: 'sit', seat: 12, name: '昵称12', real: names[0] }); await wait();
assert(/真名/.test(errs[12] || ''), '真名不能重复');
send(12, { t: 'sit', seat: 12, name: '昵称12', real: names[11] }); await wait();
assert(last[1].room.seats[11].name === '昵称12' && last[1].room.seats[11].real === names[11], '12 号昵称+真名入座');
send(2, { t: 'qinding' }); await wait();
assert(last[1].room.qinding && last[1].room.qinding.seat === 2, '2 号使用钦定卡');
send(4, { t: 'qinding' }); await wait();
assert(/用过/.test(errs[4] || ''), '每个比赛日只有一张钦定卡');
send(1, { t: 'start' }); await wait(600);
assert(last[1].room.status === 'dealing', '有人持卡 → 进入发牌前用卡窗口');
assert(last[3].you.deal && last[3].you.deal.pick && !last[3].you.deal.update, '3 号看到点将卡');
assert(!last[5].you.deal, '5 号持更新卡，但还没有上一局 → 不提供');
assert(!last[4].you.deal, '4 号没卡，看不到选项');
send(3, { t: 'card', use: 'pick', role: '预言家' }); await wait(800);
assert(last[1].room.status === 'playing', '持卡人都选完 → 发牌开局');
assert(last[3].you.me.role.key === '预言家' || last[3].you.me.role.name === '预言家', '3 号点将拿到预言家：' + JSON.stringify(last[3].you.me.role).slice(0, 80));
async function play() {
  const t0 = Date.now();
  while (Date.now() - t0 < 20 * 60e3) {
    await wait(400);
    if (last[1].room.status === 'over') return;
    for (let i = 1; i <= 12; i++) for (const p of last[i]?.you.me?.prompts || []) {
      if (!p.forms.length || Math.random() < 0.3 || p.key === 'day:paidao') continue;
      const fs = p.forms.filter((f) => f.id !== 'extra' && f.id !== 'paidao'); if (!fs.length) continue;
      const f = fs.find((x) => x.max && x.cands?.length && Math.random() < 0.7) || pick(fs);
      const targets = f.max ? [...f.cands].sort(() => Math.random() - 0.5).slice(0, Math.max(f.min ?? 1, 1)) : [];
      if (f.max && !targets.length) continue;
      send(i, { t: 'act', key: p.key, form: f.id, targets, opts: f.opts ? f.opts.slice(0, f.optMin ?? 1).map((o) => o.v) : [] });
    }
  }
}
await play();
assert(last[1].room.status === 'over', '第一局打完：' + last[1].game.result.winner);
const first = Object.fromEntries(Object.entries(last[1].game.roles).map(([k, v]) => [k, v.name]));
await wait(800);
const arc = await (await fetch(`${BASE}/api/games?key=testkey&since=${started}`)).json();
const rec = arc.find((x) => x.id.includes(code));
assert(rec && rec.official && rec.season === 's9' && rec.referee === '测试员1', '存档是正式比赛 s9，裁判长已记录');
assert(rec.cards.some((c) => c.card === '点将卡' && c.seat === 3) && rec.cards.some((c) => c.card === '钦定卡' && c.seat === 2), '存档记下点将卡和钦定卡');
assert(rec.players.every((p) => p.name === names[p.seat - 1]) && !JSON.stringify(rec).includes('昵称'), '存档只有真名，没有昵称');
assert(rec.cards.every((c) => names.includes(c.name)), '用卡记录也是真名');
assert(rec.medals && Object.keys(rec.medals).length === 12 && rec.review.some((x) => /MVP/.test(x)), '存档有功勋和待核对事项');
console.log('    功勋：', JSON.stringify(rec.medals), '\n    待核对：', rec.review.length, '条');
send(1, { t: 'again' }); await wait();
send(1, { t: 'start' }); await wait(800);
assert(last[1].room.status === 'dealing' && last[5].you.deal?.update, '第二局：5 号可以用更新卡（上一局是' + first[5] + '）');
send(3, { t: 'card', use: 'none' }); send(5, { t: 'card', use: 'update' }); await wait(800);
assert(last[1].room.status === 'playing', '第二局开局');
assert(last[5].you.me.role.name !== first[5], `5 号用更新卡：上一局${first[5]}，这局${last[5].you.me.role.name}`);
send(1, { t: 'abort' }); await wait();
assert(!Object.values(errs).some((e) => /出错了/.test(e)), '没有服务器错误');
socks.forEach((ws) => ws.close());
process.exit(0);
