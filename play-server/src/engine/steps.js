// Building blocks for night steps. A board puts them into rounds; see night.js.

import { F, R, M, living, livingOf, tell, secret, hook, seatList, canPaidao } from './core.js';
import { mark, did, aim, kill, blocked } from './night.js';

export const T = (cands, max = 1, min = 1) => ({ min, max, cands });
// seats acting as a role tonight: the living ones, plus dead ones called back (祭司), minus those whose
// turn is taken by someone else (猫); F(n).as lets a seat act as another card (狼子)
export function actorsOf(g, key) {
  const sub = g.nd.sub?.[key];
  if (sub) return [sub];
  return g.seats.filter((n) => (g.roles[n] === key && !F(g, n).as || F(g, n).as === key) && (g.alive[n] || F(g, n).actTonight === g.night));
}
export const others = (g, n) => living(g).filter((x) => x !== n);

// show a result to the actor (in the step and in their messages)
export function result(g, id, n, text) {
  ((g.nd.res = g.nd.res || {})[id] = g.nd.res[id] || {})[n] = text;
  tell(g, n, text);
}

// check a submission against the forms on offer
export function check(forms, form, targets, opts = []) {
  const f = forms.find((x) => x.id === form);
  if (!f) return '这个选项现在不可用';
  if (f.opts) {
    const ok = f.opts.map((o) => o.v);
    if (opts.some((o) => !ok.includes(o))) return '无效的选项';
    if (opts.length < (f.optMin ?? 1) || opts.length > (f.optMax ?? 1)) return '请选择选项';
  }
  const min = f.min ?? 0, max = f.max ?? 0;
  if (targets.length < min || targets.length > max) return max === 1 ? '请选择一名玩家' : `请选择 ${min === max ? min : min + '–' + max} 名玩家`;
  if (max && targets.some((t) => !f.cands.includes(t))) return '不能选择这名玩家';
  return '';
}

// One role acting alone (or several seats of it, each for themselves).
// o = {id, role | who(g), title, text?(g, n), forms(g, n), act(g, n, form, targets) → error, enter?, close?, max?}
export function solo(o) {
  return {
    id: o.id, title: o.title, max: o.max, again: o.again,
    actors: o.who || ((g) => actorsOf(g, o.role)),
    enter: o.enter, close: o.close, done: o.done,
    prompt(g, n) {
      const done = did(g, o.id, n);
      const text = [o.text?.(g, n), done ? g.nd.res?.[o.id]?.[n] || '你已做出选择' : ''].filter(Boolean).join('\n');
      return { text, forms: done ? [] : o.forms(g, n) };
    },
    act(g, n, form, targets) {
      const err = check(o.forms(g, n), form, targets, g.opts) || o.act(g, n, form, targets, g.opts);
      if (err) return err;
      if (!did(g, o.id, n)) mark(g, o.id, n, form || true);
    },
  };
}

// A step with nothing to choose: the actor is woken and told something.
export function info(o) {
  return {
    id: o.id, title: o.title, max: o.max,
    actors: o.who || ((g) => actorsOf(g, o.role)),
    enter(g) { for (const n of this.actors(g)) { const t = o.text(g, n); if (t) result(g, o.id, n, t); mark(g, o.id, n, true); } o.enter?.(g); },
    prompt(g, n) { return { text: g.nd.res?.[o.id]?.[n] || '', forms: [] }; },
    act: () => '这一步不需要操作',
  };
}

// ---------------------------------------------------------------- wolves (法典 第三十条)
// Who opens their eyes with the wolves: living wolves that meet (and wolves who blew themselves up today).
export function wolfTeam(g) {
  return g.seats.filter((n) => (g.alive[n] || g.nd.late.includes(n)) && joinsWolves(g, n));
}
export function joinsWolves(g, n) {
  const f = F(g, n), r = R(g, n);
  if (f.noWolfAct) return false;
  if (f.meet) return f.meet === 'meet';
  if (g.kind[n] !== '狼' && !f.wolfTeam) return false;
  if ((r.meet || 'meet') === 'meet') return true;
  if (r.awaken) return !g.seats.some((x) => x !== n && g.alive[x] && g.kind[x] === '狼' && g.camp[x] !== '三' && !R(g, x).awaken);
  return false;
}
// wolves who meet learn each other's numbers (never earlier — 法典 第二十条)
export function meet(g, seats, label = '狼人') {
  for (const a of seats) for (const b of seats) if (a !== b) (F(g, a).knows = F(g, a).knows || {})[b] = F(g, a).knows?.[b] || label;
}
export function knowsAdd(g, n, seat, label) { (F(g, n).knows = F(g, n).knows || {})[seat] = label; }

