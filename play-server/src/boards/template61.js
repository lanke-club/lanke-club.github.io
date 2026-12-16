// 幻术师 - 预女护守：1 幻术师，3 普狼；4 村民，1 预言家，1 女巫，1 护教军，1 守卫
// 行动顺序：普狼和幻术师，幻术师，守卫，预言家，女巫，护教军
// 「操纵」只影响天亮结算和第二天的放逐，不改变别人当夜的选择：
// 第一轮：狼人、守卫、预言家；第二轮：幻术师、女巫、护教军（击杀）。
// 放逐投票后先公布「傀儡」（若他得到至少一票），然后才是护教军【救赎】的窗口，对象为傀儡。
import { wolves, seer, witch, guard, pickStep, F, living, seatsOf, say } from './_lib.js';
import { templar, redeemDef } from './template48.js';
const ill = (g) => seatsOf(g, '幻术师')[0];
const puppet = (g) => (g.mem.puppet && g.mem.puppet.day === g.day && g.alive[ill(g)] ? g.mem.puppet.t : 0);
export default {
  name: '幻术师 - 预女护守',
  deck: { 幻术师: 1, 普通狼人: 3, 普通村民: 4, 预言家: 1, 女巫: 1, 护教军: 1, 守卫: 1 },
  night: () => [[wolves(), guard(), seer()], [pickStep({ id: 'puppet', role: '幻术师', title: '幻术师请睁眼', label: '操纵（成为傀儡）', notTwice: true,
    text: (g, n) => (F(g, n).illLost ? '你已经永久失去「操纵」能力' : ''),
    cands: (g, n) => (F(g, n).illLost ? [] : living(g).filter((x) => x !== n)),
    act(g, n, t) { g.mem.puppet = { day: g.night, t }; } }), witch(), templar()]],
  shield: (g, t) => g.mem.puppet?.day === g.night && g.mem.puppet.t === t && g.alive[ill(g)],
  afterTally(g, rec) {
    const p = puppet(g);
    if ((rec.kind === 'exile' || rec.kind === 'pk') && p && (rec.tally[p] || 0) > 0) {
      say(g, `${p} 号是「傀儡」，由于技能原因将被放逐`);
      rec.override = [p]; rec.leaders = [p];
      g.mem.puppet = null;
    }
    return [rec.kind === 'exile' || rec.kind === 'pk' ? { type: 'window', wid: 'redeem', rec, secs: 10 } : null];
  },
  onDeath(g, n, opts) { if (!opts.night && g.phase === 'day' && g.mem.puppetDay === g.day && g.mem.puppetSeat === n) F(g, ill(g)).illLost = true; },
  dayStart(g) { const p = puppet(g); g.mem.puppetDay = p ? g.day : 0; g.mem.puppetSeat = p; },
  windows: { get redeem() { return redeemDef; } },
};
