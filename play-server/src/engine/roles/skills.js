// Death skills of special roles (see SKILLS in base.js for the 猎枪).
import { F, living, say, flip, die, front, arrange, seatList } from '../core.js';
import { shoot, gunOK } from './base.js';
import { T } from '../steps.js';

const others = (g, n) => living(g).filter((x) => x !== n);
const mech = shoot('魔枪', { flipCard: false });

export const SKILLS = {
  // 雅典娜【神力】: flip on death; stays on site and may still call trials, but cannot speak or vote; the badge is lost
  athena: {
    prompt: () => ({ title: '神力', text: '翻牌后你不再参与人间事务：可以继续召开审判，但不能发言、陈词、投票；若你是警长，警徽流失', forms: [{ id: 'divine', label: '翻牌' }, { id: 'pass', label: '不翻牌' }] }),
    use(g, n, form) {
      if (form !== 'divine') return;
      flip(g, n);
      F(g, n).divine = true;
      say(g, `${n} 号翻牌是雅典娜，不再参与人间事务` + (g.sheriff === n ? '，警徽流失' : ''));
      if (g.sheriff === n) g.sheriff = null;
    },
  },
  // 机械狼 learned 猎人 → 【魔枪】
  mechgun: { ...mech, ok: (g, n, st) => F(g, n).learned === '猎人' && F(g, n).learnLive && gunOK(g, n, st) },
  // 邪恶商人's 普狼 holding the 狼枪, 狼子 with 【魔枪】
  grantedgun: { ...mech, ok: (g, n, st) => !!F(g, n).hasGun && gunOK(g, n, st) },
  // 猎人 with 【神射】: shoot again after hitting a wolf
  sharpshooter: shoot('猎人开枪', {
    again(g, n, t, follow, st) {
      if (g.camp[t] === '狼' && !st.again) { st.again = true; say(g, `${t} 号是狼人，${n} 号可以再开一枪`); follow.push({ type: 'skill', seats: [n], night: st.night, noSkill: [], again: true }); }
    },
  }),
  // 雪狼【风暴】: dying in the day, may flip — all gods lose all skills for good
  storm: {
    ok: (g, n, st) => !st.night,
    deadText: () => '【风暴】只能在白天死亡时发动',
    prompt: () => ({ title: '风暴', text: '翻牌后所有神立即永久失去所有技能', forms: [{ id: 'storm', label: '翻牌发动风暴', danger: true }, { id: 'pass', label: '不发动' }] }),
    use(g, n, form) {
      if (form !== 'storm') return;
      flip(g, n);
      say(g, `${n} 号翻牌，是雪狼，发动【风暴】：所有神永久失去技能`);
      for (const x of g.seats) if (g.kind[x] === '神') F(g, x).lost = true;
    },
  },
  // 巨人【狂野】: dying in a normal state, may flip — everyone in an abnormal state dies
  wild: {
    ok: (g, n) => !F(g, n).panic && !F(g, n).joy,
    deadText: () => '你处于异常状态，不能发动【狂野】',
    prompt: () => ({ title: '狂野', text: '翻牌后所有处于异常状态的玩家立即死亡', forms: [{ id: 'wild', label: '翻牌发动狂野', danger: true }, { id: 'pass', label: '不发动' }] }),
    use(g, n, form, t, st) {
      if (form !== 'wild') return;
      flip(g, n);
      const victims = living(g).filter((x) => F(g, x).panic || F(g, x).joy);
      say(g, `${n} 号翻牌，是巨人，发动【狂野】${victims.length ? '：' + seatList(victims) + '死亡' : '，没有人处于异常状态'}`);
      const follow = [];
      for (const x of victims) die(g, x, { cause: '狂野', night: st.night, quiet: true, out: follow });
      front(g, ...arrange(follow));
    },
  },
  // 流浪汉【无畏】: flip, and have the card of a living player turned over
  vagrant: {
    prompt: (g, n) => ({ title: '无畏', text: '翻牌后选一名存活的玩家，上帝翻开他的身份牌；若是狼人，他不能自爆', forms: [{ id: 'show', label: '翻开他的牌', ...T(others(g, n)) }, { id: 'pass', label: '不发动' }] }),
    use(g, n, form, [t]) {
      if (form !== 'show') return;
      if (!t || !g.alive[t]) return '请选择一名存活的玩家';
      flip(g, n); flip(g, t);
      say(g, `${n} 号翻牌，是流浪汉，翻开 ${t} 号的牌：${g.shown[t]}`);
      if (g.camp[t] === '狼') F(g, t).noBoom = true;
    },
  },
};
