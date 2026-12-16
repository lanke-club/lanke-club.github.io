// 邪恶商人 - 预女猎守：1 邪恶商人，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：普狼和邪恶商人，邪恶商人，被「交易」的普狼，守卫，预言家，女巫，猎人
// 邪恶商人见面后交易；拿到【魔水】的普狼在他之后用毒（毒只在天亮结算，可与女巫同轮）。
// 第一轮：狼人、守卫、预言家；第二轮：邪恶商人、持毒普狼、女巫。持枪普狼的开枪状态天亮告知。
import { wolves, seer, witch, guard, solo, F, M, T, living, others, kill, aim, result, tell, seatList } from './_lib.js';
const trade = (g) => M(g, 'trade', { gun: 0, poison: 0, gunNight: 0, done: false });
const ordinary = (g, n) => living(g).filter((x) => x !== n && g.roles[x] === '普通狼人');
function canSwap(g) {
  const t = trade(g);
  if (!t.gun || t.poison) return false;
  return g.deaths.slice(t.deathMark).some((d) => /天/.test(d.label) && d.seat !== t.gun && g.roles[d.seat] === '普通狼人');
}
const merchant = () => solo({ id: 'merchant', role: '邪恶商人', title: '邪恶商人请睁眼',
  text(g) { const t = trade(g); if (t.done) return '你已经永久失去了「交易」能力'; return t.gun ? `狼枪在 ${t.gun} 号手里${t.poison ? `，毒药在 ${t.poison} 号手里` : ''}` : ''; },
  forms(g, n) {
    const t = trade(g);
    if (t.done) return [{ id: 'pass', label: '知道了' }];
    if (!t.gun) return [{ id: 'gun', label: '把狼枪交易给', ...T(ordinary(g, n)) }, { id: 'pass', label: '不交易' }];
    if (canSwap(g)) return [{ id: 'poison', label: '收回狼枪，把毒药交易给', ...T(ordinary(g, n).filter((x) => x !== t.gun)) }, { id: 'pass', label: '不交易' }];
    return [{ id: 'pass', label: '知道了' }];
  },
  act(g, n, form, [x]) {
    const t = trade(g);
    if (form === 'gun') { t.gun = x; t.deathMark = g.deaths.length; F(g, x).gunFrom = g.night; tell(g, x, '邪恶商人把「狼枪」交易给你：你获得【魔枪】，明天白天起生效，不能自爆'); return result(g, 'merchant', n, `你把狼枪交给了 ${x} 号`); }
    if (form === 'poison') {
      const old = t.gun; F(g, old).hasGun = false; F(g, old).deathSkill = null; tell(g, old, '邪恶商人收回了你的「狼枪」，你失去【魔枪】');
      t.poison = x; F(g, x).poisonFrom = g.night; tell(g, x, '邪恶商人把「毒药」交易给你：你获得【魔水】，下一个夜间起可以用');
      return result(g, 'merchant', n, `你收回狼枪，把毒药交给了 ${x} 号`);
    }
    result(g, 'merchant', n, '你今晚没有交易');
  } });
const pwolf = () => solo({ id: 'pwolf', title: '持毒的普狼请睁眼',
  who: (g) => living(g).filter((x) => F(g, x).poisonFrom && F(g, x).poisonFrom < g.night && !F(g, x).poisonUsed),
  forms: (g, n) => [{ id: 'poison', label: '毒杀', danger: true, ...T(others(g, n)) }, { id: 'pass', label: '不用' }],
  act(g, n, form, [t]) { if (form !== 'poison') return result(g, 'pwolf', n, '你今晚没有用毒'); F(g, n).poisonUsed = g.night; trade(g).done = true; kill(g, aim(g, n, t, '魔水'), 'poison', '魔水'); result(g, 'pwolf', n, `你毒杀了 ${t} 号`); } });
export default {
  name: '邪恶商人 - 预女猎守',
  deck: { 邪恶商人: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [merchant(), pwolf(), witch()]],
  dayStart(g) { const t = trade(g); if (t.gun && !t.poison && F(g, t.gun).gunFrom && !F(g, t.gun).hasGun) { F(g, t.gun).hasGun = true; F(g, t.gun).deathSkill = 'grantedgun'; F(g, t.gun).noBoom = true; } },
  afterDawn(g, deaths) {
    const t = trade(g);
    if (!t.gun || !F(g, t.gun).hasGun || !g.alive[t.gun]) return;
    const d = deaths.find((x) => x.seat === t.gun);
    F(g, t.gun).gun = d && d.cause === 'poison' ? '中毒' : '正常';
    tell(g, t.gun, `第 ${g.night} 夜你的开枪状态：${F(g, t.gun).gun}`);
  },
  shotAt(g, shooter) { if (F(g, shooter).hasGun) trade(g).done = true; },
};
export { seatList };
