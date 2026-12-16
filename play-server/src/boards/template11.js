// 黑蝙蝠 - 预女猎守：1 黑蝙蝠，3 普狼；4 村民，1 预言家，1 女巫，1 猎人，1 守卫
// 行动顺序：黑蝙蝠，普狼和黑蝙蝠，守卫，预言家，女巫，猎人
// 黑蝙蝠在狼人见面前单独庇护；守卫和女巫对被庇护者发动技能时要立即触发效果（按行动顺序先触发者生效），
// 所以第一轮黑蝙蝠；第二轮狼人、守卫、预言家；第三轮女巫。
import { wolves, seer, witch, guard, pickStep, F, kill, seatsOf } from './_lib.js';
const bat = (g) => seatsOf(g, '黑蝙蝠')[0];
function trigger(g) { F(g, bat(g)).batLost = true; g.nd.bat = 0; }
export default {
  name: '黑蝙蝠 - 预女猎守',
  deck: { 黑蝙蝠: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 猎人: 1, 守卫: 1 },
  night: () => [[pickStep({ id: 'bat', role: '黑蝙蝠', title: '黑蝙蝠请睁眼', label: '庇护', notTwice: true, notSelf: false,
    text: (g, n) => (F(g, n).batLost ? '你已经永久失去了「庇护」能力' : ''),
    act(g, n, t) { if (!F(g, n).batLost) g.nd.bat = t; } })], [wolves(), guard(), seer()], [witch()]],
  aim(g, ctx) {
    if (!g.nd.bat || ctx.t !== g.nd.bat || ctx.antidote || !['守卫', '女巫'].includes(ctx.by)) return;
    ctx.blocked = true;
    kill(g, ctx.actor, 'kill', '黑蝙蝠', { pierce: true });
    trigger(g);
  },
  shotAt(g, shooter, t, st) {
    if (st.night && g.nd.bat && t === g.nd.bat && g.roles[shooter] === '猎人') { trigger(g); return 'void'; }
  },
};
