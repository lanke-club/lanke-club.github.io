// 盗梦幽灵 vs. 驱鬼师：1 盗梦幽灵，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 驱鬼师
// 行动顺序：盗梦幽灵，驱鬼师，普狼和盗梦幽灵，预言家，女巫，猎人
// 「盗梦」让被盗梦的玩家当夜实际执行上一夜的行动（他自己不知道），「驱鬼」可以抵消，所以两人（第二夜起）在所有人之前：
// 第一轮：盗梦幽灵、驱鬼师；第二轮：狼人、预言家；第三轮：女巫。
import { wolves, seer, witch, pickStep, F, M, living, kill, aim, result, chose, remember, mark, did } from './_lib.js';
const acts = (g) => M(g, 'acts', {});
const last = (g, n, id) => acts(g)[g.night - 1]?.[n]?.[id];
const rec = (g, n, id, v) => (((acts(g)[g.night] = acts(g)[g.night] || {})[n] = acts(g)[g.night][n] || {})[id] = v);
const stolen = (g, n) => g.nd.steal === n && g.nd.exorcised !== n && g.roles[n] !== '驱鬼师';
function seerStep() {
  const s = seer();
  const act0 = s.act;
  s.act = function (g, n, form, targets) {
    rec(g, n, 'seer', targets[0]);
    if (!stolen(g, n)) return act0.call(this, g, n, form, targets);
    const t = last(g, n, 'seer');
    if (!t) { mark(g, 'seer', n, form); return result(g, 'seer', n, `第 ${g.night} 夜查验：${targets[0]} 号没有结果`); }
    const err = act0.call(this, g, n, form, [t]);
    if (err) return err;
    result(g, 'seer', n, g.nd.res.seer[n].replace(`${t} 号`, `${targets[0]} 号`));
  };
  return s;
}
function witchStep() {
  const s = witch();
  const act0 = s.act;
  s.act = function (g, n, form, targets) {
    if (!stolen(g, n)) return act0.call(this, g, n, form, targets);
    if (did(g, 'witch', n)) return '你已经做出了选择';
    mark(g, 'witch', n, form); // the potion is not used up and nothing happens
    result(g, 'witch', n, form === 'save' ? `你用解药救了 ${g.nd.knife} 号` : form === 'poison' ? `你对 ${targets[0]} 号用了毒药` : '你今晚没有用药');
  };
  return s;
}
function wolfStep() {
  const s = wolves();
  const close0 = s.close;
  s.close = function (g) {
    const p = g.nd.did.wolves || {};
    for (const n of Object.keys(p).map(Number)) {
      rec(g, n, 'wolves', p[n]);
      if (stolen(g, n)) { const l = last(g, n, 'wolves'); p[n] = l && g.alive[l] ? l : 0; }
    }
    return close0.call(this, g);
  };
  return s;
}
export default {
  name: '盗梦幽灵 vs. 驱鬼师',
  deck: { 盗梦幽灵: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 驱鬼师: 1 },
  night: (g) => [g.night >= 2 && [
    pickStep({ id: 'steal', role: '盗梦幽灵', title: '盗梦幽灵请睁眼', label: '盗梦', cands: (g, n) => living(g).filter((x) => !M(g, 'stolen', []).includes(x)), act(g, n, t) { M(g, 'stolen', []).push(t); g.nd.steal = t; } }),
    pickStep({ id: 'exorcise', role: '驱鬼师', title: '驱鬼师请睁眼', label: '驱鬼', notSelf: false,
      cands: (g, n) => living(g).filter((x) => !Object.entries(F(g, n).exo || {}).some(([nt, t]) => t === x && +nt < g.night - 1)),
      key: 'exo',
      act(g, n, t) {
        g.nd.exorcised = t;
        if (chose(g, n, 'exo', g.night - 1) === t) { if (g.camp[t] === '狼') kill(g, t, 'kill', '驱鬼', { pierce: true }); else kill(g, n, 'kill', '驱鬼', { pierce: true }); }
      } })], [wolfStep(), seerStep()], [witchStep()]].filter(Boolean),
  shotAt: (g, shooter, t, st) => (st.night && stolen(g, shooter) ? 'void' : undefined),
};
export { remember, aim };
