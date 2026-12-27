// End-to-end check against `npm run dev:test` (all timers ~2 s): open a room, seat 12 bots over
// WebSockets, start, and let them play a whole game through the real server by clicking random
// offered actions. Checks: only the 房主 can start; nobody sees another seat's role before the end;
// the game finishes; roles are shown to everyone at the end.
//   BOARD=template16 node test/smoke.mjs
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const ORIGIN = process.env.ORIGIN || 'http://127.0.0.1:4011';
const BOARD = process.env.BOARD || 'template1';
const tok = (i) => `test-token-${i}-` + 'x'.repeat(20);
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const r = await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok(1), board: BOARD }) });
const { code, error } = await r.json();
assert(/^[A-Z]{4}$/.test(code), 'room code ' + code + ' ' + error);
const last = {}, errs = {}, socks = [];
let n = 0;
const first = await new Promise((ok) => {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(1)}`);
  ws.onmessage = (e) => ok(JSON.parse(e.data)); socks.push(ws);
});
n = first.room.seats.length;
for (let i = 2; i <= n; i++) socks.push(new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(i)}`));
await Promise.all(socks.slice(1).map((ws) => new Promise((ok) => (ws.onopen = ok))));
socks.forEach((ws, k) => { ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') last[k + 1] = m; else if (m.t === 'error') errs[k + 1] = m.error; }; });
const send = (i, m) => socks[i - 1].send(JSON.stringify(m));
const wait = (ms = 300) => new Promise((ok) => setTimeout(ok, ms));
for (let i = 1; i <= n; i++) send(i, { t: 'sit', seat: i, name: '机器人' + i });
await wait(500);
send(2, { t: 'start' }); await wait();
assert(errs[2] === '只有房主可以这样做', 'non-owner cannot start: ' + errs[2]);
send(1, { t: 'start' }); await wait(500);
assert(last[1].room.status === 'playing', 'started');
for (let i = 1; i <= n; i++) {
  const s = last[i];
  assert(s.you.me && s.you.me.role, `seat ${i} has a role`);
  assert(!s.game.roles, 'no roles in public view while playing');
}
console.log(`room ${code} · ${last[1].room.boardName} · playing…`);
// 暂停 / 继续 by hand
send(3, { t: 'pause' }); await wait();
assert(last[1].game.paused && last[1].game.paused.by === 3, 'seat 3 paused');
send(4, { t: 'resume' }); await wait();
assert(errs[4] && last[1].game.paused, 'seat 4 cannot resume: ' + errs[4]);
send(3, { t: 'resume' }); await wait();
assert(!last[1].game.paused, 'seat 3 resumed');
// 掉线 → auto pause → back → auto resume
socks[4].onmessage = null; socks[4].close();
await wait(10000);
assert(last[1].game.paused && last[1].game.paused.drop, 'auto-paused after seat 5 dropped: ' + JSON.stringify(last[1].game.paused));
socks[4] = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(5)}`);
socks[4].onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') last[5] = m; else if (m.t === 'error') errs[5] = m.error; };
await new Promise((ok) => (socks[4].onopen = ok)); await wait(800);
assert(!last[1].game.paused, 'resumed when seat 5 came back');
console.log('pause ok');
const t0 = Date.now();
let acted = 0;
while (Date.now() - t0 < 20 * 60e3) {
  await wait(400);
  if (last[1].room.status === 'over') break;
  for (let i = 1; i <= n; i++) {
    const me = last[i]?.you.me;
    for (const p of me?.prompts || []) {
      if (!p.forms.length || Math.random() < 0.3 || p.key === 'day:paidao') continue;
      const fs = p.forms.filter((f) => f.id !== 'extra' && f.id !== 'paidao');
      if (!fs.length) continue;
      const f = fs.find((x) => x.max && x.cands?.length && Math.random() < 0.7) || pick(fs);
      const targets = f.max ? [...f.cands].sort(() => Math.random() - 0.5).slice(0, Math.max(f.min ?? 1, 1)) : [];
      const opts = f.opts ? f.opts.slice(0, f.optMin ?? 1).map((o) => o.v) : [];
      if (f.max && !targets.length) continue;
      send(i, { t: 'act', key: p.key, form: f.id, targets, opts }); acted++;
    }
  }
}
const end = last[1];
assert(end.room.status === 'over', 'game over within time; stage ' + JSON.stringify(end.game.stage));
assert(end.game.roles && Object.keys(end.game.roles).length === n, 'roles shown at end');
console.log(`ok · ${end.game.result.winner} · day ${end.game.day} · ${acted} actions · ${Math.round((Date.now() - t0) / 1000)} s`);
const bad = Object.entries(errs).filter(([, e]) => /出错了/.test(e));
assert(!bad.length, 'server errors: ' + JSON.stringify(bad));
socks.forEach((ws) => ws.close());
process.exit(0);
