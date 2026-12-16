// 虎 vs. 预女猎龙：1 虎；3 普狼；4 村民，1 熊；1 女巫，1 猎人，1 龙
// 行动顺序：虎，普狼，女巫，熊，猎人，龙
// 虎不和狼人见面。第一轮：虎（重伤 / 猎杀）；第二轮：狼人；第三轮：若虎被狼人刀，虎得知刀他的狼并可以改刀其中一人；
// 第四轮：女巫（看到最终刀口）。熊在夜间开始时记录，白天公布是否咆哮。龙的【神龙】是白天发言时的公开许愿。
import { wolves, witch, solo, F, M, T, living, seatsOf, knowsAdd, tell, kill, aim, result, say, die, front, arrange, next, neighbours, seatList, wolfTeam } from './_lib.js';
import { bearNight, bearNotice } from './template18.js';
const tiger = (g) => seatsOf(g, '虎')[0];
const beast = () => solo({ id: 'beast', role: '虎', title: '虎请睁眼',
  text: (g) => { const w = living(g).filter((x) => F(g, x).wounded); return w.length ? `被你重伤过的存活玩家：${seatList(w)}` : ''; },
  forms(g, n) {
    const w = living(g).filter((x) => F(g, x).wounded);
    return [{ id: 'wound', label: '重伤', ...T(living(g).filter((x) => x !== n && !F(g, x).wounded)) }, ...(w.length ? [{ id: 'hunt', label: '猎杀被重伤的玩家', danger: true, ...T(w, w.length, 1) }] : []), { id: 'pass', label: '不发动' }];
  },
  act(g, n, form, ts) {
    if (form === 'wound') {
      g.nd.beast = true;
      const r = aim(g, n, ts[0], '虎');
      if (r) { F(g, r).wounded = true; tell(g, r, '你被虎「重伤」了'); if (g.kind[r] === '狼' && g.camp[r] === '狼') { knowsAdd(g, r, n, '虎'); tell(g, r, `虎是 ${n} 号`); } }
      return result(g, 'beast', n, `你重伤了 ${ts[0]} 号`);
    }
    if (form === 'hunt') { g.nd.beast = true; for (const t of ts) kill(g, aim(g, n, t, '虎'), 'kill', '虎'); return result(g, 'beast', n, `你猎杀了 ${seatList(ts)}`); }
    result(g, 'beast', n, '你今晚没有发动兽王');
  } });
const react = () => solo({ id: 'tigerReact', title: '虎请睁眼', who: (g) => (g.nd.knife && g.nd.knife === tiger(g) && !wolfTeam(g).includes(tiger(g)) ? [tiger(g)] : []),
  text: (g) => `你被狼人刀了，刀你的狼人：${seatList(g.nd.knifers || [])}。你可以选其中一人代替你成为今晚的刀口`,
  forms: (g) => [{ id: 'swap', label: '改刀', ...T((g.nd.knifers || []).filter((x) => g.alive[x])) }, { id: 'pass', label: '不改' }],
  act(g, n, form, [t]) {
    if (form !== 'swap') return result(g, 'tigerReact', n, '你没有改刀');
    for (const k of g.nd.kills) if (k.t === n && k.kind === 'knife' && k.team) k.t = t;
    g.nd.knife = t;
    for (const x of g.nd.knifers || []) knowsAdd(g, n, x, '狼人');
    result(g, 'tigerReact', n, `你让 ${t} 号成为今晚的刀口`);
  } });
// ---- 龙【神龙】
const dragon = (g) => seatsOf(g, '龙')[0];
const wish = (g, n) => {
  const st = g.stage;
  if (!st || st.type !== 'speech' || st.kind !== 'day' || g.mem.wishDone || g.mem.wishing || n === dragon(g) || !g.alive[n]) return null;
  const nb = neighbours(g, n).filter((x) => g.alive[x]);
  const max = Math.min(g.day, 1 + nb.length);
  return { id: 'wish', title: '向神龙许愿', text: `可以复活（选已死亡的）或击杀（选存活的）至多 ${max} 人；共同许愿的人数（含你）必须等于目标人数`,
    forms: [{ id: 'wish', label: '许愿', danger: true, min: 1, max, cands: g.seats.filter((x) => x !== n), opts: nb.map((x) => ({ v: String(x), label: `${x} 号共同许愿` })), optMin: 0, optMax: nb.length }],
    use(g, n, form, ts) {
      const co = (g.opts || []).map(Number);
      if (form !== 'wish' || ts.length !== co.length + 1) return '共同许愿的人数（含你）和目标人数不一致，不能许愿';
      const rev = ts.filter((x) => !g.alive[x]), kil = ts.filter((x) => g.alive[x]);
      g.mem.wishing = { by: n, wishers: [n, ...co], rev, kil };
      say(g, `${n} 号向神龙许愿：${rev.length ? '复活 ' + seatList(rev) : ''}${rev.length && kil.length ? '，' : ''}${kil.length ? '击杀 ' + seatList(kil) : ''}；共同许愿：${seatList([n, ...co])}`);
      const cur = g.stage;
      front(g, { type: 'window', wid: 'dragon', secs: 10, label: '神龙请回应（10 秒）' }, { type: 'speech', kind: cur.kind, order: cur.order.slice(Math.max(0, cur.idx)) });
      next(g);
    } };
};
const dragonDef = {
  who: (g) => { const d = dragon(g), w = g.mem.wishing; return d && g.alive[d] && !F(g, d).lost && w && !w.wishers.includes(d) ? [d] : []; },
  prompt: () => ({ title: '神龙', text: '有人向你许愿', forms: [{ id: 'grant', label: '回应愿望' }] }),
  use(g, n, form, t, st) {
    const w = g.mem.wishing;
    g.mem.wishing = null; st.closed = true;
    if (w.wishers.some((x) => g.camp[x] !== '好')) { F(g, n).lost = '许愿的玩家中有狼人，你失去了技能'; say(g, '神龙回应了，但愿望没有实现'); return; }
    g.mem.wishDone = true;
    say(g, '神龙回应了，愿望实现');
    for (const x of w.rev) { g.alive[x] = true; g.ghost[x] = false; say(g, `${x} 号复活`); }
    const follow = [];
    for (const x of w.kil) die(g, x, { cause: '神龙', out: follow });
    front(g, ...arrange(follow));
  },
  timeout(g) { const w = g.mem.wishing; if (!w) return; g.mem.wishing = null; say(g, `神龙没有回应，${w.by} 号死亡`); die(g, w.by, { cause: '许愿' }); },
};
export default {
  name: '虎 vs. 预女猎龙',
  deck: { 虎: 1, 普通狼人: 3, 普通村民: 4, 熊: 1, 女巫: 1, 猎人: 1, 龙: 1 },
  night: () => [[beast()], [wolves({ stop: (g) => (g.nd.beast && wolfTeam(g).length === 1 && wolfTeam(g)[0] === tiger(g) ? '你今晚已经使用了兽王，不能刀人' : ''), onKnife(g) { g.nd.knifers = wolfTeam(g).filter((x) => x !== tiger(g)); } })], [react()], [witch()]],
  nightStart: bearNight,
  notices: bearNotice,
  dayActs: (g, n) => [wish(g, n)].filter(Boolean),
  windows: { dragon: dragonDef },
};
