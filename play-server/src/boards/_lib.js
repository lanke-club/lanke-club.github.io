// Pieces several boards share.
import { F, R, M, living, tell, say, seatList, rand, die } from '../engine/core.js';
import { mark, did, aim, kill, blocked, block } from '../engine/night.js';
import { solo, result, T, others } from '../engine/steps.js';
export * from '../engine/core.js';
export { mark, did, aim, kill, blocked, block, used, resolve, shielded, preview } from '../engine/night.js';
export * from '../engine/steps.js';

// what this seat chose on a given night under `key` (F(n)[key] = {night: target})
export const chose = (g, n, key, night = g.night) => F(g, n)[key]?.[night] || 0;
export function remember(g, n, key, t) { (F(g, n)[key] = F(g, n)[key] || {})[g.night] = t; }
export const everChose = (g, n, key) => Object.values(F(g, n)[key] || {}).filter(Boolean);

// One target, optional; records it; `notTwice` forbids yesterday's target, `once` makes it a one-time skill.
// o = {id, role, title, label, key, cands(g, n), notTwice, once, notSelf, skip:'不发动', text, act(g, n, t)}
export function pickStep(o) {
  const key = o.key || o.id;
  return solo({
    id: o.id, role: o.role, who: o.who, title: o.title, max: o.max,
    text: (g, n) => [o.text?.(g, n), o.notTwice && chose(g, n, key, g.night - 1) ? `昨晚你选了 ${chose(g, n, key, g.night - 1)} 号，今晚不能再选` : '', o.once && F(g, n)[key + 'Used'] ? '这个技能已经用过了' : ''].filter(Boolean).join('\n'),
    forms(g, n) {
      if (o.once && F(g, n)[key + 'Used']) return [{ id: 'pass', label: '知道了' }];
      let c = o.cands ? o.cands(g, n) : o.notSelf === false ? living(g) : others(g, n);
      if (o.notTwice) c = c.filter((x) => x !== chose(g, n, key, g.night - 1));
      const fs = [{ id: 'pick', label: o.label, danger: o.danger, ...T(c) }];
      if (!o.must) fs.push({ id: 'pass', label: o.skip || '不发动' });
      return fs;
    },
    act(g, n, form, [t]) {
      if (form !== 'pick') { result(g, o.id, n, o.passText || '你今晚没有发动技能'); return; }
      remember(g, n, key, t);
      if (o.once) F(g, n)[key + 'Used'] = g.night;
      const msg = o.act(g, n, t);
      result(g, o.id, n, typeof msg === 'string' ? msg : `你对 ${t} 号发动了「${o.label}」`);
    },
    close(g) { // a must-choose skill picks at random when time runs out
      if (!o.must) return;
      for (const n of this.actors(g)) if (!did(g, o.id, n) && !blocked(g, n)) {
        const c = (o.cands ? o.cands(g, n) : others(g, n)).filter((x) => !o.notTwice || x !== chose(g, n, key, g.night - 1));
        if (!c.length) continue;
        const t = c[rand(g, c.length)];
        remember(g, n, key, t);
        mark(g, o.id, n, 'pick');
        const msg = o.act(g, n, t);
        result(g, o.id, n, `时间到，随机选了 ${t} 号` + (typeof msg === 'string' ? '：' + msg : ''));
      }
    },
  });
}

// 梦魇「恐惧」/ 花蝴蝶「拥抱」: a god cannot use skills tonight; a wolf → the wolves cannot kill tonight.
export function scare(g, t, word) {
  if (g.kind[t] === '狼' || g.camp[t] === '狼' && g.kind[t] !== '民') { g.nd.noKnife = `${t} 号被${word}，狼人今晚不能刀人`; }
  else if (g.kind[t] === '神') block(g, t, `你被${word}了，今晚不能发动技能`);
}

// 和局 (猫, 怪人): two nights and two days in a row with nothing happening
export function peaceDraw(g) {
  const p = M(g, 'peace', { streak: 0 });
  return p.streak >= 4;
}
export function peaceNight(g, deaths) {
  const p = M(g, 'peace', { streak: 0 });
  p.streak = !g.nd.knife && !deaths.length ? p.streak + 1 : 0;
}
export function peaceDay(g) {
  const p = M(g, 'peace', { streak: 0 });
  const exileTied = g.votes.some((v) => v.day === g.day && v.kind === 'pk' && !v.exiled);
  p.streak = g.peaceDay && exileTied && !g.deaths.some((d) => d.phase === 'day' && d.label === `第 ${g.day} 天`) ? p.streak + 1 : 0;
}

// the role's real name (具体身份)
export const identity = (g, t) => R(g, t).name;
export const isWolf = (g, t) => g.camp[t] === '狼';
export const godsAlive = (g) => living(g).filter((n) => g.kind[n] === '神');

// 狼美人【魔色】: charm someone (not the same as last night); when she dies, the charmed one dies too.
export const charmStep = (o = {}) => pickStep({ id: 'charm', role: '狼美人', title: '狼美人请睁眼', label: '魅惑', key: 'charm', notTwice: true, ...o,
  act(g, n, t) { F(g, n).charmed = t; } });
