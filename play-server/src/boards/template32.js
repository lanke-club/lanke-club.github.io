// 黑狼王 - 预女猎奇：1 黑狼王，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 奇迹商人
// 行动顺序：普狼和黑狼王，（守卫），预言家，女巫，奇迹商人，幸运儿，猎人，黑狼王
// 交易与狼刀、查验互不影响：第一轮狼人、预言家、奇迹商人；第二轮女巫、幸运儿（当夜即可用，全局一次）。
// 幸运儿的「盾牌」与守卫的守护相同计数：同守同救依然死亡。
import { wolves, seer, witch, solo, F, T, living, others, kill, aim, result, seerSays } from './_lib.js';
const ITEMS = { ball: '预言球', poison: '毒药', shield: '盾牌' };
const merchant = () => solo({ id: 'merchant', role: '奇迹商人', title: '奇迹商人请睁眼',
  text: (g, n) => (F(g, n).tradeUsed ? '【神契】已经用过了' : ''),
  forms: (g, n) => (F(g, n).tradeUsed ? [{ id: 'pass', label: '知道了' }] : [...Object.entries(ITEMS).map(([id, label]) => ({ id, label: `把「${label}」交易给`, ...T(others(g, n)) })), { id: 'pass', label: '不交易' }]),
  act(g, n, form, [t]) {
    if (!ITEMS[form]) return result(g, 'merchant', n, '你今晚没有交易');
    F(g, n).tradeUsed = g.night;
    const r = aim(g, n, t, '奇迹商人', { skill: '神契' });
    if (r && g.camp[r] === '狼') kill(g, n, 'kill', '交易失败', { pierce: true });
    else if (r) F(g, r).lucky = { item: form };
    result(g, 'merchant', n, `你把「${ITEMS[form]}」交易给了 ${t} 号`);
  } });
const lucky = () => solo({ id: 'lucky', title: '幸运儿请睁眼', who: (g) => living(g).filter((n) => F(g, n).lucky && !F(g, n).luckyUsed),
  text: (g, n) => `你是幸运儿，获得了「${ITEMS[F(g, n).lucky.item]}」，可以用一次`,
  forms(g, n) {
    const i = F(g, n).lucky.item;
    const f = i === 'ball' ? { id: 'use', label: '查验', ...T(others(g, n)) } : i === 'poison' ? { id: 'use', label: '毒杀', danger: true, ...T(others(g, n)) } : { id: 'use', label: '守护', ...T(living(g)) };
    return [f, { id: 'pass', label: '今晚不用' }];
  },
  act(g, n, form, [t]) {
    if (form !== 'use') return result(g, 'lucky', n, '你今晚没有用');
    const i = F(g, n).lucky.item;
    F(g, n).luckyUsed = g.night;
    const r = aim(g, n, t, ITEMS[i]);
    if (i === 'ball') return result(g, 'lucky', n, `${t} 号是${r ? seerSays(g, r) : '（没有结果）'}`);
    if (i === 'poison') { kill(g, r, 'poison', '幸运儿'); return result(g, 'lucky', n, `你毒杀了 ${t} 号`); }
    if (r) g.nd.guard[r] = (g.nd.guard[r] || 0) + 1;
    result(g, 'lucky', n, `你守护了 ${t} 号`);
  } });
export default {
  name: '黑狼王 - 预女猎奇',
  deck: { 黑狼王: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 奇迹商人: 1 },
  night: () => [[wolves(), seer(), merchant()], [witch(), lucky()]],
};