// 夜间拍刀: only in the main wolves step, with every living wolf awake in it
const paidaoTonight = (g, team, id) => id === 'wolves' && canPaidao(g, team[0]) && living(g).filter((x) => g.camp[x] === '狼').every((x) => team.includes(x));
export const knifeable = (g) => living(g).filter((n) => !R(g, n).leader && !F(g, n).leader);

// 上帝工作事项: 非第三方版型一人报出刀法即可 (the latest pick by any wolf counts);
// 第三方版型所有狼人必须报出相同刀法, else 空刀.
export const thirdBoard = (g) => (g.mem.third ??= g.seats.some((n) => g.camp[n] === '三'));
// o = {id, who(g), cands(g), title, note(g) → text, onKnife(g, t), noMeet}
export function wolves(o = {}) {
  const id = o.id || 'wolves';
  const team = (g) => (o.who ? o.who(g) : wolfTeam(g));
  const stop = (g) => g.nd.noKnife || o.stop?.(g);
  return {
    id, title: o.title || '狼人请睁眼', group: true, max: 'wolf',
    actors: team,
    enter(g) {
      const t = team(g);
      if (!o.noMeet) meet(g, t);
      g.metWolves = true;
      o.enter?.(g, t);
    },
    prompt(g, n) {
      const t = team(g), picks = g.nd.did[id] || {};
      const lines = [];
      const mates = t.filter((x) => x !== n);
      lines.push(mates.length ? `一起睁眼的狼人：${seatList(mates)}` : '你独自睁眼');
      const note = o.note?.(g, n);
      if (note) lines.push(note);
      if (stop(g)) { lines.push(stop(g)); return { text: lines.join('\n'), forms: [] }; }
      for (const x of t) lines.push(`${x} 号：${picks[x] === undefined ? '还没选' : picks[x] ? '刀 ' + picks[x] + ' 号' : '空刀'}`);
      lines.push(thirdBoard(g) ? '第三方版型：所有人选同一个目标才算数，时间到还没统一就是空刀' : '任何一名狼人选定即可，以最后一次选择为准；时间到还没人选就是空刀');
      const cands = o.cands ? o.cands(g) : knifeable(g);
      const forms = [{ id: 'kill', label: '刀', ...T(cands) }, { id: 'none', label: '空刀' }];
      if (paidaoTonight(g, t, id)) forms.push({ id: 'paidao', label: '拍刀（翻牌公开讨论后报出刀法，法典 第四十五条）', danger: true });
      return { text: lines.join('\n'), forms, mine: picks[n] };
    },
    act(g, n, form, targets) {
      if (stop(g)) return stop(g);
      if (form === 'paidao') {
        if (!paidaoTonight(g, team(g), id)) return '现在不能拍刀';
        g.nd.paidao = n;
        return;
      }
      const cands = o.cands ? o.cands(g) : knifeable(g);
      const err = check([{ id: 'kill', ...T(cands) }, { id: 'none' }], form, targets);
      if (err) return err;
      mark(g, id, n, form === 'none' ? 0 : targets[0]);
      (g.nd.wlast = g.nd.wlast || {})[id] = form === 'none' ? 0 : targets[0];
    },
    done(g) {
      if (stop(g)) return true;
      const t = team(g), p = g.nd.did[id] || {};
      if (!t.length) return true;
      return t.every((x) => p[x] !== undefined) && t.every((x) => p[x] === p[t[0]]);
    },
    close(g) {
      const t = team(g), p = g.nd.did[id] || {};
      let k = 0;
      if (t.length && !stop(g) && t.every((x) => p[x] !== undefined && p[x] === p[t[0]])) k = p[t[0]] | 0;
      else if (t.length && !stop(g) && !thirdBoard(g)) k = g.nd.wlast?.[id] | 0; // 一人报出刀法即可
      if (id === 'wolves' || o.main) g.nd.knife = k;
      secret(g, k ? `狼人（${seatList(t)}）刀 ${k} 号` : `狼人（${seatList(t) || '无'}）空刀`);
      if (k) kill(g, aim(g, 0, k, 'wolf', { skill: '刀杀' }), 'knife', 'wolf', { team: id === 'wolves' || o.main });
      o.onKnife?.(g, k);
    },
  };
}

