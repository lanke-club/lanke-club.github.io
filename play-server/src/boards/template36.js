// 帝尊魔皇 - 预女猎天：1 帝尊魔皇，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 九天圣人
// 行动顺序：普狼，帝尊魔皇，九天圣人，预言家，女巫，猎人
// 帝尊魔皇不和狼人见面，单独行动时得知其他狼人号码。两人「保佑」的结果与先后无关
// （同一状态两次 = 死亡，两种状态各一次 = 复原），也不改变别人当夜的选择：
// 第一轮：狼人、帝尊魔皇、九天圣人、预言家；第二轮：女巫。
import { wolves, seer, witch, solo, F, M, T, living, seatsOf, knowsAdd, kill, aim, result, say, seatList } from './_lib.js';
const NAMES = { yang: '纯阳', yin: '至阴' };
const state = (g) => M(g, 'state', {});
function bless(id, role, title) {
  const last = (g, n) => F(g, n).bless?.[g.night - 1] || {};
  return solo({ id, role, title,
    text(g, n) {
      const l = last(g, n), lines = [];
      if (role === '帝尊魔皇') { const o = living(g).filter((x) => x !== n && g.kind[x] === '狼'); for (const x of o) knowsAdd(g, n, x, '狼人'); lines.push(o.length ? `其他存活的狼人：${seatList(o)}` : '其他狼人都已死亡，你和狼人一起刀人'); }
      if (l.t) lines.push(`昨晚你令 ${l.t} 号进入「${NAMES[l.s]}」，今晚不能再选他，也不能再用「${NAMES[l.s]}」`);
      return lines.join('\n');
    },
    forms(g, n) {
      const l = last(g, n), c = living(g).filter((x) => x !== l.t);
      return [...['yang', 'yin'].filter((s) => s !== l.s).map((s) => ({ id: s, label: `保佑：进入「${NAMES[s]}」`, ...T(c) })), { id: 'pass', label: '不保佑' }];
    },
    act(g, n, form, [t]) {
      if (!NAMES[form]) return result(g, id, n, '你今晚没有保佑');
      (F(g, n).bless = F(g, n).bless || {})[g.night] = { t, s: form };
      const r = aim(g, n, t, role);
      if (r) {
        const st = state(g);
        if (st[r]?.night === g.night && st[r].s === form) { delete st[r]; kill(g, r, 'kill', '乾坤', { pierce: true, why: `两次进入「${NAMES[form]}」` }); }
        else if (st[r]?.night === g.night) delete st[r];
        else st[r] = { s: form, night: g.night };
      }
      result(g, id, n, `你令 ${t} 号进入「${NAMES[form]}」`);
    } });
}
export default {
  name: '帝尊魔皇 - 预女猎天',
  deck: { 帝尊魔皇: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 九天圣人: 1 },
  night: () => [[wolves(), bless('emperor', '帝尊魔皇', '帝尊魔皇请睁眼'), bless('sage', '九天圣人', '九天圣人请睁眼'), seer()], [witch()]],
  nightStart(g) { for (const k of Object.keys(state(g))) delete state(g)[k]; },
  shield: (g, t, k) => !k.pierce && state(g)[t]?.s === 'yin',
  redirectDeath(g, n, opts) {
    if (opts.night || g.phase !== 'day' || state(g)[n]?.s !== 'yang') return;
    say(g, `${n} 号处于「纯阳」状态，白天不会死亡`);
    return 'cancel';
  },
  setup(g) { for (const n of seatsOf(g, '帝尊魔皇')) F(g, n).noBoom = true; },
};
