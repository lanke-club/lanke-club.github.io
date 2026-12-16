// End-to-end check against `npm run dev`: open a 12-seat room, seat 12 players, deal, check
// that each player sees only their own role and wolves see their teammates, then mark a death.
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const ORIGIN = process.env.ORIGIN || 'http://127.0.0.1:4011';
const tok = (i) => `test-token-${i}-` + 'x'.repeat(20);
const board = { name: '预女猎白', roles: [
  { name: '普狼', role: '普通狼人', count: 4, camp: '狼' }, { name: '村民', role: '普通村民', count: 4, camp: '好' },
  { name: '预言家', count: 1, camp: '好' }, { name: '女巫', count: 1, camp: '好' }, { name: '猎人', count: 1, camp: '好' }, { name: '白痴', count: 1, camp: '好' }] };
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };

const r = await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ token: tok(1), board, hostSeated: true }) });
const { code } = await r.json();
assert(/^[A-Z]{4}$/.test(code), 'room code ' + code);

const last = {};
const socks = [];
for (let i = 1; i <= 12; i++) {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(i)}`);
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') last[i] = m; else last['err' + i] = m.error; };
  await new Promise((ok) => (ws.onopen = ok));
  socks.push(ws);
}
const send = (i, m) => socks[i - 1].send(JSON.stringify(m));
const wait = (ms = 300) => new Promise((ok) => setTimeout(ok, ms));
for (let i = 1; i <= 12; i++) send(i, { t: 'sit', seat: i, name: '玩家' + i });
await wait();
send(2, { t: 'deal' }); await wait();
assert(last.err2 === '只有房主可以这样做', 'non-owner cannot deal');
send(1, { t: 'deal' }); await wait();
const roles = {};
for (let i = 1; i <= 12; i++) {
  const v = last[i];
  assert(v.room.status === 'dealt', 'dealt');
  assert(v.you.seat === i && v.you.role, 'own role ' + i);
  assert(v.room.seats.every((s) => s.role === null), 'no other roles leak to ' + i);
  roles[i] = v.you.role;
}
const wolves = Object.keys(roles).filter((i) => roles[i].camp === '狼');
assert(wolves.length === 4, '4 wolves');
for (const w of wolves) assert(!last[w].you.wolves, 'no mates before the wolves meet');
send(2, { t: 'meet' }); await wait();
assert(last.err2 === '只有房主可以这样做', 'only owner opens the meeting');
send(1, { t: 'meet' }); await wait();
for (const w of wolves) assert(last[w].you.wolves.length === 3, 'wolf sees 3 mates after meeting');
for (const i of Object.keys(roles).filter((i) => roles[i].camp !== '狼')) assert(!last[i].you.wolves, 'villager sees no wolves');
const counts = {}; Object.values(roles).forEach((x) => (counts[x.name] = (counts[x.name] || 0) + 1));
assert(counts['普狼'] === 4 && counts['村民'] === 4 && counts['预言家'] === 1, 'deck ' + JSON.stringify(counts));
// 警长竞选: 1、2 上警, 3–8 投 1, 9–12 投 2
send(1, { t: 'phase', phase: '第1天' }); await wait();
send(1, { t: 'vote', kind: 'sheriff', candidates: [1, 2], seconds: 30 }); await wait();
send(1, { t: 'ballot', target: 2 }); await wait();
assert(last.err1 === '你这轮不能投票', 'candidate cannot vote');
for (let i = 3; i <= 8; i++) send(i, { t: 'ballot', target: 1 });
await wait();
assert(last[9].room.vote.open && !last[9].room.vote.ballots && last[9].room.vote.voted.length === 6, 'ballots secret while open');
for (let i = 9; i <= 12; i++) send(i, { t: 'ballot', target: 2 });
await wait();
assert(!last[5].room.vote.open && last[5].room.sheriff === 1, 'auto-closed, 1 is sheriff: ' + last[5].room.vote.outcome);
// 放逐: 6 vs 6 (警长 1 号 1.5 票 so make it 5.5 vs 6.5? use exact tie: sheriff votes with the 5)
send(1, { t: 'vote', kind: 'exile', seconds: 30 }); await wait();
for (let i = 1; i <= 12; i++) send(i, { t: 'ballot', target: i <= 5 ? 7 : 8 });
await wait();
// 7 gets 1.5+4 = 5.5, 8 gets 7 → 8 exiled
assert(last[2].room.vote.tally[8] === 7 && last[2].room.vote.tally[7] === 5.5 && last[2].room.seats[7].dead === '第1天放逐', 'exile with 1.5 sheriff vote');
// tie → pk
send(1, { t: 'phase', phase: '第2天' }); await wait();
send(1, { t: 'vote', kind: 'exile', seconds: 30 }); await wait();
const alive = [1,2,3,4,5,6,7,9,10,11,12];
// 1(1.5)+2+3+4 → 9  = 4.5 ; 5,6,7,9 → 10 = 4 ; 10,11 弃票? make 10 → 9? keep tie: 9: 1,2,3 (3.5) ; 10: 4,5,6 (3) + 7 → 4... use 1 abstain
const plan = { 1: 0, 2: 9, 3: 9, 4: 9, 5: 10, 6: 10, 7: 10, 9: 11, 10: 11, 11: 12, 12: 12 };
for (const i of alive) send(i, plan[i] ? { t: 'ballot', target: plan[i] } : { t: 'ballot', target: 0, abstain: true });
await wait();
assert(JSON.stringify(last[2].room.vote.needPk) === '[9,10]', 'tie needs pk: ' + last[2].room.vote.outcome);
send(1, { t: 'vote', kind: 'pk', candidates: [9, 10], seconds: 5 }); await wait();
send(2, { t: 'ballot', target: 9 }); await wait();
await wait(5500);
assert(!last[3].room.vote.open && last[3].room.seats[8].dead === '第2天PK放逐', 'pk closes at deadline: ' + last[3].room.vote.outcome);
assert(last[3].room.votes.length === 4 && last[3].room.votes[3].cast[3] === '弃票', 'history kept');
send(1, { t: 'dead', seat: 5, dead: true }); send(1, { t: 'sheriff', seat: 3 }); await wait();
assert(last[7].room.seats[4].dead === '第2天' && last[7].room.sheriff === 3, 'death + sheriff visible');
send(1, { t: 'reveal', result: '好人阵营' }); await wait();
assert(last[7].room.seats.every((s) => s.role), 'roles revealed at end');
send(1, { t: 'again' }); await wait();
assert(last[3].room.status === 'lobby' && last[3].room.game === 2 && last[3].you.seat === 3, 'next game keeps seats');
send(1, { t: 'owner', seat: 4 }); await wait();
assert(last[4].you.isOwner && !last[1].you.isOwner && last[1].room.seats[3].owner, 'owner handed to seat 4');
send(1, { t: 'deal' }); await wait();
assert(last.err1 === '只有房主可以这样做', 'old owner lost rights');
send(4, { t: 'deal' }); await wait();
assert(last[4].room.status === 'dealt' && last[4].room.seats.every((x) => x.role === null), 'new owner deals, sees no roles');
socks.forEach((w) => w.close());

// 大小狼不见面: 普狼 + 狼鸦之爪 meet; 石像鬼 meets nobody; 隐狼 knows the team but stays hidden.
{
  const b2 = { name: '无目之夜', roles: [
    { name: '普狼', count: 1, camp: '狼' }, { name: '狼鸦之爪', count: 1, camp: '狼' },
    { name: '石像鬼', count: 1, camp: '狼', meet: 'none' }, { name: '隐狼', count: 1, camp: '狼', meet: 'knows' },
    { name: '村民', count: 4, camp: '好' }] };
  const r2 = await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: tok(101), board: b2, hostSeated: true }) });
  const code2 = (await r2.json()).code;
  const L = {}, S = [];
  for (let i = 1; i <= 8; i++) {
    const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code2}/ws?token=${tok(100 + i)}`);
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') L[i] = m; };
    await new Promise((ok) => (ws.onopen = ok)); S.push(ws);
    ws.send(JSON.stringify({ t: 'sit', seat: i, name: 'p' + i }));
  }
  await wait();
  S[0].send(JSON.stringify({ t: 'deal' })); await wait();
  S[0].send(JSON.stringify({ t: 'meet' })); await wait();
  const by = {}; for (let i = 1; i <= 8; i++) by[L[i].you.role.name] = i;
  const seen = (n) => (L[by[n]].you.wolves || []).map((w) => w.seat).sort().join(',');
  const pair = [by['普狼'], by['狼鸦之爪']];
  assert(seen('普狼') === String(by['狼鸦之爪']) && seen('狼鸦之爪') === String(by['普狼']), 'meeting wolves see only each other');
  assert(!L[by['石像鬼']].you.wolves, '石像鬼 sees nobody');
  assert(seen('隐狼') === pair.sort().join(','), '隐狼 knows the team');
  S.forEach((w) => w.close());
}
console.log('OK room', code, counts);
