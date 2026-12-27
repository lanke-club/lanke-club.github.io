// The night (法典 第十二、三十至三十二条).
//
// A board's night(g) gives rounds: [[step, step…], [step…]…]. The steps of one round run at the same
// time; a round starts when the one before it ends. Two actions share a round only when neither can
// change what the other knows, may choose, or does — through skills or through players who meet.
//
// A round ends when every actor is done (after at least cfg.roundMin seconds plus a little random time,
// so its length shows nothing about who is alive) or at its time limit. Dead roles are still "woken":
// their steps simply have no actors.
//
// step = {id, actors(g) → seats, prompt(g, n), act(g, n, form, targets) → error, done?(g), enter?(g),
//         close?(g), max?}   — built with the helpers in steps.js.

import { B, F, hook, say, secret, rand, next, seatList, causeText } from './core.js';
import { ROLES } from './roles.js';

export function startNight(g) {
  g.phase = 'night';
  g.night += 1;
  g.nd = { n: g.night, did: {}, kills: [], k: 0, guard: {}, save: null, immune: {}, noPoison: {}, block: {}, events: [], late: g.lateWolves || [] };
  g.lateWolves = [];
  say(g, `天黑请闭眼（第 ${g.night} 夜）`);
  hook(g, 'nightStart');
  g.stage = { type: 'night', id: ++g.seq, round: 0, rs: g.now, jit: rand(g, g.cfg.jitter + 1) };
  g.queue = [];
  if (!rounds(g).length) return endNight(g);
  enterRound(g);
}

export const rounds = (g) => B(g).night(g).map((r) => r.filter(Boolean)).filter((r) => r.length);
export const current = (g) => rounds(g)[g.stage.round] || [];

function enterRound(g) {
  for (const s of current(g)) s.enter?.(g);
  autoBlocked(g);
}

// actors who cannot act tonight are done at once (they still see why)
function autoBlocked(g) {
  for (const s of current(g)) for (const n of s.actors(g)) if (!s.group && blocked(g, n) && !did(g, s.id, n)) mark(g, s.id, n, 'blocked');
}

export const did = (g, id, n) => g.nd.did[id]?.[n] !== undefined;
export function mark(g, id, n, v) { (g.nd.did[id] = g.nd.did[id] || {})[n] = v; }
export function isDone(g, s) { return s.done ? s.done(g) : s.actors(g).every((n) => did(g, s.id, n)); }

export function deadline(g) {
  const st = g.stage, steps = current(g);
  if (!steps.length) return g.now;
  const max = Math.max(...steps.map((s) => (s.max === 'wolf' ? (g.night === 1 ? g.cfg.wolfFirst ?? g.cfg.wolfMax : g.cfg.wolfMax) : s.max) || g.cfg.roundMax));
  if (steps.every((s) => isDone(g, s))) return st.rs + (g.cfg.roundMin + st.jit) * 1000;
  return st.rs + max * 1000;
}

export function timeUp(g) {
  for (const s of current(g)) s.close?.(g);
  const st = g.stage;
  st.round += 1;
  st.rs = g.now;
  st.jit = rand(g, g.cfg.jitter + 1);
  if (g.result) return next(g);
  if (!g.nd.skip && st.round < rounds(g).length) return enterRound(g);
  endNight(g);
}

function endNight(g) {
  g.stage = { type: 'night', id: ++g.seq, over: true };
  next(g); // → dawn → day
}

export function act(g, n, id, form, targets) {
  const s = current(g).find((x) => x.id === id);
  if (!s) return '这一步已经结束';
  if (!s.actors(g).includes(n)) return '这一步不是你的';
  if (blocked(g, n) && !s.group) return blocked(g, n);
  if (did(g, id, n) && !s.group && !s.again) return '你已经做出了选择';
  return s.act(g, n, form, targets) || undefined;
}

// seats that meet face to face right now (狼人、审判官会议、新娘和新郎…): one list per group step with 2+ people
export function groups(g) {
  if (!g.stage || g.stage.type !== 'night' || g.stage.over) return [];
  return current(g).filter((s) => s.group).map((s) => s.actors(g).filter((n) => g.alive[n] || g.nd.late.includes(n))).filter((a) => a.length >= 2);
}

export function prompts(g, n) {
  if (g.stage.over) return [];
  const out = [];
  for (const s of current(g)) {
    if (!s.actors(g).includes(n)) continue;
    const b = !s.group && blocked(g, n);
    const p = b ? { title: s.title, text: b, forms: [] } : s.prompt(g, n);
    if (!p) continue;
    if (did(g, s.id, n) && !s.group && !s.again) p.forms = [];
    out.push({ key: 'night:' + s.id, title: s.title, ...p });
  }
  return out;
}

