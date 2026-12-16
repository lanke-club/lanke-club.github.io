// 动物梦境：3 普狼，1 狼美人；4 羊驼（村民），1 熊，1 子狐，1 河豚，1 白猫
// 行动顺序：子狐，普狼和狼美人，狼美人
// 子狐（第二夜起）的「迷惑」可以让狼人当夜不能刀人、狼美人不能魅惑，所以单独第一轮；第二轮：狼人；第三轮：狼美人。
// 第一夜狼人见面但不能刀人。熊每晚开始时记录。河豚【引爆】在每次放逐投票后的公开窗口里发动。
import { wolves, pickStep, charmStep, charmDeath, F, M, living, seatsOf, die, say, flip, front, arrange } from './_lib.js';
import { bearNight, bearNotice } from './template18.js';
const puffer = (g) => seatsOf(g, '河豚')[0];
const cat = (g) => seatsOf(g, '白猫')[0];
export default {
  name: '动物梦境',
  deck: { 普通狼人: 3, 狼美人: 1, 羊驼: 4, 熊: 1, 子狐: 1, 河豚: 1, 白猫: 1 },
  night: (g) => [[g.night >= 2 && pickStep({ id: 'confuse', role: '子狐', title: '子狐请睁眼', label: '迷惑', once: true,
    act(g, n, t) { if (g.camp[t] === '狼') g.nd.noKnife = '狼人今晚被「迷惑」，不能刀人'; if (g.roles[t] === '狼美人') g.nd.noCharm = true; } })].filter(Boolean),
    [wolves({ stop: (g) => (g.night === 1 ? '第一晚狼人不能刀人' : '') })],
    [charmStep({ who: (g) => (g.nd.noCharm ? [] : seatsOf(g, '狼美人').filter((x) => g.alive[x])) })]].filter((r) => r.length),
  nightStart: bearNight,
  notices: bearNotice,
  onDeath(g, n, opts, follow) {
    if (n === puffer(g) && opts.night && opts.cause === 'knife') { flip(g, n); say(g, `${n} 号翻牌是河豚，狼美人的【魔色】今天失效`); g.mem.deflate = g.day; }
    charmDeath(g, n, opts, follow, () => g.mem.deflate !== g.day);
  },
  redirectDeath(g, n, opts) {
    if (n !== cat(g) || F(g, n).catFlipped || opts.catDue) return;
    F(g, n).catFlipped = true; flip(g, n);
    say(g, `${n} 号翻牌是白猫，将在下一次放逐投票结束后死亡`);
    g.mem.catDue = 'next';
    return 'cancel';
  },
  ballotOK: (g, n, v, st) => !(n === puffer(g) && v === n && (st.kind === 'exile' || st.kind === 'pk')),
  afterTally(g, rec) {
    if (rec.kind !== 'exile' && rec.kind !== 'pk') return [];
    if (g.mem.catDue === 'next') g.mem.catDue = 'now';
    return [{ type: 'window', wid: 'puffer', rec, secs: 10 }];
  },
  dayEnd: () => [{ type: 'call', fn: 'hook', name: 'cat' }],
  calls: { cat(g) { const c = cat(g); if (g.mem.catDue === 'now' && g.alive[c]) { g.mem.catDue = null; say(g, `${c} 号白猫死亡`); die(g, c, { cause: '跳梁', catDue: true, quiet: true }); } } },
  windows: {
    puffer: {
      who: (g, st) => { const p = puffer(g); return p && g.alive[p] && !F(g, p).boomUsed && !F(g, p).lost && Object.values(st.rec.cast).includes(p) ? [p] : []; },
      prompt: (g, n, st) => ({ title: '河豚：引爆', text: `投票给你的玩家：${Object.keys(st.rec.cast).filter((x) => st.rec.cast[x] === n).join('、')} 号`, forms: [{ id: 'boom', label: '翻牌引爆，击杀所有投你的人', danger: true }, { id: 'pass', label: '不引爆' }] }),
      use(g, n, form, t, st) {
        st.closed = true;
        if (form !== 'boom') return;
        F(g, n).boomUsed = true; flip(g, n);
        const vs = Object.keys(st.rec.cast).map(Number).filter((x) => st.rec.cast[x] === n && g.alive[x]);
        say(g, `${n} 号翻牌是河豚，引爆：${vs.join('、')} 号死亡`);
        const follow = [];
        for (const x of vs) die(g, x, { cause: '引爆', quiet: true, out: follow });
        front(g, ...arrange(follow));
      },
    },
  },
};
export { M, living };