export function charmDeath(g, n, opts, follow, keep = () => true) {
  if (g.roles[n] !== '狼美人') return;
  const c = F(g, n).charmed;
  if (!c || !g.alive[c] || !keep(g, n, c)) return;
  say(g, `${c} 号殉情而死`);
  die(g, c, { cause: '殉情', noSkill: true, quiet: true, night: opts.night, out: follow });
}

// 摄梦人【织梦】: must put someone else to sleepwalk; immune to others' killing skills tonight;
// dies if the dreamer dies tonight or if chosen two nights running; dies without skills.
export const dream = (o = {}) => pickStep({ id: 'dream', role: '摄梦人', title: '摄梦人请睁眼', label: '令其梦游', must: true, key: 'dream', ...o,
  text: (g, n) => (chose(g, n, 'dream', g.night - 1) ? `昨晚梦游的是 ${chose(g, n, 'dream', g.night - 1)} 号，再选他他会死亡` : ''),
  act(g, n, t) {
    const r = aim(g, n, t, '摄梦人', { skill: '织梦' });
    if (!r) return;
    g.nd.dream = r;
    g.nd.immune[r] = '摄梦人';
    if (chose(g, n, 'dream', g.night - 1) === t) kill(g, r, 'kill', '摄梦人', { noSkill: true });
  } });
export function dreamDawn(g, deaths) {
  const d = g.nd.dream;
  if (!d) return;
  const keeper = deaths.find((x) => g.roles[x.seat] === '摄梦人');
  let out = deaths;
  if (keeper && g.alive[d] && !deaths.some((x) => x.seat === d)) out = [...deaths, { seat: d, cause: '梦游', noSkill: true }];
  out = out.map((x) => (x.seat === d ? { ...x, noSkill: true } : x));
  if (out.some((x) => x.seat === d)) F(g, d).gunBad = true;
  return out;
}

// the night a player died in, or 0 if they died in the day (or are alive)
export function diedAtNight(g, n) { const d = g.deaths.find((x) => x.seat === n); return d ? /夜/.test(d.label) : null; }

// 猎魔人【神狩】(from night 2): hunt someone — a wolf dies, otherwise the hunter dies. 【神体】女巫的毒对他无效.
export const demonHunter = (o = {}) => (g) => g.night >= 2 && pickStep({ id: 'hunt', role: '猎魔人', title: '猎魔人请睁眼', label: '狩猎', danger: true, ...o,
  act(g, n, t) {
    const r = aim(g, n, t, '猎魔人');
    if (o.special?.(g, n, r)) return;
    if (g.camp[r] === '狼') kill(g, r, 'kill', '猎魔人'); else kill(g, n, 'kill', '猎魔人', { pierce: true });
  } });
export const hunterPoisonProof = (g, t, k) => k.kind === 'poison' && k.by === '女巫' && g.roles[t] === '猎魔人';
// 【魔体】: exiled as the last wolf → no exile, dies at the end of the next night
export function moTi(g, n, key) {
  if (g.roles[n] !== key || F(g, n).lost) return;
  if (living(g).some((x) => x !== n && g.kind[x] === '狼')) return;
  say(g, `${n} 号是最后一狼，【魔体】使放逐无效，平安日；他将在下一个夜间结束时死亡`);
  g.mem.moti = { seat: n, night: g.night + 1 };
  return 'cancel';
}
export const moTiDawn = (g, deaths) => (g.mem.moti?.night === g.night && g.alive[g.mem.moti.seat] ? [...deaths, { seat: g.mem.moti.seat, cause: '魔体' }] : undefined);
// a god who can revive one dead player from night 2 (阴阳使者【神丹】, 女巫【还阳】)
export const reviveStep = (o) => solo({ id: o.id, who: o.who, role: o.role, title: o.title,
  text: (g, n) => (F(g, n).reviveUsed ? '【神丹】已经用过了' : ''),
  forms: (g, n) => (F(g, n).reviveUsed || g.night < 2 ? [{ id: 'pass', label: '知道了' }] : [{ id: 'revive', label: '复活', min: 1, max: 1, cands: g.seats.filter((x) => !g.alive[x] && !F(g, x).noRevive) }, { id: 'pass', label: '不复活' }]),
  act(g, n, form, [t]) { if (form !== 'revive') return result(g, o.id, n, '你今晚没有复活任何人'); F(g, n).reviveUsed = g.night; g.nd.revive = t; result(g, o.id, n, `你复活了 ${t} 号，夜间结束时他回到场上`); } });
export function reviveDawn(g) {
  const t = g.nd.revive;
  if (!t || g.alive[t]) return;
  g.alive[t] = true; g.ghost[t] = false;
  g.mem.revived = { day: g.night, t };
}
export const revivedNotice = (g, when) => (when === 'afterAnnounce' && g.mem.revived?.day === g.day ? [`${g.mem.revived.t} 号被复活，回到场上`] : undefined);

