// 狼兄、狼弟 - 预女猎商：1 狼兄，1 狼弟，2 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 黑市商人（设第二现场）
// 行动顺序：狼兄和狼弟，普狼和狼兄，预言家，女巫，黑市商人，幸运儿，猎人
// 狼兄先和狼弟见面（信息会影响刀人），所以单独一轮；狼弟不和普狼见面。
// 第一轮：狼兄和狼弟；第二轮：狼人、预言家、黑市商人；第三轮：女巫（含【还阳】）、幸运儿、狼弟【双刀】。
// 交易得到的技能都在下一个白天开始后才生效。
import { wolves, seer, witch, solo, info, F, M, T, living, others, seatsOf, setRole, tell, kill, aim, result, meet, knowsAdd, seerSays, reviveStep, reviveDawn, revivedNotice, seatList } from './_lib.js';
import { gunDawn } from '../engine/roles/base.js';
const ITEMS = { ball: '预言球', poison: '毒药', gun: '猎枪' };
const bro = (g, k) => seatsOf(g, k)[0];
const brothers = () => info({ id: 'brothers', title: '狼兄和狼弟请睁眼', who: (g) => (g.night === 1 ? [bro(g, '狼兄'), bro(g, '狼弟')].filter((x) => x && g.alive[x]) : []),
  text(g, n) { const o = n === bro(g, '狼兄') ? bro(g, '狼弟') : bro(g, '狼兄'); knowsAdd(g, n, o, g.roles[o] === '狼兄' ? '狼兄' : '狼弟'); return `你的${g.roles[o]}是 ${o} 号`; } });
const merchant = () => solo({ id: 'merchant', role: '黑市商人', title: '黑市商人请睁眼',
  text: (g, n) => (F(g, n).tradeUsed ? '【神契】已经用过了' : ''),
  forms: (g, n) => (F(g, n).tradeUsed ? [{ id: 'pass', label: '知道了' }] : [...Object.entries(ITEMS).map(([id, label]) => ({ id, label: `把「${label}」交易给`, ...T(others(g, n)) })), { id: 'pass', label: '不交易' }]),
  act(g, n, form, [t]) {
    if (!ITEMS[form]) return result(g, 'merchant', n, '你今晚没有交易');
    F(g, n).tradeUsed = g.night;
    const r = aim(g, n, t, '黑市商人', { skill: '神契' });
    if (!r) return result(g, 'merchant', n, '交易没有生效');
    if (g.camp[r] === '狼') { kill(g, n, 'kill', '交易失败', { pierce: true }); return result(g, 'merchant', n, `你把「${ITEMS[form]}」交易给了 ${t} 号`); }
    F(g, r).lucky = { item: form, from: g.night };
    result(g, 'merchant', n, `你把「${ITEMS[form]}」交易给了 ${t} 号`);
  } });
const live = (g, n) => F(g, n).lucky && F(g, n).lucky.from < g.night;
const lucky = () => solo({ id: 'lucky', title: '幸运儿请睁眼',
  who: (g) => living(g).filter((n) => live(g, n) && F(g, n).lucky.item !== 'gun' && !F(g, n).lightUsed && !F(g, n).luckyPoison),
  text(g, n) { const l = F(g, n).lucky; const seer3 = l.item === 'ball' && g.roles[n] === '预言家'; return `你是幸运儿，获得了「${ITEMS[l.item]}」：${seer3 ? '【神光】可以一次查验三名玩家（限一次）' : l.item === 'ball' ? '【神谕】每晚可以查验一名玩家' : '【神毒】可以毒杀一名玩家（限一次）'}`; },
  forms(g, n) {
    const l = F(g, n).lucky;
    if (l.item === 'ball' && g.roles[n] === '预言家') return [{ id: 'light', label: '查验三名玩家', ...T(others(g, n), 3, 3) }, { id: 'pass', label: '今晚不用' }];
    if (l.item === 'ball') return [{ id: 'check', label: '查验', ...T(others(g, n)) }, { id: 'pass', label: '不查验' }];
    return [{ id: 'poison', label: '毒杀', danger: true, ...T(others(g, n)) }, { id: 'pass', label: '不用' }];
  },
  act(g, n, form, ts) {
    if (form === 'light') { F(g, n).lightUsed = g.night; return result(g, 'lucky', n, ts.map((t) => `${t} 号是${seerSays(g, aim(g, n, t, '神光') || t)}`).join('；')); }
    if (form === 'check') { const r = aim(g, n, ts[0], '神谕'); return result(g, 'lucky', n, `${ts[0]} 号是${r ? seerSays(g, r) : '（没有结果）'}`); }
    if (form === 'poison') { F(g, n).luckyPoison = g.night; kill(g, aim(g, n, ts[0], '神毒'), 'poison', '神毒'); return result(g, 'lucky', n, `你毒杀了 ${ts[0]} 号`); }
    result(g, 'lucky', n, '你今晚没有发动技能');
  } });
const double = () => solo({ id: 'double', title: '狼弟请睁眼', who: (g) => living(g).filter((n) => F(g, n).doubleKnife && !F(g, n).doubleUsed),
  forms: (g, n) => [{ id: 'kill', label: '双刀', danger: true, ...T(living(g)) }, { id: 'pass', label: '今晚不用' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'double', n, '你今晚没有用双刀'); F(g, n).doubleUsed = g.night; kill(g, aim(g, n, t, '双刀'), 'knife', '双刀'); result(g, 'double', n, `你双刀了 ${t} 号`); } });
export default {
  name: '狼兄、狼弟 - 预女猎商', secondScene: true,
  deck: { 狼兄: 1, 狼弟: 1, 普通狼人: 2, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 黑市商人: 1 },
  night: () => [[brothers()], [wolves(), seer({ who: (g) => seatsOf(g, '预言家').filter((n) => g.alive[n] && !(live(g, n) && F(g, n).lucky.item === 'ball')) }), merchant()],
    [witch(), reviveStep({ id: 'revive', title: '女巫请睁眼（还阳）', who: (g) => seatsOf(g, '女巫').filter((n) => g.alive[n] && live(g, n) && F(g, n).lucky.item === 'poison') }), lucky(), double()]],
  seerSays: (g, t, v) => (g.roles[t] === '狼弟' && g.alive[bro(g, '狼兄')] ? '好人' : undefined),
  nightStart(g) {
    const y = bro(g, '狼弟');
    if (!y || !g.alive[y] || g.alive[bro(g, '狼兄')] || F(g, y).doubleKnife) return;
    setRole(g, y, '普通狼人');
    Object.assign(F(g, y), { doubleKnife: true, leader: false });
    tell(g, y, '狼兄已死，你失去【首领】，变成一名普狼，并获得【双刀】（限一次）。今晚起和狼人一起睁眼');
  },
  dayStart(g) {
    for (const n of living(g)) {
      const l = F(g, n).lucky;
      if (!l || l.live) continue;
      l.live = true;
      if (l.item === 'gun') { if (g.roles[n] === '猎人') F(g, n).deathSkill = 'sharpshooter'; else Object.assign(F(g, n), { hasGun: true, deathSkill: 'grantedgun' }); }
    }
  },
  afterDawn(g, deaths) { reviveDawn(g); for (const n of living(g)) if (F(g, n).hasGun) gunDawn(g, n, deaths); },
  notices: revivedNotice,
};
export { meet, M, seatList };
