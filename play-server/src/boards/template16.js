// 机械狼 - 通女猎守：1 机械狼，3 普狼；4 村民，1 通灵师，1 女巫，1 猎人，1 守卫
// 行动顺序：机械狼，普狼，守卫，通灵师，女巫，猎人，机械狼
// 机械狼不和狼人见面；它学来的技能（魔眼、魔水、魔盾、双刀）都在天亮结算，不改变别人当夜的选择。
// 第一轮：机械狼、狼人、守卫、通灵师；第二轮：女巫。机械狼的「开枪状态」天亮时告知。
import { wolves, witch, guard, solo, pickStep, F, T, others, living, aim, kill, result, identity, seatsOf, chose, remember, tell } from './_lib.js';
const LEARN = { 通灵师: '魔眼', 女巫: '魔水', 猎人: '魔枪', 守卫: '魔盾', 普通狼人: '双刀' };
const awake = (g, n) => !g.seats.some((x) => x !== n && g.alive[x] && g.kind[x] === '狼');
const mech = () => solo({ id: 'mech', role: '机械狼', title: '机械狼请睁眼',
  text(g, n) {
    const f = F(g, n);
    if (!f.learnUsed) return '你可以「学习」一名玩家的技能（全局一次）';
    return `你学习了 ${f.learnT} 号（${f.learned}）` + (LEARN[f.learned] ? `，获得【${LEARN[f.learned]}】` : '，没有获得技能') + (f.learnLive ? '' : '，明天白天起生效');
  },
  forms(g, n) {
    const f = F(g, n), fs = [];
    if (!f.learnUsed) fs.push({ id: 'learn', label: '学习', ...T(others(g, n)) });
    else if (f.learnLive) {
      if (f.learned === '通灵师') fs.push({ id: 'eye', label: '查验具体身份', ...T(others(g, n)) });
      if (f.learned === '女巫' && !f.mechPoison) fs.push({ id: 'poison', label: '毒杀', danger: true, ...T(others(g, n)) });
      if (f.learned === '守卫') fs.push({ id: 'shield', label: '守护', ...T(living(g).filter((x) => x !== chose(g, n, 'shield', g.night - 1))) });
      if (f.learned === '普通狼人' && awake(g, n) && !f.double) fs.push({ id: 'double', label: '双刀', danger: true, ...T(living(g)) });
    }
    fs.push({ id: 'pass', label: '不发动' });
    return fs;
  },
  act(g, n, form, [t]) {
    const f = F(g, n);
    if (form === 'learn') { Object.assign(f, { learnUsed: g.night, learnT: t, learned: g.roles[t] }); return result(g, 'mech', n, `你学习了 ${t} 号` + (LEARN[g.roles[t]] ? `，获得【${LEARN[g.roles[t]]}】，明天白天起生效` : '，没有获得任何技能')); }
    if (form === 'eye') return result(g, 'mech', n, `${t} 号是${identity(g, aim(g, n, t, '机械狼'))}`);
    if (form === 'poison') { f.mechPoison = g.night; kill(g, aim(g, n, t, '机械狼'), 'poison', '机械狼'); return result(g, 'mech', n, `你毒杀了 ${t} 号`); }
    if (form === 'shield') { remember(g, n, 'shield', t); const r = aim(g, n, t, '机械狼'); g.nd.noPoison[r] = true; g.nd.mechShield = r; return result(g, 'mech', n, `你守护了 ${t} 号`); }
    if (form === 'double') { f.double = g.night; kill(g, aim(g, n, t, '机械狼'), 'knife', '机械狼'); return result(g, 'mech', n, `你双刀了 ${t} 号`); }
    result(g, 'mech', n, '你今晚没有发动技能');
  } });
const psychicSays = (g, t) => {
  if (g.roles[t] === '机械狼') return F(g, t).learnUsed ? R2(g, F(g, t).learned) : '机械狼';
  return identity(g, t);
};
const R2 = (g, key) => ({ 普通狼人: '普通狼人', 普通村民: '普通村民' }[key] || key);
export default {
  name: '机械狼 - 通女猎守',
  deck: { 机械狼: 1, 普通狼人: 3, 普通村民: 4, 通灵师: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[mech(), wolves(), guard(), pickStep({ id: 'psychic', role: '通灵师', title: '通灵师请睁眼', label: '查验', act: (g, n, t) => `${t} 号是${psychicSays(g, aim(g, n, t, '通灵师'))}` })], [witch()]],
  dayStart(g) { for (const n of seatsOf(g, '机械狼')) if (F(g, n).learnUsed) F(g, n).learnLive = true; },
  afterDawn(g, deaths) {
    for (const n of seatsOf(g, '机械狼')) {
      if (!g.alive[n] || F(g, n).learned !== '猎人' || !F(g, n).learnLive) continue;
      const d = deaths.find((x) => x.seat === n);
      F(g, n).gun = d && d.cause === 'poison' ? '中毒' : '正常';
      tell(g, n, `第 ${g.night} 夜你的开枪状态：${F(g, n).gun}`);
    }
  },
  shotAt: (g, shooter, t, st) => (st.night && g.nd.mechShield === t ? 'void' : undefined),
};
