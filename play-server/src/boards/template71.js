// 无目之夜：1 普狼，1 狼鸦之爪，1 石像鬼，1 隐狼；4 村民，1 预言家，1 女巫，1 猎人，1 摄梦人
// 行动顺序：摄梦人，石像鬼，普狼，狼鸦之爪，预言家，女巫，猎人
// 四只狼互不见面（普狼开局得知狼鸦之爪的号码；隐狼得知其他狼的身份）。摄梦人、石像鬼、普狼、隐狼、预言家互不影响：
// 第一轮：摄梦人、石像鬼、狼人、隐狼、预言家；第二轮：狼鸦之爪【双刀】（两名以上狼死亡后，女巫不知道）、女巫。
import { wolves, seer, witch, solo, dream, dreamDawn, F, T, living, seatsOf, knowsAdd, tell, kill, aim, result } from './_lib.js';
import { gargoyle } from './template15.js';
import { hiddenInfo } from './template22.js';
const claw = (g) => seatsOf(g, '狼鸦之爪')[0];
const deadWolves = (g) => g.seats.filter((x) => !g.alive[x] && g.kind[x] === '狼').length;
const claws = () => solo({ id: 'claws', title: '狼鸦之爪请睁眼', who: (g) => [claw(g)].filter((x) => x && g.alive[x] && deadWolves(g) >= 2 && !F(g, x).doubleUsed),
  forms: (g) => [{ id: 'kill', label: '双刀（刀杀，无视织梦）', danger: true, ...T(living(g)) }, { id: 'pass', label: '今晚不用' }],
  act(g, n, form, [t]) { if (form !== 'kill') return result(g, 'claws', n, '你今晚没有用双刀'); F(g, n).doubleUsed = g.night; kill(g, aim(g, n, t, '双刀'), 'knife', '双刀', { noDream: true }); result(g, 'claws', n, `你双刀了 ${t} 号`); } });
export default {
  name: '无目之夜',
  deck: { 普通狼人: 1, 狼鸦之爪: 1, 石像鬼: 1, 隐狼: 1, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 摄梦人: 1 },
  setup(g) { const c = claw(g); for (const w of seatsOf(g, '普通狼人')) { knowsAdd(g, w, c, '狼鸦之爪'); tell(g, w, `狼鸦之爪是 ${c} 号`); } },
  nightStart(g) { const c = claw(g); if (c && g.alive[c] && deadWolves(g) >= 2) { if (F(g, c).meet !== 'meet') tell(g, c, '已有两名以上狼人死亡，你获得【狼刀】和【双刀】'); F(g, c).meet = 'meet'; } },
  night: () => [[dream(), gargoyle(), wolves(), hiddenInfo('身份'), seer()], [claws(), witch()]],
  dawn: (g, deaths) => dreamDawn(g, deaths),
};
