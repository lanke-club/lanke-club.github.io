// 复仇女神 vs. 雅典娜：3 复仇女神（埃里倪斯），1 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 雅典娜
// 行动顺序：普狼，埃里倪斯一，埃里倪斯二，埃里倪斯三，预言家，女巫，猎人
// 埃里倪斯互不见面、各自单独「标记」（第二夜起），与普狼的刀、预言家互不影响：
// 第一轮：普狼、三名埃里倪斯、预言家；第二轮：女巫。雅典娜的【审判】在白天发言阶段发动。
import { wolves, seer, witch, solo, F, T, living, seatsOf, setRole, tell, kill, result, knowsAdd, seatList, rand, say, flip, die } from './_lib.js';
const ery = (g) => living(g).filter((x) => g.roles[x] === '埃里倪斯');
const plain = (g) => living(g).filter((x) => g.roles[x] === '普通狼人');
const mark = () => solo({ id: 'erinyes', role: '埃里倪斯', title: '埃里倪斯请睁眼',
  text(g, n) { for (const x of plain(g)) knowsAdd(g, n, x, '普狼'); return `存活的普狼：${seatList(plain(g)) || '无'}`; },
  forms: (g, n) => (g.night >= 2 ? [{ id: 'mark', label: '血仇：标记', danger: true, ...T(living(g).filter((x) => x !== n)) }, { id: 'pass', label: '不标记' }] : [{ id: 'pass', label: '知道了' }]),
  act(g, n, form, [t]) { if (form === 'mark') (g.nd.marks = g.nd.marks || {})[n] = t; result(g, 'erinyes', n, form === 'mark' ? `你标记了 ${t} 号` : '你今晚没有标记'); },
  close(g) {
    const m = Object.values(g.nd.marks || {});
    if (!m.length || !m.every((x) => x === m[0])) return;
    kill(g, m[0], 'kill', '血仇');
    const es = ery(g);
    const x = es[rand(g, es.length)];
    setRole(g, x, '普通狼人');
    for (const y of es) if (y !== x) knowsAdd(g, x, y, '埃里倪斯');
    tell(g, x, `你失去了埃里倪斯的身份牌，变成一名普狼。所有埃里倪斯：${seatList(es.filter((y) => y !== x))}`);
  } });
// ---- 雅典娜【审判】
const athena = (g) => seatsOf(g, '雅典娜')[0];
const trialAct = (g, n) => {
  const st = g.stage, f = F(g, n);
  if (g.roles[n] !== '雅典娜' || f.trialDay === g.day || f.lost === true || (!g.alive[n] && !f.divine)) return null;
  if (!st || st.type !== 'speech' || st.kind !== 'day') return null;
  return { id: 'trial', title: '雅典娜：审判', text: '翻牌召开审判：本轮发言结束后，两名审判对象依次发言，然后你陈词 30 秒，再对他们进行放逐投票',
    forms: [{ id: 'trial', label: '召集两名审判对象', danger: true, ...T(living(g).filter((x) => x !== n), 2, 2) }],
    use(g, n, form, ts) {
      if (form !== 'trial' || ts.length !== 2) return '请选择两名玩家';
      F(g, n).trialDay = g.day;
      flip(g, n);
      say(g, `${n} 号翻牌是雅典娜：「阿提卡人民，请听我的法规！」召开审判，审判对象：${seatList(ts)}`);
      const cur = g.stage;
      const rest = cur.order.slice(cur.idx + 1);
      cur.order = cur.order.slice(0, cur.idx + 1);
      const order = cur.order.concat(rest).filter((x) => ts.includes(x));
      const trial = [{ type: 'speech', kind: 'trial', order: order.length === 2 ? order : ts.slice().sort((a, b) => a - b) }];
      if (g.alive[n]) trial.push({ type: 'speech', kind: 'trial', order: [n], statement: true });
      trial.push({ type: 'vote', kind: 'trial', label: `第 ${g.day} 天审判`, cands: ts });
      const after = rest.length ? [{ type: 'speech', kind: 'day', order: rest }] : [];
      g.queue.unshift(...trial, ...after);
    } };
};
export default {
  name: '复仇女神 vs. 雅典娜',
  deck: { 埃里倪斯: 3, 普通狼人: 1, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 雅典娜: 1 },
  night: () => [[wolves({ note(g, n) { for (const x of ery(g)) knowsAdd(g, n, x, '埃里倪斯'); return `存活的埃里倪斯：${seatList(ery(g)) || '无'}`; } }), mark(), seer()], [witch()]],
  dayActs: (g, n) => [trialAct(g, n)].filter(Boolean),
  speechSecs: (g, n, kind) => (kind === 'trial' && n === athena(g) && g.stage?.statement ? 30 : undefined),
  voteWeight: (g, n, t, st, w) => (st.kind === 'trial' && n === athena(g) ? w + 0.5 : undefined),
  afterTally(g, rec) { if (rec.kind === 'trial' && rec.leaders.length !== 1) rec.cancel = '审判平票，没有人被放逐'; return []; },
  onExile(g, n, rec) {
    if (rec?.kind !== 'trial') return;
    say(g, `${n} 号在审判中被放逐（没有遗言）`);
    die(g, n, { cause: 'exile', exiled: true, quiet: true });
    return 'done';
  },
  setup(g) { for (const n of seatsOf(g, '雅典娜')) F(g, n).deathSkill = 'athena'; },
};
