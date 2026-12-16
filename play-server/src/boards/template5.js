// 白狼王 - 预女骑守：1 白狼王，3 普狼；4 村民，1 预言家，1 女巫，1 骑士，1 守卫
// 行动顺序：普狼和白狼王，守卫，预言家，女巫，骑士
// 夜里：第一轮狼人、守卫、预言家；第二轮女巫。骑士只在白天（可以自爆的时机）决斗。
import { wolves, seer, witch, guard, F, T, others, flip, say, die } from './_lib.js';
import { boomWindow, endDayNow, next, speechAdvance } from '../engine/core.js';
export default {
  name: '白狼王 - 预女骑守',
  deck: { 白狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 骑士: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [witch()]],
  dayActs(g, n) {
    if (g.roles[n] !== '骑士' || !g.alive[n] || F(g, n).duelUsed || F(g, n).lost || !boomWindow(g)) return [];
    return [{ id: 'duel', title: '骑士决斗', text: '翻牌并选一名玩家决斗：是狼人则他死亡并进入黑夜，是好人则你死亡', forms: [{ id: 'duel', label: '决斗', danger: true, ...T(others(g, n)) }],
      use(g, n, form, [t]) {
        if (form !== 'duel' || !t || !g.alive[t] || t === n) return '请选择一名存活的玩家';
        F(g, n).duelUsed = true;
        flip(g, n);
        if (g.camp[t] === '狼') {
          say(g, `${n} 号翻牌是骑士，决斗 ${t} 号：${t} 号是狼人，死亡`);
          const follow = [];
          die(g, t, { cause: '决斗', quiet: true, out: follow });
          if (g.result) return next(g);
          endDayNow(g, t, follow);
        } else {
          say(g, `${n} 号翻牌是骑士，决斗 ${t} 号：${t} 号是好人，骑士以死谢罪`);
          const st = g.stage;
          die(g, n, { cause: '决斗', quiet: true });
          if (g.result) return next(g);
          if (st.type === 'speech' && st.cur === n) speechAdvance(g, st);
        }
      } }];
  },
};
