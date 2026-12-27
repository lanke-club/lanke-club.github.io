// Plays many random games on every board with bots that pick random legal moves, and checks that
// nothing throws, no game gets stuck, every game ends, and no one sees roles they should not.
//   node test/sim.mjs [games-per-board] [board-id]
import * as E from '../src/engine/core.js';
import { BOARDS } from '../src/boards/index.js';

const N = +process.argv[2] || 200;
const only = process.argv[3];
let rng = 12345;
const r = (k) => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng % k; };
const choose = (a) => a[r(a.length)];

function botMove(g, seat, p) {
  const forms = (p.forms || []).filter((f) => !(f.max && (!f.cands || f.cands.length < (f.min ?? 0))));
  if (!forms.length) return null;
  if (!process.env.PAIDAO && (p.key === 'day:paidao' || forms.some((f) => f.id === 'paidao'))) {
    if (p.key === 'day:paidao') return null;
    forms.splice(forms.findIndex((f) => f.id === 'paidao'), 1);
  }
  if (p.key.startsWith('day:') && r(100) > 3) return null; // day skills rarely
  if (p.key === 'withdraw' && r(100) > 15) return null;
  if (p.key === 'speech' && r(100) < 10) return { key: p.key, form: forms.find((f) => f.id === 'extra') ? 'extra' : 'done' };
  if (p.key === 'sign') return { key: 'sign', form: r(2) ? 'on' : 'off' };
  const aimed = forms.filter((x) => x.max);
  const f = aimed.length && r(100) < 75 ? choose(aimed) : choose(forms);
  const k = f.max ? (f.min ?? 0) + r((f.max - (f.min ?? 0)) + 1) : 0;
  const pool = (f.cands || []).slice(), targets = [];
  for (let i = 0; i < k && pool.length; i++) targets.push(pool.splice(r(pool.length), 1)[0]);
  let opts;
  if (f.opts) { const lo = f.optMin ?? 1, hi = f.optMax ?? 1, c = lo + r(hi - lo + 1), pool2 = f.opts.map((o) => o.v); opts = []; for (let i = 0; i < c && pool2.length; i++) opts.push(pool2.splice(r(pool2.length), 1)[0]); }
  return { key: p.key, form: f.id, targets, opts };
}

function leakCheck(g, v, seat) {
  if (g.result) return;
  if (v.pub.roles) throw new Error('roles visible before the end');
  for (const t of v.me.team || []) {
    const knows = g.flags[seat]?.knows || {};
    if (!knows[t.seat]) throw new Error('team list without knowledge');
  }
}

function play(id, seed) {
  const b = BOARDS[id];
  const size = b.players || 12;
  const g = E.create(id, Array.from({ length: size }, (_, i) => 'P' + (i + 1)), { roundMin: 1, jitter: 0 }, seed);
  let now = 1000;
  E.start(g, now);
  for (let step = 0; step < 4000; step++) {
    if (g.result) return g;
    // every seat looks at its prompts; some act
    for (const seat of g.seats) {
      const v = E.view(g, seat);
      leakCheck(g, v, seat);
      for (const p of v.me.prompts || []) {
        if (r(100) < 35) continue;
        const m = botMove(g, seat, p);
        if (!m) continue;
        const err = E.act(g, seat, m, now);
        if (err && !/现在|已经|不能|请选择|只能|不是|无效|没有/.test(err)) throw new Error(`act error "${err}" ${JSON.stringify(m)}`);
        if (g.result) return g;
      }
    }
    E.view(g, 0);
    // pauses at random moments: nothing may move while paused, and timers carry on after
    if (!g.paused && r(300) === 0) { if (E.pause(g, now, '测试暂停', 1)) throw new Error('pause refused'); }
    if (g.paused) {
      if (E.act(g, g.seats[0], { key: 'ballot', form: 'abstain' }, now) !== '游戏已暂停') throw new Error('acted while paused');
      if (E.deadline(g) != null) throw new Error('deadline while paused');
      const before = g.stage.end ?? g.stage.rs;
      now += 60000; E.resume(g, now);
      const after = g.stage.end ?? g.stage.rs;
      if (before != null && after - before !== 60000) throw new Error('timer not shifted');
    }
    const d = E.deadline(g);
    if (d == null) { if (g.result) return g; throw new Error('stuck at ' + JSON.stringify(g.stage).slice(0, 200)); }
    now = Math.max(now + 500, Math.min(d, now + 20000));
    E.tick(g, now);
    if (g.day > 40) { if (b.canStall) { g.result = { winner: '(机器人僵持)' }; return g; } throw new Error('too long'); }
  }
  throw new Error('no end');
}

const ids = only ? [only] : Object.keys(BOARDS);
let bad = 0;
for (const id of ids) {
  const wins = {};
  let fails = 0, first = '';
  for (let i = 0; i < N; i++) {
    try {
      const g = play(id, i * 7919 + 1);
      wins[g.result.winner] = (wins[g.result.winner] || 0) + 1;
      if (process.env.WHY && g.result.why) { const w = g.result.why.replace(/\d+ 号（[^）]*）/g, 'X').slice(0, 20); wins[w] = (wins[w] || 0) + 1; }
    } catch (e) {
      fails++;
      if (!first) first = `seed ${i * 7919 + 1}: ${e.stack.split('\n').slice(0, 4).join(' | ')}`;
    }
  }
  if (fails) bad++;
  console.log(`${fails ? 'FAIL' : 'ok  '} ${id.padEnd(11)} ${BOARDS[id].name.padEnd(14)} ${JSON.stringify(wins)}${fails ? ` ${fails} failed; ${first}` : ''}`);
}
process.exit(bad ? 1 : 0);
