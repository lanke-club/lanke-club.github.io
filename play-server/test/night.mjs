// Automatic nights on 预女猎守 (run against `npm run dev:test`, which shortens the night rounds).
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const ORIGIN = process.env.ORIGIN || 'http://127.0.0.1:4011';
const tok = (i) => `night-token-${i}-` + 'y'.repeat(20);
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
const wait = (ms = 300) => new Promise((ok) => setTimeout(ok, ms));
const board = { name: '预女猎守', roles: [
  { name: '普狼', role: '普通狼人', count: 4, camp: '狼' }, { name: '村民', role: '普通村民', count: 4, camp: '好' },
  { name: '预言家', count: 1, camp: '好' }, { name: '女巫', count: 1, camp: '好' }, { name: '猎人', count: 1, camp: '好' }, { name: '守卫', count: 1, camp: '好' }] };
const { code } = await (await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ token: tok(1), board, hostSeated: true }) })).json();
const L = {}, S = [];
for (let i = 1; i <= 12; i++) {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/rooms/${code}/ws?token=${tok(i)}`);
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') L[i] = m; else L['err' + i] = m.error; };
  await new Promise((ok) => (ws.onopen = ok)); S.push(ws);
  ws.send(JSON.stringify({ t: 'sit', seat: i, name: 'p' + i }));
}
const send = (i, m) => S[i - 1].send(JSON.stringify(m));
await wait();
send(1, { t: 'deal' }); await wait();
assert(L[1].room.auto, 'auto mode for 预女猎守');
const R = {}; for (let i = 1; i <= 12; i++) (R[L[i].you.role.name] = R[L[i].you.role.name] || []).push(i);
const [seer] = R['预言家'], [witch] = R['女巫'], [hunter] = R['猎人'], [guard] = R['守卫'], wolves = R['普狼'], vill = R['村民'];
const owner = 1;
const until = async (f, msg, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) assert(false, 'timeout: ' + msg); await wait(100); } };

// ---- night 1: wolves knife villager A; guard guards A; witch saves A → 同守同救, A dies. Seer checks a wolf.
const A = vill[0];
send(owner, { t: 'night' }); await wait();
assert(L[vill[1]].room.night && !L[vill[1]].you.task, 'villager has nothing to do');
assert(L[wolves[0]].you.task.kind === 'wolf' && L[wolves[0]].you.wolves.length === 3, 'wolves wake together');
assert(!L[witch].you.task, 'witch waits for round 2');
for (const w of wolves.slice(0, 3)) send(w, { t: 'act', kind: 'wolf', target: A });
send(wolves[3], { t: 'act', kind: 'wolf', target: vill[1] }); await wait();
assert(L[wolves[0]].you.task.agreed === null, 'not agreed yet');
send(wolves[3], { t: 'act', kind: 'wolf', target: A });
send(seer, { t: 'act', kind: 'seer', target: wolves[0] });
send(guard, { t: 'act', kind: 'guard', target: A });
await wait();
assert(L[seer].you.task.done.result === '狼人', 'seer sees 狼人 at once');
await until(() => L[witch].you.task && L[witch].you.task.kind === 'witch', 'round 2');
assert(L[witch].you.task.knife === A && L[witch].you.task.canSave, 'witch told the knife');
send(witch, { t: 'act', kind: 'witch', save: true });
await until(() => !L[1].room.night, 'dawn');
assert(L[1].room.phase === '第1天' && L[1].room.held && !L[1].room.seats[A - 1].dead, 'night-1 deaths held for the sheriff vote');
send(owner, { t: 'announce' }); await wait();
assert(L[2].room.seats[A - 1].dead === '第1夜', '同守同救 dies: ' + JSON.stringify(L[2].room.log.slice(-3)));

// ---- day 1: hunter exiled → shoots a wolf
const target = hunter;
send(owner, { t: 'vote', kind: 'exile', seconds: 30 }); await wait();
for (let i = 1; i <= 12; i++) if (!L[1].room.seats[i - 1].dead) send(i, { t: 'ballot', target: i === hunter ? vill[1] : target });
await wait(500);
assert(L[hunter].room.seats[hunter - 1].dead === '第1天放逐' && L[hunter].you.canShoot, 'exiled hunter may shoot');
send(owner, { t: 'night' }); await wait();
assert(L.err1 === '还有人没开枪', 'night waits for the hunter');
send(hunter, { t: 'shoot', target: wolves[1] }); await wait();
assert(L[3].room.seats[wolves[1] - 1].dead === '第1天放逐枪杀' && L[3].room.revealed[hunter] === '猎人', 'shot + hunter revealed');

// ---- night 2: wolves knife the seer; witch (antidote gone) is not told, poisons a wolf; guard can't repeat
send(owner, { t: 'night' }); await wait();
const live = wolves.filter((w) => w !== wolves[1]);
for (const w of live) send(w, { t: 'act', kind: 'wolf', target: seer });
send(guard, { t: 'act', kind: 'guard', target: A }); await wait(); // A is dead → error
send(guard, { t: 'act', kind: 'guard', target: guard }); await wait();
send(seer, { t: 'act', kind: 'seer', target: wolves[2] });
await until(() => L[witch].you.task && L[witch].you.task.kind === 'witch', 'round 2 n2');
assert(L[witch].you.task.knife === undefined && !L[witch].you.task.canSave, 'antidote used → knife hidden');
send(witch, { t: 'act', kind: 'witch', poison: wolves[2] });
await until(() => !L[1].room.night, 'dawn 2');
assert(L[1].room.seats[seer - 1].dead === '第2夜' && L[1].room.seats[wolves[2] - 1].dead === '第2夜', 'seer + poisoned wolf dead');
assert(L[seer].you.checks.length === 2, 'seer keeps check history');

// ---- day 2: a wolf self-destructs; one wolf left cannot
send(live[0] === wolves[2] ? live[1] : live[0], { t: 'boom' }); await wait();
const boomer = live[0] === wolves[2] ? live[1] : live[0];
assert(L[2].room.seats[boomer - 1].dead === '第2天自爆', 'self-destruct');
const last = live.find((w) => w !== boomer && w !== wolves[2]);
send(last, { t: 'boom' }); await wait();
assert(L['err' + last] === '最后一狼不能自爆', 'last wolf cannot boom');
// round with nobody acting still takes MIN, and an empty night (all wolves disagree → 空刀) works
send(owner, { t: 'night' }); await wait();
await until(() => !L[1].room.night, 'dawn 3');
console.log('OK night', code, 'win hint:', JSON.stringify(L[1].room.winHint), L[1].room.log.slice(-4).map((l) => l.text).join(' | '));
S.forEach((w) => w.close());