// ---------------------------------------------------------------- classic roles
export function seerSays(g, t) {
  let v = g.camp[t] === '狼' || g.kind[t] === '狼' ? '狼人' : '好人';
  for (const x of hook(g, 'seerSays', t, v)) if (x) v = x;
  return v;
}

export function seer(o = {}) {
  const id = o.id || 'seer';
  return solo({
    id, role: o.role || '预言家', title: o.title || '预言家请睁眼', who: o.who,
    forms: (g, n) => [{ id: 'check', label: '查验', ...T(others(g, n)) }],
    act(g, n, form, [t]) {
      const r = aim(g, n, t, '预言家', { skill: '查验' });
      const v = r ? seerSays(g, r) : null;
      (F(g, n).checks = F(g, n).checks || []).push({ night: g.night, t, v });
      result(g, id, n, v ? `第 ${g.night} 夜查验：${t} 号是${v}` : `第 ${g.night} 夜查验 ${t} 号没有结果`);
      hook(g, 'checked', n, r || t, v);
    },
  });
}

export function witch(o = {}) {
  const id = o.id || 'witch';
  const knife = (g) => g.nd.knife || 0;
  const W = (g, n) => F(g, g.nd.as?.[n] || n); // 猫 acting for the witch uses the witch's potions
  const self = (g, n) => g.nd.as?.[n] || n;
  return solo({
    id, role: o.role || '女巫', title: o.title || '女巫请睁眼', who: o.who,
    text(g, n) {
      const f = W(g, n);
      if (f.antidoteUsed) return '解药已经用过，不再告知刀口' + (f.poisonUsed ? '；毒药也已用过' : '');
      return (knife(g) ? `今晚被刀的是 ${knife(g)} 号` : '今晚没有人被刀') + (f.poisonUsed ? '；毒药已经用过' : '');
    },
    forms(g, n) {
      const f = W(g, n), k = knife(g), fs = [];
      if (!f.antidoteUsed && k && k !== self(g, n)) fs.push({ id: 'save', label: `用解药救 ${k} 号` });
      if (!f.poisonUsed && !o.noPoison?.(g, n)) fs.push({ id: 'poison', label: '用毒药', danger: true, ...T(others(g, n)) });
      fs.push({ id: 'pass', label: '不用药' });
      return fs;
    },
    act(g, n, form, [t]) {
      const f = W(g, n);
      if (form === 'save') {
        f.antidoteUsed = g.night;
        g.nd.save = aim(g, n, knife(g), '女巫', { antidote: true, skill: '解药' });
        result(g, id, n, `你用解药救了 ${knife(g)} 号`);
      } else if (form === 'poison') {
        f.poisonUsed = g.night;
        kill(g, aim(g, n, t, '女巫', { skill: '毒药' }), 'poison', '女巫');
        result(g, id, n, `你对 ${t} 号用了毒药`);
      } else result(g, id, n, '你今晚没有用药');
    },
  });
}

export function guard(o = {}) {
  const id = o.id || 'guard';
  const last = o.last || ((g, n) => F(g, n).guarded?.[g.night - 1] || 0);
  return solo({
    id, role: o.role || '守卫', title: o.title || '守卫请睁眼', who: o.who,
    text: (g, n) => (last(g, n) ? `昨晚你守了 ${last(g, n)} 号，今晚不能再守他` : ''),
    forms: (g, n) => [{ id: 'guard', label: '守护', ...T(living(g).filter((x) => x !== last(g, n) || o.free?.(g))) }, { id: 'none', label: '空守' }],
    act(g, n, form, [t]) {
      const f = F(g, n);
      (f.guarded = f.guarded || {})[g.night] = form === 'guard' ? t : 0;
      (g.mem.guardLog = g.mem.guardLog || {})[g.night] = form === 'guard' ? t : 0;
      if (form === 'guard') {
        const r = aim(g, n, t, '守卫', { skill: '守护' });
        if (r) g.nd.guard[r] = (g.nd.guard[r] || 0) + 1;
        result(g, id, n, `你守护了 ${t} 号`);
      } else result(g, id, n, '你今晚空守');
    },
  });
}

// a god who is only told something at night (猎人的开枪状态 is told at dawn — see roles)
export const nothing = () => null;
export { M };
