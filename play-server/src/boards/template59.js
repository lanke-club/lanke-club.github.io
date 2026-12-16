// 狼父、狼子 - 预女猎教：1 狼父，1 狼子，2 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 教父（只能线上进行）
// 行动顺序：狼父，普狼和狼父，教父，预言家，女巫，猎人
// 狼子开局拿到一张预言家/女巫/猎人牌并以为自己是这个神（场上会有两张同名牌），不和狼人见面。
// 第一轮：狼父（得知狼子号码；狼父死后的下一夜，这一轮唤醒狼子告知身份，狼子之后在这一轮用魔眼/魔水）；
// 第二轮：狼人、教父；第三轮：预言家们、女巫们。
import { wolves, seer, witch, solo, info, F, T, living, others, seatsOf, setRole, tell, kill, aim, result, knowsAdd, identity, tuBian, shuffle, rand } from './_lib.js';
const GODS = ['预言家', '女巫', '猎人'];
const son = (g) => g.seats.find((n) => F(g, n).isSon);
const father = (g) => seatsOf(g, '狼父')[0];
function awaken(g, n, why) {
  if (F(g, n).sonKnows) return;
  const was = g.roles[n], f = F(g, n);
  const gift = was === '预言家' ? 'eye' : was === '女巫' && !f.poisonUsed ? 'poison' : was === '猎人' ? 'gun' : null;
  const checks = (f.checks || []).map((c) => `${c.t} 号是${identity(g, c.t)}`);
  setRole(g, n, '狼子');
  Object.assign(F(g, n), { sonKnows: true, gift, showAs: null, meet: 'none', deathSkill: gift === 'gun' ? 'wolfgun' : null, noBoom: true });
  knowsAdd(g, n, father(g), '狼父');
  tell(g, n, `${why}你是狼子（狼人阵营），失去先前神的技能` + (gift === 'eye' ? '，获得【魔眼】。你查验过的玩家：' + (checks.join('；') || '无') : gift === 'poison' ? '，获得【魔水】（限一次）' : gift === 'gun' ? '，获得【魔枪】' : ''));
}
const fatherStep = () => info({ id: 'father', role: '狼父', title: '狼父请睁眼', text(g, n) { const s = son(g); knowsAdd(g, n, s, '狼子'); return `狼子是 ${s} 号`; } });
const sonStep = () => solo({ id: 'son', title: '狼子请睁眼', who: (g) => [son(g)].filter((n) => n && g.alive[n] && F(g, n).sonKnows && !F(g, n).lost),
  text: (g, n) => (F(g, n).gift === 'gun' ? `你的开枪状态：${F(g, n).gun || '正常'}` : ''),
  forms(g, n) {
    const f = F(g, n);
    if (f.gift === 'eye') return [{ id: 'eye', label: '魔眼：查验具体身份', ...T(others(g, n)) }, { id: 'pass', label: '不查验' }];
    if (f.gift === 'poison' && !f.sonPoison) return [{ id: 'poison', label: '魔水：毒杀', danger: true, ...T(others(g, n)) }, { id: 'pass', label: '不用' }];
    return [{ id: 'pass', label: '知道了' }];
  },
  act(g, n, form, [t]) {
    if (form === 'eye') return result(g, 'son', n, `${t} 号是${identity(g, aim(g, n, t, '魔眼'))}`);
    if (form === 'poison') { F(g, n).sonPoison = g.night; kill(g, aim(g, n, t, '魔水'), 'poison', '魔水'); return result(g, 'son', n, `你毒杀了 ${t} 号`); }
    result(g, 'son', n, '你今晚没有发动技能');
  } });
const godfather = () => solo({ id: 'godfather', role: '教父', title: '教父请睁眼',
  text: (g, n) => [F(g, n).saveUsed ? '「拯救」已经用过了' : '', F(g, n).whipUsed ? '「惩戒」已经用过了' : ''].filter(Boolean).join('\n'),
  forms: (g, n) => [...(F(g, n).saveUsed ? [] : [{ id: 'save', label: '拯救', ...T(others(g, n)) }]), ...(F(g, n).whipUsed ? [] : [{ id: 'whip', label: '惩戒', danger: true, ...T(others(g, n)) }]), { id: 'pass', label: '不发动' }],
  act(g, n, form, [t]) {
    if (form === 'save') {
      F(g, n).saveUsed = g.night;
      const r = aim(g, n, t, '教父');
      if (r && g.camp[r] === '狼' && !g.alive[father(g)]) { F(g, r).savedNight = g.night; g.camp[r] = '好'; tell(g, r, '你被教父「拯救」，今晚到下一夜开始前属于好人阵营'); }
      return result(g, 'godfather', n, `你拯救了 ${t} 号`);
    }
    if (form === 'whip') {
      F(g, n).whipUsed = g.night;
      const r = aim(g, n, t, '教父');
      if (r && g.roles[r] !== '狼父') { F(g, r).lost = '你被教父「惩戒」，失去所有技能'; g.kind[r] = '无'; }
      return result(g, 'godfather', n, `你惩戒了 ${t} 号`);
    }
    result(g, 'godfather', n, '你今晚没有发动技能');
  } });
export default {
  name: '狼父、狼子 - 预女猎教', hideGun: true,
  deck: { 狼父: 1, 狼子: 1, 普通狼人: 2, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 教父: 1 },
  deal(g) {
    const d = shuffle(g, ['狼父', '狼子', '普通狼人', '普通狼人', ...Array(4).fill('普通村民'), '预言家', '女巫', '猎人', '教父']);
    return d.map((c) => (c === '狼子' ? { key: GODS[rand(g, 3)], camp: '狼', kind: '狼', son: true } : c));
  },
  setup(g) {
    for (const n of g.seats) if (g.camp[n] === '狼' && GODS.includes(g.roles[n])) Object.assign(F(g, n), { isSon: true, meet: 'none', showAs: { camp: '好', kind: '神' } });
  },
  night: () => [[fatherStep(), sonStep()], [wolves(), godfather()], [seer(), witch()]],
  nightStart(g) {
    for (const n of living(g)) if (F(g, n).savedNight) { F(g, n).savedNight = 0; g.camp[n] = '狼'; }
    const s = son(g), f = father(g);
    if (s && g.alive[s] && !g.alive[f] && !F(g, s).sonKnows) awaken(g, s, '狼父已死。');
    if (s && g.alive[s] && F(g, s).sonKnows && !living(g).some((x) => x !== s && g.kind[x] === '狼' && g.camp[x] === '狼')) F(g, s).meet = 'meet';
  },
  redirectDeath(g, n) { if (n === son(g) && g.roles[n] === '猎人' && !F(g, n).sonKnows) awaken(g, n, '你即将死亡。'); },
  seerSays: (g, t) => (F(g, t).isSon ? '狼人' : F(g, t).savedNight === g.night ? '好人' : undefined),
  win: tuBian,
};
