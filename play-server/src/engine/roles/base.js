// Classic roles and the shared skills (猎枪, 狼枪, 自爆).

import { F, R, B, living, lastWolf, boomWindow, doBoom, concede, die, flip, say, tell, seatList, wolvesAlive, front, arrange, hook } from '../core.js';
import { blocked } from '../night.js';
import { T } from '../steps.js';

// ---------------------------------------------------------------- 自爆 (法典 第三十七条)
// opts.take: 白狼王 may take one living player with him. opts.any: may blow up even as the last wolf.
export function boomAct(g, n, opts = {}) {
  if (!boomWindow(g) || !g.alive[n] || F(g, n).noBoom || F(g, n).lost === true && !opts.keep) return null;
  const forms = [{ id: 'boom', label: opts.take ? '自爆（可以不带人）' : '自爆', danger: true, min: 0, max: opts.take ? 1 : 0, cands: opts.take ? living(g).filter((x) => x !== n) : [] }];
  return {
    id: 'boom', title: '自爆', text: (opts.take ? '自爆时可以选一名玩家立即带走。' : '') + (opts.any ? '' : '若你已是最后一名狼人，自爆视为交牌，好人立即获胜。'), forms,
    use(g, n, form, targets) {
      if (form !== 'boom') return '无效操作';
      if (targets.length && !forms[0].cands.includes(targets[0])) return '不能选择这名玩家';
      if (!opts.any && !F(g, n).boomAny && lastWolf(g, n)) return concede(g, n);
      doBoom(g, n, (follow) => {
        if (opts.take && targets[0]) { say(g, `${n} 号带走了 ${targets[0]} 号`); die(g, targets[0], { cause: R(g, n).name, actor: n, by: R(g, n).name, out: follow, quiet: true }); }
        opts.after?.(g, n, follow);
      });
    },
  };
}

// ---------------------------------------------------------------- guns (法典 第二十四条, 猎人 注)
// F(n).gun: the 开枪状态 told at dawn ('正常' | '中毒' | '异常'); a night death needs '正常'.
export function gunOK(g, n, st) {
  if (F(g, n).gunBan) return false;
  if (st.night && F(g, n).nightGunBan) return false;
  if (st.night) return (F(g, n).gun || '正常') === '正常';
  return true;
}
const noFlip = (g) => !!B(g).hideGun || g.seats.some((x) => R(g, x).hideGun);
export function shoot(name, { flipCard = true, again } = {}) {
  return {
    ok: (g, n, st) => gunOK(g, n, st),
    deadText: (g, n, st) => `你的开枪状态是「${F(g, n).gunBan || F(g, n).gun || '异常'}」，不能开枪`,
    prompt: (g, n) => ({ title: name, text: '你可以带走一名存活的玩家，也可以不开枪（不开枪不会公布）', forms: [{ id: 'shoot', label: '开枪', danger: true, ...T(living(g).filter((x) => x !== n)) }, { id: 'pass', label: '不开枪' }] }),
    use(g, n, form, [t], st) {
      if (form === 'pass') return;
      if (form !== 'shoot' || !t || !g.alive[t] || t === n) return '请选择一名存活的玩家';
      if (flipCard && !noFlip(g)) { flip(g, n); say(g, `${n} 号翻牌，是${g.shown[n]}，开枪带走 ${t} 号`); }
      else say(g, `${n} 号开枪带走 ${t} 号`);
      const lw = st.night && g.night === 1;
      const follow = [];
      let hit = true;
      for (const r of hook(g, 'shotAt', n, t, st)) if (r === 'void') hit = false;
      if (F(g, n).shotVoid) { hit = false; F(g, n).shotVoid = false; }
      if (hit) die(g, t, { cause: 'shoot', actor: n, by: R(g, n).name, night: st.night, lastWords: lw, quiet: true, out: follow });
      else say(g, `${t} 号没有死亡`);
      if (hit) again?.(g, n, t, follow, st);
      front(g, ...arrange(follow));
    },
  };
}

// ---------------------------------------------------------------- roles
export const gunDawn = (g, n, deaths) => {
  if (!g.alive[n]) return;
  const d = deaths.find((x) => x.seat === n);
  let s = '正常';
  if (d && d.cause === 'poison') s = '中毒';
  else if (blocked(g, n) || F(g, n).gunBad) s = '异常';
  F(g, n).gun = d ? s : '正常';
  if (F(g, n).gunBad) F(g, n).gunBad = false;
  tell(g, n, `第 ${g.night} 夜你的开枪状态：${s}`);
};

export default {
  普通狼人: { name: '普通狼人', camp: '狼', kind: '狼', dayActs: (g, n) => [boomAct(g, n)] },
  普通村民: { name: '普通村民', camp: '好', kind: '民' },
  预言家: { name: '预言家', camp: '好', kind: '神' },
  女巫: { name: '女巫', camp: '好', kind: '神' },
  守卫: { name: '守卫', camp: '好', kind: '神' },
  猎人: { name: '猎人', camp: '好', kind: '神', deathSkill: 'hunter', afterDawn: gunDawn },
  白痴: {
    name: '白痴', camp: '好', kind: '神',
    // 【神识】被放逐则翻牌，死亡，可以发表遗言；之后留在场上发言，但不能投票、不能当警长
    onExile(g, n, x, rec) {
      if (x !== n || F(g, n).lost) return;
      flip(g, n);
      say(g, `${n} 号被放逐，翻牌是白痴，留在场上继续发言，但不能投票`);
      Object.assign(F(g, n), { noVote: true, noSheriff: true });
      g.ghost[n] = true;
      die(g, n, { cause: 'exile', exiled: true, lastWords: true, quiet: true });
      return 'done';
    },
  },
  白狼王: { name: '白狼王', camp: '狼', kind: '狼', dayActs: (g, n) => [boomAct(g, n, { take: true })] },
  黑狼王: { name: '黑狼王', camp: '狼', kind: '狼', deathSkill: 'wolfgun', hideGun: true, afterDawn: gunDawn },
};

export const SKILLS = {
  hunter: shoot('猎人开枪'),
  wolfgun: shoot('狼枪', { flipCard: false }),
};
export { wolvesAlive, seatList, B };