// A group that must agree on one target (审判官会议, 新娘和新郎): like the wolves' knife but any kind of effect.
// o = {id, title, who(g), cands(g), label, must, act(g, t, team)}
export function groupPick(o) {
  return {
    id: o.id, title: o.title, group: true, max: o.max || 'wolf',
    actors: o.who,
    prompt(g, n) {
      const t = o.who(g), picks = g.nd.did[o.id] || {};
      const lines = [o.note?.(g, n) || '', `一起睁眼：${seatList(t)}`];
      for (const x of t) lines.push(`${x} 号：${picks[x] === undefined ? '还没选' : picks[x] ? '选 ' + picks[x] + ' 号' : '不选'}`);
      lines.push('所有人选同一个目标才算数');
      const fs = [{ id: 'pick', label: o.label, danger: o.danger, ...T(o.cands(g)) }];
      if (!o.must) fs.push({ id: 'none', label: '不选' });
      return { text: lines.filter(Boolean).join('\n'), forms: fs, mine: picks[n] };
    },
    act(g, n, form, targets) {
      const c = o.cands(g);
      if (form === 'pick' && (!targets[0] || !c.includes(targets[0]))) return '不能选择这名玩家';
      if (form !== 'pick' && (o.must || form !== 'none')) return '无效操作';
      mark(g, o.id, n, form === 'none' ? 0 : targets[0]);
    },
    done(g) { const t = o.who(g), p = g.nd.did[o.id] || {}; return !t.length || (t.every((x) => p[x] !== undefined) && t.every((x) => p[x] === p[t[0]])); },
    close(g) {
      const t = o.who(g), p = g.nd.did[o.id] || {};
      if (!t.length) return;
      let k = t.every((x) => p[x] !== undefined && p[x] === p[t[0]]) ? p[t[0]] | 0 : 0;
      if (!k && o.must) { const c = o.cands(g); k = c[rand(g, c.length)] || 0; }
      o.act(g, k, t);
    },
  };
}
// lovers: when one dies the other dies too (殉情, no skills)
export function loversDeath(g, n, opts, follow, pair) {
  if (!pair || !pair.includes(n)) return;
  const o = pair.find((x) => x !== n);
  if (o && g.alive[o]) { say(g, `${o} 号殉情而死`); die(g, o, { cause: '殉情', noSkill: true, quiet: true, night: opts.night, out: follow }); }
}
// count living by camp/kind
export const count = (g, f) => living(g).filter(f).length;

// 公爵【裁决】: after a sheriff/exile vote, move 1–2 votes from the top-voted player to another living player.
// The window appears after every such vote whoever holds the card, so its presence leaks nothing.
export const dukeWindow = (secs = 10) => (g, rec) => (['sheriff', 'exile', 'pk'].includes(rec.kind) ? { type: 'window', wid: 'duke', rec, secs } : null);
export const dukeDef = {
  who: (g, st) => living(g).filter((n) => R(g, n).name === '公爵' && !F(g, n).lost && st.rec.leaders.length && (!g.flipped[n] || true)),
  prompt(g, n, st) {
    const L = st.rec.leaders, c = living(g).filter((x) => !L.includes(x) && st.rec.cands.includes(x));
    const fs = [];
    for (const l of L) for (const k of [1, 2]) if ((st.rec.tally[l] || 0) >= k) fs.push({ id: `${l}:${k}`, label: `把 ${l} 号的 ${k} 票转给`, min: 1, max: 1, cands: c });
    if (!fs.length) return null;
    fs.push({ id: 'pass', label: '不裁决' });
    return { title: '公爵', text: g.flipped[n] ? '你可以再次「转移」投票' : '翻牌并「转移」投票（发动后之后每次投票都可以转移）', forms: fs };
  },
  use(g, n, form, [t], st) {
    if (form === 'pass') { st.closed = true; return; }
    const [l, k] = form.split(':').map(Number);
    if (!st.rec.leaders.includes(l) || !t || !st.rec.cands.includes(t) || st.rec.leaders.includes(t) || (st.rec.tally[l] || 0) < k) return '无效操作';
    g.flipped[n] = g.shown[n];
    st.rec.tally[l] -= k; st.rec.tally[t] = (st.rec.tally[t] || 0) + k;
    if (!st.rec.tally[l]) delete st.rec.tally[l];
    st.rec.override = leadersOfTally(st.rec.tally);
    st.rec.leaders = st.rec.override;
    say(g, `${n} 号翻牌是公爵，把 ${l} 号的 ${k} 票转给 ${t} 号。重新计票：` + Object.entries(st.rec.tally).sort((a, b) => b[1] - a[1]).map(([x, v]) => `${x} 号 ${v} 票`).join('，'));
    st.closed = true;
  },
};
function leadersOfTally(tally) { const top = Math.max(0, ...Object.values(tally)); return top > 0 ? Object.keys(tally).filter((x) => tally[x] === top).map(Number).sort((a, b) => a - b) : []; }