// ---------------------------------------------------------------- effects
// can this seat use its skills tonight? → reason text or ''
export function blocked(g, n) {
  if (F(g, n).lost) return F(g, n).lost === true ? '你已经失去了技能' : F(g, n).lost;
  return g.nd.block[n] || '';
}
export function block(g, n, why) { if (!g.nd.block[n]) g.nd.block[n] = why; }

// Aim a skill at t: redirections (魔术师, 幽灵, 巫医, 混沌之魔…) and watchers (恶灵骑士, 黑蝙蝠…) run here.
// Returns the real target, or 0 if the skill came to nothing.
export function aim(g, actor, t, by, opts = {}) {
  if (!t) return 0;
  const ctx = { actor, t, orig: t, by, skill: opts.skill || by, god: opts.god ?? (actor ? g.kind[actor] === '神' : false), wolf: by === 'wolf', antidote: !!opts.antidote, blocked: false };
  hook(g, 'aim', ctx);
  if (!ctx.blocked) hook(g, 'aimed', ctx);
  g.nd.events.push({ actor, by, skill: ctx.skill, t: ctx.t, orig: t, blocked: ctx.blocked });
  g.nd.lastActor = actor;
  if (actor) used(g, actor, ctx.skill);
  return ctx.blocked ? 0 : ctx.t;
}
export function used(g, actor, skill) { (g.nd.used = g.nd.used || {})[actor] = skill; hook(g, 'used', actor, skill); }

// record a lethal effect: kind 'knife' | 'poison' | 'shoot' | 'kill' (击杀 and the like)
export function kill(g, t, kind, by, extra = {}) {
  if (!t) return;
  g.nd.kills.push({ t, kind, by, order: ++g.nd.k, actor: g.nd.lastActor, ...extra });
  secret(g, `${t} 号成为「${kind === 'knife' ? '刀杀' : kind === 'poison' ? '毒杀' : '击杀'}」对象（${causeText(by)}）`);
}

// ---------------------------------------------------------------- dawn
// Who dies tonight, in the order the deaths happen (法典 第四十二条: earlier actions first).
export function resolve(g) {
  const nd = g.nd, out = [];
  const ts = [];
  for (const k of nd.kills.slice().sort((a, b) => a.order - b.order)) if (!ts.includes(k.t)) ts.push(k.t);
  for (const t of ts) {
    if (!g.alive[t] || out.some((d) => d.seat === t)) continue;
    const ks = nd.kills.filter((k) => k.t === t).sort((a, b) => a.order - b.order);
    const knives = ks.filter((k) => k.kind === 'knife');
    let knifeHits = false;
    if (knives.length) {
      const team = knives.some((k) => k.team);
      const p = nd.guard[t] || 0, s = nd.save === t && team ? 1 : 0;
      knifeHits = knives.length === 1 ? (p + s) % 2 === 0 : !(s && p >= 1);
    }
    for (const k of ks) {
      if (k.kind === 'knife' && (!knifeHits || k !== knives[0])) continue;
      if (shielded(g, t, k)) continue;
      out.push({ seat: t, cause: k.kind, by: k.by, actor: k.actor, noSkill: k.noSkill, why: k.why });
      break;
    }
  }
  return out;
}

// does something stop this kill? (immunities, extra lives, 负伤…)
export function shielded(g, t, k) {
  const nd = g.nd;
  if (k.pierce) return false;
  if (nd.immune[t] && nd.immune[t] !== k.by && !(k.noDream && nd.immune[t] === '摄梦人')) return true; // immune[t] = the one source it does not stop (or true)
  if (k.kind === 'poison' && nd.noPoison[t]) return true;
  for (const r of hook(g, 'shield', t, k)) if (r) return true;
  const f = F(g, t);
  if (f.extraLife > 0 && nd.preview) { (nd.previewLost = nd.previewLost || []).push(t); return true; }
  if (f.extraLife > 0) { f.extraLife -= 1; secret(g, `${t} 号失去一条额外的生命`); f.lifeLost = true; return true; }
  return false;
}

// who would die if the night ended now (does not use up extra lives)
export function preview(g) { g.nd.preview = true; g.nd.previewLost = []; const d = resolve(g); g.nd.preview = false; return d; }

export function dawn(g) {
  const nd = g.nd;
  let deaths = resolve(g);
  for (const x of hook(g, 'dawn', deaths)) if (Array.isArray(x)) deaths = x;
  deaths = deaths.filter((d, i, a) => a.findIndex((e) => e.seat === d.seat) === i);
  g.pending = deaths;
  g.nights.push({ n: g.night, deaths, events: nd.events });
  for (const d of deaths) secret(g, `第 ${g.night} 夜 ${d.seat} 号即将死亡（${causeText(d.cause)}）`);
  hook(g, 'afterDawn', deaths);
}

export const roleName = (key) => ROLES[key]?.name || key;
export { seatList };
